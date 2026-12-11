import { useCallback, useEffect, useState } from 'react'
import { Icon } from '@iconify/react'
import BarraLateral from '../../componentes/BarraLateral'
import Encabezado from '../../componentes/Encabezado'
import TablaDatos from '../../componentes/TablaDatos'
import { useToast } from '../../componentes/Toast'
import { listarEventosAuditoria, obtenerFiltrosAuditoria } from '../../servicios/auditoriaServicio'

const ESTILOS_ACCION = {
  CREAR: 'bg-[#CFF8EF] text-[#157069] border-[#148D82]/20',
  APROBAR: 'bg-[#CFF8EF] text-[#157069] border-[#148D82]/20',
  LOGIN: 'bg-[#CFF8EF] text-[#157069] border-[#148D82]/20',
  CREAR_USUARIO: 'bg-[#CFF8EF] text-[#157069] border-[#148D82]/20',
  ACTUALIZAR: 'bg-sky-100 text-sky-700 border-sky-500/20',
  MARCAR: 'bg-sky-100 text-sky-700 border-sky-500/20',
  JUSTIFICAR: 'bg-amber-100 text-amber-700 border-amber-500/20',
  AUDITAR: 'bg-sky-100 text-sky-700 border-sky-500/20',
  CAMBIAR_CONTRASENA: 'bg-amber-100 text-amber-700 border-amber-500/20',
  EXPORTAR: 'bg-slate-100 text-slate-700 border-slate-300',
  ELIMINAR: 'bg-red-100 text-red-600 border-red-500/20',
  RECHAZAR: 'bg-red-100 text-red-600 border-red-500/20',
  LOGIN_FALLIDO: 'bg-red-100 text-red-600 border-red-500/20',
}

function formatearJson(detalle) {
  if (!detalle) return '{}'
  try {
    return JSON.stringify(JSON.parse(detalle), null, 2)
  } catch {
    return detalle
  }
}

