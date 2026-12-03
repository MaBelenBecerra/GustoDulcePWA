import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Archive, BookPlus, CheckCircle2, Flame, Package, Plus, Trash2 } from 'lucide-react';
import { calcularCostoReceta, capacidadProduccion, dividirDestacadas, MEDIDA_BASE, reescalarReceta, resumenInsumo } from '../domain';
import type { CodigoMedida, ConfiguracionCostos, FechaISO, Id, Insumo, Lote, Receta } from '../domain';
import type { DatosRecetaNueva } from '../aplicacion/servicio';
import {
  BotonIcono,
  BotonPrincipal,
  BuscadorFlotante,
  CampoTexto,
  ChipSemaforo,
  FilaMonto,
  formatearCantidad,
  formatearEnMedida,
  formatoNumero,
  SelectorCantidad,
  SelectorNumerico,
  SelectorReceta,
  Tarjeta,
  TituloSeccion,
  useCampoNombre,
} from './comunes';

interface PropsRecetas {
  recetas: readonly Receta[];
  insumos: readonly Insumo[];
  lotes: readonly Lote[];
  config: ConfiguracionCostos;
  hoy: FechaISO;
  onActualizar: (recetaId: Id, cambio: (r: Receta) => Receta) => void;
  onCrear: (datos: DatosRecetaNueva) => Promise<Receta | null>;
  onArchivar: (recetaId: Id) => Promise<void>;
  onProducir: (recetaId: Id, porciones: number) => Promise<void>;
  onIrInventario: () => void;
}


const maxIngrediente = (i: Insumo) => (i.unidad === 'u' ? 120 : 10000);

export function PantallaRecetas({ recetas, insumos, lotes, config, hoy, onActualizar, onCrear, onArchivar, onProducir, onIrInventario }: PropsRecetas) {
  const [recetaId, setRecetaId] = useState<Id>(recetas[0]?.id ?? '');
  const [creando, setCreando] = useState(recetas.length === 0);
  const [busqueda, setBusqueda] = useState('');
  const mapaInsumos = useMemo(() => new Map(insumos.map((i) => [i.id, i])), [insumos]);
  const receta = recetas.find((r) => r.id === recetaId) ?? recetas[0];
  const { destacadas, otras } = dividirDestacadas(recetas);

  if (insumos.length === 0) {
    return (
      <Tarjeta>
        <TituloSeccion>Primero, tus insumos</TituloSeccion>
        <p className="mb-4 text-lg text-cafe-700">Para armar una receta necesitas registrar al menos un insumo en tu inventario.</p>
        <BotonPrincipal onClick={onIrInventario} icono={<Package size={24} aria-hidden />}>
          Ir a Inventario
        </BotonPrincipal>
      </Tarjeta>
    );
  }

  if (creando || !receta) {
    return (
      <FormularioReceta
        insumos={insumos}
        recetas={recetas}
        primera={recetas.length === 0}
        onCancelar={recetas.length > 0 ? () => setCreando(false) : undefined}
        onGuardar={async (datos) => {
          const nueva = await onCrear(datos);
          if (nueva) {
            setRecetaId(nueva.id);
            setCreando(false);
          }
        }}
      />
    );
  }

  const costo = calcularCostoReceta(receta, mapaInsumos, config);
  const cambiar = (cambio: (r: Receta) => Receta) => onActualizar(receta.id, cambio);
  const sinUsar = insumos.filter((i) => !receta.ingredientes.some((ing) => ing.insumoId === i.id));

  return (
    <div className="flex flex-col gap-4">
      <BotonPrincipal onClick={() => setCreando(true)} icono={<BookPlus size={24} aria-hidden />}>
        Crear receta nueva
      </BotonPrincipal>

      <Tarjeta>
        <TituloSeccion>Elige una receta</TituloSeccion>
        <SelectorReceta
          etiqueta="Receta"
          destacadas={destacadas}
          otras={otras}
          valor={receta.id}
          filtro={busqueda}
          onCambio={(id) => {
            setRecetaId(id);
            setBusqueda('');
          }}
        />
      </Tarjeta>

      <Tarjeta>
        <TituloSeccion>Tiempos y rendimiento</TituloSeccion>
        <div className="flex flex-col gap-6">
          <SelectorNumerico
            etiqueta="Minutos de trabajo activo (preparar, armar y decorar)"
            ayuda="Se pagan como tu mano de obra"
            valor={receta.minutosElaboracion}
            onCambio={(v) => cambiar((r) => ({ ...r, minutosElaboracion: v }))}
            min={0}
            max={600}
            paso={5}
            formato={(v) => `${v} min`}
            unidad="minutos"
          />
          <SelectorNumerico
            etiqueta="Minutos en el horno"
            ayuda="Solo suman luz y gas: mientras hornea puedes hacer otra cosa"
            valor={receta.minutosHorneado}
            onCambio={(v) => cambiar((r) => ({ ...r, minutosHorneado: v }))}
            min={0}
            max={600}
            paso={5}
            formato={(v) => `${v} min`}
            unidad="minutos"
          />
          <SelectorNumerico
            etiqueta="Porciones que rinde"
            ayuda="Al cambiarlas, los ingredientes suben o bajan solos en la misma proporción"
            valor={receta.porciones}
            onCambio={(v) => cambiar((r) => reescalarReceta(r, v))}
            min={1}
            max={200}
            paso={1}
            unidad="porciones"
          />
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloSeccion>Ingredientes</TituloSeccion>
        <div className="flex flex-col gap-6">
          {receta.ingredientes.map((ing, indice) => {
            const insumo = mapaInsumos.get(ing.insumoId);
            if (!insumo) return null;
            const estado = resumenInsumo(lotes, insumo.id, hoy).semaforo;
            return (
              <div key={ing.insumoId} className="flex flex-col gap-2">
                {estado === 'amarillo' && (
                  <span className="self-start">
                    <ChipSemaforo estado="amarillo" />
                  </span>
                )}
                <SelectorCantidad
                  etiqueta={insumo.nombre}
                  base={insumo.unidad}
                  cantidad={ing.cantidad}
                  medida={ing.medida}
                  maxBase={maxIngrediente(insumo)}
                  onCambio={(c, m) =>
                    cambiar((r) => ({
                      ...r,
                      ingredientes: r.ingredientes.map((x, i) => (i === indice ? { ...x, cantidad: c, medida: m } : x)),
                    }))
                  }
                  accion={
                    receta.ingredientes.length > 1 ? (
                      <BotonIcono
                        etiqueta={`Quitar ${insumo.nombre}`}
                        peligro
                        onClick={() => cambiar((r) => ({ ...r, ingredientes: r.ingredientes.filter((_, i) => i !== indice) }))}
                      >
                        <Trash2 size={22} aria-hidden />
                      </BotonIcono>
                    ) : undefined
                  }
                />
              </div>
            );
          })}
          {sinUsar.length > 0 && (
            <AgregarIngrediente
              insumos={sinUsar}
              onAgregar={(insumoId, cantidad, medida) =>
                cambiar((r) => ({ ...r, ingredientes: [...r.ingredientes, { insumoId, cantidad, medida }] }))
              }
            />
          )}
        </div>
      </Tarjeta>

      <Tarjeta className="border-rosa-300 bg-rosa-100">
        <TituloSeccion>Costo de esta receta</TituloSeccion>
        <FilaMonto etiqueta="Materia prima" valor={costo.mpd} />
        <FilaMonto etiqueta="Mi mano de obra" valor={costo.mod} />
        <FilaMonto etiqueta="Luz, agua y gas" valor={costo.cif} />
        <div className="my-2 border-t-2 border-rosa-300" />
        <FilaMonto etiqueta="Costo total" valor={costo.total} fuerte />
        <FilaMonto etiqueta="Costo por porción" valor={costo.unitario} fuerte />
        <p className="mt-2 text-sm text-cafe-700">Calculado con el precio de tu última compra de cada insumo.</p>
      </Tarjeta>

      <TarjetaProducir
        key={receta.id}
        receta={receta}
        insumos={mapaInsumos}
        lotes={lotes}
        hoy={hoy}
        onProducir={onProducir}
        onIrInventario={onIrInventario}
      />

      <BotonArchivar
        nombre={receta.nombre}
        onConfirmar={async () => {
          await onArchivar(receta.id);
          setRecetaId(recetas.find((r) => r.id !== receta.id)?.id ?? '');
        }}
      />

      {recetas.length > 1 && <BuscadorFlotante valor={busqueda} onCambio={setBusqueda} etiqueta={`Buscar entre ${recetas.length} recetas`} />}
    </div>
  );
}


