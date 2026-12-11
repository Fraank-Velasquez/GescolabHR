import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BarraLateral from '../../componentes/BarraLateral'
import BarraLateralEmpleado from '../../componentes/BarraLateralEmpleado'
import CampoContrasena from '../../componentes/CampoContrasena'
import Encabezado from '../../componentes/Encabezado'
import { useToast } from '../../componentes/Toast'
import { useAutenticacion } from '../../contexto/AutenticacionContexto'
import { cambiarContrasena } from '../../servicios/perfilServicio'

export default function CambiarContrasena() {
  const { sesion, actualizarSesion } = useAutenticacion()
  const { mostrarToast } = useToast()
  const navegar = useNavigate()
  const [formulario, setFormulario] = useState({
    contrasenaActual: '',
    contrasenaNueva: '',
    confirmarContrasena: '',
  })
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState('')
  const [cargando, setCargando] = useState(false)

  function validar() {
    const nuevos = {}
    if (!formulario.contrasenaActual) nuevos.contrasenaActual = 'Ingrese su contraseña actual'
    if (formulario.contrasenaNueva.length < 8) nuevos.contrasenaNueva = 'Use al menos 8 caracteres'
    else if (!/[A-Z]/.test(formulario.contrasenaNueva) || !/\d/.test(formulario.contrasenaNueva)) {
      nuevos.contrasenaNueva = 'Incluya al menos una mayúscula y un número'
    } else if (formulario.contrasenaNueva === formulario.contrasenaActual) {
      nuevos.contrasenaNueva = 'La nueva contraseña debe ser diferente a la actual'
    }
    if (formulario.confirmarContrasena !== formulario.contrasenaNueva) {
      nuevos.confirmarContrasena = 'La confirmación no coincide'
    }
    setErrores(nuevos)
    return Object.keys(nuevos).length === 0
  }

  async function guardar(evento) {
    evento.preventDefault()
    setErrorServidor('')
    if (!validar()) return
    setCargando(true)
    try {
      await cambiarContrasena(formulario)
      actualizarSesion({ debeCambiarContrasena: false })
      mostrarToast('Contraseña actualizada correctamente')
      navegar(sesion.rol === 'ROLE_ADMIN_RRHH' ? '/' : sesion.rol === 'ROLE_TI' ? '/ti' : '/mi-asistencia', { replace: true })
    } catch (fallo) {
      const mensaje = fallo.response?.data?.mensaje || 'No se pudo cambiar la contraseña'
      setErrorServidor(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargando(false)
    }
  }

  const EsBarraEmpleado = sesion.rol === 'ROLE_EMPLEADO'

  return (
    <div className="min-h-screen bg-slate-50">
      {EsBarraEmpleado ? <BarraLateralEmpleado /> : <BarraLateral />}
      <div className="lg:pl-64">
        <Encabezado migas={[{ texto: 'Cambiar contraseña', ruta: '/cambiar-contrasena' }]} />
        <main className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-xl font-bold text-slate-900">
              {sesion.debeCambiarContrasena ? 'Crea tu nueva contraseña' : 'Cambiar contraseña'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Usa al menos 8 caracteres, una letra mayúscula y un número.
            </p>
            {sesion.debeCambiarContrasena && (
              <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                Debes cambiar la contraseña temporal antes de continuar al sistema.
              </p>
            )}
            {errorServidor && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorServidor}</p>}
            <form onSubmit={guardar} className="mt-6 space-y-4" noValidate>
              {[
                ['contrasenaActual', 'Contraseña actual', false],
                ['contrasenaNueva', 'Nueva contraseña', true],
                ['confirmarContrasena', 'Confirmar nueva contraseña', false],
              ].map(([campo, etiqueta, indicador]) => (
                <CampoContrasena
                  key={campo}
                  id={campo}
                  etiqueta={etiqueta}
                  valor={formulario[campo]}
                  onChange={(evento) => setFormulario({ ...formulario, [campo]: evento.target.value })}
                  autoComplete={campo === 'contrasenaActual' ? 'current-password' : 'new-password'}
                  indicador={indicador}
                  error={errores[campo]}
                />
              ))}
              <button type="submit" disabled={cargando} className="rounded-lg bg-[#148D82] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#157069] disabled:opacity-60">
                {cargando ? 'Guardando...' : 'Guardar contraseña'}
              </button>
            </form>
          </section>
        </main>
      </div>
    </div>
  )
}
