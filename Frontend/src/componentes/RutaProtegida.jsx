import { Navigate, useLocation } from 'react-router-dom'
import { useAutenticacion } from '../contexto/AutenticacionContexto'

// Bloquea el acceso si no hay sesión o el rol no está permitido
export default function RutaProtegida({ rolesPermitidos, children }) {
  const { sesion } = useAutenticacion()
  const ubicacion = useLocation()

  if (!sesion) {
    return <Navigate to="/login" replace />
  }

  if (sesion.debeCambiarContrasena && ubicacion.pathname !== '/cambiar-contrasena') {
    return <Navigate to="/cambiar-contrasena" replace />
  }

  if (rolesPermitidos && !rolesPermitidos.includes(sesion.rol)) {
    const rutaInicio = sesion.rol === 'ROLE_ADMIN_RRHH' ? '/' : sesion.rol === 'ROLE_TI' ? '/ti' : '/mi-asistencia'
    return <Navigate to={rutaInicio} replace />
  }

  return children
}