const MAX_PORCIONES = 1000;


function TarjetaProducir({
  receta,
  insumos,
  lotes,
  hoy,
  onProducir,
  onIrInventario,
}: {
  receta: Receta;
  insumos: ReadonlyMap<Id, Insumo>;
  lotes: readonly Lote[];
  hoy: FechaISO;
  onProducir: (recetaId: Id, porciones: number) => Promise<void>;
  onIrInventario: () => void;
}) {
  const capacidad = useMemo(() => capacidadProduccion(receta, insumos, lotes, hoy), [receta, insumos, lotes, hoy]);
  const tope = Math.min(capacidad.porcionesMax, MAX_PORCIONES);
  const [porciones, setPorciones] = useState(() => Math.max(1, Math.min(receta.porciones, tope)));
  const [ocupado, setOcupado] = useState(false);

  
  useEffect(() => {
    if (tope >= 1 && porciones > tope) setPorciones(tope);
  }, [tope, porciones]);

  const limitante = capacidad.limitante ? insumos.get(capacidad.limitante) : undefined;

  if (tope < 1) {
    return (
      <Tarjeta className="border-amarillo-texto bg-amarillo-fondo">
        <TituloSeccion>Producir</TituloSeccion>
        <p className="mb-4 flex items-start gap-2 text-lg font-semibold text-amarillo-texto">
          <AlertTriangle className="mt-1 shrink-0" size={22} aria-hidden />
          {limitante
            ? `No alcanza para ninguna porción: falta ${limitante.nombre}.`
            : 'Agrega ingredientes con stock para poder producir.'}
        </p>
        <BotonPrincipal onClick={onIrInventario} variante="suave" icono={<Package size={24} aria-hidden />}>
          Ir a Inventario
        </BotonPrincipal>
      </Tarjeta>
    );
  }

  const enElLimite = Number.isFinite(capacidad.porcionesMax) && porciones >= capacidad.porcionesMax;
  const veces = porciones / receta.porciones;

  return (
    <Tarjeta>
      <TituloSeccion>Producir</TituloSeccion>
      <div className="flex flex-col gap-5">
        <SelectorNumerico
          etiqueta="Porciones que voy a preparar"
          valor={porciones}
          onCambio={setPorciones}
          min={1}
          max={tope}
          paso={1}
          unidad="porciones"
          ayuda={`Equivale a ${formatoNumero.format(veces)} ${veces === 1 ? 'vez' : 'veces'} la receta · tu stock alcanza para ${
            Number.isFinite(capacidad.porcionesMax) ? capacidad.porcionesMax : 'muchas'
          } porciones`}
        />

        {enElLimite && limitante && (
          <p role="status" className="flex items-start gap-2 rounded-2xl border-2 border-amarillo-texto bg-amarillo-fondo p-3 text-base font-semibold text-amarillo-texto">
            <AlertTriangle className="mt-0.5 shrink-0" size={22} aria-hidden />
            Llegaste al límite: tu {limitante.nombre.toLowerCase()} solo alcanza para {capacidad.porcionesMax} porciones. Compra más para producir más.
          </p>
        )}

        <ul className="flex flex-col gap-3" aria-label="Ingredientes que se van a usar">
          {capacidad.lineas.map((l) => {
            const insumo = insumos.get(l.insumoId)!;
            const ing = receta.ingredientes.find((i) => i.insumoId === l.insumoId);
            const neto = l.netoPorPorcion * porciones;
            const sale = l.brutoPorPorcion * porciones;
            const uso = l.disponible > 0 ? Math.min(1, sale / l.disponible) : 1;
            const esLimite = enElLimite && l.insumoId === capacidad.limitante;
            return (
              <li key={l.insumoId} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-base">
                  <span className={`min-w-0 font-semibold ${esLimite ? 'text-amarillo-texto' : 'text-cafe-900'}`}>{insumo.nombre}</span>
                  <span className="shrink-0 font-bold text-cafe-900 tabular-nums">{formatearEnMedida(neto, insumo.unidad, ing?.medida)}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-crema-200" aria-hidden>
                  <div className={`h-full rounded-full ${uso >= 0.999 ? 'bg-amarillo-texto' : 'bg-rosa-400'}`} style={{ width: `${uso * 100}%` }} />
                </div>
                <span className="text-sm text-cafe-500">
                  Tienes {formatearCantidad(l.disponible, insumo.unidad)}
                  {insumo.merma > 0 && ` · con merma salen ${formatearCantidad(sale, insumo.unidad)}`}
                </span>
              </li>
            );
          })}
        </ul>

        <BotonPrincipal
          deshabilitado={ocupado}
          onClick={async () => {
            if (ocupado) return;
            setOcupado(true);
            try {
              await onProducir(receta.id, porciones);
            } finally {
              setOcupado(false);
            }
          }}
          icono={<Flame size={24} aria-hidden />}
        >
          {ocupado ? 'Descontando…' : `Producir ${porciones} porciones y descontar`}
        </BotonPrincipal>
      </div>
    </Tarjeta>
  );
}

