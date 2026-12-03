import { sumaPrecisa, TOLERANCIA } from './numeros';
import { exito, fallo } from './tipos';
import type { FechaISO, Id, Lote, Resultado } from './tipos';

interface Comun {
  
  readonly id: Id;
  readonly dispositivoId: Id;
  
  readonly registradoEn: string;
  
  readonly lamport: number;
}

export type Movimiento =
  | (Comun & { readonly tipo: 'COMPRA'; readonly lote: Lote })
  | (Comun & {
      readonly tipo: 'CONSUMO';
      readonly loteId: Id;
      readonly cantidad: number;
      readonly costo: number;
      
      readonly produccionId: Id;
      readonly recetaId: Id;
    })
  | (Comun & { readonly tipo: 'BAJA_VENCIMIENTO'; readonly loteId: Id; readonly cantidad: number; readonly valor: number })
  /** Corrige una compra mal registrada (cantidad, precio o fecha de vencimiento). */
  | (Comun & {
      readonly tipo: 'CORRECCION_COMPRA';
      readonly loteId: Id;
      readonly cantidadInicial: number;
      readonly costoUnitario: number;
      readonly fechaVencimiento: FechaISO;
    })
  /** Borra una compra que todavía no se usó. El historial se conserva (no se elimina el movimiento). */
  | (Comun & { readonly tipo: 'ANULACION_COMPRA'; readonly loteId: Id });

export type TipoMovimiento = Movimiento['tipo'];


export interface Contexto {
  readonly dispositivoId: Id;
  readonly registradoEn: string;
  readonly lamport: number;
  
  readonly nuevoId: () => Id;
}

const comun = (ctx: Contexto) => ({
  id: ctx.nuevoId(),
  dispositivoId: ctx.dispositivoId,
  registradoEn: ctx.registradoEn,
  lamport: ctx.lamport,
});

export function movimientoCompra(ctx: Contexto, lote: Lote): Movimiento {
  return { ...comun(ctx), tipo: 'COMPRA', lote };
}

export function movimientoCorreccion(
  ctx: Contexto,
  datos: { loteId: Id; cantidadInicial: number; costoUnitario: number; fechaVencimiento: FechaISO },
): Movimiento {
  return { ...comun(ctx), tipo: 'CORRECCION_COMPRA', ...datos };
}

export function movimientoAnulacion(ctx: Contexto, loteId: Id): Movimiento {
  return { ...comun(ctx), tipo: 'ANULACION_COMPRA', loteId };
}

export function movimientosProduccion(
  ctx: Contexto,
  produccionId: Id,
  recetaId: Id,
  planes: readonly { readonly asignaciones: readonly { loteId: Id; cantidad: number; costo: number }[] }[],
): Movimiento[] {
  return planes.flatMap((p) =>
    p.asignaciones.map(
      (a): Movimiento => ({
        ...comun(ctx),
        tipo: 'CONSUMO',
        loteId: a.loteId,
        cantidad: a.cantidad,
        costo: a.costo,
        produccionId,
        recetaId,
      }),
    ),
  );
}

export function movimientosBaja(
  ctx: Contexto,
  mermas: readonly { loteId: Id; cantidad: number; valor: number }[],
): Movimiento[] {
  return mermas.map((m): Movimiento => ({ ...comun(ctx), tipo: 'BAJA_VENCIMIENTO', ...m }));
}

export interface ResultadoFusion {
  readonly movimientos: Movimiento[];
  
  readonly nuevos: Id[];
  
  readonly divergentes: Id[];
}

const huella = (m: Movimiento): string => JSON.stringify(m, Object.keys(m).sort());


export function fusionar(locales: readonly Movimiento[], remotos: readonly Movimiento[]): ResultadoFusion {
  const porId = new Map(locales.map((m) => [m.id, m]));
  const nuevos: Id[] = [];
  const divergentes: Id[] = [];
  for (const r of remotos) {
    const existente = porId.get(r.id);
    if (!existente) {
      porId.set(r.id, r);
      nuevos.push(r.id);
    } else if (huella(existente) !== huella(r)) {
      divergentes.push(r.id);
    }
  }
  return { movimientos: [...porId.values()], nuevos, divergentes };
}


export function ordenarMovimientos(movs: readonly Movimiento[]): Movimiento[] {
  const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  return [...movs].sort((a, b) => a.lamport - b.lamport || cmp(a.dispositivoId, b.dispositivoId) || cmp(a.id, b.id));
}


export interface Sobregiro {
  readonly loteId: Id;
  readonly insumoId: Id;
  
  readonly exceso: number;
}

