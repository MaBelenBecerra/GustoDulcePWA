import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { InputHTMLAttributes, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronUp, Minus, Pencil, Plus, Search, X } from 'lucide-react';
import {
  aBase,
  decimalesPorPaso,
  desdeBase,
  diasRestantes,
  esFechaValida,
  filtrarCaracteresNombre,
  nombreRepetido,
  problemaNombre,
  fechaLocalISO,
  formatearBs,
  limitar,
  medidaDe,
  medidasDe,
  redondear,
  semaforo,
  textoParaEditar,
  validarEntradaNumerica,
} from '../domain';
import type { CodigoMedida, FechaISO, Id, Medida, Receta, Semaforo, UnidadBase } from '../domain';

export const formatoNumero = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 });
export const formatoFecha = new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function formatearCantidad(valor: number, unidad: UnidadBase): string {
  if (unidad === 'g' && valor >= 1000) return `${formatoNumero.format(valor / 1000)} kg`;
  if (unidad === 'ml' && valor >= 1000) return `${formatoNumero.format(valor / 1000)} l`;
  if (unidad === 'u') return `${formatoNumero.format(Math.ceil(valor - 1e-9))} u`;
  return `${formatoNumero.format(redondear(valor, 0))} ${unidad}`;
}

const formatoFino = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 3 });


export function decimalesMedida(medida: Medida): number {
  if (medida.codigo === 'g' || medida.codigo === 'ml') return 1;
  if (medida.codigo === 'mg' || medida.codigo === 'u') return 0;
  return medida.factor >= 100 ? 3 : 2;
}


export function formatearEnMedida(cantidadBase: number, base: UnidadBase, codigo?: CodigoMedida): string {
  const medida = medidaDe(base, codigo);
  if (medida.codigo === MEDIDA_SIMPLE[base]) return formatearCantidad(cantidadBase, base);
  const valor = desdeBase(cantidadBase, base, medida.codigo);
  return `${(medida.factor >= 100 ? formatoFino : formatoNumero).format(valor)} ${medida.abreviatura}`;
}
const MEDIDA_SIMPLE: Readonly<Record<UnidadBase, CodigoMedida>> = { g: 'g', ml: 'ml', u: 'u' };

export const capitalizar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function formatearFechaCorta(fecha: FechaISO): string {
  return formatoFecha.format(new Date(`${fecha}T00:00:00Z`));
}

export function textoDiasRestantes(dias: number): string {
  if (dias < -1) return `venció hace ${-dias} días`;
  if (dias === -1) return 'venció ayer';
  if (dias === 0) return 'vence hoy';
  if (dias === 1) return 'vence mañana';
  return `vence en ${dias} días`;
}

export function pasoPorUnidad(unidad: UnidadBase): number {
  return unidad === 'u' ? 1 : 10;
}


export function useHoy(): FechaISO {
  const [hoy, setHoy] = useState<FechaISO>(() => fechaLocalISO(new Date()));
  useEffect(() => {
    const actualizar = () => setHoy(fechaLocalISO(new Date()));
    document.addEventListener('visibilitychange', actualizar);
    const intervalo = window.setInterval(actualizar, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', actualizar);
      window.clearInterval(intervalo);
    };
  }, []);
  return hoy;
}



export interface PropsSelector {
  etiqueta: string;
  valor: number;
  onCambio: (valor: number) => void;
  min: number;
  max: number;
  paso: number;
  formato?: (valor: number) => string;
  ayuda?: string;
  
  unidad?: string;
  
  decimales?: number;
  
  extra?: ReactNode;
}







function FilaEtiqueta({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  if (!extra) return <>{children}</>;
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">{children}</div>
      <div className="flex shrink-0 items-center gap-1">{extra}</div>
    </div>
  );
}