function BotonArchivar({ nombre, onConfirmar }: { nombre: string; onConfirmar: () => void }) {
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return;
    const t = window.setTimeout(() => setArmado(false), 4000);
    return () => window.clearTimeout(t);
  }, [armado]);
  return (
    <BotonPrincipal
      variante={armado ? 'peligro' : 'suave'}
      icono={<Archive size={24} aria-hidden />}
      onClick={() => {
        if (!armado) return setArmado(true);
        setArmado(false);
        onConfirmar();
      }}
    >
      {armado ? `Toca otra vez para retirar "${nombre}"` : 'Retirar esta receta'}
    </BotonPrincipal>
  );
}

function SelectorInsumo({ insumos, valor, onCambio }: { insumos: readonly Insumo[]; valor: Id; onCambio: (id: Id) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-cafe-700">
        Insumo
      </label>
      <select
        id={id}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        className="h-14 w-full appearance-none rounded-2xl border-2 border-crema-200 bg-crema-50 px-4 text-lg font-semibold text-cafe-900 focus:border-cafe-700 focus:outline-none"
      >
        {insumos.map((i) => (
          <option key={i.id} value={i.id}>
            {i.nombre}
          </option>
        ))}
      </select>
    </div>
  );
}

const cantidadInicial = (i: Insumo | undefined) => (i?.unidad === 'u' ? 1 : 100);

