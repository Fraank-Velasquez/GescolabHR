import api from './api'

// Solicitud de RR. HH. a TI para restablecer la contraseña de un colaborador
export async function solicitarRestablecimiento(idEmpleado) {
  const respuesta = await api.post('/solicitudes-restablecimiento', { idEmpleado })
  return respuesta.data
}

export async function listarMisRestablecimientos() {
  const respuesta = await api.get('/solicitudes-restablecimiento/mias')
  return respuesta.data
}
