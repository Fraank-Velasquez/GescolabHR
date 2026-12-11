import { NavLink } from 'react-router-dom'
import { Icon } from '@iconify/react'
import { useAutenticacion } from '../contexto/AutenticacionContexto'

const CATEGORIAS_ADMIN = [
  {
    titulo: 'General',
    items: [
      { ruta: '/', texto: 'Dashboard', icono: 'dashboard' },
    ],
  },
  {
    titulo: 'Organización',
    items: [
      { ruta: '/departamentos', texto: 'Departamentos y Cargos', icono: 'corporate-fare' },
      { ruta: '/empleados', texto: 'Colaboradores', icono: 'badge' },
    ],
  },
  {
    titulo: 'Procesos',
    items: [
      { ruta: '/solicitudes', texto: 'Solicitudes', icono: 'assignment' },
      { ruta: '/asistencia', texto: 'Control de Asistencia', icono: 'schedule' },
      { ruta: '/vacaciones', texto: 'Vacaciones y Permisos', icono: 'event-available' },
    ],
  },
  {
    titulo: 'Personal',
    items: [
      { ruta: '/mi-asistencia', texto: 'Mi Asistencia', icono: 'fact_check' },
      { ruta: '/mis-vacaciones', texto: 'Mis Vacaciones', icono: 'beach_access' },
    ],
  },
]

const CATEGORIAS_TI = [
  {
    titulo: 'Administración',
    items: [
      { ruta: '/ti', texto: 'Gestión de usuarios', icono: 'manage_accounts' },
      { ruta: '/bitacora', texto: 'Bitácora', icono: 'history' },
    ],
  },
  {
    titulo: 'Personal',
    items: [
      { ruta: '/mi-asistencia', texto: 'Mi Asistencia', icono: 'fact_check' },
      { ruta: '/mis-vacaciones', texto: 'Mis Vacaciones', icono: 'beach_access' },
    ],
  },
]

// Menú lateral fijo del panel administrativo, agrupado por categoría de módulo
export default function BarraLateral() {
  const { sesion } = useAutenticacion()

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-[#13403D] lg:flex">
      <div className="flex items-center gap-3 px-6 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#148D82]">
          <Icon icon="material-symbols:groups" className="text-2xl text-white" />
        </div>
        <div>
          <p className="text-sm font-bold text-white">Gescolab HR</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-2">
        {(sesion?.rol === 'ROLE_TI' ? CATEGORIAS_TI : CATEGORIAS_ADMIN).map((categoria) => (
          <div key={categoria.titulo}>
            <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-[#7FB3AD]">
              {categoria.titulo}
            </p>
            <div className="space-y-1">
              {categoria.items.map((item) => (
                <NavLink
                  key={item.ruta}
                  to={item.ruta}
                  end={item.ruta === '/' || item.ruta === '/ti'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[#148D82] text-white'
                        : 'text-[#B7D4D1] hover:bg-[#0D3331] hover:text-white'
                    }`
                  }
                >
                  <Icon icon={`material-symbols:${item.icono.replace(/_/g, '-')}`} className="text-base" />
                  {item.texto}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="mx-3 mb-4 rounded-lg bg-[#0D3331] p-4">
        <p className="text-sm font-semibold text-white">
          {sesion?.nombreCompleto || 'Admin RR.HH.'}
        </p>
        <p className="text-xs text-[#36CBB8]">{sesion?.cargo || '—'}</p>
      </div>
    </aside>
  )
}