function AgregarIngrediente({
  insumos,
  onAgregar,
}: {
  insumos: readonly Insumo[];
  onAgregar: (insumoId: Id, cantidad: number, medida: CodigoMedida) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [insumoId, setInsumoId] = useState<Id>(insumos[0]?.id ?? '');
  const insumo = insumos.find((i) => i.id === insumoId) ?? insumos[0];
  const [cantidad, setCantidad] = useState(cantidadInicial(insumo));
  const [medida, setMedida] = useState<CodigoMedida>(insumo ? MEDIDA_BASE[insumo.unidad] : 'g');

  if (!abierto || !insumo) {
    return (
      <BotonPrincipal variante="suave" onClick={() => setAbierto(true)} icono={<Plus size={24} aria-hidden />}>
        Agregar ingrediente
      </BotonPrincipal>
    );
  }
  return (
    <div className="flex flex-col gap-5 rounded-2xl border-2 border-rosa-300 bg-rosa-100 p-4">
      <SelectorInsumo
        insumos={insumos}
        valor={insumo.id}
        onCambio={(id) => {
          const elegido = insumos.find((i) => i.id === id);
          setInsumoId(id);
          setCantidad(cantidadInicial(elegido));
          if (elegido) setMedida(MEDIDA_BASE[elegido.unidad]);
        }}
      />
      <SelectorCantidad
        etiqueta="Cantidad"
        base={insumo.unidad}
        cantidad={cantidad}
        medida={medida}
        maxBase={maxIngrediente(insumo)}
        onCambio={(c, m) => {
          setCantidad(c);
          setMedida(m);
        }}
      />
      <BotonPrincipal
        onClick={() => {
          onAgregar(insumo.id, cantidad, medida);
          setAbierto(false);
        }}
        icono={<CheckCircle2 size={24} aria-hidden />}
        deshabilitado={cantidad <= 0}
      >
        Agregar
      </BotonPrincipal>
      <BotonPrincipal variante="suave" onClick={() => setAbierto(false)}>
        Cancelar
      </BotonPrincipal>
    </div>
  );
}

interface Linea {
  readonly insumoId: Id;
  readonly cantidad: number;
  readonly medida: CodigoMedida;
}

function FormularioReceta({
  insumos,
  recetas,
  primera,
  onGuardar,
  onCancelar,
}: {
  insumos: readonly Insumo[];
  recetas: readonly Receta[];
  primera: boolean;
  onGuardar: (datos: DatosRecetaNueva) => void;
  onCancelar: (() => void) | undefined;
}) {
  const campo = useCampoNombre(recetas, 'de la receta');
  const [porciones, setPorciones] = useState(10);
  const porcionesRef = useRef(10);
  const [elaboracion, setElaboracion] = useState(30);
  const [horneado, setHorneado] = useState(30);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [error, setError] = useState<string | undefined>();
  const mapa = useMemo(() => new Map(insumos.map((i) => [i.id, i])), [insumos]);
  const disponibles = insumos.filter((i) => !lineas.some((l) => l.insumoId === i.id));

  const guardar = () => {
    if (campo.validar()) return;
    if (!lineas.some((l) => l.cantidad > 0)) return setError('Agrega al menos un ingrediente con su cantidad.');
    onGuardar({ nombre: campo.nombre, porciones, minutosElaboracion: elaboracion, minutosHorneado: horneado, ingredientes: lineas });
  };

  return (
    <Tarjeta className="border-rosa-300 bg-rosa-100">
      <TituloSeccion>{primera ? 'Crea tu primera receta' : 'Nueva receta'}</TituloSeccion>
      <div className="flex flex-col gap-6">
        <CampoTexto
          etiqueta="Nombre de la receta"
          valor={campo.nombre}
          onCambio={(v) => {
            campo.cambiar(v);
            setError(undefined);
          }}
          error={campo.error}
          ayuda="Solo letras y espacios"
          placeholder="Ej.: Torta tres leches"
          autoComplete="off"
          maxLength={60}
        />
        <SelectorNumerico
          etiqueta="Porciones que rinde"
          valor={porciones}
          onCambio={(v) => {
            
            const antes = porcionesRef.current;
            porcionesRef.current = v;
            setLineas((ls) => ls.map((l) => ({ ...l, cantidad: Math.round(((l.cantidad * v) / antes) * 10000) / 10000 })));
            setPorciones(v);
          }}
          min={1}
          max={200}
          paso={1}
          unidad="porciones"
          ayuda={lineas.length > 0 ? 'Los ingredientes se ajustan solos en la misma proporción' : undefined}
        />
        <SelectorNumerico etiqueta="Minutos de trabajo activo (preparar, armar y decorar)" ayuda="Se pagan como tu mano de obra" valor={elaboracion} onCambio={setElaboracion} min={0} max={600} paso={5} formato={(v) => `${v} min`} unidad="minutos" />
        <SelectorNumerico etiqueta="Minutos en el horno" ayuda="Solo suman luz y gas: mientras hornea puedes hacer otra cosa" valor={horneado} onCambio={setHorneado} min={0} max={600} paso={5} formato={(v) => `${v} min`} unidad="minutos" />

        <div className="flex flex-col gap-4 border-t-2 border-rosa-300 pt-5">
          <p className="text-lg font-bold text-cafe-900">Ingredientes ({lineas.length})</p>
          {lineas.map((l, indice) => {
            const insumo = mapa.get(l.insumoId);
            if (!insumo) return null;
            return (
              <div key={l.insumoId} className="rounded-2xl bg-crema-50 p-3">
                <SelectorCantidad
                  etiqueta={insumo.nombre}
                  base={insumo.unidad}
                  cantidad={l.cantidad}
                  medida={l.medida}
                  maxBase={maxIngrediente(insumo)}
                  onCambio={(c, m) => setLineas((ls) => ls.map((x, i) => (i === indice ? { ...x, cantidad: c, medida: m } : x)))}
                  accion={
                    <BotonIcono etiqueta={`Quitar ${insumo.nombre}`} peligro onClick={() => setLineas((ls) => ls.filter((_, i) => i !== indice))}>
                      <Trash2 size={22} aria-hidden />
                    </BotonIcono>
                  }
                />
              </div>
            );
          })}
          {disponibles.length > 0 && (
            <AgregarIngrediente
              key={lineas.length}
              insumos={disponibles}
              onAgregar={(insumoId, cantidad, medida) => {
                setLineas((ls) => [...ls, { insumoId, cantidad, medida }]);
                setError(undefined);
              }}
            />
          )}
        </div>

        {error && (
          <p role="alert" className="text-base font-semibold text-rojo-texto">
            {error}
          </p>
        )}
        <BotonPrincipal onClick={guardar} icono={<CheckCircle2 size={24} aria-hidden />}>
          Guardar receta
        </BotonPrincipal>
        {onCancelar && (
          <BotonPrincipal onClick={onCancelar} variante="suave">
            Cancelar
          </BotonPrincipal>
        )}
      </div>
    </Tarjeta>
  );
}
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Archive, BookPlus, CheckCircle2, Flame, Package, Plus, Trash2 } from 'lucide-react';
import { calcularCostoReceta, capacidadProduccion, dividirDestacadas, MEDIDA_BASE, reescalarReceta, resumenInsumo } from '../domain';
import type { CodigoMedida, ConfiguracionCostos, FechaISO, Id, Insumo, Lote, Receta } from '../domain';
import type { DatosRecetaNueva } from '../aplicacion/servicio';
import {
  BotonIcono,
  BotonPrincipal,
  BuscadorFlotante,
  CampoTexto,
  ChipSemaforo,
  FilaMonto,
  formatearCantidad,
  formatearEnMedida,
  formatoNumero,
  SelectorCantidad,
  SelectorNumerico,
  SelectorReceta,
  Tarjeta,
  TituloSeccion,
  useCampoNombre,
} from './comunes';

