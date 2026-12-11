import { useCallback, useEffect, useState } from 'react'
import { Icon } from '@iconify/react'
import BarraLateralEmpleado from '../../componentes/BarraLateralEmpleado'
import BarraLateral from '../../componentes/BarraLateral'
import ChipEstado from '../../componentes/ChipEstado'
import Encabezado from '../../componentes/Encabezado'
import TablaDatos from '../../componentes/TablaDatos'
import TarjetaMetrica from '../../componentes/TarjetaMetrica'
import ModalConfirmacion from '../../componentes/ModalConfirmacion'
import { useToast } from '../../componentes/Toast'
import { useAutenticacion } from '../../contexto/AutenticacionContexto'
import { formatearHora, formatearFechaLarga, traducirMetodo, traducirTipoJustificacion } from '../../utilidades/formato'
import '../../estilos/dashboard.css'
import {
  listarMisMarcaciones,
  marcarEntrada,
  marcarSalida,
  registrarRefrigerio,
  obtenerJornadaActual,
  obtenerMiResumen,
  justificarMiAsistencia,
  subirEvidencia,
  abrirEvidencia,
} from '../../servicios/asistenciaServicio'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto',
  'Setiembre', 'Octubre', 'Noviembre', 'Diciembre']
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

const TIPOS_JUSTIFICACION = [
  { valor: 'ENFERMEDAD', texto: 'Enfermedad' },
  { valor: 'ACCIDENTE_LABORAL', texto: 'Accidente laboral' },
  { valor: 'ASUNTOS_FAMILIARES', texto: 'Asuntos familiares' },
  { valor: 'TRAMITE_PERSONAL', texto: 'Trámite personal' },
  { valor: 'OTRO', texto: 'Otro' },
]

