import { useCallback, useEffect, useState } from 'react'
import { Icon } from '@iconify/react'
import BarraLateral from '../../componentes/BarraLateral'
import ChipEstado from '../../componentes/ChipEstado'
import Encabezado from '../../componentes/Encabezado'
import ModalConfirmacion from '../../componentes/ModalConfirmacion'
import TablaDatos from '../../componentes/TablaDatos'
import { useToast } from '../../componentes/Toast'
import { formatearFechaHora } from '../../utilidades/formato'
import { listarMisAltas, reenviarAlta } from '../../servicios/solicitudAltaServicio'
import { listarMisRestablecimientos } from '../../servicios/restablecimientoServicio'

const TEXTO_ROL = {
  ROLE_EMPLEADO: 'Empleado',
  ROLE_ADMIN_RRHH: 'Admin RR. HH.',
  ROLE_TI: 'Admin TI',
}

function CampoDetalle({ etiqueta, valor }) {
  if (valor == null || valor === '') return null
  return <p className="text-sm text-slate-600"><span className="font-medium text-slate-800">{etiqueta}:</span> {valor}</p>
}

const COLUMNAS_SOLICITUDES = [
  {
    clave: 'colaborador',
    titulo: 'Colaborador',
    ordenable: true,
    valorBusqueda: (solicitud) => `${solicitud.empleado.nombreCompleto} ${solicitud.empleado.correo}`,
    valorOrden: (solicitud) => solicitud.empleado.nombreCompleto,
    renderizar: (solicitud) => (
      <div>
        <p className="font-medium text-slate-900">{solicitud.empleado.nombreCompleto}</p>
        <p className="text-xs text-slate-500">{solicitud.empleado.correo}</p>
      </div>
    ),
  },
  {
    clave: 'fechaSolicitud',
    titulo: 'Solicitado el',
    ordenable: true,
    claseCelda: 'tabular-nums text-slate-600',
    renderizar: (solicitud) => formatearFechaHora(solicitud.fechaSolicitud),
  },
  {
    clave: 'estado',
    titulo: 'Estado',
    ordenable: true,
    renderizar: (solicitud) => <ChipEstado estado={solicitud.estado} />,
  },
  {
    clave: 'motivoRechazo',
    titulo: 'Motivo de rechazo',
    renderizar: (solicitud) => solicitud.motivoRechazo || '—',
  },
  {
    clave: 'fechaResolucion',
    titulo: 'Resuelto el',
    ordenable: true,
    claseCelda: 'tabular-nums text-slate-600',
    renderizar: (solicitud) => (solicitud.fechaResolucion ? formatearFechaHora(solicitud.fechaResolucion) : '—'),
  },
]