interface PropsRecetas {
  recetas: readonly Receta[];
  insumos: readonly Insumo[];
  lotes: readonly Lote[];
  config: ConfiguracionCostos;
  hoy: FechaISO;
  onActualizar: (recetaId: Id, cambio: (r: Receta) => Receta) => void;
  onCrear: (datos: DatosRecetaNueva) => Promise<Receta | null>;
  onArchivar: (recetaId: Id) => Promise<void>;
  onProducir: (recetaId: Id, porciones: number) => Promise<void>;
  onIrInventario: () => void;
}


const maxIngrediente = (i: Insumo) => (i.unidad === 'u' ? 120 : 10000);

export function PantallaRecetas({ recetas, insumos, lotes, config, hoy, onActualizar, onCrear, onArchivar, onProducir, onIrInventario }: PropsRecetas) {
  const [recetaId, setRecetaId] = useState<Id>(recetas[0]?.id ?? '');
  const [creando, setCreando] = useState(recetas.length === 0);
  const [busqueda, setBusqueda] = useState('');
  const mapaInsumos = useMemo(() => new Map(insumos.map((i) => [i.id, i])), [insumos]);
  const receta = recetas.find((r) => r.id === recetaId) ?? recetas[0];
  const { destacadas, otras } = dividirDestacadas(recetas);

  if (insumos.length === 0) {
    return (
      <Tarjeta>
        <TituloSeccion>Primero, tus insumos</TituloSeccion>
        <p className="mb-4 text-lg text-cafe-700">Para armar una receta necesitas registrar al menos un insumo en tu inventario.</p>
        <BotonPrincipal onClick={onIrInventario} icono={<Package size={24} aria-hidden />}>
          Ir a Inventario
        </BotonPrincipal>
      </Tarjeta>
    );
  }

  if (creando || !receta) {
    return (
      <FormularioReceta
        insumos={insumos}
        recetas={recetas}
        primera={recetas.length === 0}
        onCancelar={recetas.length > 0 ? () => setCreando(false) : undefined}
        onGuardar={async (datos) => {
          const nueva = await onCrear(datos);
          if (nueva) {
            setRecetaId(nueva.id);
            setCreando(false);
          }
        }}
      />
    );
  }

  const costo = calcularCostoReceta(receta, mapaInsumos, config);
  const cambiar = (cambio: (r: Receta) => Receta) => onActualizar(receta.id, cambio);
  const sinUsar = insumos.filter((i) => !receta.ingredientes.some((ing) => ing.insumoId === i.id));

  return (
    <div className="flex flex-col gap-4">
      <BotonPrincipal onClick={() => setCreando(true)} icono={<BookPlus size={24} aria-hidden />}>
        Crear receta nueva
      </BotonPrincipal>

      <Tarjeta>
        <TituloSeccion>Elige una receta</TituloSeccion>
        <SelectorReceta
          etiqueta="Receta"
          destacadas={destacadas}
          otras={otras}
          valor={receta.id}
          filtro={busqueda}
          onCambio={(id) => {
            setRecetaId(id);
            setBusqueda('');
          }}
        />
      </Tarjeta>

      <Tarjeta>
        <TituloSeccion>Tiempos y rendimiento</TituloSeccion>
        <div className="flex flex-col gap-6">
          <SelectorNumerico
            etiqueta="Minutos de trabajo activo (preparar, armar y decorar)"
            ayuda="Se pagan como tu mano de obra"
            valor={receta.minutosElaboracion}
            onCambio={(v) => cambiar((r) => ({ ...r, minutosElaboracion: v }))}
            min={0}
            max={600}
            paso={5}
            formato={(v) => `${v} min`}
            unidad="minutos"
          />
          <SelectorNumerico
            etiqueta="Minutos en el horno"
            ayuda="Solo suman luz y gas: mientras hornea puedes hacer otra cosa"
            valor={receta.minutosHorneado}
            onCambio={(v) => cambiar((r) => ({ ...r, minutosHorneado: v }))}
            min={0}
            max={600}
            paso={5}
            formato={(v) => `${v} min`}
            unidad="minutos"
          />
          <SelectorNumerico
            etiqueta="Porciones que rinde"
            ayuda="Al cambiarlas, los ingredientes suben o bajan solos en la misma proporción"
            valor={receta.porciones}
            onCambio={(v) => cambiar((r) => reescalarReceta(r, v))}
            min={1}
            max={200}
            paso={1}
            unidad="porciones"
          />
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloSeccion>Ingredientes</TituloSeccion>
        <div className="flex flex-col gap-6">
          {receta.ingredientes.map((ing, indice) => {
            const insumo = mapaInsumos.get(ing.insumoId);
            if (!insumo) return null;
            const estado = resumenInsumo(lotes, insumo.id, hoy).semaforo;
            return (
              <div key={ing.insumoId} className="flex flex-col gap-2">
                {estado === 'amarillo' && (
                  <span className="self-start">
                    <ChipSemaforo estado="amarillo" />
                  </span>
                )}
                <SelectorCantidad
                  etiqueta={insumo.nombre}
                  base={insumo.unidad}
                  cantidad={ing.cantidad}
                  medida={ing.medida}
                  maxBase={maxIngrediente(insumo)}
                  onCambio={(c, m) =>
                    cambiar((r) => ({
                      ...r,
                      ingredientes: r.ingredientes.map((x, i) => (i === indice ? { ...x, cantidad: c, medida: m } : x)),
                    }))
                  }
                  accion={
                    receta.ingredientes.length > 1 ? (
                      <BotonIcono
                        etiqueta={`Quitar ${insumo.nombre}`}
                        peligro
                        onClick={() => cambiar((r) => ({ ...r, ingredientes: r.ingredientes.filter((_, i) => i !== indice) }))}
                      >
                        <Trash2 size={22} aria-hidden />
                      </BotonIcono>
                    ) : undefined
                  }
                />
              </div>
            );
          })}
          {sinUsar.length > 0 && (
            <AgregarIngrediente
              insumos={sinUsar}
              onAgregar={(insumoId, cantidad, medida) =>
                cambiar((r) => ({ ...r, ingredientes: [...r.ingredientes, { insumoId, cantidad, medida }] }))
              }
            />
          )}
        </div>
      </Tarjeta>

      <Tarjeta className="border-rosa-300 bg-rosa-100">
        <TituloSeccion>Costo de esta receta</TituloSeccion>
        <FilaMonto etiqueta="Materia prima" valor={costo.mpd} />
        <FilaMonto etiqueta="Mi mano de obra" valor={costo.mod} />
        <FilaMonto etiqueta="Luz, agua y gas" valor={costo.cif} />
        <div className="my-2 border-t-2 border-rosa-300" />
        <FilaMonto etiqueta="Costo total" valor={costo.total} fuerte />
        <FilaMonto etiqueta="Costo por porción" valor={costo.unitario} fuerte />
        <p className="mt-2 text-sm text-cafe-700">Calculado con el precio de tu última compra de cada insumo.</p>
      </Tarjeta>

      <TarjetaProducir
        key={receta.id}
        receta={receta}
        insumos={mapaInsumos}
        lotes={lotes}
        hoy={hoy}
        onProducir={onProducir}
        onIrInventario={onIrInventario}
      />

      <BotonArchivar
        nombre={receta.nombre}
        onConfirmar={async () => {
          await onArchivar(receta.id);
          setRecetaId(recetas.find((r) => r.id !== receta.id)?.id ?? '');
        }}
      />

      {recetas.length > 1 && <BuscadorFlotante valor={busqueda} onCambio={setBusqueda} etiqueta={`Buscar entre ${recetas.length} recetas`} />}
    </div>
  );
}


