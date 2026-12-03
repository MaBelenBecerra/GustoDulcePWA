import { cantidadBruta } from './costeo';
import { resumenInsumo } from './inventario';
import { redondear, TOLERANCIA } from './numeros';
import { ErrorDominio } from './tipos';
import type { FechaISO, Id, IngredienteReceta, Insumo, Lote, Receta } from './tipos';


export interface LineaCapacidad {
  readonly insumoId: Id;
  
  readonly netoPorPorcion: number;
  
  readonly brutoPorPorcion: number;
  readonly disponible: number;
  
  readonly porcionesMax: number;
}

export interface Capacidad {
  
  readonly porcionesMax: number;
  
  readonly limitante: Id | null;
  readonly lineas: readonly LineaCapacidad[];
}

export function capacidadProduccion(
  receta: Receta,
  insumos: ReadonlyMap<Id, Insumo>,
  lotes: readonly Lote[],
  hoy: FechaISO,
): Capacidad {
  const lineas: LineaCapacidad[] = [];
  for (const ing of receta.ingredientes) {
    if (ing.cantidad <= 0) continue;
    const insumo = insumos.get(ing.insumoId);
    if (!insumo) continue;
    const netoPorPorcion = ing.cantidad / receta.porciones;
    const brutoPorPorcion = cantidadBruta(netoPorPorcion, insumo.merma);
    const disponible = resumenInsumo(lotes, insumo.id, hoy).disponible;
    lineas.push({
      insumoId: insumo.id,
      netoPorPorcion,
      brutoPorPorcion,
      disponible,
      porcionesMax: Math.floor(disponible / brutoPorPorcion + TOLERANCIA),
    });
  }
  let porcionesMax = Number.POSITIVE_INFINITY;
  let limitante: Id | null = null;
  for (const l of lineas) {
    if (l.porcionesMax < porcionesMax) {
      porcionesMax = l.porcionesMax;
      limitante = l.insumoId;
    }
  }
  return { porcionesMax, limitante, lineas };
}


export function vecesPorPorciones(receta: Receta, porciones: number): number {
  if (!Number.isInteger(porciones) || porciones < 1) {
    throw new ErrorDominio('RECETA_INVALIDA', 'Las porciones a producir deben ser un número entero (≥ 1).');
  }
  return porciones / receta.porciones;
}


export function escalarIngredientes(receta: Receta, porciones: number): IngredienteReceta[] {
  const factor = vecesPorPorciones(receta, porciones);
  return receta.ingredientes.map((i) => ({ ...i, cantidad: redondear(i.cantidad * factor, 4) }));
}


export function reescalarReceta(receta: Receta, nuevasPorciones: number): Receta {
  return { ...receta, porciones: nuevasPorciones, ingredientes: escalarIngredientes(receta, nuevasPorciones) };
}
