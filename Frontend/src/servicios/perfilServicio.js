import api from './api'

export async function cambiarContrasena(datos) {
  const respuesta = await api.put('/perfil/cambiar-contrasena', datos)
  return respuesta.data
}