export function SelectorNumerico({ etiqueta, valor, onCambio, min, max, paso, formato, ayuda, unidad, decimales, extra }: PropsSelector) {
  const valorRef = useRef(valor);
  const temporizador = useRef<number | null>(null);
  const repeticiones = useRef(0);

  useEffect(() => {
    valorRef.current = valor;
  }, [valor]);

  const aplicar = useCallback(
    (direccion: 1 | -1) => {
      const factor = repeticiones.current > 20 ? 10 : repeticiones.current > 8 ? 5 : 1;
      const siguiente = limitar(redondear(valorRef.current + direccion * paso * factor, 4), min, max);
      if (siguiente !== valorRef.current) {
        valorRef.current = siguiente;
        onCambio(siguiente);
      }
    },
    [paso, min, max, onCambio],
  );

  const detener = useCallback(() => {
    if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    temporizador.current = null;
    repeticiones.current = 0;
  }, []);

  useEffect(() => detener, [detener]);

  const iniciar = (direccion: 1 | -1) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    detener();
    aplicar(direccion);
    const tic = () => {
      repeticiones.current += 1;
      aplicar(direccion);
      temporizador.current = window.setTimeout(tic, 90);
    };
    temporizador.current = window.setTimeout(tic, 450);
  };

  const propsBoton = (direccion: 1 | -1) => ({
    type: 'button' as const,
    onPointerDown: iniciar(direccion),
    onPointerUp: detener,
    onPointerCancel: detener,
    onLostPointerCapture: detener,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),

    onClick: (e: { detail: number }) => {
      if (e.detail === 0) aplicar(direccion);
    },
  });

  const texto = formato ? formato(valor) : formatoNumero.format(valor);

  
  const dec = decimales ?? decimalesPorPaso(paso);
  const idCampo = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState('');
  const [error, setError] = useState<string | null>(null);

  const abrirEdicion = () => {
    detener();
    
    
    flushSync(() => {
      setBorrador(textoParaEditar(valor, dec));
      setError(null);
      setEditando(true);
    });
    campo.current?.focus();
    campo.current?.select();
  };

  const confirmar = () => {
    const r = validarEntradaNumerica(borrador, { min, max, decimales: dec });
    if (!r.ok) {
      setError(r.mensaje);
      return;
    }
    valorRef.current = r.valor;
    if (r.valor !== valor) onCambio(r.valor);
    setEditando(false);
    setError(null);
  };

  const cancelar = () => {
    setEditando(false);
    setError(null);
  };

  
  const sinPerderFoco = (e: ReactPointerEvent<HTMLButtonElement>) => e.preventDefault();

  if (editando) {
    return (
      <div role="group" aria-label={etiqueta} className="flex flex-col gap-2">
        <FilaEtiqueta extra={extra}>
          <label htmlFor={idCampo} className="text-base font-semibold text-cafe-700">
            {etiqueta}
          </label>
        </FilaEtiqueta>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onPointerDown={sinPerderFoco}
            onClick={cancelar}
            aria-label={`Cancelar y dejar ${texto}`}
            className="boton-tactil flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-100 text-cafe-900 select-none"
          >
            <X size={30} strokeWidth={3} aria-hidden />
          </button>
          <input
            ref={campo}
            id={idCampo}
            type="text"
            inputMode={dec > 0 ? 'decimal' : 'numeric'}
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={borrador}
            onChange={(e) => {
              setBorrador(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                confirmar();
              } else if (e.key === 'Escape') {
                cancelar();
              }
            }}
            onBlur={confirmar}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${idCampo}-ayuda`}
            className={`h-16 min-w-0 flex-1 appearance-none rounded-2xl border-2 bg-crema-50 px-2 text-center text-3xl font-extrabold text-cafe-900 tabular-nums focus:outline-none ${
              error ? 'border-rojo-texto' : 'border-cafe-700'
            }`}
          />
          <button
            type="button"
            onPointerDown={sinPerderFoco}
            onClick={confirmar}
            aria-label="Guardar cantidad"
            className="boton-tactil flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-300 text-cafe-900 select-none"
          >
            <Check size={30} strokeWidth={3} aria-hidden />
          </button>
        </div>
        <span id={`${idCampo}-ayuda`} role={error ? 'alert' : undefined} className={`text-sm ${error ? 'font-semibold text-rojo-texto' : 'text-cafe-500'}`}>
          {error ?? `Escribe la cantidad${unidad ? ` en ${unidad}` : ''} y toca ✓`}
        </span>
      </div>
    );
  }

  return (
    <div role="group" aria-label={etiqueta} className="flex flex-col gap-2">
      <FilaEtiqueta extra={extra}>
        <span className="text-base font-semibold text-cafe-700">{etiqueta}</span>
      </FilaEtiqueta>
      <div className="flex items-center justify-between gap-3">
        <button
          {...propsBoton(-1)}
          aria-label={`Disminuir ${etiqueta}`}
          disabled={valor <= min}
          className="boton-tactil flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-100 text-cafe-900 select-none disabled:opacity-35"
        >
          <Minus size={30} strokeWidth={3} aria-hidden />
        </button>
        <button
          type="button"
          onClick={abrirEdicion}
          aria-label={`${etiqueta}: ${texto}. Toca para escribir la cantidad`}
          className="boton-tactil flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-dashed border-crema-200 px-1 py-1 text-cafe-900"
        >
          <output
            aria-live="polite"
            className={`max-w-full text-center leading-tight font-extrabold wrap-break-word tabular-nums ${
              texto.length <= 4 ? 'text-3xl' : texto.length <= 7 ? 'text-2xl' : texto.length <= 8 ? 'text-xl' : 'text-[clamp(1rem,5vw,1.25rem)]'
            }`}
          >
            {texto}
          </output>
          <span className="flex items-center gap-1 text-xs font-semibold text-cafe-500">
            <Pencil size={12} aria-hidden /> Escribir
          </span>
        </button>
        <button
          {...propsBoton(1)}
          aria-label={`Aumentar ${etiqueta}`}
          disabled={valor >= max}
          className="boton-tactil flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-300 text-cafe-900 select-none disabled:opacity-35"
        >
          <Plus size={30} strokeWidth={3} aria-hidden />
        </button>
      </div>
      {ayuda && <span className="text-sm text-cafe-500">{ayuda}</span>}
    </div>
  );
}


export function SelectorCantidad({
  etiqueta,
  base,
  cantidad,
  medida,
  onCambio,
  minBase = 0,
  maxBase,
  ayuda,
  accion,
}: {
  etiqueta: string;
  base: UnidadBase;
  
  cantidad: number;
  medida?: CodigoMedida | undefined;
  onCambio: (cantidadBase: number, medida: CodigoMedida) => void;
  minBase?: number;
  maxBase: number;
  ayuda?: string | undefined;
  accion?: ReactNode;
}) {
  const m = medidaDe(base, medida);
  const dec = decimalesMedida(m);
  const valor = redondear(desdeBase(cantidad, base, m.codigo), Math.max(dec, 4));
  const max = redondear(desdeBase(maxBase, base, m.codigo), dec);
  const min = redondear(desdeBase(minBase, base, m.codigo), dec);
  const idMedida = useId();
  const nota = m.aproximada ? `1 ${m.singular} ≈ ${m.factor} g (medida de referencia)` : undefined;

  const selector = (
    <span className="relative inline-flex">
    <select
      id={idMedida}
      aria-label={`Medida de ${etiqueta}`}
      value={m.codigo}
      onChange={(e) => onCambio(cantidad, e.target.value as CodigoMedida)}
      className="h-12 max-w-[10rem] appearance-none rounded-xl border-2 border-rosa-400 bg-crema-50 pr-8 pl-3 text-base font-bold text-cafe-900 focus:border-cafe-700 focus:outline-none"
    >
      {medidasDe(base).map((x) => (
        <option key={x.codigo} value={x.codigo}>
          {capitalizar(x.plural)}
        </option>
      ))}
    </select>
    <ChevronDown size={18} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-cafe-700" aria-hidden />
    </span>
  );

  return (
    <SelectorNumerico
      etiqueta={etiqueta}
      valor={valor}
      onCambio={(v) => onCambio(redondear(aBase(v, base, m.codigo), 4), m.codigo)}
      min={min}
      max={Math.max(min, max)}
      paso={m.paso}
      decimales={dec}
      formato={(v) => `${(m.factor >= 100 ? formatoFino : formatoNumero).format(v)} ${m.abreviatura}`}
      unidad={m.plural}
      ayuda={[ayuda, nota].filter(Boolean).join(' · ') || undefined}
      extra={
        <>
          {selector}
          {accion}
        </>
      }
    />
  );
}


export function BotonIcono({
  etiqueta,
  onClick,
  children,
  peligro = false,
}: {
  etiqueta: string;
  onClick: () => void;
  children: ReactNode;
  peligro?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      className={`boton-tactil flex size-12 shrink-0 items-center justify-center rounded-xl border-2 ${
        peligro ? 'border-rojo-texto/40 bg-rojo-fondo text-rojo-texto' : 'border-crema-200 bg-crema-50 text-cafe-700'
      }`}
    >
      {children}
    </button>
  );
}


export function CampoFecha({
  etiqueta,
  valor,
  onCambio,
  hoy,
  min,
  error,
}: {
  etiqueta: string;
  valor: FechaISO;
  onCambio: (fecha: FechaISO) => void;
  hoy: FechaISO;
  min?: FechaISO;
  error?: string | undefined;
}) {
  const id = useId();
  const valida = valor !== '' && esFechaValida(valor);
  const dias = valida ? diasRestantes(valor, hoy) : null;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-cafe-700">
        {etiqueta}
      </label>
      <input
        id={id}
        type="date"
        value={valor}
        min={min}
        onChange={(e) => onCambio(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-ayuda`}
        className={`h-16 w-full appearance-none rounded-2xl border-2 bg-crema-50 px-4 text-xl font-bold text-cafe-900 focus:border-cafe-700 focus:outline-none ${
          error ? 'border-rojo-texto' : 'border-crema-200'
        }`}
      />
      <div id={`${id}-ayuda`} className="flex flex-wrap items-center gap-2">
        {error ? (
          <p role="alert" className="text-sm font-semibold text-rojo-texto">
            {error}
          </p>
        ) : dias === null ? (
          <p className="text-sm text-cafe-500">Copia la fecha que dice el paquete; la app calcula los días que faltan.</p>
        ) : (
          <>
            <ChipSemaforo estado={semaforo(valor, hoy)} />
            <p className="text-base font-bold text-cafe-900">{capitalizar(textoDiasRestantes(dias))}</p>
          </>
        )}
      </div>
    </div>
  );
}


