import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '@iconify/react'
import BarraLateral from '../../componentes/BarraLateral'
import BarraLateralEmpleado from '../../componentes/BarraLateralEmpleado'
import Encabezado from '../../componentes/Encabezado'
import TablaDatos from '../../componentes/TablaDatos'
import { useToast } from '../../componentes/Toast'
import { useAutenticacion } from '../../contexto/AutenticacionContexto'
import {
  listarNotificaciones,
  marcarNotificacionLeida,
  marcarTodasNotificacionesLeidas,
} from '../../servicios/notificacionServicio'

const TIPOS_NOTIFICACION = [
  { valor: 'SOLICITUD', texto: 'Solicitud' },
  { valor: 'APROBACION', texto: 'Aprobación' },
  { valor: 'ASISTENCIA', texto: 'Asistencia' },
  { valor: 'SISTEMA', texto: 'Sistema' },
  { valor: 'USUARIO', texto: 'Usuario' },
]

const ESTILOS_TIPO = {
  SOLICITUD: 'bg-sky-100 text-sky-700 border-sky-500/20',
  APROBACION: 'bg-[#CFF8EF] text-[#157069] border-[#148D82]/20',
  ASISTENCIA: 'bg-amber-100 text-amber-700 border-amber-500/20',
  SISTEMA: 'bg-slate-100 text-slate-700 border-slate-300',
  USUARIO: 'bg-indigo-100 text-indigo-700 border-indigo-500/20',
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
  })
}

