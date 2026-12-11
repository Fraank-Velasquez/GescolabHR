import api from './api'

// Lista de turnos (horarios) de la empresa
export async function listarTurnos() {
  const respuesta = await api.get('/turnos')
  return respuesta.data
}

export async function crearTurno(datos) {
  const respuesta = await api.post('/turnos', datos)
  return respuesta.data
}

export async function actualizarTurno(id, datos) {
  const respuesta = await api.put(`/turnos/${id}`, datos)
  return respuesta.data
}