export function BuscadorFlotante({ valor, onCambio, etiqueta }: { valor: string; onCambio: (v: string) => void; etiqueta: string }) {
  const [abierto, setAbierto] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (abierto) campo.current?.focus();
  }, [abierto]);

  const posicion = 'fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-30';

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={valor ? `${etiqueta} (filtrando por "${valor}")` : etiqueta}
        className={`boton-tactil ${posicion} right-4 flex size-16 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-300 text-cafe-900 shadow-lg`}
      >
        <Search size={30} strokeWidth={2.5} aria-hidden />
        {valor && <span aria-hidden className="absolute top-0.5 right-0.5 size-4 rounded-full border-2 border-crema-50 bg-cafe-700" />}
      </button>
    );
  }

  return (
    <div role="search" className={`${posicion} inset-x-4 mx-auto flex max-w-lg items-center gap-2 rounded-2xl border-2 border-rosa-400 bg-crema-50 p-2 shadow-lg`}>
      <Search size={24} className="ml-2 shrink-0 text-cafe-500" aria-hidden />
      <input
        ref={campo}
        type="text"
        value={valor}
        onChange={(e) => {
          onCambio(e.target.value);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
            setAbierto(false);
          } else if (e.key === 'Escape') {
            onCambio('');
            setAbierto(false);
          }
        }}
        enterKeyHint="search"
        autoComplete="off"
        placeholder={etiqueta}
        aria-label={etiqueta}
        className="h-12 min-w-0 flex-1 appearance-none bg-transparent text-lg text-cafe-900 placeholder:text-cafe-500 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => {
          onCambio('');
          setAbierto(false);
        }}
        aria-label="Cerrar buscador"
        className="boton-tactil flex size-12 shrink-0 items-center justify-center rounded-xl bg-rosa-200 text-cafe-900"
      >
        <X size={26} aria-hidden />
      </button>
    </div>
  );
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border-2 border-crema-200 bg-crema-100 p-4 ${className}`}>{children}</section>;
}

export function TituloSeccion({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-xl font-extrabold text-cafe-900">{children}</h2>;
}

export function BotonPrincipal({
  children,
  onClick,
  icono,
  variante = 'rosa',
  deshabilitado = false,
}: {
  children: ReactNode;
  onClick: () => void;
  icono?: ReactNode;
  variante?: 'rosa' | 'suave' | 'peligro';
  deshabilitado?: boolean;
}) {
  const estilos =
    variante === 'rosa'
      ? 'bg-rosa-300 border-rosa-400 text-cafe-900'
      : variante === 'peligro'
        ? 'bg-rojo-fondo border-rojo-texto text-rojo-texto'
        : 'bg-crema-50 border-crema-200 text-cafe-700';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      className={`boton-tactil flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl border-2 px-5 text-center text-lg font-bold select-none disabled:opacity-45 ${estilos}`}
    >
      {icono}
      {children}
    </button>
  );
}

export const ESTILO_SEMAFORO: Readonly<Record<Semaforo, { clase: string; texto: string }>> = {
  verde: { clase: 'bg-verde-fondo text-verde-texto border-verde-texto', texto: 'Óptimo' },
  amarillo: { clase: 'bg-amarillo-fondo text-amarillo-texto border-amarillo-texto', texto: 'Usar pronto' },
  rojo: { clase: 'bg-rojo-fondo text-rojo-texto border-rojo-texto', texto: 'Vencido' },
};

export function ChipSemaforo({ estado }: { estado: Semaforo }) {
  const { clase, texto } = ESTILO_SEMAFORO[estado];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-sm font-bold ${clase}`}>
      <span aria-hidden className="size-2.5 rounded-full bg-current" />
      {texto}
    </span>
  );
}

