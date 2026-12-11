import api from './api'

// Consultas de asistencia para admin y para el propio colaborador
export async function listarAsistencias({ fecha, fechaDesde, fechaHasta, departamento, estado, buscar, pagina = 0, tamano = 10, ordenarPor, direccion } = {}) {
  const respuesta = await api.get('/asistencia', {
    params: { fecha, fechaDesde, fechaHasta, departamento, estado, buscar, pagina, tamano, ordenarPor, direccion },
  })
  return respuesta.data
}

export async function listarColaboradoresEnDescanso({ fecha, departamento, buscar, pagina = 0, tamano = 10 } = {}) {
  const respuesta = await api.get('/asistencia/dias-descanso', {
    params: { fecha, departamento, buscar, pagina, tamano },
  })
  return respuesta.data
}

export async function obtenerResumenAsistenciaGlobal(fecha, fechaDesde, fechaHasta) {
  const respuesta = await api.get('/asistencia/resumen', { params: { fecha, fechaDesde, fechaHasta } })
  return respuesta.data
}

export async function listarMisMarcaciones({ anio, mes, estado } = {}) {
  const respuesta = await api.get('/asistencia/mias', { params: { anio, mes, estado } })
  return respuesta.data
}

export async function obtenerMiResumen() {
  const respuesta = await api.get('/asistencia/mi-resumen')
  return respuesta.data
}

export async function obtenerJornadaActual() {
  const respuesta = await api.get('/asistencia/jornada-actual')
  return respuesta.data
}

export async function marcarEntrada(metodo = 'PORTAL_WEB') {
  const respuesta = await api.post('/asistencia/entrada', null, { params: { metodo } })
  return respuesta.data
}

export async function marcarSalida() {
  const respuesta = await api.post('/asistencia/salida')
  return respuesta.data
}

export async function registrarRefrigerio() {
  const respuesta = await api.post('/asistencia/refrigerio')
  return respuesta.data
}

export async function justificarAsistencia(id, datos) {
  const respuesta = await api.put(`/asistencia/${id}/justificar`, datos)
  return respuesta.data
}

export async function justificarMiAsistencia(id, datos) {
  const respuesta = await api.put(`/asistencia/mias/${id}/justificar`, datos)
  return respuesta.data
}

export async function auditarAsistencia(id) {
  const respuesta = await api.put(`/asistencia/${id}/auditar`)
  return respuesta.data
}

// Sube un PDF de evidencia y devuelve el nombre guardado
export async function subirEvidencia(archivo) {
  const datos = new FormData()
  datos.append('archivo', archivo)
  const respuesta = await api.post('/archivos/evidencias', datos)
  return respuesta.data
}

// Descarga la evidencia con el JWT y la abre en una pestaña nueva
export async function abrirEvidencia(nombre) {
  const respuesta = await api.get(`/archivos/evidencias/${nombre}`, { responseType: 'blob' })
  const url = URL.createObjectURL(respuesta.data)
  window.open(url, '_blank')
}
