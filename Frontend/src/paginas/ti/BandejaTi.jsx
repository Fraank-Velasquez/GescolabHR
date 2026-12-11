import { useCallback, useEffect, useState } from 'react'
import BarraLateral from '../../componentes/BarraLateral'
import CampoContrasena from '../../componentes/CampoContrasena'
import Encabezado from '../../componentes/Encabezado'
import ModalConfirmacion from '../../componentes/ModalConfirmacion'
import TablaDatos from '../../componentes/TablaDatos'
import { useToast } from '../../componentes/Toast'
import { evaluarSeguridadContrasena, generarContrasenaTemporal } from '../../utilidades/contrasena'
import {
  cambiarRolUsuario,
  crearUsuarioDesdeSolicitud,
  ejecutarRestablecimiento,
  listarSolicitudesAltas,
  listarSolicitudesRestablecimiento,
  listarUsuarios,
  rechazarRestablecimiento,
  rechazarSolicitudAlta,
} from '../../servicios/tiServicio'

const TEXTO_ROL = {
  ROLE_EMPLEADO: 'Empleado',
  ROLE_ADMIN_RRHH: 'Admin RR. HH.',
  ROLE_TI: 'Admin TI',
}

const COLUMNAS_USUARIOS = [
  {
    clave: 'nombreCompleto',
    titulo: 'Colaborador',
    ordenable: true,
    renderizar: (usuario) => <span className="font-medium text-slate-900">{usuario.nombreCompleto}</span>,
  },
  {
    clave: 'correo',
    titulo: 'Correo',
    ordenable: true,
    renderizar: (usuario) => <span className="text-slate-600">{usuario.correo}</span>,
  },
  {
    clave: 'rol',
    titulo: 'Rol',
    ordenable: true,
    valorOrden: (usuario) => TEXTO_ROL[usuario.rol] || usuario.rol,
    renderizar: (usuario) => (
      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
        {TEXTO_ROL[usuario.rol] || usuario.rol}
      </span>
    ),
  },
]

function CampoDetalle({ etiqueta, valor }) {
  if (valor == null || valor === '') return null
  return <p className="text-sm text-slate-600"><span className="font-medium text-slate-800">{etiqueta}:</span> {valor}</p>
}