const MAX_PORCIONES = 1000;


function TarjetaProducir({
  receta,
  insumos,
  lotes,
  hoy,
  onProducir,
  onIrInventario,
}: {
  receta: Receta;
  insumos: ReadonlyMap<Id, Insumo>;
  lotes: readonly Lote[];
  hoy: FechaISO;
  onProducir: (recetaId: Id, porciones: number) => Promise<void>;
  onIrInventario: () => void;
}) {
  const capacidad = useMemo(() => capacidadProduccion(receta, insumos, lotes, hoy), [receta, insumos, lotes, hoy]);
  const tope = Math.min(capacidad.porcionesMax, MAX_PORCIONES);
  const [porciones, setPorciones] = useState(() => Math.max(1, Math.min(receta.porciones, tope)));
  const [ocupado, setOcupado] = useState(false);

  
  useEffect(() => {
    if (tope >= 1 && porciones > tope) setPorciones(tope);
  }, [tope, porciones]);

  const limitante = capacidad.limitante ? insumos.get(capacidad.limitante) : undefined;

  if (tope < 1) {
    return (
      <Tarjeta className="border-amarillo-texto bg-amarillo-fondo">
        <TituloSeccion>Producir</TituloSeccion>
        <p className="mb-4 flex items-start gap-2 text-lg font-semibold text-amarillo-texto">
          <AlertTriangle className="mt-1 shrink-0" size={22} aria-hidden />
          {limitante
            ? `No alcanza para ninguna porción: falta ${limitante.nombre}.`
            : 'Agrega ingredientes con stock para poder producir.'}
        </p>
        <BotonPrincipal onClick={onIrInventario} variante="suave" icono={<Package size={24} aria-hidden />}>
          Ir a Inventario
        </BotonPrincipal>
      </Tarjeta>
    );
  }

  const enElLimite = Number.isFinite(capacidad.porcionesMax) && porciones >= capacidad.porcionesMax;
  const veces = porciones / receta.porciones;

  return (
    <Tarjeta>
      <TituloSeccion>Producir</TituloSeccion>
      <div className="flex flex-col gap-5">
        <SelectorNumerico
          etiqueta="Porciones que voy a preparar"
          valor={porciones}
          onCambio={setPorciones}
          min={1}
          max={tope}
          paso={1}
          unidad="porciones"
          ayuda={`Equivale a ${formatoNumero.format(veces)} ${veces === 1 ? 'vez' : 'veces'} la receta · tu stock alcanza para ${
            Number.isFinite(capacidad.porcionesMax) ? capacidad.porcionesMax : 'muchas'
          } porciones`}
        />

        {enElLimite && limitante && (
          <p role="status" className="flex items-start gap-2 rounded-2xl border-2 border-amarillo-texto bg-amarillo-fondo p-3 text-base font-semibold text-amarillo-texto">
            <AlertTriangle className="mt-0.5 shrink-0" size={22} aria-hidden />
            Llegaste al límite: tu {limitante.nombre.toLowerCase()} solo alcanza para {capacidad.porcionesMax} porciones. Compra más para producir más.
          </p>
        )}

        <ul className="flex flex-col gap-3" aria-label="Ingredientes que se van a usar">
          {capacidad.lineas.map((l) => {
            const insumo = insumos.get(l.insumoId)!;
            const ing = receta.ingredientes.find((i) => i.insumoId === l.insumoId);
            const neto = l.netoPorPorcion * porciones;
            const sale = l.brutoPorPorcion * porciones;
            const uso = l.disponible > 0 ? Math.min(1, sale / l.disponible) : 1;
            const esLimite = enElLimite && l.insumoId === capacidad.limitante;
            return (
              <li key={l.insumoId} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-base">
                  <span className={`min-w-0 font-semibold ${esLimite ? 'text-amarillo-texto' : 'text-cafe-900'}`}>{insumo.nombre}</span>
                  <span className="shrink-0 font-bold text-cafe-900 tabular-nums">{formatearEnMedida(neto, insumo.unidad, ing?.medida)}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-crema-200" aria-hidden>
                  <div className={`h-full rounded-full ${uso >= 0.999 ? 'bg-amarillo-texto' : 'bg-rosa-400'}`} style={{ width: `${uso * 100}%` }} />
                </div>
                <span className="text-sm text-cafe-500">
                  Tienes {formatearCantidad(l.disponible, insumo.unidad)}
                  {insumo.merma > 0 && ` · con merma salen ${formatearCantidad(sale, insumo.unidad)}`}
                </span>
              </li>
            );
          })}
        </ul>

        <BotonPrincipal
          deshabilitado={ocupado}
          onClick={async () => {
            if (ocupado) return;
            setOcupado(true);
            try {
              await onProducir(receta.id, porciones);
            } finally {
              setOcupado(false);
            }
          }}
          icono={<Flame size={24} aria-hidden />}
        >
          {ocupado ? 'Descontando…' : `Producir ${porciones} porciones y descontar`}
        </BotonPrincipal>
      </div>
    </Tarjeta>
  );
}

