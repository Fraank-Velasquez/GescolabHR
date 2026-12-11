import api from './api'

// Consulta paginada de eventos de auditoría con filtros y ordenamiento
export async function listarEventosAuditoria({
  fechaDesde,
  fechaHasta,
  usuario,
  accion,
  entidad,
  buscar,
  pagina = 0,
  tamano = 15,
  ordenarPor,
  direccion,
} = {}) {
  const respuesta = await api.get('/auditoria', {
    params: { fechaDesde, fechaHasta, usuario, accion, entidad, buscar, pagina, tamano, ordenarPor, direccion },
  })
  return respuesta.data
}

export async function obtenerFiltrosAuditoria() {
  const respuesta = await api.get('/auditoria/filtros')
  return respuesta.data
}
