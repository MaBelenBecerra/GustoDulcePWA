import { describe, expect, it } from 'vitest';
import {
  aBase,
  capacidadProduccion,
  categoriaDe,
  claveNombre,
  corregirLote,
  desdeBase,
  ErrorDominio,
  escalarIngredientes,
  filtrarCaracteresNombre,
  formatearNombre,
  medidasDe,
  movimientoAnulacion,
  movimientoCompra,
  movimientoCorreccion,
  movimientosProduccion,
  nombreRepetido,
  ordenarPorCategoria,
  producir,
  proyectarInventario,
  reescalarReceta,
  validarMovimiento,
  validarNombre,
} from '..';
import type { Contexto, Insumo, Lote, Receta } from '..';
import { INSUMOS_PRUEBA, RECETAS_PRUEBA } from '../../data/datos-prueba';

const HOY = '2026-12-03';

describe('nombres de insumos y recetas', () => {
  it('"Sal finA" y "sal  fína" son el mismo insumo que "Sal fina"', () => {
    const existentes = [{ id: 'sal', nombre: 'Sal fina' }];
    expect(nombreRepetido('Sal finA', existentes)).toBe(true);
    expect(nombreRepetido('  sal  fína ', existentes)).toBe(true);
    expect(nombreRepetido('Sal gruesa', existentes)).toBe(false);
    expect(nombreRepetido('Sal fina', existentes, 'sal')).toBe(false);
    expect(claveNombre('Azúcar  MORENA')).toBe('azucar morena');
  });

  it('formatea el nombre sin romper nombres propios', () => {
    expect(formatearNombre('Sal finA')).toBe('Sal fina');
    expect(formatearNombre('HARINA DE TRIGO')).toBe('Harina de trigo');
    expect(formatearNombre('galletas María')).toBe('Galletas María');
    expect(validarNombre('  torta   tres leches ', 'de la receta')).toBe('Torta tres leches');
  });

  it('solo acepta letras y espacios', () => {
    for (const malo of ['Sal fina.', 'Harina-000', 'Torta 3 leches', 'Azúcar, blanca', 'Cacao #1', 'Leche (entera)', 'Huevo!']) {
      expect(() => validarNombre(malo, 'del insumo')).toThrow(ErrorDominio);
    }
    expect(() => validarNombre('a', 'del insumo')).toThrow('entre 2 y 60');
    expect(validarNombre('Piña en almíbar', 'del insumo')).toBe('Piña en almíbar');
    expect(filtrarCaracteresNombre('Sal-fina, 1kg!')).toBe('Salfina kg');
  });

  it('todos los datos de prueba cumplen las reglas y no se repiten', () => {
    for (const x of [...INSUMOS_PRUEBA, ...RECETAS_PRUEBA]) expect(validarNombre(x.nombre, '')).toBe(x.nombre);
    expect(new Set(INSUMOS_PRUEBA.map((i) => claveNombre(i.nombre))).size).toBe(INSUMOS_PRUEBA.length);
  });
});

describe('medidas', () => {
  it('ordena las medidas de menor a mayor dentro de cada tipo', () => {
    for (const base of ['g', 'ml', 'u'] as const) {
      const factores = medidasDe(base).map((m) => m.factor);
      expect([...factores].sort((a, b) => a - b)).toEqual(factores);
    }
    expect(medidasDe('g').map((m) => m.codigo)).toEqual(['mg', 'g', 'cdta', 'cda', 'lb', 'kg']);
    expect(medidasDe('ml').map((m) => m.codigo)).toEqual(['ml', 'cdta', 'cda', 'l']);
    expect(medidasDe('u').map((m) => m.codigo)).toEqual(['u', 'doc']);
  });

  it('convierte a la unidad base y de vuelta', () => {
    expect(aBase(2, 'g', 'kg')).toBe(2000);
    expect(aBase(1, 'g', 'lb')).toBeCloseTo(453.59);
    expect(aBase(500, 'g', 'mg')).toBeCloseTo(0.5);
    expect(aBase(3, 'ml', 'cda')).toBe(45);
    expect(aBase(2, 'ml', 'cdta')).toBe(10);
    expect(aBase(1.5, 'ml', 'l')).toBe(1500);
    expect(aBase(2, 'u', 'doc')).toBe(24);
    expect(desdeBase(30, 'u', 'doc')).toBe(2.5);
    expect(() => aBase(1, 'u', 'kg')).toThrow(ErrorDominio);
  });
});