export function FilaMonto({ etiqueta, valor, fuerte = false }: { etiqueta: string; valor: number; fuerte?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1.5 ${fuerte ? 'text-xl font-extrabold text-cafe-900' : 'text-lg text-cafe-700'}`}>
      <span className="min-w-0">{etiqueta}</span>
      <span className="shrink-0 tabular-nums">{formatearBs(valor)}</span>
    </div>
  );
}


export function SelectorOpciones<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
  horizontal = false,
}: {
  opciones: readonly { id: T; nombre: string }[];
  valor: T;
  onCambio: (id: T) => void;
  etiqueta: string;
  horizontal?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={horizontal ? 'grid grid-cols-3 gap-3' : 'flex flex-col gap-3'}>
      {opciones.map((o) => {
        const activo = o.id === valor;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => onCambio(o.id)}
            className={`boton-tactil min-h-14 rounded-2xl border-2 font-bold ${horizontal ? 'px-1 text-center text-[clamp(0.8rem,3.9vw,1.05rem)] leading-tight' : 'px-4 text-left text-lg'} ${
              activo ? 'border-cafe-700 bg-rosa-200 text-cafe-900' : 'border-crema-200 bg-crema-100 text-cafe-700'
            }`}
          >
            {o.nombre}
          </button>
        );
      })}
    </div>
  );
}



export interface Aviso {
  tipo: 'exito' | 'error';
  texto: string;
}

export function AvisoFlotante({ aviso, onCerrar }: { aviso: Aviso | null; onCerrar: () => void }) {
  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(onCerrar, 7000);
    return () => window.clearTimeout(t);
  }, [aviso, onCerrar]);

  if (!aviso) return null;
  const exito = aviso.tipo === 'exito';
  return (
    <div
      role={exito ? 'status' : 'alert'}
      className={`fixed inset-x-4 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-lg items-start gap-3 rounded-2xl border-2 p-4 shadow-lg ${
        exito ? 'border-verde-texto bg-verde-fondo text-verde-texto' : 'border-rojo-texto bg-rojo-fondo text-rojo-texto'
      }`}
    >
      {exito ? <CheckCircle2 className="mt-1 shrink-0" size={26} aria-hidden /> : <AlertTriangle className="mt-1 shrink-0" size={26} aria-hidden />}
      <p className="flex-1 text-lg font-semibold">{aviso.texto}</p>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso" className="boton-tactil flex size-12 shrink-0 items-center justify-center rounded-full">
        <X size={26} aria-hidden />
      </button>
    </div>
  );
}


interface PropsCampoTexto extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'id' | 'onChange' | 'value'> {
  etiqueta: string;
  valor: string;
  onCambio: (valor: string) => void;
  error?: string | undefined;
  ayuda?: string;
}

export function CampoTexto({ etiqueta, valor, onCambio, error, ayuda, ...resto }: PropsCampoTexto) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-cafe-700">
        {etiqueta}
      </label>
      <input
        id={id}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || ayuda ? `${id}-ayuda` : undefined}
        className={`h-14 w-full appearance-none rounded-2xl border-2 bg-crema-50 px-4 text-lg text-cafe-900 placeholder:text-cafe-500 focus:border-cafe-700 focus:outline-none ${
          error ? 'border-rojo-texto' : 'border-crema-200'
        }`}
        {...resto}
      />
      {(error || ayuda) && (
        <p id={`${id}-ayuda`} className={`text-sm ${error ? 'font-semibold text-rojo-texto' : 'text-cafe-500'}`}>
          {error ?? ayuda}
        </p>
      )}
    </div>
  );
}

export function CampoBusqueda({ valor, onCambio, etiqueta }: { valor: string; onCambio: (v: string) => void; etiqueta: string }) {
  return (
    <div className="relative">
      <Search size={22} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-cafe-500" aria-hidden />
      <input
        type="search"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        placeholder={etiqueta}
        aria-label={etiqueta}
        className="h-14 w-full appearance-none rounded-2xl border-2 border-crema-200 bg-crema-50 pr-4 pl-12 text-lg text-cafe-900 placeholder:text-cafe-500 focus:border-cafe-700 focus:outline-none"
      />
    </div>
  );
}

export const normalizarBusqueda = (texto: string) =>
  texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export function SelectorReceta({
  destacadas,
  otras,
  valor,
  onCambio,
  etiqueta,
  filtro = '',
}: {
  destacadas: readonly Receta[];
  otras: readonly Receta[];
  valor: Id;
  onCambio: (id: Id) => void;
  etiqueta: string;
  
  filtro?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const elegidaEnOtras = otras.find((r) => r.id === valor);

  const boton = (r: Receta, grande: boolean) => {
    const activo = r.id === valor;
    return (
      <button
        key={r.id}
        type="button"
        role="radio"
        aria-checked={activo}
        onClick={() => {
          onCambio(r.id);
          if (!grande) setAbierto(false);
        }}
        className={`boton-tactil min-h-14 rounded-2xl border-2 px-4 py-2 text-left font-bold ${grande ? 'text-lg' : 'text-base'} ${
          activo ? 'border-cafe-700 bg-rosa-200 text-cafe-900' : 'border-crema-200 bg-crema-50 text-cafe-700'
        }`}
      >
        {r.nombre}
      </button>
    );
  };

  const buscado = normalizarBusqueda(filtro);
  if (buscado) {
    const encontradas = [...destacadas, ...otras].filter((r) => normalizarBusqueda(r.nombre).includes(buscado));
    return (
      <div role="radiogroup" aria-label={etiqueta} className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-cafe-500">
          {encontradas.length === 0 ? `No hay recetas con "${filtro.trim()}".` : `Recetas con "${filtro.trim()}" (${encontradas.length})`}
        </p>
        {encontradas.map((r) => boton(r, false))}
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label={etiqueta} className="flex flex-col gap-3">
      {destacadas.length > 0 && <p className="text-sm font-semibold text-cafe-500">Las que más usas</p>}
      {destacadas.map((r) => boton(r, true))}
      {otras.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setAbierto((a) => !a)}
            aria-expanded={abierto}
            className={`boton-tactil flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 text-left text-lg font-bold ${
              elegidaEnOtras ? 'border-cafe-700 bg-rosa-200 text-cafe-900' : 'border-dashed border-cafe-500 bg-crema-100 text-cafe-700'
            }`}
          >
            <span className="min-w-0 flex-1">
              {elegidaEnOtras ? elegidaEnOtras.nombre : `Otras recetas (${otras.length})`}
              {elegidaEnOtras && <span className="block text-sm font-semibold text-cafe-500">Toca para elegir otra</span>}
            </span>
            {abierto ? <ChevronUp size={26} aria-hidden /> : <ChevronDown size={26} aria-hidden />}
          </button>
          {abierto && (
            <div className="flex flex-col gap-2 rounded-2xl border-2 border-crema-200 bg-crema-100 p-3">
              {otras.map((r) => boton(r, false))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function PieAviso({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-sm text-cafe-500">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}


export function useCampoNombre(existentes: readonly { id: string; nombre: string }[], que: string, exceptoId?: string, inicial = '') {
  const [nombre, setNombre] = useState(inicial);
  const [aviso, setAviso] = useState<string | undefined>();
  const repetido = nombre.trim().length >= 2 && nombreRepetido(nombre, existentes, exceptoId);
  return {
    nombre,
    error: repetido ? `Ya tienes ${que === 'de la receta' ? 'una receta' : 'un insumo'} con ese nombre.` : aviso,
    cambiar: (v: string) => {
      const limpio = filtrarCaracteresNombre(v);
      setNombre(limpio.slice(0, 60));
      setAviso(limpio !== v ? 'Solo se permiten letras y espacios (sin números, puntos, comas ni signos).' : undefined);
    },
    validar: (): string | null => {
      if (repetido) return `Ya tienes ${que === 'de la receta' ? 'una receta' : 'un insumo'} con ese nombre.`;
      const problema = problemaNombre(nombre, que);
      setAviso(problema ?? undefined);
      return problema;
    },
  };
}

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { InputHTMLAttributes, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronUp, Minus, Pencil, Plus, Search, X } from 'lucide-react';
import {
  aBase,
  decimalesPorPaso,
  desdeBase,
  diasRestantes,
  esFechaValida,
  filtrarCaracteresNombre,
  nombreRepetido,
  problemaNombre,
  fechaLocalISO,
  formatearBs,
  limitar,
  medidaDe,
  medidasDe,
  redondear,
  semaforo,
  textoParaEditar,
  validarEntradaNumerica,
} from '../domain';
import type { CodigoMedida, FechaISO, Id, Medida, Receta, Semaforo, UnidadBase } from '../domain';

export const formatoNumero = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 });
export const formatoFecha = new Intl.DateTimeFormat('es-BO', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function formatearCantidad(valor: number, unidad: UnidadBase): string {
  if (unidad === 'g' && valor >= 1000) return `${formatoNumero.format(valor / 1000)} kg`;
  if (unidad === 'ml' && valor >= 1000) return `${formatoNumero.format(valor / 1000)} l`;
  if (unidad === 'u') return `${formatoNumero.format(Math.ceil(valor - 1e-9))} u`;
  return `${formatoNumero.format(redondear(valor, 0))} ${unidad}`;
}

const formatoFino = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 3 });


export function decimalesMedida(medida: Medida): number {
  if (medida.codigo === 'g' || medida.codigo === 'ml') return 1;
  if (medida.codigo === 'mg' || medida.codigo === 'u') return 0;
  return medida.factor >= 100 ? 3 : 2;
}


export function formatearEnMedida(cantidadBase: number, base: UnidadBase, codigo?: CodigoMedida): string {
  const medida = medidaDe(base, codigo);
  if (medida.codigo === MEDIDA_SIMPLE[base]) return formatearCantidad(cantidadBase, base);
  const valor = desdeBase(cantidadBase, base, medida.codigo);
  return `${(medida.factor >= 100 ? formatoFino : formatoNumero).format(valor)} ${medida.abreviatura}`;
}
const MEDIDA_SIMPLE: Readonly<Record<UnidadBase, CodigoMedida>> = { g: 'g', ml: 'ml', u: 'u' };

export const capitalizar = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function formatearFechaCorta(fecha: FechaISO): string {
  return formatoFecha.format(new Date(`${fecha}T00:00:00Z`));
}

export function textoDiasRestantes(dias: number): string {
  if (dias < -1) return `venció hace ${-dias} días`;
  if (dias === -1) return 'venció ayer';
  if (dias === 0) return 'vence hoy';
  if (dias === 1) return 'vence mañana';
  return `vence en ${dias} días`;
}

export function pasoPorUnidad(unidad: UnidadBase): number {
  return unidad === 'u' ? 1 : 10;
}


export function useHoy(): FechaISO {
  const [hoy, setHoy] = useState<FechaISO>(() => fechaLocalISO(new Date()));
  useEffect(() => {
    const actualizar = () => setHoy(fechaLocalISO(new Date()));
    document.addEventListener('visibilitychange', actualizar);
    const intervalo = window.setInterval(actualizar, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', actualizar);
      window.clearInterval(intervalo);
    };
  }, []);
  return hoy;
}



export interface PropsSelector {
  etiqueta: string;
  valor: number;
  onCambio: (valor: number) => void;
  min: number;
  max: number;
  paso: number;
  formato?: (valor: number) => string;
  ayuda?: string;
  
  unidad?: string;
  
  decimales?: number;
  
  extra?: ReactNode;
}







function FilaEtiqueta({ children, extra }: { children: ReactNode; extra?: ReactNode }) {
  if (!extra) return <>{children}</>;
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">{children}</div>
      <div className="flex shrink-0 items-center gap-1">{extra}</div>
    </div>
  );
}

export function SelectorNumerico({ etiqueta, valor, onCambio, min, max, paso, formato, ayuda, unidad, decimales, extra }: PropsSelector) {
  const valorRef = useRef(valor);
  const temporizador = useRef<number | null>(null);
  const repeticiones = useRef(0);

  useEffect(() => {
    valorRef.current = valor;
  }, [valor]);

  const aplicar = useCallback(
    (direccion: 1 | -1) => {
      const factor = repeticiones.current > 20 ? 10 : repeticiones.current > 8 ? 5 : 1;
      const siguiente = limitar(redondear(valorRef.current + direccion * paso * factor, 4), min, max);
      if (siguiente !== valorRef.current) {
        valorRef.current = siguiente;
        onCambio(siguiente);
      }
    },
    [paso, min, max, onCambio],
  );

  const detener = useCallback(() => {
    if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    temporizador.current = null;
    repeticiones.current = 0;
  }, []);

  useEffect(() => detener, [detener]);

  const iniciar = (direccion: 1 | -1) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    detener();
    aplicar(direccion);
    const tic = () => {
      repeticiones.current += 1;
      aplicar(direccion);
      temporizador.current = window.setTimeout(tic, 90);
    };
    temporizador.current = window.setTimeout(tic, 450);
  };

  const propsBoton = (direccion: 1 | -1) => ({
    type: 'button' as const,
    onPointerDown: iniciar(direccion),
    onPointerUp: detener,
    onPointerCancel: detener,
    onLostPointerCapture: detener,
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),

    onClick: (e: { detail: number }) => {
      if (e.detail === 0) aplicar(direccion);
    },
  });

  const texto = formato ? formato(valor) : formatoNumero.format(valor);

  
  const dec = decimales ?? decimalesPorPaso(paso);
  const idCampo = useId();
  const campo = useRef<HTMLInputElement>(null);
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState('');
  const [error, setError] = useState<string | null>(null);

  const abrirEdicion = () => {
    detener();
    
    
    flushSync(() => {
      setBorrador(textoParaEditar(valor, dec));
      setError(null);
      setEditando(true);
    });
    campo.current?.focus();
    campo.current?.select();
  };

  const confirmar = () => {
    const r = validarEntradaNumerica(borrador, { min, max, decimales: dec });
    if (!r.ok) {
      setError(r.mensaje);
      return;
    }
    valorRef.current = r.valor;
    if (r.valor !== valor) onCambio(r.valor);
    setEditando(false);
    setError(null);
  };

  const cancelar = () => {
    setEditando(false);
    setError(null);
  };

  
  const sinPerderFoco = (e: ReactPointerEvent<HTMLButtonElement>) => e.preventDefault();

  if (editando) {
    return (
      <div role="group" aria-label={etiqueta} className="flex flex-col gap-2">
        <FilaEtiqueta extra={extra}>
          <label htmlFor={idCampo} className="text-base font-semibold text-cafe-700">
            {etiqueta}
          </label>
        </FilaEtiqueta>
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onPointerDown={sinPerderFoco}
            onClick={cancelar}
            aria-label={`Cancelar y dejar ${texto}`}
            className="boton-tactil flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-100 text-cafe-900 select-none"
          >
            <X size={30} strokeWidth={3} aria-hidden />
          </button>
          <input
            ref={campo}
            id={idCampo}
            type="text"
            inputMode={dec > 0 ? 'decimal' : 'numeric'}
            enterKeyHint="done"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={borrador}
            onChange={(e) => {
              setBorrador(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                confirmar();
              } else if (e.key === 'Escape') {
                cancelar();
              }
            }}
            onBlur={confirmar}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${idCampo}-ayuda`}
            className={`h-16 min-w-0 flex-1 appearance-none rounded-2xl border-2 bg-crema-50 px-2 text-center text-3xl font-extrabold text-cafe-900 tabular-nums focus:outline-none ${
              error ? 'border-rojo-texto' : 'border-cafe-700'
            }`}
          />
          <button
            type="button"
            onPointerDown={sinPerderFoco}
            onClick={confirmar}
            aria-label="Guardar cantidad"
            className="boton-tactil flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-300 text-cafe-900 select-none"
          >
            <Check size={30} strokeWidth={3} aria-hidden />
          </button>
        </div>
        <span id={`${idCampo}-ayuda`} role={error ? 'alert' : undefined} className={`text-sm ${error ? 'font-semibold text-rojo-texto' : 'text-cafe-500'}`}>
          {error ?? `Escribe la cantidad${unidad ? ` en ${unidad}` : ''} y toca ✓`}
        </span>
      </div>
    );
  }

  return (
    <div role="group" aria-label={etiqueta} className="flex flex-col gap-2">
      <FilaEtiqueta extra={extra}>
        <span className="text-base font-semibold text-cafe-700">{etiqueta}</span>
      </FilaEtiqueta>
      <div className="flex items-center justify-between gap-3">
        <button
          {...propsBoton(-1)}
          aria-label={`Disminuir ${etiqueta}`}
          disabled={valor <= min}
          className="boton-tactil flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-100 text-cafe-900 select-none disabled:opacity-35"
        >
          <Minus size={30} strokeWidth={3} aria-hidden />
        </button>
        <button
          type="button"
          onClick={abrirEdicion}
          aria-label={`${etiqueta}: ${texto}. Toca para escribir la cantidad`}
          className="boton-tactil flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-dashed border-crema-200 px-1 py-1 text-cafe-900"
        >
          <output
            aria-live="polite"
            className={`max-w-full text-center leading-tight font-extrabold wrap-break-word tabular-nums ${
              texto.length <= 4 ? 'text-3xl' : texto.length <= 7 ? 'text-2xl' : texto.length <= 8 ? 'text-xl' : 'text-[clamp(1rem,5vw,1.25rem)]'
            }`}
          >
            {texto}
          </output>
          <span className="flex items-center gap-1 text-xs font-semibold text-cafe-500">
            <Pencil size={12} aria-hidden /> Escribir
          </span>
        </button>
        <button
          {...propsBoton(1)}
          aria-label={`Aumentar ${etiqueta}`}
          disabled={valor >= max}
          className="boton-tactil flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-300 text-cafe-900 select-none disabled:opacity-35"
        >
          <Plus size={30} strokeWidth={3} aria-hidden />
        </button>
      </div>
      {ayuda && <span className="text-sm text-cafe-500">{ayuda}</span>}
    </div>
  );
}


