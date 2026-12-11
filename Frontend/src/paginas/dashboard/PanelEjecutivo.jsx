import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '@iconify/react'
import BarraLateral from '../../componentes/BarraLateral'
import ChipEstado from '../../componentes/ChipEstado'
import Encabezado from '../../componentes/Encabezado'
import GraficoECharts from '../../componentes/GraficoECharts'
import TablaDatos from '../../componentes/TablaDatos'
import TarjetaMetrica from '../../componentes/TarjetaMetrica'
import {
  obtenerContratacionesRecientes,
  obtenerDistribucionDepartamentos,
  obtenerEstadosAsistenciaMes,
  obtenerResumenDashboard,
  obtenerSolicitudesPorEstado,
  obtenerTendenciaSemanal,
  obtenerUltimasMarcaciones,
} from '../../servicios/dashboardServicio'
import { formatearHora, traducirMetodo } from '../../utilidades/formato'

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre']

const PALETA_DEPARTAMENTOS = ['#148D82', '#36CBB8', '#0EA5E9', '#8B5CF6', '#F59E0B', '#EC4899', '#94A3B8', '#13403D']

const COLORES_ESTADOS = {
  PUNTUAL: '#148D82',
  TARDANZA: '#F59E0B',
  AUSENTE: '#EF4444',
  JUSTIFICADA: '#0EA5E9',
  EN_CURSO: '#8B5CF6',
  SIN_REGISTRO: '#94A3B8',
}

const COLORES_SOLICITUDES = {
  PENDIENTE: '#F59E0B',
  APROBADA: '#148D82',
  RECHAZADA: '#EF4444',
}

const ETIQUETAS_ESTADOS = {
  PUNTUAL: 'Puntuales',
  TARDANZA: 'Tardanzas',
  AUSENTE: 'Ausentes',
  JUSTIFICADA: 'Justificadas',
  EN_CURSO: 'En curso',
  SIN_REGISTRO: 'Sin registro',
}

const ETIQUETAS_SOLICITUDES = {
  PENDIENTE: 'Pendientes',
  APROBADA: 'Aprobadas',
  RECHAZADA: 'Rechazadas',
}

const TEXTO_LEYENDA = { color: '#475569', fontSize: 12 }