describe('categorías', () => {
  it('bicarbonato y sal están en categorías distintas', () => {
    const porId = new Map(INSUMOS_PRUEBA.map((i) => [i.id, i]));
    expect(categoriaDe(porId.get('bicarbonato')!)).toBe('leudantes');
    expect(categoriaDe(porId.get('sal')!)).toBe('esencias');
  });

  it('insumos sin categoría (creados antes) caen en "otros" y se ordenan al final', () => {
    const viejo = { nombre: 'Anís', categoria: undefined };
    expect(categoriaDe(viejo)).toBe('otros');
    const orden = ordenarPorCategoria([viejo, { nombre: 'Leche', categoria: 'lacteos' as const }, { nombre: 'Harina', categoria: 'harinas' as const }]);
    expect(orden.map((i) => i.nombre)).toEqual(['Harina', 'Leche', 'Anís']);
  });
});

let n = 0;
const ctx = (lamport: number): Contexto => ({ dispositivoId: 'd1', registradoEn: '2026-12-03T10:00:00Z', lamport, nuevoId: () => `m${++n}` });

const lote = (id: string, cantidad: number, costo: number, vence = '2027-01-10'): Lote => ({
  id,
  insumoId: 'harina',
  cantidadInicial: cantidad,
  cantidadDisponible: cantidad,
  costoUnitario: costo,
  fechaIngreso: '2026-12-01',
  fechaVencimiento: vence,
});

describe('editar y borrar compras', () => {
  it('la corrección reemplaza cantidad, precio y vencimiento y respeta lo ya usado', () => {
    const compra = movimientoCompra(ctx(1), lote('L1', 1000, 0.009));
    const consumo = movimientosProduccion(ctx(2), 'P1', 'r', [{ asignaciones: [{ loteId: 'L1', cantidad: 300, costo: 2.7 }] }]);
    const correccion = movimientoCorreccion(ctx(3), { loteId: 'L1', cantidadInicial: 2000, costoUnitario: 0.01, fechaVencimiento: '2027-02-01' });
    const p = proyectarInventario([correccion, ...consumo, compra]);
    expect(p.lotes[0]).toMatchObject({ cantidadInicial: 2000, cantidadDisponible: 1700, costoUnitario: 0.01, fechaVencimiento: '2027-02-01' });
    expect(validarMovimiento(correccion).ok).toBe(true);
  });

  it('no deja corregir por debajo de lo usado ni con vencimiento anterior a la compra', () => {
    const l = lote('L1', 1000, 0.009);
    expect(() => corregirLote(l, 600, { cantidad: 500, precioTotal: 9, fechaVencimiento: '2027-01-10' })).toThrow('Ya usaste');
    expect(() => corregirLote(l, 0, { cantidad: 500, precioTotal: 9, fechaVencimiento: '2026-11-01' })).toThrow('anterior');
    expect(corregirLote(l, 600, { cantidad: 800, precioTotal: 8, fechaVencimiento: '2027-01-10' })).toMatchObject({ cantidadDisponible: 200, costoUnitario: 0.01 });
  });

  it('la anulación saca la compra del inventario', () => {
    const p = proyectarInventario([movimientoCompra(ctx(1), lote('L1', 1000, 0.009)), movimientoCompra(ctx(2), lote('L2', 500, 0.01)), movimientoAnulacion(ctx(3), 'L1')]);
    expect(p.lotes.map((l) => l.id)).toEqual(['L2']);
  });
});

const harina: Insumo = { id: 'harina', nombre: 'Harina', unidad: 'g', presentacion: { cantidad: 1000, precio: 9 }, merma: 0 };
const huevo: Insumo = { id: 'huevo', nombre: 'Huevo', unidad: 'u', presentacion: { cantidad: 30, precio: 30 }, merma: 0 };
const insumos = new Map([harina, huevo].map((i) => [i.id, i]));
const receta: Receta = {
  id: 'r',
  nombre: 'Bizcocho',
  porciones: 10,
  minutosElaboracion: 30,
  minutosHorneado: 30,
  ingredientes: [{ insumoId: 'harina', cantidad: 250 }, { insumoId: 'huevo', cantidad: 5 }],
};