export function SelectorCantidad({
  etiqueta,
  base,
  cantidad,
  medida,
  onCambio,
  minBase = 0,
  maxBase,
  ayuda,
  accion,
}: {
  etiqueta: string;
  base: UnidadBase;
  
  cantidad: number;
  medida?: CodigoMedida | undefined;
  onCambio: (cantidadBase: number, medida: CodigoMedida) => void;
  minBase?: number;
  maxBase: number;
  ayuda?: string | undefined;
  accion?: ReactNode;
}) {
  const m = medidaDe(base, medida);
  const dec = decimalesMedida(m);
  const valor = redondear(desdeBase(cantidad, base, m.codigo), Math.max(dec, 4));
  const max = redondear(desdeBase(maxBase, base, m.codigo), dec);
  const min = redondear(desdeBase(minBase, base, m.codigo), dec);
  const idMedida = useId();
  const nota = m.aproximada ? `1 ${m.singular} ≈ ${m.factor} g (medida de referencia)` : undefined;

  const selector = (
    <span className="relative inline-flex">
    <select
      id={idMedida}
      aria-label={`Medida de ${etiqueta}`}
      value={m.codigo}
      onChange={(e) => onCambio(cantidad, e.target.value as CodigoMedida)}
      className="h-12 max-w-[10rem] appearance-none rounded-xl border-2 border-rosa-400 bg-crema-50 pr-8 pl-3 text-base font-bold text-cafe-900 focus:border-cafe-700 focus:outline-none"
    >
      {medidasDe(base).map((x) => (
        <option key={x.codigo} value={x.codigo}>
          {capitalizar(x.plural)}
        </option>
      ))}
    </select>
    <ChevronDown size={18} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-cafe-700" aria-hidden />
    </span>
  );

  return (
    <SelectorNumerico
      etiqueta={etiqueta}
      valor={valor}
      onCambio={(v) => onCambio(redondear(aBase(v, base, m.codigo), 4), m.codigo)}
      min={min}
      max={Math.max(min, max)}
      paso={m.paso}
      decimales={dec}
      formato={(v) => `${(m.factor >= 100 ? formatoFino : formatoNumero).format(v)} ${m.abreviatura}`}
      unidad={m.plural}
      ayuda={[ayuda, nota].filter(Boolean).join(' · ') || undefined}
      extra={
        <>
          {selector}
          {accion}
        </>
      }
    />
  );
}