export default function BandejaTi() {
  const { mostrarToast } = useToast()
  const [pestana, setPestana] = useState('solicitudes')
  const [solicitudes, setSolicitudes] = useState([])
  const [restablecimientos, setRestablecimientos] = useState([])
  const [usuarios, setUsuarios] = useState([])
  const [rolesSolicitud, setRolesSolicitud] = useState({})
  const [alta, setAlta] = useState(null)
  const [contrasenaAlta, setContrasenaAlta] = useState('')
  const [errorAlta, setErrorAlta] = useState('')
  const [rechazo, setRechazo] = useState(null)
  const [ejecucion, setEjecucion] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [detalle, setDetalle] = useState(null)
  const [rolCambio, setRolCambio] = useState(null)
  const [nuevoRol, setNuevoRol] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    setError('')
    try {
      const [pendientes, pedidos, cuentas] = await Promise.all([
        listarSolicitudesAltas(),
        listarSolicitudesRestablecimiento(),
        listarUsuarios(),
      ])
      setSolicitudes(pendientes)
      setRestablecimientos(pedidos)
      setUsuarios(cuentas)
    } catch (fallo) {
      const mensaje = fallo.response?.data?.mensaje || 'No se pudo cargar la bandeja de TI'
      setError(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargando(false)
    }
  }, [mostrarToast])

  useEffect(() => { cargar() }, [cargar])

  async function crearUsuario(evento) {
    evento.preventDefault()
    setErrorAlta('')
    if (!evaluarSeguridadContrasena(contrasenaAlta).completo) {
      setErrorAlta('Use 8–72 caracteres, una mayúscula y un número')
      return
    }
    try {
      await crearUsuarioDesdeSolicitud(alta.id, rolesSolicitud[alta.id] || alta.rolSolicitado, contrasenaAlta)
      mostrarToast(`Usuario creado para ${alta.empleado.nombreCompleto}`)
      setAlta(null)
      setContrasenaAlta('')
      await cargar()
    } catch (fallo) {
      setErrorAlta(fallo.response?.data?.mensaje || 'No se pudo crear el usuario')
    }
  }

  function generarPassword() {
    setContrasenaAlta(generarContrasenaTemporal())
    setErrorAlta('')
  }

  async function confirmarRechazo(evento) {
    evento.preventDefault()
    if (!motivo.trim()) return
    try {
      if (rechazo.tipo === 'restablecimiento') {
        await rechazarRestablecimiento(rechazo.solicitud.id, motivo)
      } else {
        await rechazarSolicitudAlta(rechazo.solicitud.id, motivo)
      }
      setRechazo(null)
      setMotivo('')
      mostrarToast('Solicitud rechazada')
      await cargar()
    } catch (fallo) {
      mostrarToast(fallo.response?.data?.mensaje || 'No se pudo rechazar la solicitud', 'error')
    }
  }

  async function confirmarEjecucion() {
    try {
      await ejecutarRestablecimiento(ejecucion.id)
      mostrarToast(`Contraseña restablecida para ${ejecucion.empleado.nombreCompleto}; RR. HH. recibió la contraseña por notificación`)
      setEjecucion(null)
      await cargar()
    } catch (fallo) {
      mostrarToast(fallo.response?.data?.mensaje || 'No se pudo ejecutar el restablecimiento', 'error')
    }
  }

  async function confirmarCambioRol() {
    try {
      await cambiarRolUsuario(rolCambio.id, nuevoRol)
      mostrarToast('Rol actualizado')
      setRolCambio(null)
      await cargar()
    } catch (fallo) {
      mostrarToast(fallo.response?.data?.mensaje || 'No se pudo cambiar el rol', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <BarraLateral />
      <div className="lg:pl-64">
        <Encabezado migas={[{ texto: 'Gestión de TI', ruta: '/ti' }]} />
        <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Usuarios y solicitudes</h1>
            <p className="mt-1 text-sm text-slate-500">Gestiona las altas y el acceso de los colaboradores.</p>
          </div>
          <div className="flex gap-2 border-b border-slate-200">
            <button type="button" onClick={() => setPestana('solicitudes')} className={`border-b-2 px-4 py-3 text-sm font-medium ${pestana === 'solicitudes' ? 'border-[#148D82] text-[#148D82]' : 'border-transparent text-slate-500'}`}>
              Solicitudes pendientes ({solicitudes.length})
            </button>
            <button type="button" onClick={() => setPestana('restablecimientos')} className={`border-b-2 px-4 py-3 text-sm font-medium ${pestana === 'restablecimientos' ? 'border-[#148D82] text-[#148D82]' : 'border-transparent text-slate-500'}`}>
              Restablecimientos ({restablecimientos.length})
            </button>
            <button type="button" onClick={() => setPestana('usuarios')} className={`border-b-2 px-4 py-3 text-sm font-medium ${pestana === 'usuarios' ? 'border-[#148D82] text-[#148D82]' : 'border-transparent text-slate-500'}`}>
              Usuarios ({usuarios.length})
            </button>
          </div>

          {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
          {cargando ? <p className="rounded-xl bg-white p-6 text-sm text-slate-500">Cargando...</p> : pestana === 'solicitudes' ? (
            <div className="space-y-4">
              {solicitudes.length === 0 && <p className="rounded-xl bg-white p-6 text-sm text-slate-500">No hay solicitudes pendientes.</p>}
              {solicitudes.map((solicitud) => {
                const empleado = solicitud.empleado
                return (
                  <article key={solicitud.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row">
                      <div>
                        <h2 className="text-lg font-semibold text-slate-900">{empleado.nombreCompleto}</h2>
                        <p className="text-sm text-slate-500">Solicitud #{solicitud.id} · {empleado.correo} · Solicitó: {solicitud.solicitante}</p>
                      </div>
                      <div className="flex gap-2">
                        <select aria-label={`Rol para ${empleado.nombreCompleto}`} value={rolesSolicitud[solicitud.id] || solicitud.rolSolicitado} onChange={(e) => setRolesSolicitud({ ...rolesSolicitud, [solicitud.id]: e.target.value })} className="rounded-lg border border-slate-200 px-2 text-sm">
                          <option value="ROLE_EMPLEADO">Empleado</option><option value="ROLE_ADMIN_RRHH">Admin RR. HH.</option><option value="ROLE_TI">Admin TI</option>
                        </select>
                        <button type="button" onClick={() => { setAlta(solicitud); setContrasenaAlta(''); setErrorAlta('') }} className="rounded-lg bg-[#148D82] px-4 py-2 text-sm font-semibold text-white hover:bg-[#157069]">Crear usuario</button>
                        <button type="button" onClick={() => { setRechazo({ tipo: 'alta', solicitud }); setMotivo('') }} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700">Rechazar</button>
                      </div>
                    </div>
                    <details className="mt-4 rounded-lg bg-slate-50 p-4">
                      <summary className="cursor-pointer text-sm font-medium text-slate-700">Ver datos enviados a TI</summary>
                      <div className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                        <CampoDetalle etiqueta="DNI" valor={empleado.dni} />
                        <CampoDetalle etiqueta="Nombres" valor={empleado.nombres} />
                        <CampoDetalle etiqueta="Apellidos" valor={empleado.apellidos} />
                        <CampoDetalle etiqueta="Correo corporativo" valor={empleado.correo} />
                        <CampoDetalle etiqueta="Teléfono" valor={empleado.telefono} />
                        <CampoDetalle etiqueta="Departamento" valor={empleado.departamento} />
                        <CampoDetalle etiqueta="Cargo" valor={empleado.cargo} />
                        <CampoDetalle etiqueta="Horario" valor={empleado.horario} />
                        <CampoDetalle etiqueta="Fecha de ingreso" valor={empleado.fechaIngreso} />
                        <CampoDetalle etiqueta="Jefe directo" valor={empleado.jefeDirecto} />
                      </div>
                    </details>
                  </article>
                )
              })}
            </div>
          ) : pestana === 'restablecimientos' ? (
            <div className="space-y-4">
              {restablecimientos.length === 0 && <p className="rounded-xl bg-white p-6 text-sm text-slate-500">No hay solicitudes de restablecimiento pendientes.</p>}
              {restablecimientos.map((solicitud) => (
                <article key={solicitud.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">{solicitud.empleado.nombreCompleto}</h2>
                      <p className="text-sm text-slate-500">Solicitud #{solicitud.id} · {solicitud.empleado.correo} · Solicitó: {solicitud.solicitante}</p>
                      <p className="mt-1 text-xs text-slate-400">Al ejecutar, RR. HH. recibirá la contraseña temporal por notificación para entregársela al colaborador.</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setEjecucion(solicitud)} className="rounded-lg bg-[#148D82] px-4 py-2 text-sm font-semibold text-white hover:bg-[#157069]">Ejecutar</button>
                      <button type="button" onClick={() => { setRechazo({ tipo: 'restablecimiento', solicitud }); setMotivo('') }} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-700">Rechazar</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <TablaDatos
              columnas={COLUMNAS_USUARIOS}
              datos={usuarios}
              placeholderBuscar="Buscar por nombre o correo..."
              etiquetaTotal="usuarios"
              estadoVacio="No hay usuarios registrados."
              acciones={(usuario) => (
                <div className="flex items-center justify-end gap-3">
                  <button type="button" onClick={() => setDetalle(usuario)} className="text-sm font-medium text-[#148D82] hover:underline">Ver detalles</button>
                  <button type="button" onClick={() => { setRolCambio(usuario); setNuevoRol(usuario.rol) }} className="text-sm font-medium text-[#148D82] hover:underline">Cambiar rol</button>
                </div>
              )}
            />
          )}
        </main>
      </div>
      {alta && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button type="button" aria-label="Cerrar modal" onClick={() => setAlta(null)} className="absolute inset-0 bg-slate-900/40" />
          <form onSubmit={crearUsuario} className="relative w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold">Crear usuario</h2>
            <p className="text-sm text-slate-600">
              Asigna el rol y genera una contraseña temporal para <span className="font-medium text-slate-800">{alta.empleado.nombreCompleto}</span>. El colaborador deberá cambiarla al iniciar sesión.
            </p>
            <label className="block text-sm font-medium">Rol
              <select value={rolesSolicitud[alta.id] || alta.rolSolicitado} onChange={(e) => setRolesSolicitud({ ...rolesSolicitud, [alta.id]: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5">
                <option value="ROLE_EMPLEADO">Empleado</option>
                <option value="ROLE_ADMIN_RRHH">Admin RR. HH.</option>
                <option value="ROLE_TI">Admin TI</option>
              </select>
            </label>
            <CampoContrasena
              id="contrasenaAlta"
              etiqueta="Contraseña temporal"
              valor={contrasenaAlta}
              onChange={(e) => setContrasenaAlta(e.target.value)}
              placeholder="Mínimo 8 caracteres, una mayúscula y un número"
              indicador
              textoGenerar="Generar contraseña temporal"
              onGenerar={generarPassword}
              error={errorAlta}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAlta(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">Cancelar</button>
              <button type="submit" className="rounded-lg bg-[#148D82] px-4 py-2 text-sm font-semibold text-white hover:bg-[#157069]">Crear usuario</button>
            </div>
          </form>
        </div>
      )}
      {rechazo && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button type="button" aria-label="Cerrar modal" onClick={() => setRechazo(null)} className="absolute inset-0 bg-slate-900/40" />
          <form onSubmit={confirmarRechazo} className="relative w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold">Rechazar solicitud de {rechazo.solicitud.empleado.nombreCompleto}</h2>
            <p className="text-sm text-slate-600">RR. HH. recibirá el motivo por notificación y podrá reenviar la solicitud.</p>
            <label className="block text-sm font-medium">Motivo
              <textarea required maxLength="500" value={motivo} onChange={(e) => setMotivo(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 p-3" rows="4" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRechazo(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">Cancelar</button>
              <button type="submit" className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white">Confirmar rechazo</button>
            </div>
          </form>
        </div>
      )}
      <ModalConfirmacion
        abierto={Boolean(ejecucion)}
        titulo="Ejecutar restablecimiento"
        mensaje={`Se generará una contraseña temporal para ${ejecucion?.empleado?.nombreCompleto || ''} y RR. HH. la recibirá por notificación para entregársela al colaborador.`}
        textoConfirmar="Ejecutar"
        alCancelar={() => setEjecucion(null)}
        alConfirmar={confirmarEjecucion}
      />
      {detalle && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button type="button" aria-label="Cerrar modal" onClick={() => setDetalle(null)} className="absolute inset-0 bg-slate-900/40" />
          <div role="dialog" aria-modal="true" className="relative w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">{detalle.nombreCompleto}</h2>
                <p className="text-sm text-slate-500">{detalle.correo}</p>
              </div>
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                {TEXTO_ROL[detalle.rol] || detalle.rol}
              </span>
            </div>
            <div className="grid gap-x-6 gap-y-2 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
              <CampoDetalle etiqueta="DNI" valor={detalle.dni} />
              <CampoDetalle etiqueta="Teléfono" valor={detalle.telefono} />
              <CampoDetalle etiqueta="Departamento" valor={detalle.departamento} />
              <CampoDetalle etiqueta="Cargo" valor={detalle.cargo} />
              <CampoDetalle etiqueta="Horario" valor={detalle.horario} />
              <CampoDetalle etiqueta="Fecha de ingreso" valor={detalle.fechaIngreso} />
              <CampoDetalle etiqueta="Jefe directo" valor={detalle.jefeDirecto} />
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setDetalle(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cerrar</button>
            </div>
          </div>
        </div>
      )}
      {rolCambio && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button type="button" aria-label="Cerrar modal" onClick={() => setRolCambio(null)} className="absolute inset-0 bg-slate-900/40" />
          <form onSubmit={(evento) => { evento.preventDefault(); confirmarCambioRol() }} role="dialog" aria-modal="true" className="relative w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">Cambiar rol</h2>
            <p className="text-sm text-slate-600">
              Cambia el rol de <span className="font-medium text-slate-800">{rolCambio.nombreCompleto}</span>. Rol actual: {TEXTO_ROL[rolCambio.rol] || rolCambio.rol}.
            </p>
            <label className="block text-sm font-medium text-slate-700">Nuevo rol
              <select value={nuevoRol} onChange={(evento) => setNuevoRol(evento.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm">
                <option value="ROLE_EMPLEADO">Empleado</option>
                <option value="ROLE_ADMIN_RRHH">Admin RR. HH.</option>
                <option value="ROLE_TI">Admin TI</option>
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRolCambio(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button type="submit" className="rounded-lg bg-[#148D82] px-4 py-2 text-sm font-semibold text-white hover:bg-[#157069]">Guardar rol</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