export interface Proyeccion {
  
  readonly lotes: Lote[];
  readonly sobregiros: Sobregiro[];
  
  readonly huerfanos: Id[];
  
  readonly valorMerma: number;
}

export function proyectarInventario(movimientos: readonly Movimiento[]): Proyeccion {
  const ordenados = ordenarMovimientos(movimientos);
  const base = new Map<Id, Lote>();
  for (const m of ordenados) if (m.tipo === 'COMPRA') base.set(m.lote.id, m.lote);

  // Correcciones en orden (la última gana) y anulaciones.
  const anulados = new Set<Id>();
  for (const m of ordenados) {
    if (m.tipo === 'CORRECCION_COMPRA') {
      const lote = base.get(m.loteId);
      if (lote) {
        base.set(lote.id, {
          ...lote,
          cantidadInicial: m.cantidadInicial,
          costoUnitario: m.costoUnitario,
          fechaVencimiento: m.fechaVencimiento,
        });
      }
    } else if (m.tipo === 'ANULACION_COMPRA') {
      anulados.add(m.loteId);
    }
  }
  for (const id of anulados) base.delete(id);

  const deltas = new Map<Id, number[]>();
  const huerfanos: Id[] = [];
  const mermas: number[] = [];
  for (const m of ordenados) {
    if (m.tipo !== 'CONSUMO' && m.tipo !== 'BAJA_VENCIMIENTO') continue;
    if (!base.has(m.loteId)) {
      huerfanos.push(m.id);
      continue;
    }
    const lista = deltas.get(m.loteId) ?? [];
    lista.push(-m.cantidad);
    deltas.set(m.loteId, lista);
    if (m.tipo === 'BAJA_VENCIMIENTO') mermas.push(m.valor);
  }

  const lotes: Lote[] = [];
  const sobregiros: Sobregiro[] = [];
  for (const lote of base.values()) {
    const saldo = sumaPrecisa([lote.cantidadInicial, ...(deltas.get(lote.id) ?? [])]);
    if (saldo < -TOLERANCIA * Math.max(1, lote.cantidadInicial)) {
      sobregiros.push({ loteId: lote.id, insumoId: lote.insumoId, exceso: -saldo });
    }
    lotes.push({ ...lote, cantidadDisponible: saldo <= TOLERANCIA ? 0 : saldo });
  }
  lotes.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { lotes, sobregiros, huerfanos, valorMerma: sumaPrecisa(mermas) };
}

/** Cuánto de un lote ya salió (producciones y bajas). */
export function cantidadUsada(movimientos: readonly Movimiento[], loteId: Id): number {
  return sumaPrecisa(
    movimientos.flatMap((m) => ((m.tipo === 'CONSUMO' || m.tipo === 'BAJA_VENCIMIENTO') && m.loteId === loteId ? [m.cantidad] : [])),
  );
}

/** Compras vigentes (no anuladas) de un insumo, de la más antigua a la más reciente. */
export function comprasVigentes(movimientos: readonly Movimiento[], insumoId: Id): Lote[] {
  const lotes = new Map(proyectarInventario(movimientos).lotes.map((l) => [l.id, l]));
  return ordenarMovimientos(movimientos).flatMap((m) =>
    m.tipo === 'COMPRA' && m.lote.insumoId === insumoId && lotes.has(m.lote.id) ? [lotes.get(m.lote.id)!] : [],
  );
}

export function validarMovimiento(m: Movimiento): Resultado<Movimiento, string> {
  if (!m.id || !m.dispositivoId) return fallo('Movimiento sin identificadores.');
  if (!Number.isInteger(m.lamport) || m.lamport < 0) return fallo('Reloj lógico inválido.');
  switch (m.tipo) {
    case 'COMPRA':
      if (!(m.lote.cantidadInicial > 0) || !(m.lote.costoUnitario >= 0)) return fallo('Lote inválido.');
      return exito(m);
    case 'CONSUMO':
    case 'BAJA_VENCIMIENTO':
      if (!(m.cantidad > 0) || !Number.isFinite(m.cantidad)) return fallo('Cantidad inválida.');
      return exito(m);
    case 'CORRECCION_COMPRA':
      if (!m.loteId || !(m.cantidadInicial > 0) || !Number.isFinite(m.cantidadInicial) || !(m.costoUnitario >= 0)) {
        return fallo('Corrección inválida.');
      }
      return exito(m);
    case 'ANULACION_COMPRA':
      return m.loteId ? exito(m) : fallo('Anulación sin compra.');
    default:
      return fallo('Tipo de movimiento desconocido.');
  }
}