// Vista personal del colaborador: KPIs, tarjeta de marcación y registro mensual
export default function MiAsistencia() {
  const { sesion } = useAutenticacion()
  const { mostrarToast } = useToast()
  const esEmpleado = sesion?.rol === 'ROLE_EMPLEADO'
  const [resumen, setResumen] = useState(null)
  const [jornada, setJornada] = useState(null)
  const [horaActual, setHoraActual] = useState(new Date())
  const [filtroMes, setFiltroMes] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [cargandoAccion, setCargandoAccion] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [errorAccion, setErrorAccion] = useState('')
  const [detalleMarcacion, setDetalleMarcacion] = useState(null)
  const [modalReglamento, setModalReglamento] = useState(false)
  const [modalProblemas, setModalProblemas] = useState(false)
  const [confirmacionJustificacion, setConfirmacionJustificacion] = useState(null)
  const [confirmacionMarcacion, setConfirmacionMarcacion] = useState(null)
  const [motivoJustificacion, setMotivoJustificacion] = useState('')
  const [tipoJustificacion, setTipoJustificacion] = useState('')
  const [descripcionJustificacion, setDescripcionJustificacion] = useState('')
  const [archivoEvidencia, setArchivoEvidencia] = useState(null)
  const [errorJustificacion, setErrorJustificacion] = useState('')

  // Reloj en vivo de la tarjeta hero
  useEffect(() => {
    const intervalo = setInterval(() => setHoraActual(new Date()), 1000)
    return () => clearInterval(intervalo)
  }, [])

  const cargar = useCallback(async () => {
    try {
      const [resumenDatos, jornadaDatos] = await Promise.all([
        obtenerMiResumen(),
        obtenerJornadaActual(),
      ])
      setResumen(resumenDatos)
      setJornada(jornadaDatos)
    } catch (error) {
      console.error('Error al cargar la asistencia', error)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  async function manejarAccion(tipo) {
    setCargandoAccion(true)
    setMensaje('')
    setErrorAccion('')
    try {
      if (tipo === 'entrada') await marcarEntrada()
      if (tipo === 'salida') await marcarSalida()
      if (tipo === 'refrigerio') await registrarRefrigerio()
      setMensaje(
        tipo === 'entrada'
          ? 'Entrada registrada correctamente'
          : tipo === 'salida'
            ? 'Salida registrada correctamente'
            : 'Refrigerio registrado correctamente',
      )
      mostrarToast(
        tipo === 'entrada'
          ? 'Entrada registrada correctamente'
          : tipo === 'salida'
            ? 'Salida registrada correctamente'
            : 'Refrigerio registrado correctamente',
      )
      await cargar()
      await cargarMarcaciones()
      setConfirmacionMarcacion(null)
    } catch (error) {
      setErrorAccion(error.response?.data?.mensaje || 'No se pudo completar la marcación')
      mostrarToast(error.response?.data?.mensaje || 'No se pudo completar la marcación', 'error')
    } finally {
      setCargandoAccion(false)
    }
  }

  function solicitarMarcacion(tipo) {
    setConfirmacionMarcacion(tipo)
  }

  async function confirmarMarcacion() {
    await manejarAccion(confirmacionMarcacion)
  }

  function solicitarJustificacion(marcacion) {
    setMotivoJustificacion('')
    setTipoJustificacion('')
    setDescripcionJustificacion('')
    setArchivoEvidencia(null)
    setErrorJustificacion('')
    setConfirmacionJustificacion(marcacion)
  }

  async function confirmarJustificacion() {
    if (!tipoJustificacion) {
      setErrorJustificacion('Seleccione el tipo de justificación')
      return
    }
    if (motivoJustificacion.trim().length < 5) {
      setErrorJustificacion('El motivo debe tener al menos 5 caracteres')
      return
    }
    setCargandoAccion(true)
    setErrorJustificacion('')
    try {
      let evidenciaRuta = null
      if (archivoEvidencia) evidenciaRuta = await subirEvidencia(archivoEvidencia)
      await justificarMiAsistencia(confirmacionJustificacion.id, {
        tipo: tipoJustificacion,
        motivo: motivoJustificacion.trim(),
        descripcion: descripcionJustificacion.trim() || null,
        evidenciaRuta,
      })
      setConfirmacionJustificacion(null)
      await cargar()
      await cargarMarcaciones()
      mostrarToast('Justificación enviada correctamente')
    } catch (error) {
      setErrorJustificacion(error.response?.data?.mensaje || 'No se pudo justificar la incidencia')
    } finally {
      setCargandoAccion(false)
    }
  }

  const fechaLarga = `${DIAS[horaActual.getDay()]}, ${horaActual.getDate()} de ${MESES[horaActual.getMonth()]}, ${horaActual.getFullYear()}`
  const horaTexto = horaActual.toLocaleTimeString('es-PE', { hour12: true })

  const estadoJornada = jornada?.estadoMarcacion
  const puedeMarcarEntrada = estadoJornada === 'SIN_MARCACION' || estadoJornada === 'AUSENTE'
    || estadoJornada === undefined
  const puedeMarcarSalida = estadoJornada === 'ENTRADA_REGISTRADA'
  const puedeRegistrarRefrigerio = puedeMarcarSalida && !jornada?.horaRefrigerioRegistrado

  // Filtrado local de la tabla mensual
  const mesActual = new Date().getMonth() + 1
  const anioActual = new Date().getFullYear()
  const mesSeleccionado = filtroMes ? Number(filtroMes) : mesActual

  const [marcaciones, setMarcaciones] = useState([])
  const [cargandoMarcaciones, setCargandoMarcaciones] = useState(true)
  const [errorMarcaciones, setErrorMarcaciones] = useState('')

  const cargarMarcaciones = useCallback(async () => {
    setCargandoMarcaciones(true)
    setErrorMarcaciones('')
    try {
      const datos = await listarMisMarcaciones({
        anio: anioActual,
        mes: mesSeleccionado,
        estado: filtroEstado || undefined,
      })
      setMarcaciones(datos)
    } catch (error) {
      setErrorMarcaciones(error.response?.data?.mensaje || 'No se pudieron cargar sus marcaciones')
    } finally {
      setCargandoMarcaciones(false)
    }
  }, [anioActual, mesSeleccionado, filtroEstado])

  useEffect(() => {
    cargarMarcaciones()
  }, [cargarMarcaciones])

  const columnasMisMarcaciones = [
    {
      clave: 'fecha',
      titulo: 'Fecha',
      ordenable: true,
      ocultable: false,
      valorBusqueda: (m) => formatearFechaLarga(m.fecha),
      renderizar: (m) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-900">{formatearFechaLarga(m.fecha)}</span>
          {esHoy(m.fecha) && (
            <span className="rounded-full bg-[#CFF8EF] px-2 py-0.5 text-[10px] font-semibold text-[#157069]">
              Hoy
            </span>
          )}
        </div>
      ),
    },
    {
      clave: 'horaEntrada',
      titulo: 'Hora Entrada',
      ordenable: true,
      alineacion: 'derecha',
      renderizar: (m) => (
        <span className={`font-medium tabular-nums ${m.estado === 'TARDANZA' ? 'text-red-600' : 'text-slate-900'}`}>
          {m.horaEntrada ? formatearHora(m.horaEntrada) : '--:--'}
        </span>
      ),
    },
    {
      clave: 'horaSalida',
      titulo: 'Hora Salida',
      ordenable: true,
      alineacion: 'derecha',
      claseCelda: 'tabular-nums text-slate-700',
      renderizar: (m) => (m.horaSalida
        ? formatearHora(m.horaSalida)
        : m.estado === 'SIN_REGISTRO'
          ? 'Sin registro'
          : m.horaEntrada ? 'En curso' : '—'),
    },
    {
      clave: 'horaRefrigerio',
      titulo: 'Refrigerio',
      ordenable: true,
      alineacion: 'derecha',
      renderizar: (m) => (m.horaRefrigerio ? formatearHora(m.horaRefrigerio) : '—'),
    },
    {
      clave: 'horasEfectivas',
      titulo: 'Horas Efectivas',
      ordenable: true,
      alineacion: 'derecha',
      claseCelda: 'font-medium tabular-nums text-slate-700',
    },
    {
      clave: 'metodo',
      titulo: 'Método / Dispositivo',
      ordenable: true,
      claseCelda: 'text-slate-600',
      valorBusqueda: (m) => traducirMetodo(m.metodo),
      renderizar: (m) => traducirMetodo(m.metodo),
    },
    {
      clave: 'estado',
      titulo: 'Estado',
      ordenable: true,
      alineacion: 'centro',
      renderizar: (m) => <ChipEstado estado={m.estado} />,
    },
  ]

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {esEmpleado ? <BarraLateralEmpleado /> : <BarraLateral />}
      <div className="lg:pl-64">
        <Encabezado migas={['Mi Asistencia']} />

        <main className={`space-y-6 p-4 lg:p-8 ${esEmpleado ? 'pt-20 lg:pt-8' : ''}`}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl">Mi Control de Asistencia</h1>
              <p className="mt-1 text-sm text-slate-500">
                Monitoreo de asistencia en tiempo real, puntualidad del periodo y marcaciones biométricas.
              </p>
            </div>
            {detalleMarcacion && (
              <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDetalleMarcacion(null)} />
                <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                  <div className="mb-4 flex items-start justify-between">
                    <div><h2 className="text-lg font-bold text-slate-900">Detalle de marcación</h2><p className="mt-1 text-sm text-slate-500">{formatearFechaLarga(detalleMarcacion.fecha)}</p></div>
                    <button type="button" onClick={() => setDetalleMarcacion(null)} aria-label="Cerrar"><Icon icon="material-symbols:close" className="text-xl" /></button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Entrada</p><p className="mt-1 font-medium">{detalleMarcacion.horaEntrada ? formatearHora(detalleMarcacion.horaEntrada) : '--:--'}</p></div>
                    <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Salida</p><p className="mt-1 font-medium">{detalleMarcacion.horaSalida ? formatearHora(detalleMarcacion.horaSalida) : 'En curso'}</p></div>
                    <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Estado</p><div className="mt-1"><ChipEstado estado={detalleMarcacion.estado} /></div></div>
                    <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Método</p><p className="mt-1 font-medium">{traducirMetodo(detalleMarcacion.metodo)}</p></div>
                    {detalleMarcacion.motivoJustificacion && <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Motivo de justificación</p><p className="mt-1 text-sm">{detalleMarcacion.motivoJustificacion}</p></div>}
                    {detalleMarcacion.tipoJustificacion && <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Tipo</p><p className="mt-1 text-sm">{traducirTipoJustificacion(detalleMarcacion.tipoJustificacion)}</p></div>}
                    {detalleMarcacion.descripcionJustificacion && <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Descripción</p><p className="mt-1 text-sm">{detalleMarcacion.descripcionJustificacion}</p></div>}
                    {detalleMarcacion.evidenciaRuta && <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Evidencia</p><button type="button" onClick={() => abrirEvidencia(detalleMarcacion.evidenciaRuta).catch(() => mostrarToast('No se pudo abrir la evidencia', 'error'))} className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-[#148D82] hover:underline"><Icon icon="material-symbols:description" className="text-lg" />Ver PDF</button></div>}
                  </div>
                  <div className="mt-6 flex justify-end"><button type="button" onClick={() => setDetalleMarcacion(null)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cerrar</button></div>
                </div>
              </div>
            )}

            {modalReglamento && (
              <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-slate-900/40" onClick={() => setModalReglamento(false)} />
                <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                  <h2 className="text-lg font-bold text-slate-900">Reglamento de Asistencia</h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">Registre su entrada al iniciar la jornada, su refrigerio según el turno y cierre la jornada con su salida. Las tardanzas pueden justificarse desde su registro diario.</p>
                  <div className="mt-6 flex justify-end"><button type="button" onClick={() => setModalReglamento(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cerrar</button></div>
                </div>
              </div>
            )}

            {modalProblemas && (
              <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-slate-900/40" onClick={() => setModalProblemas(false)} />
                <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                  <h2 className="text-lg font-bold text-slate-900">Problemas con el marcado</h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">Verifique su conexión y que sea el horario de su turno. Si el problema continúa, contacte a Recursos Humanos.</p>
                  <div className="mt-6 flex justify-end"><button type="button" onClick={() => setModalProblemas(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cerrar</button></div>
                </div>
              </div>
            )}

            {confirmacionJustificacion && (
              <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
                <div className="absolute inset-0 bg-slate-900/45" onClick={cargandoAccion ? undefined : () => setConfirmacionJustificacion(null)} />
                <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" role="dialog" aria-modal="true">
                  <div className="mb-4 flex items-start justify-between">
                    <div><h2 className="text-lg font-bold text-slate-900">Justificar incidencia</h2><p className="mt-1 text-sm text-slate-500">{formatearFechaLarga(confirmacionJustificacion.fecha)}</p></div>
                    <button type="button" onClick={() => setConfirmacionJustificacion(null)} aria-label="Cerrar"><Icon icon="material-symbols:close" className="text-xl" /></button>
                  </div>
                  {errorJustificacion && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{errorJustificacion}</div>}
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="tipoJustificacion" className="mb-1.5 block text-sm font-medium text-slate-700">Tipo de justificación *</label>
                      <select id="tipoJustificacion" value={tipoJustificacion} onChange={(e) => { setTipoJustificacion(e.target.value); setErrorJustificacion('') }} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#148D82]">
                        <option value="">Seleccione un tipo</option>
                        {TIPOS_JUSTIFICACION.map((tipo) => <option key={tipo.valor} value={tipo.valor}>{tipo.texto}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="motivoJustificacion" className="mb-1.5 block text-sm font-medium text-slate-700">Motivo *</label>
                      <textarea id="motivoJustificacion" rows="3" value={motivoJustificacion} onChange={(e) => { setMotivoJustificacion(e.target.value); setErrorJustificacion('') }} placeholder="Describa el motivo de la incidencia..." className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#148D82]" />
                    </div>
                    <div>
                      <label htmlFor="descripcionJustificacion" className="mb-1.5 block text-sm font-medium text-slate-700">Descripción adicional</label>
                      <textarea id="descripcionJustificacion" rows="2" value={descripcionJustificacion} onChange={(e) => setDescripcionJustificacion(e.target.value)} placeholder="Detalles complementarios (opcional)..." className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#148D82]" />
                    </div>
                    <div>
                      <label htmlFor="evidenciaJustificacion" className="mb-1.5 block text-sm font-medium text-slate-700">Evidencia (PDF, máx. 5 MB)</label>
                      <div className="relative">
                        <input id="evidenciaJustificacion" type="file" accept="application/pdf" onChange={(e) => setArchivoEvidencia(e.target.files?.[0] || null)} className="w-full rounded-lg border border-slate-200 px-3 py-2 pr-9 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#CFF8EF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#157069]" />
                        {archivoEvidencia && (
                          <button
                            type="button"
                            title="Quitar archivo"
                            aria-label="Quitar archivo"
                            onClick={() => {
                              setArchivoEvidencia(null)
                              const input = document.getElementById('evidenciaJustificacion')
                              if (input) input.value = ''
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                          >
                            <Icon icon="material-symbols:close" className="text-lg" />
                          </button>
                        )}
                      </div>
                      {archivoEvidencia && <p className="mt-1 text-xs text-slate-500">{archivoEvidencia.name} ({(archivoEvidencia.size / 1024).toFixed(0)} KB)</p>}
                    </div>
                  </div>
                  <div className="mt-6 flex justify-end gap-3">
                    <button type="button" onClick={() => setConfirmacionJustificacion(null)} disabled={cargandoAccion} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancelar</button>
                    <button type="button" onClick={confirmarJustificacion} disabled={cargandoAccion} className="rounded-lg bg-[#148D82] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#157069] disabled:opacity-60">{cargandoAccion ? 'Enviando...' : 'Enviar justificación'}</button>
                  </div>
                </div>
              </div>
            )}
            {confirmacionMarcacion && (
              <ModalConfirmacion
                abierto
                titulo={`Confirmar ${confirmacionMarcacion === 'entrada'
                  ? 'registro de entrada'
                  : confirmacionMarcacion === 'salida'
                    ? 'registro de salida'
                    : 'registro de refrigerio'}`}
                mensaje={`¿Desea confirmar el ${confirmacionMarcacion === 'entrada'
                  ? 'registro de su entrada'
                  : confirmacionMarcacion === 'salida'
                    ? 'registro de su salida'
                    : 'registro de su refrigerio'}?`}
                textoConfirmar="Confirmar marcación"
                cargando={cargandoAccion}
                alCancelar={() => setConfirmacionMarcacion(null)}
                alConfirmar={confirmarMarcacion}
              />
            )}
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setFiltroMes('')
                  document.getElementById('mis-marcaciones')?.scrollIntoView({ behavior: 'smooth' })
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Icon icon="material-symbols:calendar-today" className="text-lg" />
                Periodo Actual
              </button>
              <button
                type="button"
                onClick={() => setModalReglamento(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Icon icon="material-symbols:info" className="text-lg" />
                Reglamento Interno
              </button>
            </div>
          </div>

          {(mensaje || errorAccion) && (
            <div
              className={`rounded-lg border px-4 py-3 text-sm ${mensaje
                ? 'border-[#148D82]/20 bg-[#CFF8EF] text-[#157069]'
                : 'border-red-200 bg-red-50 text-red-600'
                }`}
            >
              {mensaje || errorAccion}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <TarjetaMetrica
              etiqueta="Días Asistidos"
              valor={resumen?.diasAsistidos ?? '—'}
              icono="event_available"
              color="teal"
              pie={`${resumen?.porcentajeDias ?? 0}% del periodo`}
            />
            <TarjetaMetrica
              etiqueta="Horas Acumuladas"
              valor={resumen?.horasAcumuladas ?? '—'}
              icono="hourglass_top"
              color="azul"
            />
            <TarjetaMetrica
              etiqueta="Puntualidad"
              valor={`${resumen?.porcentajePuntualidad ?? 0}%`}
              icono="verified"
              color="teal"
              pie="Excelente"
            />
            <TarjetaMetrica
              etiqueta="Tardanzas del Mes"
              valor={resumen?.tardanzas ?? '—'}
              icono="alarm_on"
              color="ambar"
            />
          </div>

          {/* Tarjeta hero de marcación */}
          <div className="grid gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                ¡Buenos días, {sesion?.nombreCompleto?.split(' ')[0] || 'Colaborador'}!
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Jornada asignada:{' '}
                <span className="font-medium text-slate-700">
                  {jornada?.nombreTurno} ({formatearHora(String(jornada?.horaEntrada || '08:00:00'))} -{' '}
                  {formatearHora(String(jornada?.horaSalida || '17:00:00'))})
                </span>{' '}
                • {jornada?.modalidad || 'Presencial'}
              </p>

              <div className="mt-5 rounded-xl bg-[#F8FAFC] p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-600">Progreso de la Jornada Hoy</span>
                  <span className="font-semibold tabular-nums text-slate-900">{jornada?.progreso}</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full bg-[#148D82] transition-all ancho-${redondear(jornada?.porcentajeProgreso || 0)}`}
                  />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{formatearHora(String(jornada?.horaEntrada || '08:00:00'))} Entrada</span>
                  <span>Refrigerio ({formatearHora(String(jornada?.horaRefrigerio || '13:00:00'))})</span>
                  <span>{formatearHora(String(jornada?.horaSalida || '17:00:00'))} Salida</span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#13403D] bg-[#062D2C] p-6 text-white shadow-sm">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#36CBB8]">
                <span className="h-2 w-2 rounded-full bg-[#36CBB8] parpadeo" />
                Hora actual
              </div>
              <p className="mt-2 text-4xl font-bold tabular-nums tracking-wide text-[#36CBB8] reloj-vivo">
                {horaTexto}
              </p>
              <p className="mt-1 text-sm text-[#B7D4D1]">{fechaLarga}</p>

              <div className="mt-5 rounded-xl border border-[#13403D] bg-[#0D3331] p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#7FB3AD]">Estado de marcación</p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {estadoJornada === 'ENTRADA_REGISTRADA' && 'Entrada Registrada'}
                      {estadoJornada === 'JORNADA_CERRADA' && 'Jornada Cerrada'}
                      {estadoJornada === 'SIN_MARCACION' && 'Sin marcación hoy'}
                      {estadoJornada === 'AUSENTE' && 'Ausente (sin marcación)'}
                      {!estadoJornada && 'Cargando...'}
                    </p>
                  </div>
                  {jornada?.horaMarcada && (
                    <div className="text-right">
                      <p className="text-xs text-[#7FB3AD]">Hora</p>
                      <p className="text-lg font-bold tabular-nums text-[#36CBB8]">
                        {formatearHora(String(jornada.horaMarcada))}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => solicitarMarcacion('salida')}
                  disabled={!puedeMarcarSalida || cargandoAccion}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#148D82] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1DAF9F] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Icon icon="material-symbols:logout" className="text-lg" />
                  {cargandoAccion ? 'Procesando...' : 'Registrar Salida'}
                  <span className="text-xs font-normal opacity-80">
                    (Finalizar turno actual ({formatearHora(String(jornada?.horaSalida || '17:00:00'))}))
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => solicitarMarcacion('entrada')}
                    disabled={!puedeMarcarEntrada || cargandoAccion}
                    className="flex w-full items-center justify-center  gap-1.5 rounded-lg border border-[#13403D] bg-[#0D3331] px-3 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#13403D] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon icon="material-symbols:login" className="text-sm" />
                    Registrar Entrada
                  </button>
                  <button
                    type="button"
                    onClick={() => solicitarMarcacion('refrigerio')}
                    disabled={!puedeRegistrarRefrigerio || cargandoAccion}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#13403D] bg-[#0D3331] px-3 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#13403D] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Icon icon="material-symbols:free-breakfast" className="text-sm" />
                    {jornada?.horaRefrigerioRegistrado
                      ? `Refrigerio ${formatearHora(String(jornada.horaRefrigerioRegistrado))}`
                      : 'Registrar refrigerio'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setModalProblemas(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#13403D] px-4 py-2.5 text-xs font-medium text-[#B7D4D1] transition-colors hover:bg-[#0D3331] hover:text-white"
                >
                  <Icon icon="material-symbols:help" className="text-sm" />
                  ¿Problemas con el marcado?
                </button>
              </div>
            </div>
          </div>

          {/* Tabla de marcaciones del mes */}
          <div id="mis-marcaciones">
            <TablaDatos
              titulo="Mis Marcaciones del Mes"
              subtitulo="Registro auditado de lecturas biométricas, accesos y descansos laborales."
              columnas={columnasMisMarcaciones}
              datos={marcaciones}
              tamanoPagina={6}
              cargando={cargandoMarcaciones}
              error={errorMarcaciones}
              onReintentar={cargarMarcaciones}
              placeholderBuscar="Buscar por fecha o estado..."
              etiquetaTotal={`registros de ${MESES[mesSeleccionado - 1]}`}
              estadoVacio="No hay marcaciones registradas en este periodo"
              claseFila={(m) => (m.estado === 'TARDANZA' ? 'bg-red-50/40' : 'hover:bg-[#F8FAFC]')}
              filtros={(
                <>
                  <select
                    value={filtroMes}
                    onChange={(e) => setFiltroMes(e.target.value)}
                    aria-label="Seleccionar mes"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                  >
                    <option value="">{MESES[mesActual - 1]} {anioActual}</option>
                    <option value={mesActual - 1 > 0 ? mesActual - 1 : 12}>
                      {MESES[(mesActual - 2 + 12) % 12]} {mesActual - 1 > 0 ? anioActual : anioActual - 1}
                    </option>
                    <option value={mesActual + 1 <= 12 ? mesActual + 1 : 1}>
                      {MESES[mesActual % 12]} {mesActual + 1 <= 12 ? anioActual : anioActual + 1}
                    </option>
                  </select>
                  <select
                    value={filtroEstado}
                    onChange={(e) => setFiltroEstado(e.target.value)}
                    aria-label="Filtrar por estado"
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                  >
                    <option value="">Todos los estados</option>
                    <option value="PUNTUAL">Puntual</option>
                    <option value="TARDANZA">Tardanza</option>
                    <option value="JUSTIFICADA">Justificada / Permiso</option>
                  </select>
                </>
              )}
              acciones={(m) => (
                <div className="flex items-center justify-end gap-1">
                  <button type="button" title="Ver detalles de lectura" onClick={() => setDetalleMarcacion(m)} className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#148D82]">
                    <Icon icon="material-symbols:visibility" className="text-lg" />
                  </button>
                  {m.estado === 'TARDANZA' && (
                    <button type="button" title="Justificar incidencia" onClick={() => solicitarJustificacion(m)} className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#148D82]">
                      <Icon icon="material-symbols:edit-note" className="text-lg" />
                    </button>
                  )}
                  {m.estado === 'JUSTIFICADA' && (
                    <button type="button" title="Ver resolución de permiso" onClick={() => setDetalleMarcacion(m)} className="rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#148D82]">
                      <Icon icon="material-symbols:assignment" className="text-lg" />
                    </button>
                  )}
                </div>
              )}
            />
          </div>
        </main>
      </div>
    </div>
  )
}

function redondear(valor) {
  return Math.min(100, Math.max(0, Math.round(valor / 5) * 5))
}

function esHoy(iso) {
  return iso === new Date().toISOString().slice(0, 10)
}
