import { Link } from 'react-router-dom'
import { Icon } from '@iconify/react'
import { useAutenticacion } from '../../contexto/AutenticacionContexto'

// Pantalla 404 con enlace al inicio según la sesión activa
export default function PaginaNoEncontrada() {
  const { sesion } = useAutenticacion()

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-center">
      <Icon icon="material-symbols:search-off" className="text-6xl text-slate-400" />
      <p className="text-6xl font-bold text-[#148D82]">404</p>
      <h1 className="text-2xl font-bold text-slate-800">Página no encontrada</h1>
      <p className="max-w-md text-sm text-slate-500">
        La dirección que busca no existe o fue movida a otra sección del sistema.
      </p>
      <Link
        to={sesion ? '/' : '/login'}
        className="rounded-lg bg-[#148D82] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#157069]"
      >
        {sesion ? 'Volver al inicio' : 'Ir al inicio de sesión'}
      </Link>
    </div>
  )
}
