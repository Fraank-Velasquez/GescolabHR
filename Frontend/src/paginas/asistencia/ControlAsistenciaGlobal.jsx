import { useCallback, useEffect, useState } from 'react'
import { Icon } from '@iconify/react'
import BarraLateral from '../../componentes/BarraLateral'
import ChipEstado from '../../componentes/ChipEstado'
import Encabezado from '../../componentes/Encabezado'
import TablaDatos from '../../componentes/TablaDatos'
import TarjetaMetrica from '../../componentes/TarjetaMetrica'
import ModalConfirmacion from '../../componentes/ModalConfirmacion'
import { useToast } from '../../componentes/Toast'
import { listarDepartamentos } from '../../servicios/departamentoServicio'
import { obtenerEmpleado } from '../../servicios/empleadoServicio'
import {
  justificarAsistencia,
  listarAsistencias,
  listarColaboradoresEnDescanso,
  obtenerResumenAsistenciaGlobal,
  subirEvidencia,
  abrirEvidencia,
} from '../../servicios/asistenciaServicio'
import {
  fechaIso,
  formatearFecha,
  formatearHora,
  traducirMetodo,
  traducirTipoJustificacion,
} from '../../utilidades/formato'

const TIPOS_JUSTIFICACION = [
  { valor: 'ENFERMEDAD', texto: 'Enfermedad' },
  { valor: 'ACCIDENTE_LABORAL', texto: 'Accidente laboral' },
  { valor: 'ASUNTOS_FAMILIARES', texto: 'Asuntos familiares' },
  { valor: 'TRAMITE_PERSONAL', texto: 'Trámite personal' },
  { valor: 'OTRO', texto: 'Otro' },
]

const NOMBRES_DIAS = {
  MONDAY: 'Lunes',
  TUESDAY: 'Martes',
  WEDNESDAY: 'Miércoles',
  THURSDAY: 'Jueves',
  FRIDAY: 'Viernes',
  SATURDAY: 'Sábado',
  SUNDAY: 'Domingo',
}

