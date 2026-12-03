import { ErrorDominio } from './tipos';



export const NOMBRE_MIN = 2;
export const NOMBRE_MAX = 60;

const SOLO_LETRAS = /^[\p{L} ]+$/u;
const NO_LETRA = /[^\p{L} ]/gu;


export function filtrarCaracteresNombre(texto: string): string {
  return texto.replace(NO_LETRA, '').replace(/ {2,}/g, ' ').replace(/^ /, '');
}


export function claveNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const esCapitalizada = (p: string) => p === p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();


export function formatearNombre(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  return palabras
    .map((p, i) => {
      if (i === 0) return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
      return p === p.toLowerCase() || esCapitalizada(p) ? p : p.toLowerCase();
    })
    .join(' ');
}


export function problemaNombre(nombre: string, que: string): string | null {
  const limpio = nombre.trim().replace(/\s+/g, ' ');
  if (!SOLO_LETRAS.test(limpio || ' ')) return `El nombre ${que} solo puede tener letras y espacios.`;
  if (limpio.length < NOMBRE_MIN || limpio.length > NOMBRE_MAX) {
    return `El nombre ${que} debe tener entre ${NOMBRE_MIN} y ${NOMBRE_MAX} letras.`;
  }
  return null;
}


export function validarNombre(nombre: string, que: string): string {
  const problema = problemaNombre(nombre, que);
  if (problema) throw new ErrorDominio('NOMBRE_INVALIDO', problema);
  return formatearNombre(nombre);
}


export function nombreRepetido(nombre: string, existentes: readonly { id: string; nombre: string }[], exceptoId?: string): boolean {
  const clave = claveNombre(nombre);
  return existentes.some((e) => e.id !== exceptoId && claveNombre(e.nombre) === clave);
}
import { ErrorDominio } from './tipos';



export const NOMBRE_MIN = 2;
export const NOMBRE_MAX = 60;

const SOLO_LETRAS = /^[\p{L} ]+$/u;
const NO_LETRA = /[^\p{L} ]/gu;


export function filtrarCaracteresNombre(texto: string): string {
  return texto.replace(NO_LETRA, '').replace(/ {2,}/g, ' ').replace(/^ /, '');
}


export function claveNombre(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const esCapitalizada = (p: string) => p === p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();


export function formatearNombre(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  return palabras
    .map((p, i) => {
      if (i === 0) return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
      return p === p.toLowerCase() || esCapitalizada(p) ? p : p.toLowerCase();
    })
    .join(' ');
}


export function problemaNombre(nombre: string, que: string): string | null {
  const limpio = nombre.trim().replace(/\s+/g, ' ');
  if (!SOLO_LETRAS.test(limpio || ' ')) return `El nombre ${que} solo puede tener letras y espacios.`;
  if (limpio.length < NOMBRE_MIN || limpio.length > NOMBRE_MAX) {
    return `El nombre ${que} debe tener entre ${NOMBRE_MIN} y ${NOMBRE_MAX} letras.`;
  }
  return null;
}


export function validarNombre(nombre: string, que: string): string {
  const problema = problemaNombre(nombre, que);
  if (problema) throw new ErrorDominio('NOMBRE_INVALIDO', problema);
  return formatearNombre(nombre);
}


export function nombreRepetido(nombre: string, existentes: readonly { id: string; nombre: string }[], exceptoId?: string): boolean {
  const clave = claveNombre(nombre);
  return existentes.some((e) => e.id !== exceptoId && claveNombre(e.nombre) === clave);
}