describe('porciones y capacidad de producción', () => {
  it('al pedir más porciones los ingredientes suben en proporción', () => {
    expect(escalarIngredientes(receta, 15).map((i) => i.cantidad)).toEqual([375, 7.5]);
    const doble = reescalarReceta(receta, 20);
    expect(doble.porciones).toBe(20);
    expect(doble.ingredientes.map((i) => i.cantidad)).toEqual([500, 10]);
  });

  it('calcula el máximo de porciones y qué insumo pone el límite', () => {
    const lotes = [
      lote('L1', 1000, 0.009),
      { ...lote('H1', 12, 1), insumoId: 'huevo' },
    ];
    const c = capacidadProduccion(receta, insumos, lotes, HOY);
    
    expect(c.porcionesMax).toBe(24);
    expect(c.limitante).toBe('huevo');
  });

  it('no cuenta lotes vencidos en la capacidad', () => {
    const lotes = [lote('L1', 1000, 0.009, '2026-11-01'), { ...lote('H1', 30, 1), insumoId: 'huevo' }];
    expect(capacidadProduccion(receta, insumos, lotes, HOY).porcionesMax).toBe(0);
  });

  it('producir por porciones descuenta la receta escalada (no solo recetas enteras)', () => {
    const lotes = [lote('L1', 1000, 0.009), { ...lote('H1', 30, 1), insumoId: 'huevo' }];
    const r = producir({ lotes, receta, insumos, veces: 15 / 10, hoy: HOY });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valor.unidadesProducidas).toBe(15);
    expect(r.valor.lotes.find((l) => l.id === 'L1')!.cantidadDisponible).toBe(625);
  });

  it('el costo real de producir cambia cuando FEFO pasa a un lote comprado a otro precio', () => {
    
    const lotes = [lote('L1', 500, 0.009, '2026-12-20'), lote('L2', 1000, 0.012, '2027-03-01'), { ...lote('H1', 30, 1), insumoId: 'huevo' }];
    const soloHarina: Receta = { ...receta, ingredientes: [{ insumoId: 'harina', cantidad: 250 }] };
    const costos: number[] = [];
    let actuales = lotes;
    for (let i = 0; i < 3; i++) {
      const r = producir({ lotes: actuales, receta: soloHarina, insumos, veces: 1, hoy: HOY });
      if (!r.ok) throw new Error('sin stock');
      costos.push(Math.round(r.valor.costoMPDReal * 100) / 100);
      actuales = r.valor.lotes;
    }
    expect(costos).toEqual([2.25, 2.25, 3]);
  });
});
import { describe, expect, it } from 'vitest';
import {
  aBase,
  capacidadProduccion,
  categoriaDe,
  claveNombre,
  corregirLote,
  desdeBase,
  ErrorDominio,
  escalarIngredientes,
  filtrarCaracteresNombre,
  formatearNombre,
  medidasDe,
  movimientoAnulacion,
  movimientoCompra,
  movimientoCorreccion,
  movimientosProduccion,
  nombreRepetido,
  ordenarPorCategoria,
  producir,
  proyectarInventario,
  reescalarReceta,
  validarMovimiento,
  validarNombre,
} from '..';
import type { Contexto, Insumo, Lote, Receta } from '..';
import { INSUMOS_PRUEBA, RECETAS_PRUEBA } from '../../data/datos-prueba';

const HOY = '2026-12-03';

describe('nombres de insumos y recetas', () => {
  it('"Sal finA" y "sal  fína" son el mismo insumo que "Sal fina"', () => {
    const existentes = [{ id: 'sal', nombre: 'Sal fina' }];
    expect(nombreRepetido('Sal finA', existentes)).toBe(true);
    expect(nombreRepetido('  sal  fína ', existentes)).toBe(true);
    expect(nombreRepetido('Sal gruesa', existentes)).toBe(false);
    expect(nombreRepetido('Sal fina', existentes, 'sal')).toBe(false);
    expect(claveNombre('Azúcar  MORENA')).toBe('azucar morena');
  });

  it('formatea el nombre sin romper nombres propios', () => {
    expect(formatearNombre('Sal finA')).toBe('Sal fina');
    expect(formatearNombre('HARINA DE TRIGO')).toBe('Harina de trigo');
    expect(formatearNombre('galletas María')).toBe('Galletas María');
    expect(validarNombre('  torta   tres leches ', 'de la receta')).toBe('Torta tres leches');
  });

  it('solo acepta letras y espacios', () => {
    for (const malo of ['Sal fina.', 'Harina-000', 'Torta 3 leches', 'Azúcar, blanca', 'Cacao #1', 'Leche (entera)', 'Huevo!']) {
      expect(() => validarNombre(malo, 'del insumo')).toThrow(ErrorDominio);
    }
    expect(() => validarNombre('a', 'del insumo')).toThrow('entre 2 y 60');
    expect(validarNombre('Piña en almíbar', 'del insumo')).toBe('Piña en almíbar');
    expect(filtrarCaracteresNombre('Sal-fina, 1kg!')).toBe('Salfina kg');
  });

  it('todos los datos de prueba cumplen las reglas y no se repiten', () => {
    for (const x of [...INSUMOS_PRUEBA, ...RECETAS_PRUEBA]) expect(validarNombre(x.nombre, '')).toBe(x.nombre);
    expect(new Set(INSUMOS_PRUEBA.map((i) => claveNombre(i.nombre))).size).toBe(INSUMOS_PRUEBA.length);
  });
});

