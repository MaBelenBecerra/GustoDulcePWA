import { cantidadBruta } from './costeo';
import { resumenInsumo } from './inventario';
import { redondear, TOLERANCIA } from './numeros';
import { ErrorDominio } from './tipos';
import type { FechaISO, Id, IngredienteReceta, Insumo, Lote, Receta } from './tipos';

/**
 * Capacidad de producción: cuántas porciones de una receta alcanzan con el stock vigente
 * (lotes no vencidos), considerando la merma de cada insumo.
 */
export interface LineaCapacidad {
  readonly insumoId: Id;
  /** Cantidad neta por porción (lo que pide la receta, en unidad base). */
  readonly netoPorPorcion: number;
  /** Cantidad que sale del inventario por porción (con merma). */
  readonly brutoPorPorcion: number;
  readonly disponible: number;
  /** Porciones que alcanzan solo con este insumo. */
  readonly porcionesMax: number;
}

export interface Capacidad {
  /** Porciones enteras que se pueden producir (Infinity si la receta no usa insumos). */
  readonly porcionesMax: number;
  /** Insumo que pone el límite (el que se acaba primero). */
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

/** Cuántas veces la receta original equivale a `porciones`. */
export function vecesPorPorciones(receta: Receta, porciones: number): number {
  if (!Number.isInteger(porciones) || porciones < 1) {
    throw new ErrorDominio('RECETA_INVALIDA', 'Las porciones a producir deben ser un número entero (≥ 1).');
  }
  return porciones / receta.porciones;
}

/** Ingredientes netos para `porciones` (la receta escalada). */
export function escalarIngredientes(receta: Receta, porciones: number): IngredienteReceta[] {
  const factor = vecesPorPorciones(receta, porciones);
  return receta.ingredientes.map((i) => ({ ...i, cantidad: redondear(i.cantidad * factor, 4) }));
}

/**
 * Cambia el rendimiento de la receta y ajusta los ingredientes en la misma proporción,
 * para que el costo por porción se mantenga.
 */
export function reescalarReceta(receta: Receta, nuevasPorciones: number): Receta {
  return { ...receta, porciones: nuevasPorciones, ingredientes: escalarIngredientes(receta, nuevasPorciones) };
}