export function BotonIcono({
  etiqueta,
  onClick,
  children,
  peligro = false,
}: {
  etiqueta: string;
  onClick: () => void;
  children: ReactNode;
  peligro?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      className={`boton-tactil flex size-12 shrink-0 items-center justify-center rounded-xl border-2 ${
        peligro ? 'border-rojo-texto/40 bg-rojo-fondo text-rojo-texto' : 'border-crema-200 bg-crema-50 text-cafe-700'
      }`}
    >
      {children}
    </button>
  );
}


export function CampoFecha({
  etiqueta,
  valor,
  onCambio,
  hoy,
  min,
  error,
}: {
  etiqueta: string;
  valor: FechaISO;
  onCambio: (fecha: FechaISO) => void;
  hoy: FechaISO;
  min?: FechaISO;
  error?: string | undefined;
}) {
  const id = useId();
  const valida = valor !== '' && esFechaValida(valor);
  const dias = valida ? diasRestantes(valor, hoy) : null;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-cafe-700">
        {etiqueta}
      </label>
      <input
        id={id}
        type="date"
        value={valor}
        min={min}
        onChange={(e) => onCambio(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-ayuda`}
        className={`h-16 w-full appearance-none rounded-2xl border-2 bg-crema-50 px-4 text-xl font-bold text-cafe-900 focus:border-cafe-700 focus:outline-none ${
          error ? 'border-rojo-texto' : 'border-crema-200'
        }`}
      />
      <div id={`${id}-ayuda`} className="flex flex-wrap items-center gap-2">
        {error ? (
          <p role="alert" className="text-sm font-semibold text-rojo-texto">
            {error}
          </p>
        ) : dias === null ? (
          <p className="text-sm text-cafe-500">Copia la fecha que dice el paquete; la app calcula los días que faltan.</p>
        ) : (
          <>
            <ChipSemaforo estado={semaforo(valor, hoy)} />
            <p className="text-base font-bold text-cafe-900">{capitalizar(textoDiasRestantes(dias))}</p>
          </>
        )}
      </div>
    </div>
  );
}


export function BuscadorFlotante({ valor, onCambio, etiqueta }: { valor: string; onCambio: (v: string) => void; etiqueta: string }) {
  const [abierto, setAbierto] = useState(false);
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (abierto) campo.current?.focus();
  }, [abierto]);

  const posicion = 'fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-30';

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={valor ? `${etiqueta} (filtrando por "${valor}")` : etiqueta}
        className={`boton-tactil ${posicion} right-4 flex size-16 items-center justify-center rounded-full border-2 border-rosa-400 bg-rosa-300 text-cafe-900 shadow-lg`}
      >
        <Search size={30} strokeWidth={2.5} aria-hidden />
        {valor && <span aria-hidden className="absolute top-0.5 right-0.5 size-4 rounded-full border-2 border-crema-50 bg-cafe-700" />}
      </button>
    );
  }

  return (
    <div role="search" className={`${posicion} inset-x-4 mx-auto flex max-w-lg items-center gap-2 rounded-2xl border-2 border-rosa-400 bg-crema-50 p-2 shadow-lg`}>
      <Search size={24} className="ml-2 shrink-0 text-cafe-500" aria-hidden />
      <input
        ref={campo}
        type="text"
        value={valor}
        onChange={(e) => {
          onCambio(e.target.value);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.currentTarget.blur();
            setAbierto(false);
          } else if (e.key === 'Escape') {
            onCambio('');
            setAbierto(false);
          }
        }}
        enterKeyHint="search"
        autoComplete="off"
        placeholder={etiqueta}
        aria-label={etiqueta}
        className="h-12 min-w-0 flex-1 appearance-none bg-transparent text-lg text-cafe-900 placeholder:text-cafe-500 focus:outline-none"
      />
      <button
        type="button"
        onClick={() => {
          onCambio('');
          setAbierto(false);
        }}
        aria-label="Cerrar buscador"
        className="boton-tactil flex size-12 shrink-0 items-center justify-center rounded-xl bg-rosa-200 text-cafe-900"
      >
        <X size={26} aria-hidden />
      </button>
    </div>
  );
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border-2 border-crema-200 bg-crema-100 p-4 ${className}`}>{children}</section>;
}

export function TituloSeccion({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-xl font-extrabold text-cafe-900">{children}</h2>;
}

export function BotonPrincipal({
  children,
  onClick,
  icono,
  variante = 'rosa',
  deshabilitado = false,
}: {
  children: ReactNode;
  onClick: () => void;
  icono?: ReactNode;
  variante?: 'rosa' | 'suave' | 'peligro';
  deshabilitado?: boolean;
}) {
  const estilos =
    variante === 'rosa'
      ? 'bg-rosa-300 border-rosa-400 text-cafe-900'
      : variante === 'peligro'
        ? 'bg-rojo-fondo border-rojo-texto text-rojo-texto'
        : 'bg-crema-50 border-crema-200 text-cafe-700';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      className={`boton-tactil flex min-h-16 w-full items-center justify-center gap-3 rounded-2xl border-2 px-5 text-center text-lg font-bold select-none disabled:opacity-45 ${estilos}`}
    >
      {icono}
      {children}
    </button>
  );
}

export const ESTILO_SEMAFORO: Readonly<Record<Semaforo, { clase: string; texto: string }>> = {
  verde: { clase: 'bg-verde-fondo text-verde-texto border-verde-texto', texto: 'Óptimo' },
  amarillo: { clase: 'bg-amarillo-fondo text-amarillo-texto border-amarillo-texto', texto: 'Usar pronto' },
  rojo: { clase: 'bg-rojo-fondo text-rojo-texto border-rojo-texto', texto: 'Vencido' },
};

export function ChipSemaforo({ estado }: { estado: Semaforo }) {
  const { clase, texto } = ESTILO_SEMAFORO[estado];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-sm font-bold ${clase}`}>
      <span aria-hidden className="size-2.5 rounded-full bg-current" />
      {texto}
    </span>
  );
}

export function FilaMonto({ etiqueta, valor, fuerte = false }: { etiqueta: string; valor: number; fuerte?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1.5 ${fuerte ? 'text-xl font-extrabold text-cafe-900' : 'text-lg text-cafe-700'}`}>
      <span className="min-w-0">{etiqueta}</span>
      <span className="shrink-0 tabular-nums">{formatearBs(valor)}</span>
    </div>
  );
}