// Panel ejecutivo de RR. HH.: KPIs, gráficos ECharts y últimas marcaciones
export default function PanelEjecutivo() {
  const navegar = useNavigate()
  const [resumen, setResumen] = useState(null)
  const [distribucion, setDistribucion] = useState([])
  const [tendencia, setTendencia] = useState([])
  const [estadosAsistencia, setEstadosAsistencia] = useState([])
  const [solicitudes, setSolicitudes] = useState([])
  const [contrataciones, setContrataciones] = useState([])
  const [marcaciones, setMarcaciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [errorTabla, setErrorTabla] = useState('')
  const [filtroDepartamento, setFiltroDepartamento] = useState('')

  const cargarDatos = useCallback(async () => {
    setCargando(true)
    setErrorTabla('')
    try {
      const [r, d, t, ea, sp, cr, m] = await Promise.all([
        obtenerResumenDashboard(),
        obtenerDistribucionDepartamentos(),
        obtenerTendenciaSemanal(),
        obtenerEstadosAsistenciaMes(),
        obtenerSolicitudesPorEstado(),
        obtenerContratacionesRecientes(),
        obtenerUltimasMarcaciones(),
      ])
      setResumen(r)
      setDistribucion(d)
      setTendencia(t)
      setEstadosAsistencia(ea)
      setSolicitudes(sp)
      setContrataciones(cr)
      setMarcaciones(m)
    } catch (error) {
      setErrorTabla(error.response?.data?.mensaje || 'No se pudieron cargar los datos del panel')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargarDatos()
  }, [cargarDatos])

  const hoy = new Date()
  const fechaLarga = `${hoy.getDate()} de ${MESES[hoy.getMonth()]} de ${hoy.getFullYear()}`

  const marcacionesFiltradas = marcaciones.filter((m) =>
    !filtroDepartamento || m.departamento === filtroDepartamento)
  const departamentosUnicos = [...new Set(marcaciones.map((m) => m.departamento))]

  const opcionesTendencia = useMemo(() => ({
    tooltip: { trigger: 'axis' },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      textStyle: TEXTO_LEYENDA,
    },
    grid: { left: 8, right: 16, top: 16, bottom: 40, containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: tendencia.map((p) => p.dia),
      axisLine: { lineStyle: { color: '#E2E8F0' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748B' },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: '#F1F5F9' } },
      axisLabel: { color: '#64748B' },
    },
    series: [
      {
        name: 'Puntuales',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        itemStyle: { color: '#148D82' },
        lineStyle: { width: 3 },
        areaStyle: { opacity: 0.14 },
        data: tendencia.map((p) => p.puntuales),
      },
      {
        name: 'Incidencias',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 7,
        itemStyle: { color: '#F59E0B' },
        lineStyle: { width: 3 },
        areaStyle: { opacity: 0.12 },
        data: tendencia.map((p) => p.incidencias),
      },
    ],
  }), [tendencia])

  const opcionesDepartamentos = useMemo(() => ({
    tooltip: { trigger: 'item', formatter: '{b}<br/>{c} colaboradores ({d}%)' },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      textStyle: TEXTO_LEYENDA,
    },
    series: [
      {
        type: 'pie',
        radius: ['44%', '70%'],
        center: ['50%', '42%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
        label: { show: false },
        labelLine: { show: false },
        color: PALETA_DEPARTAMENTOS,
        data: distribucion.map((d) => ({ name: d.nombre, value: d.totalColaboradores })),
      },
    ],
  }), [distribucion])

  const opcionesEstadosAsistencia = useMemo(() => ({
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      textStyle: TEXTO_LEYENDA,
    },
    series: [
      {
        type: 'pie',
        radius: ['52%', '74%'],
        center: ['50%', '42%'],
        itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, color: '#64748B', fontSize: 11, formatter: '{d}%' },
        labelLine: { show: false },
        data: estadosAsistencia.map((e) => ({
          name: ETIQUETAS_ESTADOS[e.estado] || e.estado,
          value: e.total,
          itemStyle: { color: COLORES_ESTADOS[e.estado] || '#94A3B8' },
        })),
      },
    ],
  }), [estadosAsistencia])

  const opcionesSolicitudes = useMemo(() => ({
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: {
      bottom: 0,
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      textStyle: TEXTO_LEYENDA,
    },
    series: [
      {
        type: 'pie',
        radius: ['52%', '74%'],
        center: ['50%', '42%'],
        itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, color: '#64748B', fontSize: 11, formatter: '{d}%' },
        labelLine: { show: false },
        data: solicitudes.map((s) => ({
          name: ETIQUETAS_SOLICITUDES[s.estado] || s.estado,
          value: s.total,
          itemStyle: { color: COLORES_SOLICITUDES[s.estado] || '#94A3B8' },
        })),
      },
    ],
  }), [solicitudes])

  const opcionesContrataciones = useMemo(() => ({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: 8, right: 16, top: 28, bottom: 8, containLabel: true },
    xAxis: {
      type: 'category',
      data: contrataciones.map((c) => c.mes),
      axisLine: { lineStyle: { color: '#E2E8F0' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748B' },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: '#F1F5F9' } },
      axisLabel: { color: '#64748B' },
    },
    series: [
      {
        type: 'bar',
        barWidth: '52%',
        itemStyle: { color: '#148D82', borderRadius: [6, 6, 0, 0] },
        label: { show: true, position: 'top', color: '#64748B', fontSize: 11 },
        data: contrataciones.map((c) => c.total),
      },
    ],
  }), [contrataciones])

  const totalMarcacionesMes = estadosAsistencia.reduce((suma, e) => suma + e.total, 0)
  const totalSolicitudes = solicitudes.reduce((suma, s) => suma + s.total, 0)

  const columnasMarcaciones = [
    {
      clave: 'nombreColaborador',
      titulo: 'Colaborador',
      ordenable: true,
      ocultable: false,
      valorBusqueda: (m) => `${m.nombreColaborador} ${m.cargo}`,
      renderizar: (m) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#CFF8EF] text-xs font-bold text-[#157069]">
            {m.nombreColaborador.split(' ').map((p) => p[0]).slice(0, 2).join('')}
          </span>
          <div>
            <p className="font-medium text-slate-900">{m.nombreColaborador}</p>
            <p className="text-xs text-slate-500">{m.cargo}</p>
          </div>
        </div>
      ),
    },
    { clave: 'departamento', titulo: 'Departamento', ordenable: true, claseCelda: 'text-slate-600' },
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
      renderizar: (m) => (m.horaSalida ? formatearHora(m.horaSalida) : 'En curso'),
    },
    {
      clave: 'metodo',
      titulo: 'Dispositivo / Método',
      ordenable: true,
      valorBusqueda: (m) => traducirMetodo(m.metodo),
      renderizar: (m) => (
        <span className="inline-flex items-center gap-1.5 text-slate-600">
          <Icon icon="material-symbols:badge" className="text-sm" />
          {traducirMetodo(m.metodo)}
        </span>
      ),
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
        <Encabezado migas={['Dashboard']} />

        <main className="space-y-6 p-4 lg:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl">Panel de Control Ejecutivo</h1>
              <p className="mt-1 text-sm text-slate-500">
                Resumen general de personal, asistencia y solicitudes para hoy, {fechaLarga}.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            <TarjetaMetrica
              etiqueta="Total Empleados Activos"
              valor={resumen?.totalEmpleadosActivos ?? '—'}
              icono="group"
              color="teal"
            />
            <TarjetaMetrica
              etiqueta="Asistencias Hoy"
              valor={resumen?.asistenciasHoy ?? '—'}
              icono="how_to_reg"
              color="azul"
            />
            <TarjetaMetrica
              etiqueta="Tardanzas del Día"
              valor={resumen?.tardanzasDelDia ?? '—'}
              icono="alarm_on"
              color="ambar"
            />
            <TarjetaMetrica
              etiqueta="Solicitudes Pendientes"
              valor={resumen?.solicitudesPendientes ?? '—'}
              icono="pending_actions"
              color="gris"
            />
            <TarjetaMetrica
              etiqueta="Nuevos Este Mes"
              valor={resumen?.contratacionesMes ?? '—'}
              icono="person_add"
              color="azul"
              pie="Altas de colaboradores"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <h2 className="text-base font-semibold text-slate-900">Tendencia de Asistencia Semanal</h2>
              <p className="text-xs text-slate-500">Puntuales e incidencias de lunes a viernes de la semana en curso</p>
              <GraficoECharts opciones={opcionesTendencia} clases="mt-4 h-72 w-full" />
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Colaboradores por Departamento</h2>
              <p className="text-xs text-slate-500">
                {resumen?.totalEmpleadosActivos ?? 0} colaboradores activos
              </p>
              <GraficoECharts opciones={opcionesDepartamentos} clases="mt-4 h-72 w-full" />
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Estados de Asistencia del Mes</h2>
              <p className="text-xs text-slate-500">
                {totalMarcacionesMes} marcaciones en {MESES[hoy.getMonth()]}
              </p>
              <GraficoECharts opciones={opcionesEstadosAsistencia} clases="mt-4 h-64 w-full" />
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Solicitudes por Estado</h2>
              <p className="text-xs text-slate-500">{totalSolicitudes} solicitudes en el sistema</p>
              <GraficoECharts opciones={opcionesSolicitudes} clases="mt-4 h-64 w-full" />
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-slate-900">Nuevas Contrataciones</h2>
              <p className="text-xs text-slate-500">Altas de colaboradores en los últimos 6 meses</p>
              <GraficoECharts opciones={opcionesContrataciones} clases="mt-4 h-64 w-full" />
            </div>
          </div>

          <TablaDatos
            titulo="Últimas Marcaciones del Día"
            columnas={columnasMarcaciones}
            datos={marcacionesFiltradas}
            tamanoPagina={6}
            cargando={cargando}
            error={errorTabla}
            onReintentar={cargarDatos}
            placeholderBuscar="Filtrar por empleado..."
            etiquetaTotal="registros"
            estadoVacio="No hay marcaciones registradas"
            cabeceraDerecha={(
              <button
                type="button"
                onClick={() => navegar('/asistencia')}
                className="text-sm font-medium text-[#148D82] hover:text-[#157069]"
              >
                Ver todas
              </button>
            )}
            filtros={(
              <select
                value={filtroDepartamento}
                onChange={(e) => setFiltroDepartamento(e.target.value)}
                aria-label="Filtrar por departamento"
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
              >
                <option value="">Todos los departamentos</option>
                {departamentosUnicos.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            )}
            acciones={() => (
              <button
                type="button"
                title="Ver registro en asistencia"
                onClick={() => navegar('/asistencia')}
                className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
              >
                <Icon icon="material-symbols:more-vert" className="text-xl" />
              </button>
            )}
          />
        </main>
      </div>
    </div>
  )
}
