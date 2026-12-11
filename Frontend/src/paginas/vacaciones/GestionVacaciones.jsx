import { useCallback, useEffect, useState } from 'react'
import { Icon } from '@iconify/react'
import BarraLateral from '../../componentes/BarraLateral'
import ChipEstado from '../../componentes/ChipEstado'
import Encabezado from '../../componentes/Encabezado'
import TablaDatos from '../../componentes/TablaDatos'
import TarjetaMetrica from '../../componentes/TarjetaMetrica'
import ModalConfirmacion from '../../componentes/ModalConfirmacion'
import { useToast } from '../../componentes/Toast'
import BuscadorEmpleado from '../../componentes/BuscadorEmpleado'
import { listarDepartamentos } from '../../servicios/departamentoServicio'
import { obtenerVacaciones } from '../../servicios/empleadoServicio'
import { subirEvidencia, abrirEvidencia } from '../../servicios/asistenciaServicio'
import {
  aprobarSolicitud,
  crearSolicitud,
  listarSolicitudes,
  listarSubtipos,
  obtenerContadoresSolicitudes,
  obtenerResumenSolicitudes,
  rechazarSolicitud,
} from '../../servicios/solicitudServicio'
import { fechaIso, calcularDias, formatearDias } from '../../utilidades/formato'

const PESTANAS = [
  { valor: 'PENDIENTE', texto: 'Pendientes de Aprobación' },
  { valor: 'APROBADA', texto: 'Aprobadas' },
  { valor: 'RECHAZADA', texto: 'Rechazadas' },
  { valor: '', texto: 'Historial Completo' },
]

const TIPOS = [
  { valor: 'VACACIONES', texto: 'Vacaciones', icono: 'beach-access' },
  { valor: 'DESCANSO_MEDICO', texto: 'Descanso Médico', icono: 'medical-services' },
  { valor: 'PERMISO_PERSONAL', texto: 'Permiso Personal', icono: 'person' },
  { valor: 'CAPACITACION', texto: 'Capacitación', icono: 'school' },
]

function mensajeBloqueoVacaciones(vacaciones) {
  if (vacaciones.antiguedadMeses < 12) {
    return `Aún no puede solicitar vacaciones: requiere 12 meses de antigüedad (tiene ${vacaciones.antiguedadMeses} meses)`
  }
  if (vacaciones.empleadoActivo === false) {
    return 'El estado actual del colaborador no permite solicitar vacaciones'
  }
  return 'No tiene saldo vacacional disponible'
}

