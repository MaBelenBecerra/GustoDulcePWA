import { ErrorDominio } from './tipos';
import type { UnidadBase } from './tipos';


export type CodigoMedida = 'mg' | 'g' | 'cdta' | 'cda' | 'lb' | 'kg' | 'ml' | 'l' | 'u' | 'doc';

export interface Medida {
  readonly codigo: CodigoMedida;
  readonly singular: string;
  readonly plural: string;
  readonly abreviatura: string;
  
  readonly factor: number;
  
  readonly paso: number;
  
  readonly aproximada: boolean;
}


export const GRAMOS_POR_LIBRA = 453.59;

export const ML_POR_CUCHARA = 15;
export const ML_POR_CUCHARILLA = 5;

const m = (
  codigo: CodigoMedida,
  singular: string,
  plural: string,
  abreviatura: string,
  factor: number,
  paso: number,
  aproximada = false,
): Medida => ({ codigo, singular, plural, abreviatura, factor, paso, aproximada });


export const MEDIDAS: Readonly<Record<UnidadBase, readonly Medida[]>> = {
  g: [
    m('mg', 'miligramo', 'miligramos', 'mg', 0.001, 100),
    m('g', 'gramo', 'gramos', 'g', 1, 10),
    m('cdta', 'cucharilla', 'cucharillas', 'cdta', ML_POR_CUCHARILLA, 0.5, true),
    m('cda', 'cuchara', 'cucharas', 'cda', ML_POR_CUCHARA, 0.5, true),
    m('lb', 'libra', 'libras', 'lb', GRAMOS_POR_LIBRA, 0.5),
    m('kg', 'kilogramo', 'kilogramos', 'kg', 1000, 0.5),
  ],
  ml: [
    m('ml', 'mililitro', 'mililitros', 'ml', 1, 10),
    m('cdta', 'cucharilla', 'cucharillas', 'cdta', ML_POR_CUCHARILLA, 0.5),
    m('cda', 'cuchara', 'cucharas', 'cda', ML_POR_CUCHARA, 0.5),
    m('l', 'litro', 'litros', 'l', 1000, 0.25),
  ],
  u: [m('u', 'unidad', 'unidades', 'u', 1, 1), m('doc', 'docena', 'docenas', 'doc', 12, 0.5)],
};

export const MEDIDA_BASE: Readonly<Record<UnidadBase, CodigoMedida>> = { g: 'g', ml: 'ml', u: 'u' };

export function medidasDe(base: UnidadBase): readonly Medida[] {
  return MEDIDAS[base];
}


export function medidaDe(base: UnidadBase, codigo?: CodigoMedida): Medida {
  const lista = MEDIDAS[base];
  return lista.find((x) => x.codigo === codigo) ?? lista.find((x) => x.codigo === MEDIDA_BASE[base])!;
}

export function esMedidaValida(base: UnidadBase, codigo: CodigoMedida): boolean {
  return MEDIDAS[base].some((x) => x.codigo === codigo);
}


export function aBase(cantidad: number, base: UnidadBase, codigo: CodigoMedida): number {
  if (!esMedidaValida(base, codigo)) {
    throw new ErrorDominio('NUMERO_INVALIDO', `La medida ${codigo} no sirve para insumos en ${base}.`);
  }
  return cantidad * medidaDe(base, codigo).factor;
}


export function desdeBase(cantidadBase: number, base: UnidadBase, codigo: CodigoMedida): number {
  return cantidadBase / medidaDe(base, codigo).factor;
}

export function nombreMedida(medida: Medida, cantidad: number): string {
  return Math.abs(cantidad - 1) < 1e-9 ? medida.singular : medida.plural;
}
import { ErrorDominio } from './tipos';
import type { UnidadBase } from './tipos';


export type CodigoMedida = 'mg' | 'g' | 'cdta' | 'cda' | 'lb' | 'kg' | 'ml' | 'l' | 'u' | 'doc';

export interface Medida {
  readonly codigo: CodigoMedida;
  readonly singular: string;
  readonly plural: string;
  readonly abreviatura: string;
  
  readonly factor: number;
  
  readonly paso: number;
  
  readonly aproximada: boolean;
}


export const GRAMOS_POR_LIBRA = 453.59;

export const ML_POR_CUCHARA = 15;
export const ML_POR_CUCHARILLA = 5;

const m = (
  codigo: CodigoMedida,
  singular: string,
  plural: string,
  abreviatura: string,
  factor: number,
  paso: number,
  aproximada = false,
): Medida => ({ codigo, singular, plural, abreviatura, factor, paso, aproximada });


export const MEDIDAS: Readonly<Record<UnidadBase, readonly Medida[]>> = {
  g: [
    m('mg', 'miligramo', 'miligramos', 'mg', 0.001, 100),
    m('g', 'gramo', 'gramos', 'g', 1, 10),
    m('cdta', 'cucharilla', 'cucharillas', 'cdta', ML_POR_CUCHARILLA, 0.5, true),
    m('cda', 'cuchara', 'cucharas', 'cda', ML_POR_CUCHARA, 0.5, true),
    m('lb', 'libra', 'libras', 'lb', GRAMOS_POR_LIBRA, 0.5),
    m('kg', 'kilogramo', 'kilogramos', 'kg', 1000, 0.5),
  ],
  ml: [
    m('ml', 'mililitro', 'mililitros', 'ml', 1, 10),
    m('cdta', 'cucharilla', 'cucharillas', 'cdta', ML_POR_CUCHARILLA, 0.5),
    m('cda', 'cuchara', 'cucharas', 'cda', ML_POR_CUCHARA, 0.5),
    m('l', 'litro', 'litros', 'l', 1000, 0.25),
  ],
  u: [m('u', 'unidad', 'unidades', 'u', 1, 1), m('doc', 'docena', 'docenas', 'doc', 12, 0.5)],
};

export const MEDIDA_BASE: Readonly<Record<UnidadBase, CodigoMedida>> = { g: 'g', ml: 'ml', u: 'u' };

export function medidasDe(base: UnidadBase): readonly Medida[] {
  return MEDIDAS[base];
}


export function medidaDe(base: UnidadBase, codigo?: CodigoMedida): Medida {
  const lista = MEDIDAS[base];
  return lista.find((x) => x.codigo === codigo) ?? lista.find((x) => x.codigo === MEDIDA_BASE[base])!;
}

export function esMedidaValida(base: UnidadBase, codigo: CodigoMedida): boolean {
  return MEDIDAS[base].some((x) => x.codigo === codigo);
}


export function aBase(cantidad: number, base: UnidadBase, codigo: CodigoMedida): number {
  if (!esMedidaValida(base, codigo)) {
    throw new ErrorDominio('NUMERO_INVALIDO', `La medida ${codigo} no sirve para insumos en ${base}.`);
  }
  return cantidad * medidaDe(base, codigo).factor;
}


export function desdeBase(cantidadBase: number, base: UnidadBase, codigo: CodigoMedida): number {
  return cantidadBase / medidaDe(base, codigo).factor;
}

export function nombreMedida(medida: Medida, cantidad: number): string {
  return Math.abs(cantidad - 1) < 1e-9 ? medida.singular : medida.plural;
}