export function SelectorOpciones<T extends string>({
  opciones,
  valor,
  onCambio,
  etiqueta,
  horizontal = false,
}: {
  opciones: readonly { id: T; nombre: string }[];
  valor: T;
  onCambio: (id: T) => void;
  etiqueta: string;
  horizontal?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label={etiqueta} className={horizontal ? 'grid grid-cols-3 gap-3' : 'flex flex-col gap-3'}>
      {opciones.map((o) => {
        const activo = o.id === valor;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={activo}
            onClick={() => onCambio(o.id)}
            className={`boton-tactil min-h-14 rounded-2xl border-2 font-bold ${horizontal ? 'px-1 text-center text-[clamp(0.8rem,3.9vw,1.05rem)] leading-tight' : 'px-4 text-left text-lg'} ${
              activo ? 'border-cafe-700 bg-rosa-200 text-cafe-900' : 'border-crema-200 bg-crema-100 text-cafe-700'
            }`}
          >
            {o.nombre}
          </button>
        );
      })}
    </div>
  );
}



export interface Aviso {
  tipo: 'exito' | 'error';
  texto: string;
}

export function AvisoFlotante({ aviso, onCerrar }: { aviso: Aviso | null; onCerrar: () => void }) {
  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(onCerrar, 7000);
    return () => window.clearTimeout(t);
  }, [aviso, onCerrar]);

  if (!aviso) return null;
  const exito = aviso.tipo === 'exito';
  return (
    <div
      role={exito ? 'status' : 'alert'}
      className={`fixed inset-x-4 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-lg items-start gap-3 rounded-2xl border-2 p-4 shadow-lg ${
        exito ? 'border-verde-texto bg-verde-fondo text-verde-texto' : 'border-rojo-texto bg-rojo-fondo text-rojo-texto'
      }`}
    >
      {exito ? <CheckCircle2 className="mt-1 shrink-0" size={26} aria-hidden /> : <AlertTriangle className="mt-1 shrink-0" size={26} aria-hidden />}
      <p className="flex-1 text-lg font-semibold">{aviso.texto}</p>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso" className="boton-tactil flex size-12 shrink-0 items-center justify-center rounded-full">
        <X size={26} aria-hidden />
      </button>
    </div>
  );
}