function BotonArchivar({ nombre, onConfirmar }: { nombre: string; onConfirmar: () => void }) {
  const [armado, setArmado] = useState(false);
  useEffect(() => {
    if (!armado) return;
    const t = window.setTimeout(() => setArmado(false), 4000);
    return () => window.clearTimeout(t);
  }, [armado]);
  return (
    <BotonPrincipal
      variante={armado ? 'peligro' : 'suave'}
      icono={<Archive size={24} aria-hidden />}
      onClick={() => {
        if (!armado) return setArmado(true);
        setArmado(false);
        onConfirmar();
      }}
    >
      {armado ? `Toca otra vez para retirar "${nombre}"` : 'Retirar esta receta'}
    </BotonPrincipal>
  );
}

function SelectorInsumo({ insumos, valor, onCambio }: { insumos: readonly Insumo[]; valor: Id; onCambio: (id: Id) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-cafe-700">
        Insumo
      </label>
      <select
        id={id}
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        className="h-14 w-full appearance-none rounded-2xl border-2 border-crema-200 bg-crema-50 px-4 text-lg font-semibold text-cafe-900 focus:border-cafe-700 focus:outline-none"
      >
        {insumos.map((i) => (
          <option key={i.id} value={i.id}>
            {i.nombre}
          </option>
        ))}
      </select>
    </div>
  );
}

const cantidadInicial = (i: Insumo | undefined) => (i?.unidad === 'u' ? 1 : 100);