function formatearFechaHora(iso) {
  if (!iso) return '—'
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return iso
  return fecha.toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

// Bitácora de auditoría con filtros avanzados y detalle JSON expandible por fila
export default function Bitacora() {
  const { mostrarToast } = useToast()
  const [eventos, setEventos] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [accionesDisponibles, setAccionesDisponibles] = useState([])
  const [entidadesDisponibles, setEntidadesDisponibles] = useState([])
  const [pagina, setPagina] = useState(0)
  const [buscar, setBuscar] = useState('')
  const [fechaDesde, setFechaDesde] = useState('')
  const [fechaHasta, setFechaHasta] = useState('')
  const [filtroAccion, setFiltroAccion] = useState('')
  const [filtroEntidad, setFiltroEntidad] = useState('')
  const [orden, setOrden] = useState({ columna: 'fecha', direccion: 'desc' })
  const [cargando, setCargando] = useState(true)
  const [errorTabla, setErrorTabla] = useState('')
  const [expandidas, setExpandidas] = useState(() => new Set())

  const cargar = useCallback(async (pag = 0) => {
    setCargando(true)
    setErrorTabla('')
    try {
      const datos = await listarEventosAuditoria({
        fechaDesde: fechaDesde || undefined,
        fechaHasta: fechaHasta || undefined,
        accion: filtroAccion || undefined,
        entidad: filtroEntidad || undefined,
        buscar: buscar || undefined,
        pagina: pag,
        tamano: 15,
        ordenarPor: orden.columna,
        direccion: orden.direccion,
      })
      setEventos(datos)
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudo cargar la bitácora'
      setErrorTabla(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargando(false)
    }
  }, [fechaDesde, fechaHasta, filtroAccion, filtroEntidad, buscar, orden, mostrarToast])

  useEffect(() => {
    cargar(pagina)
  }, [cargar, pagina])

  useEffect(() => {
    obtenerFiltrosAuditoria()
      .then((datos) => {
        setAccionesDisponibles(datos.acciones || [])
        setEntidadesDisponibles(datos.entidades || [])
      })
      .catch(() => {})
  }, [])

  function alternarExpandida(id) {
    setExpandidas((previas) => {
      const siguiente = new Set(previas)
      if (siguiente.has(id)) siguiente.delete(id)
      else siguiente.add(id)
      return siguiente
    })
  }

  function limpiarFiltros() {
    setFechaDesde('')
    setFechaHasta('')
    setFiltroAccion('')
    setFiltroEntidad('')
    setPagina(0)
  }

  async function copiarJson(detalle) {
    try {
      await navigator.clipboard.writeText(formatearJson(detalle))
      mostrarToast('Detalle JSON copiado al portapapeles')
    } catch {
      mostrarToast('No se pudo copiar el detalle', 'error')
    }
  }

  const hayFiltros = Boolean(fechaDesde || fechaHasta || filtroAccion || filtroEntidad)

  const columnas = [
    {
      clave: 'fecha',
      titulo: 'Fecha y Hora',
      ordenable: true,
      ocultable: false,
      claseCelda: 'tabular-nums text-slate-700',
      renderizar: (e) => formatearFechaHora(e.fecha),
    },
    {
      clave: 'usuario',
      titulo: 'Usuario',
      ordenable: true,
      ocultable: false,
      renderizar: (e) => (
        <div>
          <p className="font-medium text-slate-900">{e.usuario}</p>
          <p className="text-xs text-slate-500">{e.rol}</p>
        </div>
      ),
    },
    {
      clave: 'accion',
      titulo: 'Acción',
      ordenable: true,
      alineacion: 'centro',
      renderizar: (e) => {
        const estilo = ESTILOS_ACCION[e.accion] || 'bg-slate-100 text-slate-600 border-slate-200'
        return (
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${estilo}`}>
            {e.accion}
          </span>
        )
      },
    },
    {
      clave: 'entidad',
      titulo: 'Entidad',
      ordenable: true,
      renderizar: (e) => (
        <span className="text-slate-700">
          {e.entidad}
          {e.idEntidad != null && (
            <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-xs tabular-nums text-slate-500">
              #{e.idEntidad}
            </span>
          )}
        </span>
      ),
    },
    {
      clave: 'ip',
      titulo: 'IP Origen',
      ordenable: true,
      claseCelda: 'tabular-nums text-slate-600',
      renderizar: (e) => e.ip || '—',
    },
  ]

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <BarraLateral />
      <div className="lg:pl-64">
        <Encabezado migas={['Bitácora de Auditoría']} />

        <main className="space-y-6 p-4 lg:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl">Bitácora de Auditoría</h1>
              <p className="mt-1 max-w-3xl text-sm text-slate-500">
                Registro cronológico de actividad, modificaciones de datos, accesos y operaciones críticas del sistema.
              </p>
            </div>
          </div>

          <TablaDatos
            titulo="Eventos Registrados"
            subtitulo="Trazabilidad automática de operaciones e inicios de sesión."
            cabeceraDerecha={(
              <button
                type="button"
                onClick={() => cargar(pagina)}
                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100"
                aria-label="Actualizar"
              >
                <Icon icon="material-symbols:refresh" className="text-xl" />
              </button>
            )}
            columnas={columnas}
            datos={eventos.content}
            pagina={pagina}
            totalPaginas={eventos.totalPages || 1}
            totalElementos={eventos.totalElements}
            tamanoPagina={15}
            cargando={cargando}
            error={errorTabla}
            onReintentar={() => cargar(pagina)}
            onPagina={setPagina}
            orden={orden}
            onOrden={(columna, direccion) => { setOrden({ columna, direccion }); setPagina(0) }}
            onBuscar={(texto) => { setBuscar(texto); setPagina(0) }}
            placeholderBuscar="Buscar por usuario, entidad, IP o detalle..."
            etiquetaTotal="eventos"
            estadoVacio={{
              icono: 'material-symbols:history',
              titulo: 'No hay eventos de auditoría',
              descripcion: 'Ajuste los filtros aplicados para consultar otros registros.',
            }}
            filtros={(
              <>
                <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500">
                  <span>Desde</span>
                  <input
                    type="date"
                    value={fechaDesde}
                    onChange={(e) => { setFechaDesde(e.target.value); setPagina(0) }}
                    aria-label="Fecha desde"
                    className="border-0 bg-transparent text-sm text-slate-700 outline-none"
                  />
                </label>
                <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500">
                  <span>Hasta</span>
                  <input
                    type="date"
                    value={fechaHasta}
                    onChange={(e) => { setFechaHasta(e.target.value); setPagina(0) }}
                    aria-label="Fecha hasta"
                    className="border-0 bg-transparent text-sm text-slate-700 outline-none"
                  />
                </label>
                <select
                  value={filtroAccion}
                  onChange={(e) => { setFiltroAccion(e.target.value); setPagina(0) }}
                  aria-label="Filtrar por acción"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                >
                  <option value="">Todas las acciones</option>
                  {accionesDisponibles.map((accion) => (
                    <option key={accion} value={accion}>{accion}</option>
                  ))}
                </select>
                <select
                  value={filtroEntidad}
                  onChange={(e) => { setFiltroEntidad(e.target.value); setPagina(0) }}
                  aria-label="Filtrar por entidad"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                >
                  <option value="">Todas las entidades</option>
                  {entidadesDisponibles.map((entidad) => (
                    <option key={entidad} value={entidad}>{entidad}</option>
                  ))}
                </select>
                {hayFiltros && (
                  <button
                    type="button"
                    onClick={limpiarFiltros}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    <Icon icon="material-symbols:filter-alt-off" className="text-sm" />
                    Limpiar
                  </button>
                )}
              </>
            )}
            acciones={(evento) => {
              const abierta = expandidas.has(evento.id)
              return (
                <button
                  type="button"
                  onClick={() => alternarExpandida(evento.id)}
                  aria-expanded={abierta}
                  className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium text-[#148D82] transition-colors hover:bg-[#F1FCF9]"
                >
                  <Icon icon={abierta ? 'material-symbols:expand-less' : 'material-symbols:data-object'} className="text-base" />
                  {abierta ? 'Ocultar JSON' : 'Ver JSON'}
                </button>
              )
            }}
            detalleExpandible={{
              estaExpandida: (evento) => expandidas.has(evento.id),
              renderizar: (evento) => (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Detalle del evento #{evento.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => copiarJson(evento.detalle)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                    >
                      <Icon icon="material-symbols:content-copy" className="text-sm" />
                      Copiar JSON
                    </button>
                  </div>
                  <pre className="max-h-72 overflow-x-auto rounded-xl border border-slate-200 bg-white p-3.5 text-xs leading-relaxed text-slate-700">
                    {formatearJson(evento.detalle)}
                  </pre>
                </div>
              ),
            }}
          />
        </main>
      </div>
    </div>
  )
}