// Historial completo de notificaciones del usuario autenticado
export default function Notificaciones() {
  const { sesion } = useAutenticacion()
  const { mostrarToast } = useToast()
  const navegar = useNavigate()
  const [datos, setDatos] = useState({ content: [], totalElements: 0, totalPages: 0, noLeidas: 0 })
  const [pagina, setPagina] = useState(0)
  const [buscar, setBuscar] = useState('')
  const [soloNoLeidas, setSoloNoLeidas] = useState(false)
  const [filtroTipo, setFiltroTipo] = useState('')
  const [orden, setOrden] = useState({ columna: 'fecha', direccion: 'desc' })
  const [cargando, setCargando] = useState(true)
  const [errorTabla, setErrorTabla] = useState('')
  const [marcandoTodas, setMarcandoTodas] = useState(false)

  const cargar = useCallback(async (pag = 0) => {
    setCargando(true)
    setErrorTabla('')
    try {
      const respuesta = await listarNotificaciones({
        soloNoLeidas,
        tipo: filtroTipo || undefined,
        buscar: buscar || undefined,
        pagina: pag,
        tamano: 10,
        ordenarPor: orden.columna,
        direccion: orden.direccion,
      })
      setDatos(respuesta)
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudieron cargar las notificaciones'
      setErrorTabla(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargando(false)
    }
  }, [soloNoLeidas, filtroTipo, buscar, orden, mostrarToast])

  useEffect(() => {
    cargar(pagina)
  }, [cargar, pagina])

  async function manejarMarcarLeida(notificacion) {
    try {
      await marcarNotificacionLeida(notificacion.id)
      await cargar(pagina)
      window.dispatchEvent(new CustomEvent('gescolab-notificaciones-actualizadas'))
    } catch (error) {
      mostrarToast(error.response?.data?.mensaje || 'No se pudo marcar como leída', 'error')
    }
  }

  async function manejarAbrir(notificacion) {
    if (!notificacion.leida) {
      await manejarMarcarLeida(notificacion)
    }
    if (notificacion.rutaDestino) {
      navegar(notificacion.rutaDestino)
    }
  }

  async function manejarMarcarTodas() {
    setMarcandoTodas(true)
    try {
      await marcarTodasNotificacionesLeidas()
      await cargar(pagina)
      window.dispatchEvent(new CustomEvent('gescolab-notificaciones-actualizadas'))
      mostrarToast('Todas las notificaciones marcadas como leídas')
    } catch (error) {
      mostrarToast(error.response?.data?.mensaje || 'No se pudieron actualizar las notificaciones', 'error')
    } finally {
      setMarcandoTodas(false)
    }
  }

  async function copiarContrasena(notificacion) {
    try {
      await navigator.clipboard.writeText(notificacion.contrasenaTemporal)
      mostrarToast('Contraseña copiada al portapapeles')
    } catch {
      mostrarToast('No se pudo copiar la contraseña', 'error')
    }
  }

  const esEmpleado = sesion?.rol === 'ROLE_EMPLEADO'

  const columnas = [
    {
      clave: 'leida',
      titulo: 'Estado',
      ordenable: true,
      renderizar: (n) => (
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
          n.leida
            ? 'border-slate-200 bg-slate-100 text-slate-500'
            : 'border-[#148D82]/20 bg-[#CFF8EF] text-[#157069]'
        }`}>
          {!n.leida && <span className="h-1.5 w-1.5 rounded-full bg-[#148D82]" />}
          {n.leida ? 'Leída' : 'Nueva'}
        </span>
      ),
    },
    {
      clave: 'tipo',
      titulo: 'Tipo',
      ordenable: true,
      renderizar: (n) => (
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${
          ESTILOS_TIPO[n.tipo] || 'border-slate-200 bg-slate-100 text-slate-600'
        }`}>
          {TIPOS_NOTIFICACION.find((t) => t.valor === n.tipo)?.texto
            || (n.tipo === 'PLANILLA' ? 'Registro histórico' : n.tipo)}
        </span>
      ),
    },
    {
      clave: 'titulo',
      titulo: 'Detalle',
      ordenable: true,
      ocultable: false,
      renderizar: (n) => (
        <div>
          <p className={n.leida ? 'font-medium text-slate-800' : 'font-semibold text-slate-900'}>{n.titulo}</p>
          <p className="mt-0.5 text-xs text-slate-500">{n.mensaje}</p>
          {n.contrasenaTemporal && (
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#157069]">
              <Icon icon="material-symbols:key" className="text-sm" />
              Contraseña temporal disponible para copiar
            </p>
          )}
        </div>
      ),
    },
    {
      clave: 'fecha',
      titulo: 'Fecha',
      ordenable: true,
      claseCelda: 'tabular-nums text-slate-600',
      renderizar: (n) => formatearFechaHora(n.fecha),
    },
  ]

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {esEmpleado ? <BarraLateralEmpleado /> : <BarraLateral />}
      <div className="lg:pl-64">
        <Encabezado migas={['Notificaciones']} />

        <main className={`space-y-6 p-4 lg:p-8 ${esEmpleado ? 'pt-20 lg:pt-8' : ''}`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl">Notificaciones</h1>
                <span className="rounded-full bg-[#CFF8EF] px-3 py-1 text-xs font-medium text-[#157069] tabular-nums">
                  {datos.noLeidas || 0} sin leer
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                Avisos en tiempo real sobre solicitudes, asistencia, aprobaciones y eventos del sistema.
              </p>
            </div>
            <button
              type="button"
              disabled={marcandoTodas || !datos.noLeidas}
              onClick={manejarMarcarTodas}
              className="inline-flex items-center gap-2 rounded-lg bg-[#148D82] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#157069] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon icon="material-symbols:done-all" className="text-lg" />
              {marcandoTodas ? 'Actualizando...' : 'Marcar todas como leídas'}
            </button>
          </div>

          <TablaDatos
            columnas={columnas}
            datos={datos.content}
            pagina={pagina}
            totalPaginas={datos.totalPages || 1}
            totalElementos={datos.totalElements}
            tamanoPagina={10}
            cargando={cargando}
            error={errorTabla}
            onReintentar={() => cargar(pagina)}
            onPagina={setPagina}
            orden={orden}
            onOrden={(columna, direccion) => { setOrden({ columna, direccion }); setPagina(0) }}
            onBuscar={(texto) => { setBuscar(texto); setPagina(0) }}
            placeholderBuscar="Buscar por título o mensaje..."
            etiquetaTotal="notificaciones"
            claseFila={(n) => (n.leida ? 'hover:bg-[#F8FAFC]' : 'bg-[#F1FCF9]/50 hover:bg-[#F1FCF9]')}
            estadoVacio={{
              icono: 'material-symbols:notifications-none',
              titulo: 'Sin notificaciones',
              descripcion: 'No hay avisos que coincidan con los filtros seleccionados.',
            }}
            filtros={(
              <>
                <select
                  value={soloNoLeidas ? 'NO_LEIDAS' : 'TODAS'}
                  onChange={(e) => { setSoloNoLeidas(e.target.value === 'NO_LEIDAS'); setPagina(0) }}
                  aria-label="Filtrar por estado de lectura"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                >
                  <option value="TODAS">Todas</option>
                  <option value="NO_LEIDAS">Solo no leídas</option>
                </select>
                <select
                  value={filtroTipo}
                  onChange={(e) => { setFiltroTipo(e.target.value); setPagina(0) }}
                  aria-label="Filtrar por tipo"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                >
                  <option value="">Todos los tipos</option>
                  {TIPOS_NOTIFICACION.map((t) => (
                    <option key={t.valor} value={t.valor}>{t.texto}</option>
                  ))}
                </select>
              </>
            )}
            acciones={(n) => (
              <div className="flex items-center justify-end gap-1">
                {n.contrasenaTemporal && (
                  <button
                    type="button"
                    title="Copiar contraseña temporal"
                    onClick={() => copiarContrasena(n)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#148D82] transition-colors hover:bg-[#F1FCF9]"
                  >
                    <Icon icon="material-symbols:content-copy" className="text-base" />
                    Copiar
                  </button>
                )}
                {!n.leida && (
                  <button
                    type="button"
                    title="Marcar como leída"
                    onClick={() => manejarMarcarLeida(n)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#148D82] transition-colors hover:bg-[#F1FCF9]"
                  >
                    <Icon icon="material-symbols:check" className="text-base" />
                    Leída
                  </button>
                )}
                {n.rutaDestino && (
                  <button
                    type="button"
                    title="Ir al módulo"
                    onClick={() => manejarAbrir(n)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100"
                  >
                    <Icon icon="material-symbols:open-in-new" className="text-base" />
                    Ir
                  </button>
                )}
              </div>
            )}
          />
        </main>
      </div>
    </div>
  )
}
