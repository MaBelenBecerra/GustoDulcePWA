import { ErrorDominio } from './tipos';

/**
 * Reglas de nombres de insumos y recetas:
 *  - solo letras (con tildes y ñ) y espacios: sin números, puntos, comas, guiones ni símbolos;
 *  - entre 2 y 60 caracteres;
 *  - no se repiten aunque cambien mayúsculas, tildes o espacios ("Sal fina" = "Sal finA" = "sal  fína").
 */

export const NOMBRE_MIN = 2;
export const NOMBRE_MAX = 60;

const SOLO_LETRAS = /^[\p{L} ]+$/u;
const NO_LETRA = /[^\p{L} ]/gu;

/** Quita lo que no se permite mientras la repostera escribe (números, signos, símbolos). */
export function filtrarCaracteresNombre(texto: string): string {
  return texto.replace(NO_LETRA, '').replace(/ {2,}/g, ' ').replace(/^ /, '');
}

/** Clave de comparación: sin tildes, en minúsculas y con espacios simples. */
export function claveNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const esCapitalizada = (p: string) => p === p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();

/**
 * Deja el nombre prolijo: primera letra en mayúscula; las demás palabras se respetan si están
 * en minúscula o capitalizadas ("Galletas María") y se pasan a minúscula si vienen mezcladas
 * ("Sal finA" → "Sal fina", "HARINA" → "Harina").
 */
export function formatearNombre(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  return palabras
    .map((p, i) => {
      if (i === 0) return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
      return p === p.toLowerCase() || esCapitalizada(p) ? p : p.toLowerCase();
    })
    .join(' ');
}

/** Mensaje de error para mostrar en el formulario, o null si el nombre es válido. */
export function problemaNombre(nombre: string, que: string): string | null {
  const limpio = nombre.trim().replace(/\s+/g, ' ');
  if (!SOLO_LETRAS.test(limpio || ' ')) return `El nombre ${que} solo puede tener letras y espacios.`;
  if (limpio.length < NOMBRE_MIN || limpio.length > NOMBRE_MAX) {
    return `El nombre ${que} debe tener entre ${NOMBRE_MIN} y ${NOMBRE_MAX} letras.`;
  }
  return null;
}

/** Valida y devuelve el nombre formateado; lanza ErrorDominio si no cumple las reglas. */
export function validarNombre(nombre: string, que: string): string {
  const problema = problemaNombre(nombre, que);
  if (problema) throw new ErrorDominio('NOMBRE_INVALIDO', problema);
  return formatearNombre(nombre);
}

/** ¿Ya existe otro elemento con el mismo nombre (ignorando mayúsculas, tildes y espacios)? */
export function nombreRepetido(nombre: string, existentes: readonly { id: string; nombre: string }[], exceptoId?: string): boolean {
  const clave = claveNombre(nombre);
  return existentes.some((e) => e.id !== exceptoId && claveNombre(e.nombre) === clave);
}