// Supervisión global de marcaciones con filtros y acciones de auditoría
export default function ControlAsistenciaGlobal() {
  const { mostrarToast } = useToast()
  const [marcaciones, setMarcaciones] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [resumen, setResumen] = useState(null)
  const [departamentos, setDepartamentos] = useState([])
  const [pagina, setPagina] = useState(0)
  const [buscar, setBuscar] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [filtroDepartamento, setFiltroDepartamento] = useState('')
  const [rango, setRango] = useState('hoy')
  const [fechaSeleccionada, setFechaSeleccionada] = useState(() => fechaIso())
  const [orden, setOrden] = useState({ columna: 'fecha', direccion: 'desc' })
  const [cargandoTabla, setCargandoTabla] = useState(true)
  const [errorTabla, setErrorTabla] = useState('')
  const [modalJustificar, setModalJustificar] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [tipoJustificacion, setTipoJustificacion] = useState('')
  const [descripcionJustificacion, setDescripcionJustificacion] = useState('')
  const [archivoEvidencia, setArchivoEvidencia] = useState(null)
  const [errorJustificacion, setErrorJustificacion] = useState('')
  const [cargandoAccion, setCargandoAccion] = useState(false)
  const [confirmacion, setConfirmacion] = useState(null)
  const [detalleJustificacion, setDetalleJustificacion] = useState(null)
  const [horarioEmpleado, setHorarioEmpleado] = useState(null)
  const [cargandoHorario, setCargandoHorario] = useState(false)

  const hoy = new Date()
  const fechaHoy = fechaIso(hoy)

  function obtenerInicioSemana() {
    const diaSemana = hoy.getDay() || 7
    const inicio = new Date(hoy)
    inicio.setDate(hoy.getDate() - diaSemana + 1)
    return fechaIso(inicio)
  }

  function obtenerFinSemana() {
    const inicio = new Date(`${obtenerInicioSemana()}T00:00:00`)
    inicio.setDate(inicio.getDate() + 6)
    return fechaIso(inicio)
  }

  const cargar = useCallback(async (pag = 0) => {
    const esFiltroDescanso = filtroEstado === 'DIA_DESCANSO'
    const fechaDesde = rango === 'semana' && !esFiltroDescanso ? obtenerInicioSemana() : undefined
    const fechaHasta = rango === 'semana' && !esFiltroDescanso ? obtenerFinSemana() : undefined
    const fechaDia = rango === 'dia' || esFiltroDescanso ? fechaSeleccionada : undefined
    const fechaConsulta = esFiltroDescanso ? fechaSeleccionada : rango === 'hoy' ? fechaHoy : fechaDia
    setCargandoTabla(true)
    setErrorTabla('')
    try {
      const [paginaDatos, resumenDatos, listaDepartamentos] = await Promise.all([
        esFiltroDescanso
          ? listarColaboradoresEnDescanso({
            fecha: fechaConsulta,
            departamento: filtroDepartamento || undefined,
            buscar: buscar || undefined,
            pagina: pag,
            tamano: 10,
          })
          : listarAsistencias({
            fecha: fechaConsulta,
            fechaDesde,
            fechaHasta,
            estado: filtroEstado || undefined,
            departamento: filtroDepartamento || undefined,
            buscar: buscar || undefined,
            pagina: pag,
            tamano: 10,
            ordenarPor: orden.columna,
            direccion: orden.direccion,
          }),
        obtenerResumenAsistenciaGlobal(
          rango === 'hoy' ? fechaHoy : fechaDia,
          fechaDesde,
          fechaHasta,
        ),
        listarDepartamentos(),
      ])
      setMarcaciones(paginaDatos)
      setResumen(resumenDatos)
      setDepartamentos(listaDepartamentos)
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudieron cargar las asistencias'
      setErrorTabla(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargandoTabla(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rango, fechaSeleccionada, fechaHoy, filtroEstado, filtroDepartamento, buscar, orden, mostrarToast])

  useEffect(() => {
    cargar(pagina)
  }, [cargar, pagina])

  async function aplicarAccion(id, accion) {
    if (accion === 'justificar') {
      const marcacion = marcaciones.content.find((item) => item.id === id)
      setModalJustificar({ id, estado: marcacion?.estado })
      setMotivo('')
      setTipoJustificacion('')
      setDescripcionJustificacion('')
      setArchivoEvidencia(null)
      setErrorJustificacion('')
      return
    }
  }

  async function verHorario(idEmpleado) {
    setCargandoHorario(true)
    try {
      setHorarioEmpleado(await obtenerEmpleado(idEmpleado))
    } catch (error) {
      mostrarToast(error.response?.data?.mensaje || 'No se pudo cargar el horario del colaborador', 'error')
    } finally {
      setCargandoHorario(false)
    }
  }

  function confirmarJustificacion() {
    if (!tipoJustificacion) {
      setErrorJustificacion('Seleccione el tipo de justificación')
      return
    }
    if (motivo.trim().length < 5) {
      setErrorJustificacion('El motivo debe tener al menos 5 caracteres')
      return
    }
    setConfirmacion({
      tipo: 'justificacion',
      titulo: 'Confirmar justificación',
      mensaje: `¿Desea guardar la justificación y cambiar esta ${modalJustificar?.estado === 'AUSENTE' ? 'falta' : 'tardanza'} a JUSTIFICADA?`,
      peligroso: false,
    })
  }

  async function ejecutarConfirmacion() {
    if (!confirmacion) return
    setCargandoAccion(true)
    try {
      if (confirmacion.tipo === 'justificacion') {
        let evidenciaRuta = null
        if (archivoEvidencia) evidenciaRuta = await subirEvidencia(archivoEvidencia)
        await justificarAsistencia(modalJustificar.id, {
          tipo: tipoJustificacion,
          motivo: motivo.trim(),
          descripcion: descripcionJustificacion.trim() || null,
          evidenciaRuta,
        })
        setModalJustificar(null)
        mostrarToast('Incidencia justificada correctamente')
      }
      setConfirmacion(null)
      await cargar(pagina)
    } catch (error) {
      const mensaje = error.response?.data?.mensaje
        || (confirmacion.tipo === 'justificacion'
          ? 'No se pudo justificar la marcación'
          : 'No se pudo registrar la marcación')
      setConfirmacion(null)
      if (confirmacion.tipo === 'justificacion') setErrorJustificacion(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargandoAccion(false)
    }
  }

  const pilulas = [
    { valor: '', texto: `Todos (${(resumen?.puntuales ?? 0) + (resumen?.tardanzas ?? 0) + (resumen?.ausentes ?? 0) + (resumen?.sinRegistro ?? 0)})` },
    { valor: 'PUNTUAL', texto: `Puntuales (${resumen?.puntuales ?? 0})` },
    { valor: 'TARDANZA', texto: `Tardanzas (${resumen?.tardanzas ?? 0})` },
    { valor: 'AUSENTE', texto: `Ausentes (${resumen?.ausentes ?? 0})` },
    { valor: 'SIN_REGISTRO', texto: `Sin registro (${resumen?.sinRegistro ?? 0})` },
    { valor: 'DIA_DESCANSO', texto: 'Día de descanso' },
  ]

  const subtituloFiltro = `Filtro aplicado: ${rango === 'hoy'
    ? `Jornada ${fechaHoy.split('-').reverse().join('/')}`
    : rango === 'semana'
      ? `Semana ${obtenerInicioSemana().split('-').reverse().join('/')} - ${obtenerFinSemana().split('-').reverse().join('/')}`
      : `Jornada ${fechaSeleccionada.split('-').reverse().join('/')}`}`

  const columnasAsistencia = [
    {
      clave: 'nombreColaborador',
      titulo: 'Colaborador',
      ordenable: true,
      ocultable: false,
      renderizar: (m) => (
        <div>
          <p className="font-medium text-slate-900">{m.nombreColaborador}</p>
          <p className="text-xs text-slate-500">{m.cargo} • DNI {m.dni}</p>
        </div>
      ),
    },
    { clave: 'departamento', titulo: 'Área', ordenable: true, claseCelda: 'text-slate-600' },
    {
      clave: 'fecha',
      titulo: 'Fecha',
      ordenable: true,
      claseCelda: 'text-slate-600',
      renderizar: (m) => formatearFecha(m.fecha),
    },
    {
      clave: 'horaEntrada',
      titulo: 'Entrada',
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
      titulo: 'Salida',
      ordenable: true,
      alineacion: 'derecha',
      claseCelda: 'tabular-nums text-slate-700',
      renderizar: (m) => (m.horaSalida
        ? formatearHora(m.horaSalida)
        : m.estado === 'SIN_REGISTRO'
          ? 'Sin registro'
          : m.horaEntrada ? 'En curso' : '--:--'),
    },
    {
      clave: 'horasEfectivas',
      titulo: 'Horas Efectivas',
      alineacion: 'derecha',
      renderizar: (m) => (
        <span className={`font-medium tabular-nums ${m.horasEfectivas === '0h 00m' ? 'text-red-600' : 'text-slate-700'}`}>
          {m.horasEfectivas}
        </span>
      ),
    },
    {
      clave: 'metodo',
      titulo: 'Método / Dispositivo',
      ordenable: true,
      claseCelda: 'text-slate-600',
      renderizar: (m) => (m.estado === 'DIA_DESCANSO'
        ? 'No aplica'
        : m.horaEntrada ? traducirMetodo(m.metodo) : 'Sin registro de marcación'),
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
      <BarraLateral />
      <div className="lg:pl-64">
        <Encabezado migas={['Control de Asistencia']} />

        <main className="space-y-6 p-4 lg:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl">Control de Asistencia </h1>
              <p className="mt-1 max-w-3xl text-sm text-slate-500">
                Supervisión de ingresos, salidas, puntualidad y auditoría de justificaciones
                para toda la organización.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <TarjetaMetrica
              etiqueta="Puntuales Hoy"
              valor={resumen?.puntuales ?? '—'}
              icono="check_circle"
              color="teal"
              pie={`${resumen?.porcentajePuntuales ?? 0}% de colaboradores presentes a tiempo`}
            />
            <TarjetaMetrica
              etiqueta="Tardanzas"
              valor={resumen?.tardanzas ?? '—'}
              icono="schedule"
              color="ambar"
              pie={`${resumen?.tardanzasSinJustificar ?? 0} sin justificar`}
            />
            <TarjetaMetrica
              etiqueta="Ausentes"
              valor={resumen?.ausentes ?? '—'}
              icono="person_off"
              color="rojo"
            />
          </div>

          {/* Píldoras rápidas de estado */}
          <div className="flex flex-wrap gap-2">
            {pilulas.map((pilula) => (
              <button
                key={pilula.texto}
                type="button"
                onClick={() => {
                  setFiltroEstado(pilula.valor)
                  if (pilula.valor === 'DIA_DESCANSO') setRango('dia')
                  setPagina(0)
                }}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                  filtroEstado === pilula.valor
                    ? 'border-[#148D82] bg-[#F1FCF9] text-[#148D82]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                {pilula.texto}
              </button>
            ))}
          </div>

          {/* Tabla de marcaciones diarias */}
          <TablaDatos
            titulo="Registro de Marcaciones Diarias"
            subtitulo={subtituloFiltro}
            cabeceraDerecha={(
              <button type="button" onClick={() => cargar(pagina)} className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100" aria-label="Actualizar">
                <Icon icon="material-symbols:refresh" className="text-xl" />
              </button>
            )}
            columnas={columnasAsistencia}
            datos={marcaciones.content}
            pagina={pagina}
            totalPaginas={marcaciones.totalPages || 1}
            totalElementos={marcaciones.totalElements}
            tamanoPagina={10}
            cargando={cargandoTabla}
            error={errorTabla}
            onReintentar={() => cargar(pagina)}
            onPagina={setPagina}
            orden={orden}
            onOrden={(columna, direccion) => { setOrden({ columna, direccion }); setPagina(0) }}
            onBuscar={(texto) => { setBuscar(texto); setPagina(0) }}
            placeholderBuscar="Buscar por colaborador, documento o cargo..."
            etiquetaTotal="registros auditados"
            estadoVacio="No hay marcaciones para los filtros seleccionados"
            claseFila={(m) => (
              m.estado === 'AUSENTE'
                ? 'bg-red-50/50'
                : m.estado === 'TARDANZA'
                  ? 'bg-amber-50/40'
                  : m.estado === 'SIN_REGISTRO'
                    ? 'bg-slate-50'
                    : m.estado === 'DIA_DESCANSO'
                      ? 'bg-sky-50/50'
                  : 'hover:bg-[#F8FAFC]'
            )}
            filtros={(
              <>
                <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
                  <Icon icon="material-symbols:calendar-today" className="text-xl text-slate-400" />
                  <input
                    type="date"
                    value={fechaSeleccionada}
                    onChange={(evento) => {
                      setFechaSeleccionada(evento.target.value)
                      setRango('dia')
                      setPagina(0)
                    }}
                    className="border-0 bg-transparent text-sm font-medium text-slate-700 outline-none"
                    aria-label="Buscar asistencia por fecha"
                  />
                </label>

                <div className="flex overflow-hidden rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => { setRango('hoy'); setFechaSeleccionada(fechaHoy); setPagina(0) }}
                    className={`px-3.5 py-2 text-sm font-medium transition-colors ${
                      rango === 'hoy' ? 'bg-[#148D82] text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Hoy
                  </button>
                  <button
                    type="button"
                    onClick={() => { setRango('semana'); setPagina(0) }}
                    className={`px-3.5 py-2 text-sm font-medium transition-colors ${
                      rango === 'semana' ? 'bg-[#148D82] text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Semana
                  </button>
                </div>

                <select
                  value={filtroDepartamento}
                  onChange={(e) => { setFiltroDepartamento(e.target.value); setPagina(0) }}
                  aria-label="Filtrar por departamento"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                >
                  <option value="">Todos los Departamentos</option>
                  {departamentos.map((d) => (
                    <option key={d.id} value={d.id}>{d.nombre}</option>
                  ))}
                </select>
              </>
            )}
            acciones={(m) => (
              <div className="flex flex-col items-end gap-1">
                {(m.estado === 'TARDANZA' || m.estado === 'AUSENTE') && (
                  <button
                    type="button"
                    onClick={() => aplicarAccion(m.id, 'justificar')}
                    title={m.estado === 'TARDANZA' ? 'Justificar tardanza' : 'Justificar falta'}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#148D82] transition-colors hover:bg-[#F1FCF9]"
                  >
                    <Icon icon="material-symbols:edit-note" className="text-sm" />
                    Justificar
                  </button>
                )}
                {m.estado === 'JUSTIFICADA' && (
                  <button
                    type="button"
                    onClick={() => setDetalleJustificacion(m)}
                    title="Ver detalles de la justificación"
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#148D82] transition-colors hover:bg-[#F1FCF9]"
                  >
                    <Icon icon="material-symbols:visibility" className="text-sm" />
                    Ver detalles
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => verHorario(m.idEmpleado)}
                  disabled={cargandoHorario}
                  title="Ver horario asignado"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
                >
                  <Icon icon="material-symbols:schedule" className="text-sm" />
                  Ver horario
                </button>
              </div>
            )}
          />
        </main>
      </div>

      {/* Modal de justificación de tardanza */}
      {modalJustificar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setModalJustificar(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {modalJustificar?.estado === 'AUSENTE' ? 'Justificar falta' : 'Justificar tardanza'}
              </h2>
              <button
                type="button"
                onClick={() => setModalJustificar(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Cerrar"
              >
                <Icon icon="material-symbols:close" className="text-xl" />
              </button>
            </div>

            <label htmlFor="tipoJustificacion" className="mb-1.5 block text-sm font-medium text-slate-700">
              Tipo de justificación *
            </label>
            <select
              id="tipoJustificacion"
              value={tipoJustificacion}
              onChange={(e) => { setTipoJustificacion(e.target.value); setErrorJustificacion('') }}
              className={`mb-3 w-full rounded-lg border px-3 py-2.5 text-sm outline-none ${
                errorJustificacion && !tipoJustificacion ? 'border-red-500' : 'border-slate-200 focus:border-[#148D82]'
              }`}
            >
              <option value="">Seleccione un tipo</option>
              {TIPOS_JUSTIFICACION.map((tipo) => <option key={tipo.valor} value={tipo.valor}>{tipo.texto}</option>)}
            </select>

            <label htmlFor="motivo" className="mb-1.5 block text-sm font-medium text-slate-700">
              Motivo de la justificación *
            </label>
            <textarea
              id="motivo"
              rows="3"
              value={motivo}
              onChange={(e) => { setMotivo(e.target.value); setErrorJustificacion('') }}
              placeholder="Describa el motivo de la tardanza o falta..."
              className={`w-full rounded-lg border px-3 py-2.5 text-sm outline-none transition-shadow placeholder:text-slate-400 ${
                errorJustificacion && motivo.trim().length < 5
                  ? 'border-red-500 focus:ring-2 focus:ring-red-100'
                  : 'border-slate-200 focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15'
              }`}
            />

            <label htmlFor="descripcionJustificacion" className="mb-1.5 mt-3 block text-sm font-medium text-slate-700">
              Descripción adicional
            </label>
            <textarea
              id="descripcionJustificacion"
              rows="2"
              value={descripcionJustificacion}
              onChange={(e) => setDescripcionJustificacion(e.target.value)}
              placeholder="Detalles complementarios (opcional)..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:border-[#148D82]"
            />

            <label htmlFor="evidenciaJustificacion" className="mb-1.5 mt-3 block text-sm font-medium text-slate-700">
              Evidencia (PDF, máx. 5 MB)
            </label>
            <div className="relative">
              <input
                id="evidenciaJustificacion"
                type="file"
                accept="application/pdf"
                onChange={(e) => setArchivoEvidencia(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 pr-9 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#CFF8EF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#157069]"
              />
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
            {errorJustificacion && <p className="mt-1 text-xs text-red-600">{errorJustificacion}</p>}

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalJustificar(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarJustificacion}
                disabled={cargandoAccion}
                className="rounded-lg bg-[#148D82] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#157069] disabled:opacity-60"
              >
                {cargandoAccion ? 'Guardando...' : 'Confirmar Justificación'}
              </button>
            </div>
          </div>
        </div>
      )}

      {detalleJustificacion && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDetalleJustificacion(null)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between">
              <div><h2 className="text-lg font-bold text-slate-900">Detalle de justificación</h2><p className="mt-1 text-sm text-slate-500">{detalleJustificacion.nombreColaborador} · {formatearFecha(detalleJustificacion.fecha)}</p></div>
              <button type="button" onClick={() => setDetalleJustificacion(null)} aria-label="Cerrar"><Icon icon="material-symbols:close" className="text-xl" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Tipo</p><p className="mt-1 text-sm font-medium">{traducirTipoJustificacion(detalleJustificacion.tipoJustificacion)}</p></div>
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Estado</p><div className="mt-1"><ChipEstado estado={detalleJustificacion.estado} /></div></div>
              <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Motivo</p><p className="mt-1 text-sm">{detalleJustificacion.motivoJustificacion}</p></div>
              {detalleJustificacion.descripcionJustificacion && <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Descripción</p><p className="mt-1 text-sm">{detalleJustificacion.descripcionJustificacion}</p></div>}
              {detalleJustificacion.evidenciaRuta && <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Evidencia</p><button type="button" onClick={() => abrirEvidencia(detalleJustificacion.evidenciaRuta).catch(() => mostrarToast('No se pudo abrir la evidencia', 'error'))} className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-[#148D82] hover:underline"><Icon icon="material-symbols:description" className="text-lg" />Ver PDF</button></div>}
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Justificado por</p><p className="mt-1 text-sm font-medium">{detalleJustificacion.justificadoPorNombre || '—'}</p></div>
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Fecha de justificación</p><p className="mt-1 text-sm font-medium tabular-nums">{detalleJustificacion.fechaJustificacion ? new Date(detalleJustificacion.fechaJustificacion).toLocaleString('es-PE') : '—'}</p></div>
            </div>
            <div className="mt-6 flex justify-end"><button type="button" onClick={() => setDetalleJustificacion(null)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cerrar</button></div>
          </div>
        </div>
      )}

      {horarioEmpleado && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setHorarioEmpleado(null)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Horario del colaborador</h2>
                <p className="mt-1 text-sm text-slate-500">{horarioEmpleado.nombreCompleto}</p>
              </div>
              <button type="button" onClick={() => setHorarioEmpleado(null)} aria-label="Cerrar">
                <Icon icon="material-symbols:close" className="text-xl" />
              </button>
            </div>
            <div className="space-y-3">
              <p className="text-sm font-semibold text-slate-800">{horarioEmpleado.nombreTurno || 'Sin horario asignado'}</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Entrada</p>
                  <p className="mt-1 text-sm font-medium">{horarioEmpleado.horaEntrada ? formatearHora(horarioEmpleado.horaEntrada) : '—'}</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Salida</p>
                  <p className="mt-1 text-sm font-medium">{horarioEmpleado.horaSalida ? formatearHora(horarioEmpleado.horaSalida) : '—'}</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Refrigerio</p>
                  <p className="mt-1 text-sm font-medium">{horarioEmpleado.horaRefrigerio ? formatearHora(horarioEmpleado.horaRefrigerio) : '—'}</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Modalidad</p>
                  <p className="mt-1 text-sm font-medium">{horarioEmpleado.modalidadTurno || '—'}</p>
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3">
                <p className="text-xs text-slate-500">Días de descanso</p>
                <p className="mt-1 text-sm font-medium">
                  {horarioEmpleado.diasDescanso?.length
                    ? horarioEmpleado.diasDescanso.map((dia) => NOMBRES_DIAS[dia] || dia).join(', ')
                    : 'No configurados'}
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setHorarioEmpleado(null)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cerrar</button>
            </div>
          </div>
        </div>
      )}

      <ModalConfirmacion
        abierto={Boolean(confirmacion)}
        titulo={confirmacion?.titulo}
        mensaje={confirmacion?.mensaje}
        textoConfirmar="Confirmar"
        peligroso={confirmacion?.peligroso}
        cargando={cargandoAccion}
        alCancelar={() => setConfirmacion(null)}
        alConfirmar={ejecutarConfirmacion}
      />
    </div>
  )
}
