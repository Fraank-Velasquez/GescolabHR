import api from './api'

// Altas de usuario solicitadas por el RR. HH. autenticado
export async function listarMisAltas() {
  const respuesta = await api.get('/solicitudes-alta/mias')
  return respuesta.data
}

export async function reenviarAlta(id) {
  const respuesta = await api.post(`/solicitudes-alta/${id}/reenviar`)
  return respuesta.data
}
