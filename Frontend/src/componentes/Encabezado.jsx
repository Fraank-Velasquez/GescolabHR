import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '@iconify/react'
import { useAutenticacion } from '../contexto/AutenticacionContexto'
import { useToast } from './Toast'
import {
  listarNotificaciones,
  marcarNotificacionLeida,
  marcarTodasNotificacionesLeidas,
} from '../servicios/notificacionServicio'

const ICONOS_TIPO = {
  SOLICITUD: 'material-symbols:event-note',
  APROBACION: 'material-symbols:task-alt',
  ASISTENCIA: 'material-symbols:schedule',
  SISTEMA: 'material-symbols:settings',
  USUARIO: 'material-symbols:person-add',
}

function formatearTiempo(iso) {
  if (!iso) return ''
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return ''
  const minutos = Math.floor((Date.now() - fecha.getTime()) / 60000)
  if (minutos < 1) return 'Ahora'
  if (minutos < 60) return `Hace ${minutos} min`
  const horas = Math.floor(minutos / 60)
  if (horas < 24) return `Hace ${horas} h`
  return fecha.toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })
}

// Encabezado superior con migas de navegación y campana de notificaciones en tiempo real
export default function Encabezado({ migas = [] }) {
  const { sesion, salir } = useAutenticacion()
  const { mostrarToast } = useToast()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const [abierto, setAbierto] = useState(false)
  const [configAbierto, setConfigAbierto] = useState(false)
  const [lista, setLista] = useState([])
  const [noLeidas, setNoLeidas] = useState(0)
  const [cargando, setCargando] = useState(false)
  const contenedorRef = useRef(null)
  const tokenSesion = sesion?.token
  const cambioPendiente = Boolean(sesion?.debeCambiarContrasena)

  const cargarNotificaciones = useCallback(async () => {
    if (!tokenSesion || cambioPendiente) return
    try {
      const datos = await listarNotificaciones({ pagina: 0, tamano: 6 })
      setLista(datos.content || [])
      setNoLeidas(datos.noLeidas || 0)
    } catch {
      // Silencioso en polling para no interrumpir la navegación
    }
  }, [tokenSesion, cambioPendiente])

  useEffect(() => {
    cargarNotificaciones()
  }, [cargarNotificaciones, ubicacion.pathname])

  useEffect(() => {
    if (!tokenSesion || cambioPendiente) return undefined
    const intervalo = window.setInterval(cargarNotificaciones, 60000)
    const alEnfocar = () => cargarNotificaciones()
    const alActualizar = () => cargarNotificaciones()

    window.addEventListener('focus', alEnfocar)
    window.addEventListener('gescolab-notificaciones-actualizadas', alActualizar)
    return () => {
      window.clearInterval(intervalo)
      window.removeEventListener('focus', alEnfocar)
      window.removeEventListener('gescolab-notificaciones-actualizadas', alActualizar)
    }
  }, [cargarNotificaciones, tokenSesion, cambioPendiente])

  useEffect(() => {
    if (!abierto && !configAbierto) return undefined
    function alClicFuera(evento) {
      if (contenedorRef.current && !contenedorRef.current.contains(evento.target)) {
        setAbierto(false)
        setConfigAbierto(false)
      }
    }
    document.addEventListener('mousedown', alClicFuera)
    return () => document.removeEventListener('mousedown', alClicFuera)
  }, [abierto, configAbierto])

  async function manejarClicNotificacion(notificacion) {
    setAbierto(false)
    if (!notificacion.leida) {
      try {
        await marcarNotificacionLeida(notificacion.id)
        setLista((actual) => actual.map((item) => (
          item.id === notificacion.id ? { ...item, leida: true } : item
        )))
        setNoLeidas((actual) => Math.max(0, actual - 1))
        window.dispatchEvent(new CustomEvent('gescolab-notificaciones-actualizadas'))
      } catch {
        // Permite navegar aunque falle el marcado
      }
    }
    navegar(notificacion.rutaDestino || '/notificaciones')
  }

  async function manejarMarcarTodas() {
    setCargando(true)
    try {
      await marcarTodasNotificacionesLeidas()
      setLista((actual) => actual.map((item) => ({ ...item, leida: true })))
      setNoLeidas(0)
      window.dispatchEvent(new CustomEvent('gescolab-notificaciones-actualizadas'))
    } finally {
      setCargando(false)
    }
  }

  async function copiarContrasena(notificacion, evento) {
    evento.stopPropagation()
    try {
      await navigator.clipboard.writeText(notificacion.contrasenaTemporal)
      mostrarToast('Contraseña copiada al portapapeles')
    } catch {
      mostrarToast('No se pudo copiar la contraseña', 'error')
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-8">
      <nav className="flex items-center gap-2 text-sm text-slate-500">
        <span>Inicio</span>
        {migas.map((miga) => {
          const texto = typeof miga === 'string' ? miga : miga?.texto
          const ruta = typeof miga === 'string' ? null : miga?.ruta
          return (
            <span key={texto} className="flex items-center gap-2">
              <span className="text-slate-300">/</span>
              {ruta ? (
                <NavLink to={ruta} className="font-medium text-slate-700 hover:text-[#148D82]">{texto}</NavLink>
              ) : (
                <span className="font-medium text-slate-700">{texto}</span>
              )}
            </span>
          )
        })}
      </nav>

      {sesion?.token && (
        <div className="relative ml-auto flex h-full items-center gap-2" ref={contenedorRef}>
          <button
            type="button"
            onClick={() => {
              const siguiente = !abierto
              setAbierto(siguiente)
              setConfigAbierto(false)
              if (siguiente) cargarNotificaciones()
            }}
            aria-label="Abrir notificaciones"
            aria-expanded={abierto}
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#148D82]"
          >
            <Icon icon="material-symbols:notifications-outline" className="text-xl" />
            {noLeidas > 0 && (
              <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1 py-0.5 text-[10px] font-bold leading-none text-white tabular-nums">
                {noLeidas > 99 ? '99+' : noLeidas}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setConfigAbierto(!configAbierto)
              setAbierto(false)
            }}
            aria-label="Abrir configuración"
            aria-expanded={configAbierto}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-[#148D82]"
          >
            <Icon icon="material-symbols:settings-outline" className="text-xl" />
          </button>

          <button
            type="button"
            onClick={() => {
              setConfigAbierto(false)
              setAbierto(false)
              salir()
              navegar('/login')
            }}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-red-600"
          >
            <Icon icon="material-symbols:logout" className="text-xl" />
          </button>

          {configAbierto && (
            <div className="absolute right-0 top-full z-50 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setConfigAbierto(false)
                  navegar('/cambiar-contrasena')
                }}
                className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-[#F8FAFC] hover:text-[#148D82]"
              >
                <Icon icon="material-symbols:lock-reset-outline" className="text-lg" />
                Cambiar contraseña
              </button>
            </div>
          )}

          {abierto && (
            <div className="absolute right-0 top-full z-50 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">Notificaciones</h2>
                  {noLeidas > 0 && (
                    <span className="rounded-full bg-[#CFF8EF] px-2 py-0.5 text-xs font-semibold text-[#157069] tabular-nums">
                      {noLeidas} nuevas
                    </span>
                  )}
                </div>
                {noLeidas > 0 && (
                  <button
                    type="button"
                    disabled={cargando}
                    onClick={manejarMarcarTodas}
                    className="text-xs font-medium text-[#148D82] hover:text-[#157069] disabled:opacity-50"
                  >
                    Marcar todas
                  </button>
                )}
              </div>

              <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
                {lista.length === 0 ? (
                  <div className="px-4 py-10 text-center">
                    <Icon icon="material-symbols:notifications-off-outline" className="mx-auto text-3xl text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">No tiene notificaciones recientes</p>
                  </div>
                ) : (
                  lista.map((n) => (
                    <div
                      key={n.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => manejarClicNotificacion(n)}
                      onKeyDown={(evento) => {
                        if (evento.key === 'Enter' || evento.key === ' ') {
                          evento.preventDefault()
                          manejarClicNotificacion(n)
                        }
                      }}
                      className={`flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFC] ${
                        n.leida ? 'bg-white' : 'bg-[#F1FCF9]/60'
                      }`}
                    >
                      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        n.leida ? 'bg-slate-100 text-slate-500' : 'bg-[#CFF8EF] text-[#157069]'
                      }`}>
                        <Icon icon={ICONOS_TIPO[n.tipo] || 'material-symbols:info'} className="text-lg" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`truncate text-xs ${n.leida ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'}`}>
                            {n.titulo}
                          </p>
                          <span className="shrink-0 text-[11px] text-slate-400">{formatearTiempo(n.fecha)}</span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{n.mensaje}</p>
                        {n.contrasenaTemporal && (
                          <button
                            type="button"
                            onClick={(evento) => copiarContrasena(n, evento)}
                            className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-[#148D82]/30 bg-[#CFF8EF] px-2 py-0.5 text-[11px] font-semibold text-[#157069] transition-colors hover:bg-[#CFF8EF]/70"
                          >
                            <Icon icon="material-symbols:content-copy" className="text-sm" />
                            Copiar contraseña
                          </button>
                        )}
                      </div>
                      {!n.leida && (
                        <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[#148D82]" />
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="border-t border-slate-200 bg-[#F8FAFC] px-4 py-2.5 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setAbierto(false)
                    navegar('/notificaciones')
                  }}
                  className="text-xs font-semibold text-[#148D82] hover:text-[#157069]"
                >
                  Ver historial completo
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </header>
  )
}