interface PropsCampoTexto extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'id' | 'onChange' | 'value'> {
  etiqueta: string;
  valor: string;
  onCambio: (valor: string) => void;
  error?: string | undefined;
  ayuda?: string;
}

export function CampoTexto({ etiqueta, valor, onCambio, error, ayuda, ...resto }: PropsCampoTexto) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-cafe-700">
        {etiqueta}
      </label>
      <input
        id={id}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || ayuda ? `${id}-ayuda` : undefined}
        className={`h-14 w-full appearance-none rounded-2xl border-2 bg-crema-50 px-4 text-lg text-cafe-900 placeholder:text-cafe-500 focus:border-cafe-700 focus:outline-none ${
          error ? 'border-rojo-texto' : 'border-crema-200'
        }`}
        {...resto}
      />
      {(error || ayuda) && (
        <p id={`${id}-ayuda`} className={`text-sm ${error ? 'font-semibold text-rojo-texto' : 'text-cafe-500'}`}>
          {error ?? ayuda}
        </p>
      )}
    </div>
  );
}

export function CampoBusqueda({ valor, onCambio, etiqueta }: { valor: string; onCambio: (v: string) => void; etiqueta: string }) {
  return (
    <div className="relative">
      <Search size={22} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-cafe-500" aria-hidden />
      <input
        type="search"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        placeholder={etiqueta}
        aria-label={etiqueta}
        className="h-14 w-full appearance-none rounded-2xl border-2 border-crema-200 bg-crema-50 pr-4 pl-12 text-lg text-cafe-900 placeholder:text-cafe-500 focus:border-cafe-700 focus:outline-none"
      />
    </div>
  );
}

export const normalizarBusqueda = (texto: string) =>
  texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

export function SelectorReceta({
  destacadas,
  otras,
  valor,
  onCambio,
  etiqueta,
  filtro = '',
}: {
  destacadas: readonly Receta[];
  otras: readonly Receta[];
  valor: Id;
  onCambio: (id: Id) => void;
  etiqueta: string;
  
  filtro?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const elegidaEnOtras = otras.find((r) => r.id === valor);

  const boton = (r: Receta, grande: boolean) => {
    const activo = r.id === valor;
    return (
      <button
        key={r.id}
        type="button"
        role="radio"
        aria-checked={activo}
        onClick={() => {
          onCambio(r.id);
          if (!grande) setAbierto(false);
        }}
        className={`boton-tactil min-h-14 rounded-2xl border-2 px-4 py-2 text-left font-bold ${grande ? 'text-lg' : 'text-base'} ${
          activo ? 'border-cafe-700 bg-rosa-200 text-cafe-900' : 'border-crema-200 bg-crema-50 text-cafe-700'
        }`}
      >
        {r.nombre}
      </button>
    );
  };

  const buscado = normalizarBusqueda(filtro);
  if (buscado) {
    const encontradas = [...destacadas, ...otras].filter((r) => normalizarBusqueda(r.nombre).includes(buscado));
    return (
      <div role="radiogroup" aria-label={etiqueta} className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-cafe-500">
          {encontradas.length === 0 ? `No hay recetas con "${filtro.trim()}".` : `Recetas con "${filtro.trim()}" (${encontradas.length})`}
        </p>
        {encontradas.map((r) => boton(r, false))}
      </div>
    );
  }

  return (
    <div role="radiogroup" aria-label={etiqueta} className="flex flex-col gap-3">
      {destacadas.length > 0 && <p className="text-sm font-semibold text-cafe-500">Las que más usas</p>}
      {destacadas.map((r) => boton(r, true))}
      {otras.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setAbierto((a) => !a)}
            aria-expanded={abierto}
            className={`boton-tactil flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 text-left text-lg font-bold ${
              elegidaEnOtras ? 'border-cafe-700 bg-rosa-200 text-cafe-900' : 'border-dashed border-cafe-500 bg-crema-100 text-cafe-700'
            }`}
          >
            <span className="min-w-0 flex-1">
              {elegidaEnOtras ? elegidaEnOtras.nombre : `Otras recetas (${otras.length})`}
              {elegidaEnOtras && <span className="block text-sm font-semibold text-cafe-500">Toca para elegir otra</span>}
            </span>
            {abierto ? <ChevronUp size={26} aria-hidden /> : <ChevronDown size={26} aria-hidden />}
          </button>
          {abierto && (
            <div className="flex flex-col gap-2 rounded-2xl border-2 border-crema-200 bg-crema-100 p-3">
              {otras.map((r) => boton(r, false))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function PieAviso({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-sm text-cafe-500">
      <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}


export function useCampoNombre(existentes: readonly { id: string; nombre: string }[], que: string, exceptoId?: string, inicial = '') {
  const [nombre, setNombre] = useState(inicial);
  const [aviso, setAviso] = useState<string | undefined>();
  const repetido = nombre.trim().length >= 2 && nombreRepetido(nombre, existentes, exceptoId);
  return {
    nombre,
    error: repetido ? `Ya tienes ${que === 'de la receta' ? 'una receta' : 'un insumo'} con ese nombre.` : aviso,
    cambiar: (v: string) => {
      const limpio = filtrarCaracteresNombre(v);
      setNombre(limpio.slice(0, 60));
      setAviso(limpio !== v ? 'Solo se permiten letras y espacios (sin números, puntos, comas ni signos).' : undefined);
    },
    validar: (): string | null => {
      if (repetido) return `Ya tienes ${que === 'de la receta' ? 'una receta' : 'un insumo'} con ese nombre.`;
      const problema = problemaNombre(nombre, que);
      setAviso(problema ?? undefined);
      return problema;
    },
  };
}

