import api from './api'

export async function listarSolicitudesAltas() {
  const respuesta = await api.get('/ti/solicitudes')
  return respuesta.data
}

export async function crearUsuarioDesdeSolicitud(id, rol, contrasena) {
  const respuesta = await api.post(`/ti/solicitudes/${id}/crear-usuario`, { rol, contrasena })
  return respuesta.data
}

export async function rechazarSolicitudAlta(id, motivo) {
  const respuesta = await api.post(`/ti/solicitudes/${id}/rechazar`, { motivo })
  return respuesta.data
}

export async function listarUsuarios() {
  const respuesta = await api.get('/ti/usuarios')
  return respuesta.data
}

export async function cambiarRolUsuario(id, rol) {
  const respuesta = await api.put(`/ti/usuarios/${id}/rol`, { rol })
  return respuesta.data
}

export async function restablecerContrasenaUsuario(id) {
  const respuesta = await api.post(`/ti/usuarios/${id}/restablecer-contrasena`)
  return respuesta.data
}

export async function listarSolicitudesRestablecimiento() {
  const respuesta = await api.get('/ti/solicitudes-restablecimiento')
  return respuesta.data
}

export async function ejecutarRestablecimiento(id) {
  const respuesta = await api.post(`/ti/solicitudes-restablecimiento/${id}/ejecutar`)
  return respuesta.data
}

export async function rechazarRestablecimiento(id, motivo) {
  const respuesta = await api.post(`/ti/solicitudes-restablecimiento/${id}/rechazar`, { motivo })
  return respuesta.data
}
