import { useEffect, useId, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, PackagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  CATEGORIAS,
  categoriaDe,
  diasRestantes,
  formatearBs,
  nombreCategoria,
  ordenarPorCategoria,
  resumenInsumo,
  semaforo,
  sumaPrecisa,
} from '../domain';
import type { CategoriaInsumo, CodigoMedida, FechaISO, Id, Insumo, Lote, UnidadBase } from '../domain';
import type { DatosCorreccionCompra, DatosEdicionInsumo, DatosInsumoNuevo } from '../aplicacion/servicio';
import {
  BotonIcono,
  BotonPrincipal,
  BuscadorFlotante,
  CampoFecha,
  CampoTexto,
  ChipSemaforo,
  formatearCantidad,
  formatearEnMedida,
  formatearFechaCorta,
  normalizarBusqueda,
  SelectorCantidad,
  SelectorNumerico,
  SelectorOpciones,
  Tarjeta,
  textoDiasRestantes,
  TituloSeccion,
  useCampoNombre,
} from './comunes';

interface PropsInventario {
  insumos: readonly Insumo[];
  lotes: readonly Lote[];
  hoy: FechaISO;
  mermaAcumulada: number;
  onRegistrarCompra: (insumoId: Id, presentaciones: number, precioPorPresentacion: number, fechaVencimiento: FechaISO) => void;
  onCrearInsumo: (datos: DatosInsumoNuevo) => Promise<boolean>;
  onEditarInsumo: (datos: DatosEdicionInsumo) => Promise<boolean>;
  onCorregirCompra: (datos: DatosCorreccionCompra) => Promise<boolean>;
  onAnularCompra: (loteId: Id) => void;
  onDarDeBaja: () => void;
}

type Filtro = CategoriaInsumo | 'todas';