// Supervisión y aprobación de solicitudes de ausencia del personal
export default function GestionVacaciones() {
  const { mostrarToast } = useToast()
  const [solicitudes, setSolicitudes] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [contadores, setContadores] = useState(null)
  const [resumen, setResumen] = useState(null)
  const [departamentos, setDepartamentos] = useState([])
  const [pestana, setPestana] = useState('PENDIENTE')
  const [buscar, setBuscar] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('')
  const [filtroDepartamento, setFiltroDepartamento] = useState('')
  const [pagina, setPagina] = useState(0)
  const [orden, setOrden] = useState({ columna: 'fechaInicio', direccion: 'desc' })
  const [cargandoTabla, setCargandoTabla] = useState(true)
  const [errorTabla, setErrorTabla] = useState('')
  const [errorAccion, setErrorAccion] = useState('')
  const [confirmacion, setConfirmacion] = useState(null)
  const [detalleSolicitud, setDetalleSolicitud] = useState(null)
  const [modalNueva, setModalNueva] = useState(false)
  const [nombreEmpleadoSolicitud, setNombreEmpleadoSolicitud] = useState('')
  const [cargandoAccion, setCargandoAccion] = useState(false)
  const [observacion, setObservacion] = useState('')
  const [subtipos, setSubtipos] = useState([])
  const [subSubtipos, setSubSubtipos] = useState([])
  const [vacaciones, setVacaciones] = useState(null)
  const [archivoEvidencia, setArchivoEvidencia] = useState(null)
  const [agregarEvidencia, setAgregarEvidencia] = useState(false)
  const [formNueva, setFormNueva] = useState({
    idEmpleado: '',
    tipo: 'VACACIONES',
    idSubtipo: '',
    idSubSubtipo: '',
    fechaInicio: '',
    fechaFin: '',
    motivo: '',
    descripcion: '',
  })

  const cargar = useCallback(async (pag = 0) => {
    setCargandoTabla(true)
    setErrorTabla('')
    try {
      const [paginaDatos, contadoresDatos, resumenDatos, listaDepartamentos] = await Promise.all([
        listarSolicitudes({
          estado: pestana || undefined,
          tipo: filtroTipo || undefined,
          departamento: filtroDepartamento || undefined,
          buscar: buscar || undefined,
          pagina: pag,
          ordenarPor: orden.columna,
          direccion: orden.direccion,
        }),
        obtenerContadoresSolicitudes(),
        obtenerResumenSolicitudes(),
        listarDepartamentos(),
      ])
      setSolicitudes(paginaDatos)
      setContadores(contadoresDatos)
      setResumen(resumenDatos)
      setDepartamentos(listaDepartamentos)
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudieron cargar las solicitudes'
      setErrorTabla(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargandoTabla(false)
    }
  }, [pestana, filtroTipo, filtroDepartamento, buscar, orden, mostrarToast])

  useEffect(() => {
    cargar(pagina)
  }, [cargar, pagina])

  // Cascada de subtipos al cambiar el tipo de solicitud
  useEffect(() => {
    let cancelado = false
    setSubtipos([])
    setSubSubtipos([])
    if (!formNueva.tipo) return undefined
    listarSubtipos(formNueva.tipo)
      .then((datos) => { if (!cancelado) setSubtipos(datos) })
      .catch(() => { if (!cancelado) setSubtipos([]) })
    return () => { cancelado = true }
  }, [formNueva.tipo])

  // Sub-subtipos al elegir un subtipo con hijos
  useEffect(() => {
    let cancelado = false
    setSubSubtipos([])
    if (!formNueva.idSubtipo) return undefined
    listarSubtipos(formNueva.tipo, formNueva.idSubtipo)
      .then((datos) => { if (!cancelado) setSubSubtipos(datos) })
      .catch(() => { if (!cancelado) setSubSubtipos([]) })
    return () => { cancelado = true }
  }, [formNueva.idSubtipo, formNueva.tipo])

  // Saldo vacacional al elegir VACACIONES + colaborador
  useEffect(() => {
    let cancelado = false
    setVacaciones(null)
    if (formNueva.tipo !== 'VACACIONES' || !formNueva.idEmpleado) return undefined
    obtenerVacaciones(Number(formNueva.idEmpleado))
      .then((datos) => { if (!cancelado) setVacaciones(datos) })
      .catch(() => { if (!cancelado) setVacaciones(null) })
    return () => { cancelado = true }
  }, [formNueva.tipo, formNueva.idEmpleado])

  function solicitarAccion(solicitud, accion) {
    setObservacion('')
    setConfirmacion({
      tipo: accion,
      solicitud,
      titulo: accion === 'aprobar' ? 'Aprobar solicitud' : 'Rechazar solicitud',
      mensaje: accion === 'aprobar'
        ? `¿Desea aprobar la solicitud de "${solicitud.nombreColaborador}"?`
        : `¿Desea rechazar la solicitud de "${solicitud.nombreColaborador}"?`,
      peligroso: accion === 'rechazar',
    })
  }

  async function ejecutarConfirmacion() {
    if (!confirmacion) return
    setCargandoAccion(true)
    setErrorAccion('')
    try {
      if (confirmacion.tipo === 'aprobar') {
        await aprobarSolicitud(confirmacion.solicitud.id, observacion.trim() || 'Aprobado por RR.HH.')
        mostrarToast('Solicitud aprobada correctamente')
      } else if (confirmacion.tipo === 'rechazar') {
        await rechazarSolicitud(confirmacion.solicitud.id, observacion.trim() || 'Rechazado por RR.HH.')
        mostrarToast('Solicitud rechazada correctamente')
      }
      setConfirmacion(null)
      await cargar(pagina)
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudo procesar la solicitud'
      setErrorAccion(mensaje)
      setConfirmacion(null)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargandoAccion(false)
    }
  }

  async function abrirNuevaSolicitud() {
    setFormNueva({
      idEmpleado: '', tipo: 'VACACIONES', idSubtipo: '', idSubSubtipo: '',
      fechaInicio: '', fechaFin: '', motivo: '', descripcion: '',
    })
    setNombreEmpleadoSolicitud('')
    limpiarEvidencia()
    setAgregarEvidencia(false)
    setVacaciones(null)
    setErrorAccion('')
    setModalNueva(true)
  }

  function limpiarEvidencia() {
    setArchivoEvidencia(null)
    const input = document.getElementById('evidenciaSolicitud')
    if (input) input.value = ''
  }

  async function guardarNuevaSolicitud(evento) {
    evento.preventDefault()
    if (formNueva.tipo === 'DESCANSO_MEDICO' && !archivoEvidencia) {
      setErrorAccion('Debe adjuntar la evidencia en PDF para una solicitud por descanso médico')
      return
    }
    if (!formNueva.idEmpleado || !formNueva.fechaInicio || !formNueva.fechaFin || formNueva.motivo.trim().length < 5) {
      setErrorAccion('Complete colaborador, periodo y motivo (mínimo 5 caracteres)')
      return
    }
    if (formNueva.fechaInicio < fechaIso()) {
      setErrorAccion('La fecha de inicio no puede ser anterior a la fecha actual')
      mostrarToast('La fecha de inicio no puede ser anterior a la fecha actual', 'error')
      return
    }
    const dias = calcularDias(formNueva.fechaInicio, formNueva.fechaFin)
    if (formNueva.tipo === 'VACACIONES' && vacaciones) {
      if (!vacaciones.puedeSolicitar) {
        setErrorAccion(mensajeBloqueoVacaciones(vacaciones))
        return
      }
      if (dias > Number(vacaciones.saldo)) {
        setErrorAccion(`Los días solicitados (${dias}) superan el saldo disponible (${formatearDias(vacaciones.saldo)} días)`)
        return
      }
    }
    setCargandoAccion(true)
    try {
      let evidenciaRuta = null
      if (archivoEvidencia && evidenciaHabilitada) evidenciaRuta = await subirEvidencia(archivoEvidencia)
      await crearSolicitud({
        ...formNueva,
        idEmpleado: Number(formNueva.idEmpleado),
        idSubtipo: formNueva.idSubtipo ? Number(formNueva.idSubtipo) : null,
        idSubSubtipo: formNueva.idSubSubtipo ? Number(formNueva.idSubSubtipo) : null,
        descripcion: formNueva.descripcion.trim() || null,
        evidenciaRuta,
      })
      setModalNueva(false)
      setErrorAccion('')
      await cargar(0)
      setPagina(0)
      mostrarToast('Solicitud registrada correctamente')
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudo registrar la solicitud'
      setErrorAccion(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargandoAccion(false)
    }
  }

  const evidenciaObligatoria = formNueva.tipo === 'DESCANSO_MEDICO'
  const evidenciaHabilitada = evidenciaObligatoria || agregarEvidencia

  const columnasSolicitudes = [
    {
      clave: 'nombreColaborador',
      titulo: 'Colaborador',
      ordenable: true,
      ocultable: false,
      renderizar: (s) => (
        <div>
          <p className="font-medium text-slate-900">{s.nombreColaborador}</p>
          <p className="text-xs text-slate-500">{s.cargo} • {s.departamento}</p>
        </div>
      ),
    },
    {
      clave: 'tipo',
      titulo: 'Tipo de Solicitud',
      ordenable: true,
      renderizar: (s) => {
        const tipoInfo = TIPOS.find((t) => t.valor === s.tipo)
        return (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
            <Icon icon={`material-symbols:${tipoInfo?.icono}`} className="text-sm" />
            {tipoInfo?.texto || s.tipo}
          </span>
        )
      },
    },
    {
      clave: 'subtipo',
      titulo: 'Subtipo',
      ordenable: true,
      claseCelda: 'text-slate-600',
      renderizar: (s) => s.subSubtipo || s.subtipo || '—',
    },
    {
      clave: 'periodo',
      claveOrden: 'fechaInicio',
      titulo: 'Periodo / Rango',
      ordenable: true,
      claseCelda: 'text-slate-700',
    },
    {
      clave: 'dias',
      titulo: 'Días',
      ordenable: true,
      alineacion: 'derecha',
      claseCelda: 'font-medium tabular-nums text-slate-900',
    },
    {
      clave: 'motivo',
      titulo: 'Motivo y Justificación',
      ordenable: true,
      claseCelda: 'max-w-xs',
      renderizar: (s) => <p className="truncate text-slate-600" title={s.motivo}>{s.motivo}</p>,
    },
    {
      clave: 'estado',
      titulo: 'Estado',
      ordenable: true,
      alineacion: 'centro',
      renderizar: (s) => <ChipEstado estado={s.estado} />,
    },
  ]

  const contadoresPorPestana = {
    PENDIENTE: contadores?.pendientes ?? 0,
    APROBADA: contadores?.aprobadas ?? 0,
    RECHAZADA: contadores?.rechazadas ?? 0,
    '': contadores?.historial ?? 0,
  }

  const diasFormulario = calcularDias(formNueva.fechaInicio, formNueva.fechaFin)

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <BarraLateral />
      <div className="lg:pl-64">
        <Encabezado migas={['Vacaciones y Permisos']} />

        <main className="space-y-6 p-4 lg:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl">
                Solicitudes de Vacaciones y Permisos
              </h1>
              <p className="mt-1 max-w-3xl text-sm text-slate-500">
                Supervisa, aprueba o rechaza solicitudes de ausencia laboral, licencias médicas y
                periodos vacacionales del personal.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={abrirNuevaSolicitud}
                className="inline-flex items-center gap-2 rounded-lg bg-[#148D82] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#157069]"
              >
                <Icon icon="material-symbols:add" className="text-lg" />
                Nueva Solicitud
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TarjetaMetrica
              etiqueta="Pendientes de Aprobación"
              valor={resumen?.pendientes ?? '—'}
              icono="pending_actions"
              color="ambar"
              pie="solicitudes activas"
            />
            <TarjetaMetrica
              etiqueta="Colaboradores Fuera Hoy"
              valor={resumen?.fueraHoy ?? '—'}
              icono="group_off"
              color="gris"
              pie="en ausencia temporal"
            />
          </div>

          {/* Pestañas con contadores */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200">
            {PESTANAS.map((p) => (
              <button
                key={p.texto}
                type="button"
                onClick={() => { setPestana(p.valor); setPagina(0) }}
                className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                  pestana === p.valor
                    ? 'border-[#148D82] text-[#148D82]'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                {p.texto}
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    pestana === p.valor
                      ? 'bg-[#CFF8EF] text-[#157069]'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {contadoresPorPestana[p.valor]}
                </span>
              </button>
            ))}
          </div>

          {errorAccion && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
              {errorAccion}
            </div>
          )}

          {/* Tabla de solicitudes */}
          <TablaDatos
            columnas={columnasSolicitudes}
            datos={solicitudes.content}
            pagina={pagina}
            totalPaginas={solicitudes.totalPages || 1}
            totalElementos={solicitudes.totalElements}
            tamanoPagina={10}
            cargando={cargandoTabla}
            error={errorTabla}
            onReintentar={() => cargar(pagina)}
            onPagina={setPagina}
            orden={orden}
            onOrden={(columna, direccion) => { setOrden({ columna, direccion }); setPagina(0) }}
            onBuscar={(texto) => { setBuscar(texto); setPagina(0) }}
            placeholderBuscar="Buscar colaborador..."
            etiquetaTotal="solicitudes"
            estadoVacio="No hay solicitudes para esta pestaña"
            filtros={(
              <>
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
                <select
                  value={filtroTipo}
                  onChange={(e) => { setFiltroTipo(e.target.value); setPagina(0) }}
                  aria-label="Filtrar por tipo de permiso"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                >
                  <option value="">Tipo de Permiso</option>
                  {TIPOS.map((t) => (
                    <option key={t.valor} value={t.valor}>{t.texto}</option>
                  ))}
                </select>
              </>
            )}
            acciones={(s) => (
              <div className="flex items-center justify-end gap-1">
                {s.estado === 'PENDIENTE' && (
                  <>
                    <button
                      type="button"
                      title="Aprobar solicitud"
                      onClick={() => solicitarAccion(s, 'aprobar')}
                      className="rounded-md p-1.5 text-[#148D82] transition-colors hover:bg-[#F1FCF9]"
                    >
                      <Icon icon="material-symbols:check" className="text-lg" />
                    </button>
                    <button
                      type="button"
                      title="Rechazar solicitud"
                      onClick={() => solicitarAccion(s, 'rechazar')}
                      className="rounded-md p-1.5 text-red-500 transition-colors hover:bg-red-50"
                    >
                      <Icon icon="material-symbols:close" className="text-lg" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  title="Ver detalles"
                  onClick={() => setDetalleSolicitud(s)}
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                >
                  <Icon icon="material-symbols:more-vert" className="text-lg" />
                </button>
              </div>
            )}
          />

        </main>
      </div>

      {detalleSolicitud && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDetalleSolicitud(null)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Detalle de la solicitud</h2>
                <p className="mt-1 text-sm text-slate-500">{detalleSolicitud.nombreColaborador}</p>
              </div>
              <button type="button" onClick={() => setDetalleSolicitud(null)} className="rounded p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Cerrar">
                <Icon icon="material-symbols:close" className="text-xl" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Tipo</p><p className="mt-1 text-sm font-medium">{TIPOS.find((tipo) => tipo.valor === detalleSolicitud.tipo)?.texto || detalleSolicitud.tipo}</p></div>
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Estado</p><div className="mt-1"><ChipEstado estado={detalleSolicitud.estado} /></div></div>
              {detalleSolicitud.subtipo && (
                <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Subtipo</p><p className="mt-1 text-sm font-medium">{detalleSolicitud.subSubtipo ? `${detalleSolicitud.subtipo} → ${detalleSolicitud.subSubtipo}` : detalleSolicitud.subtipo}</p></div>
              )}
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Periodo</p><p className="mt-1 text-sm font-medium">{detalleSolicitud.periodo}</p></div>
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Días solicitados</p><p className="mt-1 text-sm font-medium">{detalleSolicitud.dias}</p></div>
              {detalleSolicitud.tipo === 'VACACIONES' && detalleSolicitud.saldoRestante != null && (
                <div className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Saldo restante</p>
                  <p className="mt-1 text-sm font-medium">{formatearDias(detalleSolicitud.saldoRestante)} días</p>
                </div>
              )}
              <div className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-slate-500">Autor</p><p className="mt-1 text-sm font-medium">{detalleSolicitud.nombreColaborador}</p></div>
              <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Motivo</p><p className="mt-1 text-sm text-slate-700">{detalleSolicitud.motivo}</p></div>
              {detalleSolicitud.descripcion && (
                <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Descripción</p><p className="mt-1 text-sm text-slate-700">{detalleSolicitud.descripcion}</p></div>
              )}
              {detalleSolicitud.evidenciaRuta && (
                <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2">
                  <p className="text-xs text-slate-500">Evidencia</p>
                  <button
                    type="button"
                    onClick={() => abrirEvidencia(detalleSolicitud.evidenciaRuta).catch(() => mostrarToast('No se pudo abrir la evidencia', 'error'))}
                    className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-[#148D82] hover:underline"
                  >
                    <Icon icon="material-symbols:description" className="text-lg" />
                    Ver PDF
                  </button>
                </div>
              )}
              {detalleSolicitud.observacionResolucion && (
                <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2"><p className="text-xs text-slate-500">Resolución</p><p className="mt-1 text-sm text-slate-700">{detalleSolicitud.observacionResolucion}</p></div>
              )}
            </div>
            <div className="mt-6 flex justify-end"><button type="button" onClick={() => setDetalleSolicitud(null)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cerrar</button></div>
          </div>
        </div>
      )}

      {modalNueva && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setModalNueva(false)} />
          <form onSubmit={guardarNuevaSolicitud} className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" noValidate>
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Nueva solicitud</h2>
                <p className="mt-1 text-sm text-slate-500">Registre una ausencia para un colaborador.</p>
              </div>
              <button type="button" onClick={() => setModalNueva(false)} className="rounded p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Cerrar"><Icon icon="material-symbols:close" className="text-xl" /></button>
            </div>
            {errorAccion && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{errorAccion}</div>}
            <div className="space-y-4">
              <div>
                <BuscadorEmpleado
                  id="empleadoSolicitud"
                  valorSeleccionado={formNueva.idEmpleado}
                  nombreSeleccionado={nombreEmpleadoSolicitud}
                  onSeleccionar={(empleado) => {
                    setNombreEmpleadoSolicitud(empleado?.nombreCompleto || '')
                    setFormNueva({ ...formNueva, idEmpleado: empleado?.id ? String(empleado.id) : '' })
                  }}
                  error={errorAccion.includes('Complete colaborador') ? 'Seleccione un colaborador' : ''}
                />
              </div>
              <div>
                <label htmlFor="tipoSolicitud" className="mb-1.5 block text-sm font-medium">Tipo *</label>
                <select
                  id="tipoSolicitud"
                  value={formNueva.tipo}
                  onChange={(e) => {
                    setFormNueva({ ...formNueva, tipo: e.target.value, idSubtipo: '', idSubSubtipo: '' })
                    setAgregarEvidencia(false)
                    limpiarEvidencia()
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                >
                  {TIPOS.map((tipo) => <option key={tipo.valor} value={tipo.valor}>{tipo.texto}</option>)}
                </select>
              </div>
              {subtipos.length > 0 && (
                <div>
                  <label htmlFor="subtipoSolicitud" className="mb-1.5 block text-sm font-medium">Subtipo</label>
                  <select
                    id="subtipoSolicitud"
                    value={formNueva.idSubtipo}
                    onChange={(e) => setFormNueva({ ...formNueva, idSubtipo: e.target.value, idSubSubtipo: '' })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  >
                    <option value="">Seleccione un subtipo</option>
                    {subtipos.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                  </select>
                </div>
              )}
              {subSubtipos.length > 0 && (
                <div>
                  <label htmlFor="subSubtipoSolicitud" className="mb-1.5 block text-sm font-medium">Sub-subtipo</label>
                  <select
                    id="subSubtipoSolicitud"
                    value={formNueva.idSubSubtipo}
                    onChange={(e) => setFormNueva({ ...formNueva, idSubSubtipo: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"
                  >
                    <option value="">Seleccione un sub-subtipo</option>
                    {subSubtipos.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
                  </select>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label htmlFor="inicioSolicitud" className="mb-1.5 block text-sm font-medium">Fecha inicio *</label><input id="inicioSolicitud" type="date" min={fechaIso()} value={formNueva.fechaInicio} onChange={(e) => setFormNueva({ ...formNueva, fechaInicio: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" /></div>
                <div><label htmlFor="finSolicitud" className="mb-1.5 block text-sm font-medium">Fecha fin *</label><input id="finSolicitud" type="date" value={formNueva.fechaFin} onChange={(e) => setFormNueva({ ...formNueva, fechaFin: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm" /></div>
              </div>
              {formNueva.tipo === 'VACACIONES' && vacaciones && (
                <div className="rounded-lg border border-[#148D82]/30 bg-[#F1FCF9] p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#157069]">Saldo vacacional</p>
                    <span className="text-xs font-medium text-[#157069]">{vacaciones.antiguedadMeses} meses de antigüedad</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    <div><p className="text-lg font-bold tabular-nums text-slate-900">{formatearDias(vacaciones.acumulados)}</p><p className="text-xs text-slate-500">Acumulados</p></div>
                    <div><p className="text-lg font-bold tabular-nums text-slate-900">{formatearDias(vacaciones.usados)}</p><p className="text-xs text-slate-500">Usados</p></div>
                    <div><p className="text-lg font-bold tabular-nums text-[#148D82]">{formatearDias(vacaciones.saldo)}</p><p className="text-xs text-slate-500">Saldo</p></div>
                  </div>
                  {diasFormulario > 0 && (
                    <p className={`mt-2 text-xs ${diasFormulario > Number(vacaciones.saldo) ? 'font-medium text-red-600' : 'text-slate-600'}`}>
                      Periodo actual: {diasFormulario} {diasFormulario === 1 ? 'día' : 'días'}
                      {diasFormulario > Number(vacaciones.saldo) && ' — excede el saldo disponible'}
                    </p>
                  )}
                  {!vacaciones.puedeSolicitar && (
                    <p className="mt-2 text-xs font-medium text-amber-700">
                      {mensajeBloqueoVacaciones(vacaciones)}
                    </p>
                  )}
                </div>
              )}
              <div><label htmlFor="motivoSolicitud" className="mb-1.5 block text-sm font-medium">Motivo *</label><textarea id="motivoSolicitud" rows="3" value={formNueva.motivo} onChange={(e) => setFormNueva({ ...formNueva, motivo: e.target.value })} className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2.5 text-sm" /></div>
              <div><label htmlFor="descripcionSolicitud" className="mb-1.5 block text-sm font-medium">Descripción</label><textarea id="descripcionSolicitud" rows="2" value={formNueva.descripcion} onChange={(e) => setFormNueva({ ...formNueva, descripcion: e.target.value })} placeholder="Detalles complementarios (opcional)..." className="w-full resize-none rounded-lg border border-slate-200 px-3 py-2.5 text-sm" /></div>
              {!evidenciaObligatoria && (
                <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div>
                    <p className="text-sm font-medium text-slate-800">¿Desea agregar evidencia?</p>
                    <p className="mt-1 text-xs text-slate-500">Es opcional para este tipo de solicitud.</p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-3">
                    <span className="text-sm text-slate-600">{agregarEvidencia ? 'Sí' : 'No'}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label="Agregar evidencia"
                      checked={agregarEvidencia}
                      onChange={(e) => {
                        const activado = e.target.checked
                        setAgregarEvidencia(activado)
                        if (!activado) limpiarEvidencia()
                      }}
                      className="peer sr-only"
                    />
                    <span className="relative h-6 w-11 rounded-full bg-slate-300 transition-colors after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform after:content-[''] peer-checked:bg-[#148D82] peer-checked:after:translate-x-5 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#148D82]" />
                  </label>
                </div>
              )}
              <div>
                <label htmlFor="evidenciaSolicitud" className="mb-1.5 block text-sm font-medium">
                  Evidencia (PDF, máx. 5 MB){evidenciaObligatoria ? ' *' : ''}
                </label>
                <div className="relative">
                  <input id="evidenciaSolicitud" type="file" accept="application/pdf" required={evidenciaObligatoria} disabled={!evidenciaHabilitada} onChange={(e) => setArchivoEvidencia(e.target.files?.[0] || null)} className="w-full rounded-lg border border-slate-200 px-3 py-2 pr-9 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#CFF8EF] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#157069] disabled:cursor-not-allowed disabled:opacity-50" />
                  {archivoEvidencia && (
                    <button
                      type="button"
                      title="Quitar archivo"
                      aria-label="Quitar archivo"
                      onClick={limpiarEvidencia}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500"
                    >
                      <Icon icon="material-symbols:close" className="text-lg" />
                    </button>
                  )}
                </div>
                {archivoEvidencia && <p className="mt-1 text-xs text-slate-500">{archivoEvidencia.name} ({(archivoEvidencia.size / 1024).toFixed(0)} KB)</p>}
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setModalNueva(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cancelar</button><button type="submit" disabled={cargandoAccion} className="rounded-lg bg-[#148D82] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{cargandoAccion ? 'Guardando...' : 'Registrar Solicitud'}</button></div>
          </form>
        </div>
      )}

      <ModalConfirmacion
        abierto={Boolean(confirmacion)}
        titulo={confirmacion?.titulo}
        mensaje={confirmacion?.mensaje}
        textoConfirmar={confirmacion?.tipo === 'rechazar' ? 'Rechazar' : 'Aprobar'}
        peligroso={confirmacion?.peligroso}
        cargando={cargandoAccion}
        alCancelar={() => setConfirmacion(null)}
        alConfirmar={ejecutarConfirmacion}
        etiquetaObservacion={confirmacion?.tipo === 'rechazar' ? 'Motivo del rechazo' : 'Observación de aprobación'}
        valorObservacion={observacion}
        alCambiarObservacion={setObservacion}
      />
    </div>
  )
}
