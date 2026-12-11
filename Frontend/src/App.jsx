import { Navigate, Route, Routes } from 'react-router-dom'
import RutaProtegida from './componentes/RutaProtegida'
import { useAutenticacion } from './contexto/AutenticacionContexto'
import PanelEjecutivo from './paginas/dashboard/PanelEjecutivo'
import GestionDepartamentos from './paginas/departamentos/GestionDepartamentos'
import DirectorioEmpleados from './paginas/empleados/DirectorioEmpleados'
import IniciarSesion from './paginas/login/IniciarSesion'
import ControlAsistenciaGlobal from './paginas/asistencia/ControlAsistenciaGlobal'
import MiAsistencia from './paginas/asistencia/MiAsistencia'
import GestionVacaciones from './paginas/vacaciones/GestionVacaciones'
import MisVacaciones from './paginas/vacaciones/MisVacaciones'
import Bitacora from './paginas/auditoria/Bitacora'
import Notificaciones from './paginas/notificaciones/Notificaciones'
import BandejaTi from './paginas/ti/BandejaTi'
import CambiarContrasena from './paginas/perfil/CambiarContrasena'
import SolicitudesRRHH from './paginas/solicitudes/SolicitudesRRHH'
import PaginaNoEncontrada from './paginas/error/PaginaNoEncontrada'

// Define las rutas protegidas según rol de cada pantalla
export default function App() {
  const { sesion } = useAutenticacion()

  return (
    <Routes>
      <Route path="/login" element={sesion ? <Navigate to={sesion.debeCambiarContrasena ? '/cambiar-contrasena' : sesion.rol === 'ROLE_ADMIN_RRHH' ? '/' : sesion.rol === 'ROLE_TI' ? '/ti' : '/mi-asistencia'} replace /> : <IniciarSesion />} />

      <Route
        path="/"
        element={
          <RutaProtegida>
            {sesion?.rol === 'ROLE_ADMIN_RRHH'
              ? <PanelEjecutivo />
              : <Navigate to={sesion?.rol === 'ROLE_TI' ? '/ti' : '/mi-asistencia'} replace />}
          </RutaProtegida>
        }
      />

      <Route
        path="/departamentos"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_ADMIN_RRHH']}>
            <GestionDepartamentos />
          </RutaProtegida>
        }
      />

      <Route
        path="/empleados"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_ADMIN_RRHH']}>
            <DirectorioEmpleados />
          </RutaProtegida>
        }
      />

      <Route
        path="/asistencia"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_ADMIN_RRHH']}>
            <ControlAsistenciaGlobal />
          </RutaProtegida>
        }
      />

      <Route
        path="/vacaciones"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_ADMIN_RRHH']}>
            <GestionVacaciones />
          </RutaProtegida>
        }
      />

      <Route
        path="/solicitudes"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_ADMIN_RRHH']}>
            <SolicitudesRRHH />
          </RutaProtegida>
        }
      />

      <Route
        path="/bitacora"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_TI']}>
            <Bitacora />
          </RutaProtegida>
        }
      />

      <Route
        path="/ti"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_TI']}>
            <BandejaTi />
          </RutaProtegida>
        }
      />

      <Route
        path="/cambiar-contrasena"
        element={
          <RutaProtegida>
            <CambiarContrasena />
          </RutaProtegida>
        }
      />

      <Route
        path="/mi-asistencia"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_EMPLEADO', 'ROLE_ADMIN_RRHH', 'ROLE_TI']}>
            <MiAsistencia />
          </RutaProtegida>
        }
      />

      <Route
        path="/mis-vacaciones"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_EMPLEADO', 'ROLE_ADMIN_RRHH', 'ROLE_TI']}>
            <MisVacaciones />
          </RutaProtegida>
        }
      />

      <Route
        path="/notificaciones"
        element={
          <RutaProtegida rolesPermitidos={['ROLE_EMPLEADO', 'ROLE_ADMIN_RRHH', 'ROLE_TI']}>
            <Notificaciones />
          </RutaProtegida>
        }
      />

      <Route path="*" element={<PaginaNoEncontrada />} />
    </Routes>
  )
}