describe('medidas', () => {
  it('ordena las medidas de menor a mayor dentro de cada tipo', () => {
    for (const base of ['g', 'ml', 'u'] as const) {
      const factores = medidasDe(base).map((m) => m.factor);
      expect([...factores].sort((a, b) => a - b)).toEqual(factores);
    }
    expect(medidasDe('g').map((m) => m.codigo)).toEqual(['mg', 'g', 'cdta', 'cda', 'lb', 'kg']);
    expect(medidasDe('ml').map((m) => m.codigo)).toEqual(['ml', 'cdta', 'cda', 'l']);
    expect(medidasDe('u').map((m) => m.codigo)).toEqual(['u', 'doc']);
  });

  it('convierte a la unidad base y de vuelta', () => {
    expect(aBase(2, 'g', 'kg')).toBe(2000);
    expect(aBase(1, 'g', 'lb')).toBeCloseTo(453.59);
    expect(aBase(500, 'g', 'mg')).toBeCloseTo(0.5);
    expect(aBase(3, 'ml', 'cda')).toBe(45);
    expect(aBase(2, 'ml', 'cdta')).toBe(10);
    expect(aBase(1.5, 'ml', 'l')).toBe(1500);
    expect(aBase(2, 'u', 'doc')).toBe(24);
    expect(desdeBase(30, 'u', 'doc')).toBe(2.5);
    expect(() => aBase(1, 'u', 'kg')).toThrow(ErrorDominio);
  });
});

describe('categorías', () => {
  it('bicarbonato y sal están en categorías distintas', () => {
    const porId = new Map(INSUMOS_PRUEBA.map((i) => [i.id, i]));
    expect(categoriaDe(porId.get('bicarbonato')!)).toBe('leudantes');
    expect(categoriaDe(porId.get('sal')!)).toBe('esencias');
  });

  it('insumos sin categoría (creados antes) caen en "otros" y se ordenan al final', () => {
    const viejo = { nombre: 'Anís', categoria: undefined };
    expect(categoriaDe(viejo)).toBe('otros');
    const orden = ordenarPorCategoria([viejo, { nombre: 'Leche', categoria: 'lacteos' as const }, { nombre: 'Harina', categoria: 'harinas' as const }]);
    expect(orden.map((i) => i.nombre)).toEqual(['Harina', 'Leche', 'Anís']);
  });
});

let n = 0;
const ctx = (lamport: number): Contexto => ({ dispositivoId: 'd1', registradoEn: '2026-12-03T10:00:00Z', lamport, nuevoId: () => `m${++n}` });

const lote = (id: string, cantidad: number, costo: number, vence = '2027-01-10'): Lote => ({
  id,
  insumoId: 'harina',
  cantidadInicial: cantidad,
  cantidadDisponible: cantidad,
  costoUnitario: costo,
  fechaIngreso: '2026-12-01',
  fechaVencimiento: vence,
});