function AgregarIngrediente({
  insumos,
  onAgregar,
}: {
  insumos: readonly Insumo[];
  onAgregar: (insumoId: Id, cantidad: number, medida: CodigoMedida) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [insumoId, setInsumoId] = useState<Id>(insumos[0]?.id ?? '');
  const insumo = insumos.find((i) => i.id === insumoId) ?? insumos[0];
  const [cantidad, setCantidad] = useState(cantidadInicial(insumo));
  const [medida, setMedida] = useState<CodigoMedida>(insumo ? MEDIDA_BASE[insumo.unidad] : 'g');

  if (!abierto || !insumo) {
    return (
      <BotonPrincipal variante="suave" onClick={() => setAbierto(true)} icono={<Plus size={24} aria-hidden />}>
        Agregar ingrediente
      </BotonPrincipal>
    );
  }
  return (
    <div className="flex flex-col gap-5 rounded-2xl border-2 border-rosa-300 bg-rosa-100 p-4">
      <SelectorInsumo
        insumos={insumos}
        valor={insumo.id}
        onCambio={(id) => {
          const elegido = insumos.find((i) => i.id === id);
          setInsumoId(id);
          setCantidad(cantidadInicial(elegido));
          if (elegido) setMedida(MEDIDA_BASE[elegido.unidad]);
        }}
      />
      <SelectorCantidad
        etiqueta="Cantidad"
        base={insumo.unidad}
        cantidad={cantidad}
        medida={medida}
        maxBase={maxIngrediente(insumo)}
        onCambio={(c, m) => {
          setCantidad(c);
          setMedida(m);
        }}
      />
      <BotonPrincipal
        onClick={() => {
          onAgregar(insumo.id, cantidad, medida);
          setAbierto(false);
        }}
        icono={<CheckCircle2 size={24} aria-hidden />}
        deshabilitado={cantidad <= 0}
      >
        Agregar
      </BotonPrincipal>
      <BotonPrincipal variante="suave" onClick={() => setAbierto(false)}>
        Cancelar
      </BotonPrincipal>
    </div>
  );
}

interface Linea {
  readonly insumoId: Id;
  readonly cantidad: number;
  readonly medida: CodigoMedida;
}

function FormularioReceta({
  insumos,
  recetas,
  primera,
  onGuardar,
  onCancelar,
}: {
  insumos: readonly Insumo[];
  recetas: readonly Receta[];
  primera: boolean;
  onGuardar: (datos: DatosRecetaNueva) => void;
  onCancelar: (() => void) | undefined;
}) {
  const campo = useCampoNombre(recetas, 'de la receta');
  const [porciones, setPorciones] = useState(10);
  const porcionesRef = useRef(10);
  const [elaboracion, setElaboracion] = useState(30);
  const [horneado, setHorneado] = useState(30);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [error, setError] = useState<string | undefined>();
  const mapa = useMemo(() => new Map(insumos.map((i) => [i.id, i])), [insumos]);
  const disponibles = insumos.filter((i) => !lineas.some((l) => l.insumoId === i.id));

  const guardar = () => {
    if (campo.validar()) return;
    if (!lineas.some((l) => l.cantidad > 0)) return setError('Agrega al menos un ingrediente con su cantidad.');
    onGuardar({ nombre: campo.nombre, porciones, minutosElaboracion: elaboracion, minutosHorneado: horneado, ingredientes: lineas });
  };

  return (
    <Tarjeta className="border-rosa-300 bg-rosa-100">
      <TituloSeccion>{primera ? 'Crea tu primera receta' : 'Nueva receta'}</TituloSeccion>
      <div className="flex flex-col gap-6">
        <CampoTexto
          etiqueta="Nombre de la receta"
          valor={campo.nombre}
          onCambio={(v) => {
            campo.cambiar(v);
            setError(undefined);
          }}
          error={campo.error}
          ayuda="Solo letras y espacios"
          placeholder="Ej.: Torta tres leches"
          autoComplete="off"
          maxLength={60}
        />
        <SelectorNumerico
          etiqueta="Porciones que rinde"
          valor={porciones}
          onCambio={(v) => {
            
            const antes = porcionesRef.current;
            porcionesRef.current = v;
            setLineas((ls) => ls.map((l) => ({ ...l, cantidad: Math.round(((l.cantidad * v) / antes) * 10000) / 10000 })));
            setPorciones(v);
          }}
          min={1}
          max={200}
          paso={1}
          unidad="porciones"
          ayuda={lineas.length > 0 ? 'Los ingredientes se ajustan solos en la misma proporción' : undefined}
        />
        <SelectorNumerico etiqueta="Minutos de trabajo activo (preparar, armar y decorar)" ayuda="Se pagan como tu mano de obra" valor={elaboracion} onCambio={setElaboracion} min={0} max={600} paso={5} formato={(v) => `${v} min`} unidad="minutos" />
        <SelectorNumerico etiqueta="Minutos en el horno" ayuda="Solo suman luz y gas: mientras hornea puedes hacer otra cosa" valor={horneado} onCambio={setHorneado} min={0} max={600} paso={5} formato={(v) => `${v} min`} unidad="minutos" />

        <div className="flex flex-col gap-4 border-t-2 border-rosa-300 pt-5">
          <p className="text-lg font-bold text-cafe-900">Ingredientes ({lineas.length})</p>
          {lineas.map((l, indice) => {
            const insumo = mapa.get(l.insumoId);
            if (!insumo) return null;
            return (
              <div key={l.insumoId} className="rounded-2xl bg-crema-50 p-3">
                <SelectorCantidad
                  etiqueta={insumo.nombre}
                  base={insumo.unidad}
                  cantidad={l.cantidad}
                  medida={l.medida}
                  maxBase={maxIngrediente(insumo)}
                  onCambio={(c, m) => setLineas((ls) => ls.map((x, i) => (i === indice ? { ...x, cantidad: c, medida: m } : x)))}
                  accion={
                    <BotonIcono etiqueta={`Quitar ${insumo.nombre}`} peligro onClick={() => setLineas((ls) => ls.filter((_, i) => i !== indice))}>
                      <Trash2 size={22} aria-hidden />
                    </BotonIcono>
                  }
                />
              </div>
            );
          })}
          {disponibles.length > 0 && (
            <AgregarIngrediente
              key={lineas.length}
              insumos={disponibles}
              onAgregar={(insumoId, cantidad, medida) => {
                setLineas((ls) => [...ls, { insumoId, cantidad, medida }]);
                setError(undefined);
              }}
            />
          )}
        </div>

        {error && (
          <p role="alert" className="text-base font-semibold text-rojo-texto">
            {error}
          </p>
        )}
        <BotonPrincipal onClick={guardar} icono={<CheckCircle2 size={24} aria-hidden />}>
          Guardar receta
        </BotonPrincipal>
        {onCancelar && (
          <BotonPrincipal onClick={onCancelar} variante="suave">
            Cancelar
          </BotonPrincipal>
        )}
      </div>
    </Tarjeta>
  );
}