export function PantallaInventario({
  insumos,
  lotes,
  hoy,
  mermaAcumulada,
  onRegistrarCompra,
  onCrearInsumo,
  onEditarInsumo,
  onCorregirCompra,
  onAnularCompra,
  onDarDeBaja,
}: PropsInventario) {
  const [abierto, setAbierto] = useState<Id | null>(null);
  const [comprando, setComprando] = useState<Id | null>(null);
  const [editandoInsumo, setEditandoInsumo] = useState<Id | null>(null);
  const [editandoLote, setEditandoLote] = useState<Id | null>(null);
  const [creando, setCreando] = useState(insumos.length === 0);
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState<Filtro>('todas');

  const resumenes = useMemo(
    () => ordenarPorCategoria(insumos).map((i) => ({ insumo: i, resumen: resumenInsumo(lotes, i.id, hoy) })),
    [insumos, lotes, hoy],
  );
  const conteo = useMemo(() => {
    const mapa = new Map<CategoriaInsumo, number>();
    for (const i of insumos) mapa.set(categoriaDe(i), (mapa.get(categoriaDe(i)) ?? 0) + 1);
    return mapa;
  }, [insumos]);
  const valorVencido = sumaPrecisa(resumenes.map((r) => r.resumen.valorVencido));
  const buscado = normalizarBusqueda(busqueda);
  const visibles = resumenes.filter(
    (r) => (categoria === 'todas' || categoriaDe(r.insumo) === categoria) && (!buscado || normalizarBusqueda(r.insumo.nombre).includes(buscado)),
  );

  const abrir = (id: Id | null) => {
    setAbierto(id);
    setComprando(null);
    setEditandoInsumo(null);
    setEditandoLote(null);
  };

  return (
    <div className="flex flex-col gap-4">
      {creando ? (
        <FormularioInsumo
          hoy={hoy}
          existentes={insumos}
          primero={insumos.length === 0}
          categoriaInicial={categoria === 'todas' ? 'otros' : categoria}
          onCancelar={insumos.length > 0 ? () => setCreando(false) : undefined}
          onGuardar={async (datos) => {
            if (await onCrearInsumo(datos)) setCreando(false);
          }}
        />
      ) : (
        <BotonPrincipal onClick={() => setCreando(true)} icono={<Plus size={24} aria-hidden />}>
          Agregar insumo nuevo
        </BotonPrincipal>
      )}

      {valorVencido > 0 && (
        <Tarjeta className="border-rojo-texto bg-rojo-fondo">
          <p className="mb-3 text-lg font-bold text-rojo-texto">
            Tienes {formatearBs(valorVencido)} en insumos vencidos. Retíralos de la despensa.
          </p>
          <BotonPrincipal onClick={onDarDeBaja} icono={<Trash2 size={24} aria-hidden />} variante="suave">
            Registrar como merma
          </BotonPrincipal>
        </Tarjeta>
      )}

      {mermaAcumulada > 0 && (
        <p className="px-1 text-base text-cafe-500">Merma acumulada por vencimientos: {formatearBs(mermaAcumulada)}</p>
      )}

      {insumos.length > 0 && (
        <div role="radiogroup" aria-label="Filtrar por categoría" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <ChipCategoria activo={categoria === 'todas'} onClick={() => setCategoria('todas')}>
            Todas ({insumos.length})
          </ChipCategoria>
          {CATEGORIAS.filter((c) => conteo.has(c.id)).map((c) => (
            <ChipCategoria key={c.id} activo={categoria === c.id} onClick={() => setCategoria(c.id)}>
              {c.nombre} ({conteo.get(c.id)})
            </ChipCategoria>
          ))}
        </div>
      )}

      {busqueda && (
        <p className="px-1 text-base font-semibold text-cafe-700">
          {visibles.length === 0 ? `No hay insumos con "${busqueda.trim()}".` : `Mostrando insumos con "${busqueda.trim()}"`}
        </p>
      )}

      {visibles.map(({ insumo, resumen }, indice) => {
        const expandido = abierto === insumo.id;
        const cat = categoriaDe(insumo);
        const nuevaSeccion = categoria === 'todas' && (indice === 0 || categoriaDe(visibles[indice - 1]!.insumo) !== cat);
        const lotesInsumo = lotes
          .filter((l) => l.insumoId === insumo.id && l.cantidadDisponible > 0)
          .sort((a, b) => diasRestantes(a.fechaVencimiento, hoy) - diasRestantes(b.fechaVencimiento, hoy));

        return (
          <div key={insumo.id} className="flex flex-col gap-2">
            {nuevaSeccion && <h2 className="mt-2 px-1 text-base font-extrabold tracking-wide text-cafe-500 uppercase">{nombreCategoria(cat)}</h2>}
            <Tarjeta>
              <button
                type="button"
                onClick={() => abrir(expandido ? null : insumo.id)}
                aria-expanded={expandido}
                className="boton-tactil flex min-h-14 w-full items-center gap-3 text-left"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-extrabold text-cafe-900">{insumo.nombre}</p>
                  <p className="text-lg text-cafe-700 tabular-nums">{formatearCantidad(resumen.disponible, insumo.unidad)} disponibles</p>
                  {resumen.proximoVencimiento && (
                    <p className="text-base text-cafe-500">Próximo lote {textoDiasRestantes(diasRestantes(resumen.proximoVencimiento, hoy))}</p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2">
                  {resumen.semaforo ? <ChipSemaforo estado={resumen.semaforo} /> : <span className="text-base font-bold text-cafe-500">Sin stock</span>}
                  {expandido ? <ChevronUp size={28} className="text-cafe-700" aria-hidden /> : <ChevronDown size={28} className="text-cafe-700" aria-hidden />}
                </div>
              </button>

              {expandido && (
                <div className="mt-4 flex flex-col gap-3 border-t-2 border-crema-200 pt-4">
                  {editandoInsumo === insumo.id ? (
                    <FormularioEditarInsumo
                      insumo={insumo}
                      existentes={insumos}
                      onCancelar={() => setEditandoInsumo(null)}
                      onGuardar={async (datos) => {
                        if (await onEditarInsumo(datos)) setEditandoInsumo(null);
                      }}
                    />
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-base text-cafe-500">
                        {nombreCategoria(cat)} · paquete de {formatearEnMedida(insumo.presentacion.cantidad, insumo.unidad, insumo.presentacion.medida)} a{' '}
                        {formatearBs(insumo.presentacion.precio)}
                      </p>
                      <BotonIcono etiqueta={`Editar ${insumo.nombre}`} onClick={() => setEditandoInsumo(insumo.id)}>
                        <Pencil size={22} aria-hidden />
                      </BotonIcono>
                    </div>
                  )}

                  {lotesInsumo.length === 0 && <p className="text-lg text-cafe-500">No hay compras con stock en la despensa.</p>}
                  {lotesInsumo.map((l, posicion) =>
                    editandoLote === l.id ? (
                      <FormularioCorreccion
                        key={l.id}
                        insumo={insumo}
                        lote={l}
                        hoy={hoy}
                        onCancelar={() => setEditandoLote(null)}
                        onGuardar={async (datos) => {
                          if (await onCorregirCompra(datos)) setEditandoLote(null);
                        }}
                      />
                    ) : (
                      <FilaLote
                        key={l.id}
                        insumo={insumo}
                        lote={l}
                        hoy={hoy}
                        primero={posicion === 0}
                        onEditar={() => {
                          setEditandoLote(l.id);
                          setComprando(null);
                        }}
                        onBorrar={() => onAnularCompra(l.id)}
                      />
                    ),
                  )}

                  {comprando === insumo.id ? (
                    <FormularioCompra
                      insumo={insumo}
                      hoy={hoy}
                      onCancelar={() => setComprando(null)}
                      onGuardar={(presentaciones, precio, fecha) => {
                        onRegistrarCompra(insumo.id, presentaciones, precio, fecha);
                        setComprando(null);
                      }}
                    />
                  ) : (
                    <BotonPrincipal
                      onClick={() => {
                        setComprando(insumo.id);
                        setEditandoLote(null);
                      }}
                      icono={<PackagePlus size={24} aria-hidden />}
                    >
                      Registrar compra
                    </BotonPrincipal>
                  )}
                </div>
              )}
            </Tarjeta>
          </div>
        );
      })}

      {!busqueda && categoria !== 'todas' && visibles.length === 0 && (
        <p className="px-1 text-lg text-cafe-500">No tienes insumos en esta categoría.</p>
      )}

      {insumos.length > 0 && <BuscadorFlotante valor={busqueda} onCambio={setBusqueda} etiqueta={`Buscar entre ${insumos.length} insumos`} />}
    </div>
  );
}

function ChipCategoria({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activo}
      onClick={onClick}
      className={`boton-tactil min-h-12 shrink-0 rounded-full border-2 px-4 text-base font-bold whitespace-nowrap ${
        activo ? 'border-cafe-700 bg-rosa-200 text-cafe-900' : 'border-crema-200 bg-crema-100 text-cafe-700'
      }`}
    >
      {children}
    </button>
  );
}

function FilaLote({
  insumo,
  lote,
  hoy,
  primero,
  onEditar,
  onBorrar,
}: {
  insumo: Insumo;
  lote: Lote;
  hoy: FechaISO;
  primero: boolean;
  onEditar: () => void;
  onBorrar: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  useEffect(() => {
    if (!confirmando) return;
    const t = window.setTimeout(() => setConfirmando(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmando]);

  const dias = diasRestantes(lote.fechaVencimiento, hoy);
  const usado = lote.cantidadInicial - lote.cantidadDisponible;
  const sinUsar = usado <= 1e-9;

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-crema-50 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-bold text-cafe-900 tabular-nums">{formatearCantidad(lote.cantidadDisponible, insumo.unidad)}</p>
          <p className="text-base text-cafe-700">
            {formatearFechaCorta(lote.fechaVencimiento)} · {textoDiasRestantes(dias)}
          </p>
          <p className="text-sm text-cafe-500">
            Compra del {formatearFechaCorta(lote.fechaIngreso)} · {formatearBs(lote.cantidadInicial * lote.costoUnitario)}
            {!sinUsar && ` · ya se usó ${formatearCantidad(usado, insumo.unidad)}`}
          </p>
          {primero && dias >= 0 && <p className="text-sm font-semibold text-cafe-500">Se usa primero</p>}
        </div>
        <ChipSemaforo estado={semaforo(lote.fechaVencimiento, hoy)} />
      </div>
      {confirmando ? (
        <div className="flex gap-2">
          <BotonPrincipal variante="suave" onClick={() => setConfirmando(false)}>
            No
          </BotonPrincipal>
          <BotonPrincipal
            variante="peligro"
            icono={<Trash2 size={22} aria-hidden />}
            onClick={() => {
              setConfirmando(false);
              onBorrar();
            }}
          >
            Sí, borrar
          </BotonPrincipal>
        </div>
      ) : (
        <div className="flex justify-end gap-2">
          <BotonIcono etiqueta="Editar esta compra" onClick={onEditar}>
            <Pencil size={22} aria-hidden />
          </BotonIcono>
          {sinUsar && (
            <BotonIcono etiqueta="Borrar esta compra" peligro onClick={() => setConfirmando(true)}>
              <Trash2 size={22} aria-hidden />
            </BotonIcono>
          )}
        </div>
      )}
    </div>
  );
}

function FormularioCompra({
  insumo,
  hoy,
  onGuardar,
  onCancelar,
}: {
  insumo: Insumo;
  hoy: FechaISO;
  onGuardar: (presentaciones: number, precioPorPresentacion: number, fechaVencimiento: FechaISO) => void;
  onCancelar: () => void;
}) {
  const [presentaciones, setPresentaciones] = useState(1);
  const [precio, setPrecio] = useState(insumo.presentacion.precio);
  const [fecha, setFecha] = useState('');
  const [error, setError] = useState<string | undefined>();

  return (
    <div className="flex flex-col gap-5 rounded-2xl border-2 border-rosa-300 bg-rosa-100 p-4">
      <SelectorNumerico
        etiqueta={`Paquetes de ${formatearEnMedida(insumo.presentacion.cantidad, insumo.unidad, insumo.presentacion.medida)}`}
        valor={presentaciones}
        onCambio={setPresentaciones}
        min={1}
        max={99}
        paso={1}
        unidad="paquetes"
      />
      <SelectorNumerico
        etiqueta="Precio pagado por paquete"
        valor={precio}
        onCambio={setPrecio}
        min={0}
        max={5000}
        paso={0.5}
        formato={formatearBs}
        unidad="Bs"
        ayuda={`Total de la compra: ${formatearBs(precio * presentaciones)}`}
      />
      <CampoFecha
        etiqueta="Fecha de vencimiento"
        valor={fecha}
        onCambio={(f) => {
          setFecha(f);
          setError(undefined);
        }}
        hoy={hoy}
        min={hoy}
        error={error}
      />
      <BotonPrincipal
        onClick={() => {
          const problema = problemaFecha(fecha, hoy);
          if (problema) return setError(problema);
          onGuardar(presentaciones, precio, fecha);
        }}
        icono={<CheckCircle2 size={24} aria-hidden />}
      >
        Guardar compra
      </BotonPrincipal>
      <BotonPrincipal onClick={onCancelar} variante="suave">
        Cancelar
      </BotonPrincipal>
    </div>
  );
}

function problemaFecha(
  fecha: string,
  desde: FechaISO,
  siEsAnterior = 'Esa fecha ya pasó: no se puede registrar un insumo vencido.',
): string | undefined {
  if (!fecha) return 'Elige la fecha de vencimiento que dice el paquete.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return 'Esa fecha no es válida.';
  if (diasRestantes(fecha, desde) < 0) return siEsAnterior;
  return undefined;
}

function FormularioCorreccion({
  insumo,
  lote,
  hoy,
  onGuardar,
  onCancelar,
}: {
  insumo: Insumo;
  lote: Lote;
  hoy: FechaISO;
  onGuardar: (datos: DatosCorreccionCompra) => void;
  onCancelar: () => void;
}) {
  const usado = lote.cantidadInicial - lote.cantidadDisponible;
  const [cantidad, setCantidad] = useState(lote.cantidadInicial);
  const [medida, setMedida] = useState<CodigoMedida | undefined>(insumo.presentacion.medida);
  const [total, setTotal] = useState(Math.round(lote.cantidadInicial * lote.costoUnitario * 100) / 100);
  const [fecha, setFecha] = useState(lote.fechaVencimiento);
  const [error, setError] = useState<string | undefined>();

  return (
    <div className="flex flex-col gap-5 rounded-2xl border-2 border-rosa-300 bg-rosa-100 p-4">
      <p className="text-lg font-bold text-cafe-900">Corregir compra del {formatearFechaCorta(lote.fechaIngreso)}</p>
      <SelectorCantidad
        etiqueta="Cantidad comprada"
        base={insumo.unidad}
        cantidad={cantidad}
        medida={medida}
        onCambio={(c, m) => {
          setCantidad(c);
          setMedida(m);
        }}
        minBase={Math.max(usado, insumo.unidad === 'u' ? 1 : 0.1)}
        maxBase={insumo.presentacion.cantidad * 200}
        ayuda={usado > 0 ? `Ya se usó ${formatearCantidad(usado, insumo.unidad)}: no puede ser menos` : undefined}
      />
      <SelectorNumerico etiqueta="Total pagado" valor={total} onCambio={setTotal} min={0} max={50000} paso={0.5} formato={formatearBs} unidad="Bs" />
      <CampoFecha
        etiqueta="Fecha de vencimiento"
        valor={fecha}
        onCambio={(f) => {
          setFecha(f);
          setError(undefined);
        }}
        hoy={hoy}
        min={lote.fechaIngreso}
        error={error}
      />
      <BotonPrincipal
        onClick={() => {
          const problema = problemaFecha(fecha, lote.fechaIngreso, 'No puede vencer antes de la fecha de compra.');
          if (problema) return setError(problema);
          onGuardar({ loteId: lote.id, cantidad, precioTotal: total, fechaVencimiento: fecha });
        }}
        icono={<CheckCircle2 size={24} aria-hidden />}
      >
        Guardar corrección
      </BotonPrincipal>
      <BotonPrincipal onClick={onCancelar} variante="suave">
        Cancelar
      </BotonPrincipal>
    </div>
  );
}

const TIPOS: readonly { id: UnidadBase; nombre: string }[] = [
  { id: 'g', nombre: 'Por peso' },
  { id: 'ml', nombre: 'Líquido' },
  { id: 'u', nombre: 'Por unidad' },
];

const PRESENTACION_SUGERIDA: Readonly<Record<UnidadBase, { cantidad: number; medida: CodigoMedida }>> = {
  g: { cantidad: 1000, medida: 'kg' },
  ml: { cantidad: 1000, medida: 'l' },
  u: { cantidad: 30, medida: 'u' },
};

export function SelectorCategoria({ valor, onCambio }: { valor: CategoriaInsumo; onCambio: (c: CategoriaInsumo) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-semibold text-cafe-700">
        Categoría
      </label>
      <select
        id={id}
        value={valor}
        onChange={(e) => onCambio(e.target.value as CategoriaInsumo)}
        className="h-14 w-full appearance-none rounded-2xl border-2 border-crema-200 bg-crema-50 px-4 text-lg font-semibold text-cafe-900 focus:border-cafe-700 focus:outline-none"
      >
        {CATEGORIAS.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </select>
    </div>
  );
}

function FormularioEditarInsumo({
  insumo,
  existentes,
  onGuardar,
  onCancelar,
}: {
  insumo: Insumo;
  existentes: readonly Insumo[];
  onGuardar: (datos: DatosEdicionInsumo) => void;
  onCancelar: () => void;
}) {
  const campo = useCampoNombre(existentes, 'del insumo', insumo.id, insumo.nombre);
  const [cat, setCat] = useState<CategoriaInsumo>(categoriaDe(insumo));
  const [merma, setMerma] = useState(Math.round(insumo.merma * 100));
  return (
    <div className="flex flex-col gap-5 rounded-2xl border-2 border-rosa-300 bg-rosa-100 p-4">
      <CampoTexto etiqueta="Nombre del insumo" valor={campo.nombre} onCambio={campo.cambiar} error={campo.error} autoComplete="off" maxLength={60} />
      <SelectorCategoria valor={cat} onCambio={setCat} />
      <SelectorNumerico etiqueta="Merma al usarlo" valor={merma} onCambio={setMerma} min={0} max={90} paso={1} formato={(v) => `${v} %`} unidad="%" />
      <BotonPrincipal
        onClick={() => {
          if (campo.validar()) return;
          onGuardar({ insumoId: insumo.id, nombre: campo.nombre, categoria: cat, merma: merma / 100 });
        }}
        icono={<CheckCircle2 size={24} aria-hidden />}
      >
        Guardar cambios
      </BotonPrincipal>
      <BotonPrincipal onClick={onCancelar} variante="suave">
        Cancelar
      </BotonPrincipal>
    </div>
  );
}

function FormularioInsumo({
  hoy,
  existentes,
  primero,
  categoriaInicial,
  onGuardar,
  onCancelar,
}: {
  hoy: FechaISO;
  existentes: readonly Insumo[];
  primero: boolean;
  categoriaInicial: CategoriaInsumo;
  onGuardar: (datos: DatosInsumoNuevo) => void;
  onCancelar: (() => void) | undefined;
}) {
  const campo = useCampoNombre(existentes, 'del insumo');
  const [categoria, setCategoria] = useState<CategoriaInsumo>(categoriaInicial);
  const [unidad, setUnidad] = useState<UnidadBase>('g');
  const [cantidad, setCantidad] = useState(PRESENTACION_SUGERIDA.g.cantidad);
  const [medida, setMedida] = useState<CodigoMedida>(PRESENTACION_SUGERIDA.g.medida);
  const [precio, setPrecio] = useState(10);
  const [merma, setMerma] = useState(0);
  const [presentaciones, setPresentaciones] = useState(1);
  const [fecha, setFecha] = useState('');
  const [errorFecha, setErrorFecha] = useState<string | undefined>();

  const guardar = () => {
    if (campo.validar()) return;
    const problema = presentaciones > 0 ? problemaFecha(fecha, hoy) : undefined;
    if (problema) return setErrorFecha(problema);
    onGuardar({
      nombre: campo.nombre,
      unidad,
      categoria,
      presentacionCantidad: cantidad,
      presentacionMedida: medida,
      precioPresentacion: precio,
      merma: merma / 100,
      presentaciones,
      fechaVencimiento: presentaciones > 0 ? fecha : null,
      hoy,
    });
  };

  return (
    <Tarjeta className="border-rosa-300 bg-rosa-100">
      <TituloSeccion>{primero ? 'Registra tu primer insumo' : 'Nuevo insumo'}</TituloSeccion>
      {primero && (
        <p className="mb-4 text-lg text-cafe-700">
          Empieza por lo que más usas: harina, azúcar, huevos… Anota cómo lo compras y cuánto pagaste.
        </p>
      )}
      <div className="flex flex-col gap-6">
        <CampoTexto
          etiqueta="Nombre del insumo"
          valor={campo.nombre}
          onCambio={campo.cambiar}
          error={campo.error}
          ayuda="Solo letras y espacios"
          placeholder="Ej.: Harina de trigo"
          autoComplete="off"
          enterKeyHint="next"
          maxLength={60}
        />
        <SelectorCategoria valor={categoria} onCambio={setCategoria} />
        <div className="flex flex-col gap-2">
          <span className="text-base font-semibold text-cafe-700">¿Cómo se mide?</span>
          <SelectorOpciones
            etiqueta="Tipo de medida"
            horizontal
            opciones={TIPOS}
            valor={unidad}
            onCambio={(u) => {
              setUnidad(u);
              setCantidad(PRESENTACION_SUGERIDA[u].cantidad);
              setMedida(PRESENTACION_SUGERIDA[u].medida);
            }}
          />
        </div>
        <SelectorCantidad
          etiqueta="Contenido de cada paquete"
          base={unidad}
          cantidad={cantidad}
          medida={medida}
          onCambio={(c, m) => {
            setCantidad(c);
            setMedida(m);
          }}
          minBase={1}
          maxBase={50000}
          ayuda="Ej.: bolsa de 1 kg, 1 libra, maple de 30 huevos, 2 docenas"
        />
        <SelectorNumerico etiqueta="Precio de cada paquete" valor={precio} onCambio={setPrecio} min={0} max={5000} paso={0.5} formato={formatearBs} unidad="Bs" />
        <SelectorNumerico
          etiqueta="Merma al usarlo (cáscara, lo que se pega)"
          valor={merma}
          onCambio={setMerma}
          min={0}
          max={90}
          paso={1}
          formato={(v) => `${v} %`}
          unidad="%"
          ayuda="Si no se pierde nada, déjalo en 0 %"
        />
        <div className="border-t-2 border-rosa-300 pt-5">
          <p className="mb-4 text-lg font-bold text-cafe-900">¿Cuánto tienes ahora en la despensa?</p>
          <div className="flex flex-col gap-6">
            <SelectorNumerico
              etiqueta="Paquetes que tienes"
              valor={presentaciones}
              onCambio={setPresentaciones}
              min={0}
              max={99}
              paso={1}
              unidad="paquetes"
              ayuda={
                presentaciones === 0
                  ? 'Se registra sin stock; podrás anotar la compra después.'
                  : `Entran ${formatearCantidad(cantidad * presentaciones, unidad)} al inventario`
              }
            />
            {presentaciones > 0 && (
              <CampoFecha
                etiqueta="Fecha de vencimiento"
                valor={fecha}
                onCambio={(f) => {
                  setFecha(f);
                  setErrorFecha(undefined);
                }}
                hoy={hoy}
                min={hoy}
                error={errorFecha}
              />
            )}
          </div>
        </div>
        <BotonPrincipal onClick={guardar} icono={<CheckCircle2 size={24} aria-hidden />}>
          Guardar insumo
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