describe('editar y borrar compras', () => {
  it('la corrección reemplaza cantidad, precio y vencimiento y respeta lo ya usado', () => {
    const compra = movimientoCompra(ctx(1), lote('L1', 1000, 0.009));
    const consumo = movimientosProduccion(ctx(2), 'P1', 'r', [{ asignaciones: [{ loteId: 'L1', cantidad: 300, costo: 2.7 }] }]);
    const correccion = movimientoCorreccion(ctx(3), { loteId: 'L1', cantidadInicial: 2000, costoUnitario: 0.01, fechaVencimiento: '2027-02-01' });
    const p = proyectarInventario([correccion, ...consumo, compra]);
    expect(p.lotes[0]).toMatchObject({ cantidadInicial: 2000, cantidadDisponible: 1700, costoUnitario: 0.01, fechaVencimiento: '2027-02-01' });
    expect(validarMovimiento(correccion).ok).toBe(true);
  });

  it('no deja corregir por debajo de lo usado ni con vencimiento anterior a la compra', () => {
    const l = lote('L1', 1000, 0.009);
    expect(() => corregirLote(l, 600, { cantidad: 500, precioTotal: 9, fechaVencimiento: '2027-01-10' })).toThrow('Ya usaste');
    expect(() => corregirLote(l, 0, { cantidad: 500, precioTotal: 9, fechaVencimiento: '2026-11-01' })).toThrow('anterior');
    expect(corregirLote(l, 600, { cantidad: 800, precioTotal: 8, fechaVencimiento: '2027-01-10' })).toMatchObject({ cantidadDisponible: 200, costoUnitario: 0.01 });
  });

  it('la anulación saca la compra del inventario', () => {
    const p = proyectarInventario([movimientoCompra(ctx(1), lote('L1', 1000, 0.009)), movimientoCompra(ctx(2), lote('L2', 500, 0.01)), movimientoAnulacion(ctx(3), 'L1')]);
    expect(p.lotes.map((l) => l.id)).toEqual(['L2']);
  });
});

const harina: Insumo = { id: 'harina', nombre: 'Harina', unidad: 'g', presentacion: { cantidad: 1000, precio: 9 }, merma: 0 };
const huevo: Insumo = { id: 'huevo', nombre: 'Huevo', unidad: 'u', presentacion: { cantidad: 30, precio: 30 }, merma: 0 };
const insumos = new Map([harina, huevo].map((i) => [i.id, i]));
const receta: Receta = {
  id: 'r',
  nombre: 'Bizcocho',
  porciones: 10,
  minutosElaboracion: 30,
  minutosHorneado: 30,
  ingredientes: [{ insumoId: 'harina', cantidad: 250 }, { insumoId: 'huevo', cantidad: 5 }],
};

describe('porciones y capacidad de producción', () => {
  it('al pedir más porciones los ingredientes suben en proporción', () => {
    expect(escalarIngredientes(receta, 15).map((i) => i.cantidad)).toEqual([375, 7.5]);
    const doble = reescalarReceta(receta, 20);
    expect(doble.porciones).toBe(20);
    expect(doble.ingredientes.map((i) => i.cantidad)).toEqual([500, 10]);
  });

  it('calcula el máximo de porciones y qué insumo pone el límite', () => {
    const lotes = [
      lote('L1', 1000, 0.009),
      { ...lote('H1', 12, 1), insumoId: 'huevo' },
    ];
    const c = capacidadProduccion(receta, insumos, lotes, HOY);
    
    expect(c.porcionesMax).toBe(24);
    expect(c.limitante).toBe('huevo');
  });

  it('no cuenta lotes vencidos en la capacidad', () => {
    const lotes = [lote('L1', 1000, 0.009, '2026-11-01'), { ...lote('H1', 30, 1), insumoId: 'huevo' }];
    expect(capacidadProduccion(receta, insumos, lotes, HOY).porcionesMax).toBe(0);
  });

  it('producir por porciones descuenta la receta escalada (no solo recetas enteras)', () => {
    const lotes = [lote('L1', 1000, 0.009), { ...lote('H1', 30, 1), insumoId: 'huevo' }];
    const r = producir({ lotes, receta, insumos, veces: 15 / 10, hoy: HOY });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.valor.unidadesProducidas).toBe(15);
    expect(r.valor.lotes.find((l) => l.id === 'L1')!.cantidadDisponible).toBe(625);
  });

  it('el costo real de producir cambia cuando FEFO pasa a un lote comprado a otro precio', () => {
    
    const lotes = [lote('L1', 500, 0.009, '2026-12-20'), lote('L2', 1000, 0.012, '2027-03-01'), { ...lote('H1', 30, 1), insumoId: 'huevo' }];
    const soloHarina: Receta = { ...receta, ingredientes: [{ insumoId: 'harina', cantidad: 250 }] };
    const costos: number[] = [];
    let actuales = lotes;
    for (let i = 0; i < 3; i++) {
      const r = producir({ lotes: actuales, receta: soloHarina, insumos, veces: 1, hoy: HOY });
      if (!r.ok) throw new Error('sin stock');
      costos.push(Math.round(r.valor.costoMPDReal * 100) / 100);
      actuales = r.valor.lotes;
    }
    expect(costos).toEqual([2.25, 2.25, 3]);
  });
});