// Bandeja de RR. HH.: estado de las altas de usuario y de los restablecimientos solicitados
export default function SolicitudesRRHH() {
  const { mostrarToast } = useToast()
  const [pestana, setPestana] = useState('altas')
  const [altas, setAltas] = useState([])
  const [restablecimientos, setRestablecimientos] = useState([])
  const [reenvio, setReenvio] = useState(null)
  const [detalle, setDetalle] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    setError('')
    try {
      const [pedidosAltas, pedidosClave] = await Promise.all([listarMisAltas(), listarMisRestablecimientos()])
      setAltas(pedidosAltas)
      setRestablecimientos(pedidosClave)
    } catch (fallo) {
      const mensaje = fallo.response?.data?.mensaje || 'No se pudieron cargar las solicitudes'
      setError(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargando(false)
    }
  }, [mostrarToast])

  useEffect(() => { cargar() }, [cargar])

  async function confirmarReenvio() {
    try {
      await reenviarAlta(reenvio.id)
      mostrarToast('Solicitud reenviada a TI')
      setReenvio(null)
      await cargar()
    } catch (fallo) {
      mostrarToast(fallo.response?.data?.mensaje || 'No se pudo reenviar la solicitud', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <BarraLateral />
      <div className="lg:pl-64">
        <Encabezado migas={[{ texto: 'Solicitudes', ruta: '/solicitudes' }]} />
        <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Solicitudes</h1>
            <p className="mt-1 text-sm text-slate-500">Seguimiento de altas de usuario y restablecimientos de contraseña.</p>
          </div>
          <div className="flex gap-2 border-b border-slate-200">
            <button type="button" onClick={() => setPestana('altas')} className={`border-b-2 px-4 py-3 text-sm font-medium ${pestana === 'altas' ? 'border-[#148D82] text-[#148D82]' : 'border-transparent text-slate-500'}`}>
              Altas de usuario ({altas.length})
            </button>
            <button type="button" onClick={() => setPestana('restablecimientos')} className={`border-b-2 px-4 py-3 text-sm font-medium ${pestana === 'restablecimientos' ? 'border-[#148D82] text-[#148D82]' : 'border-transparent text-slate-500'}`}>
              Restablecimientos ({restablecimientos.length})
            </button>
          </div>

          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
          {cargando ? (
            <p className="rounded-xl bg-white p-6 text-sm text-slate-500">Cargando...</p>
          ) : pestana === 'altas' ? (
            <TablaDatos
              columnas={COLUMNAS_SOLICITUDES}
              datos={altas}
              placeholderBuscar="Buscar por colaborador o correo..."
              etiquetaTotal="solicitudes"
              estadoVacio="No tiene solicitudes de alta registradas."
              acciones={(solicitud) => (
                <div className="flex items-center justify-end gap-1">
                  <button type="button" title="Ver detalles" onClick={() => setDetalle({ tipo: 'alta', solicitud })} className="rounded p-1.5 text-slate-400 hover:text-[#148D82]">
                    <Icon icon="material-symbols:visibility" className="text-lg" />
                  </button>
                  {solicitud.estado === 'RECHAZADA' && (
                    <button type="button" onClick={() => setReenvio(solicitud)} className="rounded-lg bg-[#148D82] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#157069]">
                      Reenviar solicitud
                    </button>
                  )}
                </div>
              )}
            />
          ) : (
            <TablaDatos
              columnas={COLUMNAS_SOLICITUDES}
              datos={restablecimientos}
              placeholderBuscar="Buscar por colaborador o correo..."
              etiquetaTotal="solicitudes"
              estadoVacio="No tiene solicitudes de restablecimiento. Puede pedirlas desde el directorio de colaboradores."
              acciones={(solicitud) => (
                <div className="flex items-center justify-end gap-1">
                  <button type="button" title="Ver detalles" onClick={() => setDetalle({ tipo: 'restablecimiento', solicitud })} className="rounded p-1.5 text-slate-400 hover:text-[#148D82]">
                    <Icon icon="material-symbols:visibility" className="text-lg" />
                  </button>
                </div>
              )}
            />
          )}
        </main>
      </div>
      <ModalConfirmacion
        abierto={Boolean(reenvio)}
        titulo="Reenviar solicitud"
        mensaje={`Se reenviará a TI la solicitud de alta de ${reenvio?.empleado?.nombreCompleto || ''} para que vuelva a revisarse.`}
        textoConfirmar="Reenviar"
        alCancelar={() => setReenvio(null)}
        alConfirmar={confirmarReenvio}
      />
      {detalle && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button type="button" aria-label="Cerrar modal" onClick={() => setDetalle(null)} className="absolute inset-0 bg-slate-900/40" />
          <div role="dialog" aria-modal="true" className="relative w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{detalle.solicitud.empleado.nombreCompleto}</h2>
                <p className="text-sm text-slate-500">{detalle.solicitud.empleado.correo}</p>
              </div>
              <ChipEstado estado={detalle.solicitud.estado} />
            </div>
            <div className="grid gap-x-6 gap-y-2 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
              <CampoDetalle etiqueta="Solicitud" valor={`#${detalle.solicitud.id}`} />
              <CampoDetalle etiqueta="Tipo" valor={detalle.tipo === 'alta' ? 'Alta de usuario' : 'Restablecimiento de contraseña'} />
              <CampoDetalle etiqueta="Solicitante" valor={detalle.solicitud.solicitante} />
              {detalle.tipo === 'alta' && (
                <CampoDetalle etiqueta="Rol solicitado" valor={TEXTO_ROL[detalle.solicitud.rolSolicitado] || detalle.solicitud.rolSolicitado} />
              )}
              <CampoDetalle etiqueta="Solicitado el" valor={formatearFechaHora(detalle.solicitud.fechaSolicitud)} />
              <CampoDetalle etiqueta="Resuelto el" valor={detalle.solicitud.fechaResolucion ? formatearFechaHora(detalle.solicitud.fechaResolucion) : undefined} />
              <div className="sm:col-span-2">
                <CampoDetalle etiqueta="Motivo de rechazo" valor={detalle.solicitud.motivoRechazo} />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setDetalle(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
