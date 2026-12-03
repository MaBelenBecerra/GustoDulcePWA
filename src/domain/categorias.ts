import type { Insumo } from './tipos';

export type CategoriaInsumo =
  | 'harinas'
  | 'azucares'
  | 'lacteos'
  | 'huevos'
  | 'grasas'
  | 'chocolates'
  | 'frutas'
  | 'frutos-secos'
  | 'leudantes'
  | 'esencias'
  | 'decoracion'
  | 'otros';

/** Categorías en el orden en que aparecen en el inventario. */
export const CATEGORIAS: readonly { readonly id: CategoriaInsumo; readonly nombre: string }[] = [
  { id: 'harinas', nombre: 'Harinas y cereales' },
  { id: 'azucares', nombre: 'Azúcares y dulces' },
  { id: 'lacteos', nombre: 'Lácteos' },
  { id: 'huevos', nombre: 'Huevos' },
  { id: 'grasas', nombre: 'Grasas y aceites' },
  { id: 'chocolates', nombre: 'Chocolates' },
  { id: 'frutas', nombre: 'Frutas y verduras' },
  { id: 'frutos-secos', nombre: 'Frutos secos' },
  { id: 'leudantes', nombre: 'Leudantes y espesantes' },
  { id: 'esencias', nombre: 'Sal, especias y esencias' },
  { id: 'decoracion', nombre: 'Decoración' },
  { id: 'otros', nombre: 'Otros' },
];

const ORDEN = new Map(CATEGORIAS.map((c, i) => [c.id, i]));

export function esCategoria(valor: unknown): valor is CategoriaInsumo {
  return typeof valor === 'string' && ORDEN.has(valor as CategoriaInsumo);
}

/** Los insumos creados antes de existir las categorías caen en "Otros". */
export function categoriaDe(insumo: Pick<Insumo, 'categoria'>): CategoriaInsumo {
  return esCategoria(insumo.categoria) ? insumo.categoria : 'otros';
}

export function nombreCategoria(id: CategoriaInsumo): string {
  return CATEGORIAS.find((c) => c.id === id)?.nombre ?? 'Otros';
}

/** Ordena por categoría y luego alfabéticamente. */
export function ordenarPorCategoria<T extends Pick<Insumo, 'categoria' | 'nombre'>>(insumos: readonly T[]): T[] {
  return [...insumos].sort(
    (a, b) => ORDEN.get(categoriaDe(a))! - ORDEN.get(categoriaDe(b))! || a.nombre.localeCompare(b.nombre, 'es'),
  );
}
