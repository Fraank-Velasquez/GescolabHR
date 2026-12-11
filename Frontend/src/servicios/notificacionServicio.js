import api from './api'

// Consulta paginada de notificaciones del usuario y contador de no leídas
export async function listarNotificaciones({
  soloNoLeidas = false,
  tipo,
  buscar,
  pagina = 0,
  tamano = 10,
  ordenarPor,
  direccion,
} = {}) {
  const respuesta = await api.get('/notificaciones', {
    params: { soloNoLeidas, tipo, buscar, pagina, tamano, ordenarPor, direccion },
  })
  return respuesta.data
}

export async function marcarNotificacionLeida(id) {
  const respuesta = await api.put(`/notificaciones/${id}/leer`)
  return respuesta.data
}

export async function marcarTodasNotificacionesLeidas() {
  const respuesta = await api.put('/notificaciones/leer-todas')
  return respuesta.data
}
