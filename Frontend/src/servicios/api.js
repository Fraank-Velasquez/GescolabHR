import axios from 'axios'
import { notificar } from '../componentes/Toast'

// Instancia base apuntando al backend de Spring Boot (VITE_API_URL desde Frontend/.env)
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/api',
})

// Adjunta el token JWT en cada petición saliente
api.interceptors.request.use((config) => {
  const sesion = JSON.parse(localStorage.getItem('sesionGescolab') || 'null')
  if (sesion?.token) {
    config.headers.Authorization = `Bearer ${sesion.token}`
  }
  return config
})

// Cierra sesión en 401/403 y avisa con toast si el servidor falla o no responde
api.interceptors.response.use(
  (respuesta) => respuesta,
  (error) => {
    const estado = error.response?.status
    if (estado === 401 || estado === 403) {
      localStorage.removeItem('sesionGescolab')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    } else if (estado >= 500 || !error.response) {
      notificar('No se pudo conectar con el servidor. Intente nuevamente', 'error')
    }
    return Promise.reject(error)
  },
)

export default api
