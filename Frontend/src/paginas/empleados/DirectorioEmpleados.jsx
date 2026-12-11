import { useCallback, useEffect, useState } from 'react'
import { Icon } from '@iconify/react'
import BarraLateral from '../../componentes/BarraLateral'
import ChipEstado from '../../componentes/ChipEstado'
import Encabezado from '../../componentes/Encabezado'
import TablaDatos from '../../componentes/TablaDatos'
import TarjetaMetrica from '../../componentes/TarjetaMetrica'
import ModalConfirmacion from '../../componentes/ModalConfirmacion'
import { useToast } from '../../componentes/Toast'
import { formatearFecha } from '../../utilidades/formato'
import { listarCargos, listarDepartamentos } from '../../servicios/departamentoServicio'
import {
  actualizarEmpleado,
  crearEmpleado,
  darDeBajaEmpleado,
  listarEmpleados,
  obtenerEmpleado,
  obtenerResumenEmpleados,
  verificarDni,
} from '../../servicios/empleadoServicio'
import { actualizarTurno, crearTurno, listarTurnos } from '../../servicios/turnoServicio'
import { solicitarRestablecimiento } from '../../servicios/restablecimientoServicio'

const FORMULARIO_VACIO = {
  dni: '',
  nombres: '',
  apellidos: '',
  correo: '',
  idCargo: '',
  fechaIngreso: '',
  estado: 'ACTIVO',
  idDepartamento: '',
  idTurno: '',
  fechaNacimiento: '',
  sexo: '',
  nacionalidad: '',
  estadoCivil: '',
  direccion: '',
  telefono: '',
  remuneracionBasica: '',
  asignaciones: [],
  periodicidadPago: 'MENSUAL',
  entidadBancaria: '',
  cuentaBancaria: '',
  cci: '',
  sistemaPensiones: '',
  fondoPensiones: '',
  tipoSeguro: '',
  polizaSeguro: '',
  asignacionFamiliar: false,
  numeroBeneficiarios: '',
  dependientes: [],
  contactoEmergencia: '',
  parentescoEmergencia: '',
  telefonoEmergencia: '',
  nivelEducativo: '',
  carrera: '',
  centroEstudios: '',
  rolSolicitado: 'ROLE_EMPLEADO',
}

const TIPOS_DOCUMENTO = [
  { valor: 'DNI', texto: 'DNI' },
  { valor: 'CE', texto: 'Carné de extranjería' },
  { valor: 'PASAPORTE', texto: 'Pasaporte' },
]

const ROLES_SOLICITADOS = [
  { valor: 'ROLE_EMPLEADO', texto: 'Empleado' },
  { valor: 'ROLE_ADMIN_RRHH', texto: 'Admin RR. HH.' },
  { valor: 'ROLE_TI', texto: 'Admin TI' },
]

const TEXTO_SEGURO = {
  ESSALUD: 'EsSalud',
  SIS: 'SIS',
  EPS: 'SIS',
  PRIVADO: 'Seguro privado',
}

// Administradoras de fondos de pensiones admitidas
const AFP_TEXTO = {
  HABITAT: 'Habitat',
  INTEGRA: 'Integra',
  PRIMA: 'Prima',
  PROFUTURO: 'Profuturo',
}

const TEXTO_ROL = {
  ROLE_EMPLEADO: 'Empleado',
  ROLE_ADMIN_RRHH: 'Admin RR. HH.',
  ROLE_TI: 'Admin TI',
}

// Solo estos niveles educativos requieren carrera y centro de estudios
const NIVELES_CON_CARRERA = ['TECNICO', 'UNIVERSITARIO', 'POSGRADO']

function requiereCarrera(nivel) {
  return NIVELES_CON_CARRERA.includes(nivel)
}

// Campo de solo lectura del perfil del colaborador
function CampoPerfil({ etiqueta, valor }) {
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <p className="text-xs text-slate-500">{etiqueta}</p>
      <p className="mt-1 break-words text-sm font-medium text-slate-900">{valor || '—'}</p>
    </div>
  )
}

// Sección agrupada del perfil del colaborador
function SeccionPerfil({ titulo, children }) {
  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">{titulo}</h3>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </div>
  )
}

const TURNO_VACIO = {
  nombre: '',
  horaEntrada: '',
  horaSalida: '',
  horaRefrigerio: '',
  modalidad: 'Presencial',
  diasDescanso: [],
}

const DIAS_SEMANA = [
  { valor: 'MONDAY', texto: 'Lunes' },
  { valor: 'TUESDAY', texto: 'Martes' },
  { valor: 'WEDNESDAY', texto: 'Miércoles' },
  { valor: 'THURSDAY', texto: 'Jueves' },
  { valor: 'FRIDAY', texto: 'Viernes' },
  { valor: 'SATURDAY', texto: 'Sábado' },
  { valor: 'SUNDAY', texto: 'Domingo' },
]

export default function DirectorioEmpleados() {
  const { mostrarToast } = useToast()
  const [empleados, setEmpleados] = useState({ content: [], totalElements: 0, totalPages: 0 })
  const [resumen, setResumen] = useState(null)
  const [departamentos, setDepartamentos] = useState([])
  const [cargos, setCargos] = useState([])
  const [pagina, setPagina] = useState(0)
  const [buscar, setBuscar] = useState('')
  const [filtroDepartamento, setFiltroDepartamento] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('')
  const [orden, setOrden] = useState({ columna: 'apellidos', direccion: 'asc' })
  const [cargandoTabla, setCargandoTabla] = useState(true)
  const [errorTabla, setErrorTabla] = useState('')
  const [drawerAbierto, setDrawerAbierto] = useState(false)
  const [perfilEmpleado, setPerfilEmpleado] = useState(null)
  const [confirmacion, setConfirmacion] = useState(null)
  const [modoEdicion, setModoEdicion] = useState(false)
  const [empleadoEditando, setEmpleadoEditando] = useState(null)
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO)
  const [errores, setErrores] = useState({})
  const [errorServidor, setErrorServidor] = useState('')
  const [cargando, setCargando] = useState(false)
  const [dniVerificado, setDniVerificado] = useState(false)
  const [verificandoDni, setVerificandoDni] = useState(false)
  const [pestana, setPestana] = useState('colaboradores')
  const [turnos, setTurnos] = useState([])
  const [turnoModal, setTurnoModal] = useState(null)
  const [turnoEditando, setTurnoEditando] = useState(null)
  const [formTurno, setFormTurno] = useState(TURNO_VACIO)
  const [erroresTurno, setErroresTurno] = useState({})
  const [guardandoTurno, setGuardandoTurno] = useState(false)

  const cargar = useCallback(async (pag = 0) => {
    setCargandoTabla(true)
    setErrorTabla('')
    try {
      const [pagEmpleados, resumenDatos, listaDepartamentos] = await Promise.all([
        listarEmpleados({
          buscar: buscar || undefined,
          departamento: filtroDepartamento || undefined,
          estado: filtroEstado || undefined,
          pagina: pag,
          ordenarPor: orden.columna,
          direccion: orden.direccion,
        }),
        obtenerResumenEmpleados(),
        listarDepartamentos(),
      ])
      setEmpleados(pagEmpleados)
      setResumen(resumenDatos)
      setDepartamentos(listaDepartamentos)
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudo cargar el directorio'
      setErrorTabla(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargandoTabla(false)
    }
  }, [buscar, filtroDepartamento, filtroEstado, orden, mostrarToast])

  useEffect(() => {
    cargar(pagina)
  }, [cargar, pagina])

  const [cargandoTurnos, setCargandoTurnos] = useState(true)
  const [errorTurnos, setErrorTurnos] = useState('')

  const cargarTurnos = useCallback(async () => {
    setCargandoTurnos(true)
    setErrorTurnos('')
    try {
      setTurnos(await listarTurnos())
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudieron cargar los horarios'
      setErrorTurnos(mensaje)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargandoTurnos(false)
    }
  }, [mostrarToast])

  useEffect(() => {
    cargarTurnos()
  }, [cargarTurnos])

  async function manejarDepartamento(idDepartamento) {
    setFormulario({ ...formulario, idDepartamento, idCargo: '' })
    setCargos([])
    if (!idDepartamento) return
    try {
      setCargos(await listarCargos(idDepartamento))
    } catch (error) {
      mostrarToast(error.response?.data?.mensaje || 'No se pudieron cargar los cargos', 'error')
    }
  }

  // Ajusta los bloques de datos de hijos según la cantidad indicada
  function ajustarDependientes(cantidad) {
    const total = Number(cantidad) || 0
    const actuales = formulario.dependientes || []
    const dependientes = Array.from({ length: total }, (_, indice) => actuales[indice] || {
      tipoDocumento: '',
      numeroDocumento: '',
      nombres: '',
      apellidos: '',
      nombreArchivoDni: '',
      archivoDniBase64: '',
    })
    setFormulario({ ...formulario, numeroBeneficiarios: cantidad, dependientes })
  }

  function actualizarDependiente(indice, campo, valor) {
    setFormulario({
      ...formulario,
      dependientes: formulario.dependientes.map((item, posicion) =>
        posicion === indice ? { ...item, [campo]: valor } : item),
    })
  }

  // Lee la copia del DNI como base64 (opcional: el colaborador puede entregarla después)
  function manejarArchivoDependiente(indice, archivo) {
    if (!archivo) return
    if (archivo.size > 5 * 1024 * 1024) {
      mostrarToast('La copia del DNI no puede superar 5 MB', 'error')
      return
    }
    const lector = new FileReader()
    lector.onload = () => {
      const base64 = String(lector.result).split(',')[1] || ''
      setFormulario((actual) => ({
        ...actual,
        dependientes: actual.dependientes.map((item, posicion) =>
          posicion === indice ? { ...item, nombreArchivoDni: archivo.name, archivoDniBase64: base64 } : item),
      }))
    }
    lector.readAsDataURL(archivo)
  }

  function validar() {
    const nuevos = {}
    if (!/^\d{8}$/.test(formulario.dni)) nuevos.dni = 'El DNI debe tener exactamente 8 dígitos numéricos'
    if (!formulario.nombres.trim()) nuevos.nombres = 'Los nombres son obligatorios'
    if (!formulario.apellidos.trim()) nuevos.apellidos = 'Los apellidos son obligatorios'
    if (!formulario.correo.trim()) nuevos.correo = 'El correo es obligatorio'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formulario.correo.includes('@') ? formulario.correo : `${formulario.correo}@gescolab.corp`)) {
      nuevos.correo = 'Ingrese un correo válido'
    }
    if (!formulario.idDepartamento) nuevos.idDepartamento = 'Seleccione un departamento'
    if (!formulario.idCargo) nuevos.idCargo = 'Seleccione un cargo'
    else {
      const cargoSeleccionado = cargos.find((c) => String(c.id) === formulario.idCargo)
      const esCargoActual = modoEdicion && empleadoEditando && cargoSeleccionado
        && cargoSeleccionado.nombre === empleadoEditando.cargo
      if (cargoSeleccionado && !esCargoActual && cargoSeleccionado.plazasOcupadas >= cargoSeleccionado.plazasTotales) {
        nuevos.idCargo = `El cargo ${cargoSeleccionado.nombre} no tiene plazas disponibles (${cargoSeleccionado.plazasOcupadas} de ${cargoSeleccionado.plazasTotales} ocupadas)`
      }
    }
    if (!formulario.idTurno) nuevos.idTurno = 'Seleccione un horario'
    if (!formulario.fechaIngreso) nuevos.fechaIngreso = 'La fecha de ingreso es obligatoria'
    if (!formulario.fechaNacimiento) nuevos.fechaNacimiento = 'La fecha de nacimiento es obligatoria'
    else if (formulario.fechaNacimiento >= new Date().toISOString().slice(0, 10)) {
      nuevos.fechaNacimiento = 'La fecha de nacimiento debe ser anterior a hoy'
    } else {
      const nacimiento = new Date(`${formulario.fechaNacimiento}T00:00:00`)
      const hoy = new Date()
      let edad = hoy.getFullYear() - nacimiento.getFullYear()
      const diferenciaMes = hoy.getMonth() - nacimiento.getMonth()
      if (diferenciaMes < 0 || (diferenciaMes === 0 && hoy.getDate() < nacimiento.getDate())) edad -= 1
      if (edad < 18) nuevos.fechaNacimiento = 'El colaborador debe tener al menos 18 años'
    }
    if (!formulario.sexo) nuevos.sexo = 'Seleccione el sexo'
    if (!formulario.nacionalidad.trim()) nuevos.nacionalidad = 'La nacionalidad es obligatoria'
    if (!formulario.estadoCivil) nuevos.estadoCivil = 'Seleccione el estado civil'
    if (!formulario.direccion.trim()) nuevos.direccion = 'La dirección es obligatoria'
    if (!formulario.telefono.trim()) nuevos.telefono = 'El teléfono es obligatorio'
    else if (!/^[+]?\d[\d\s-]{6,28}$/.test(formulario.telefono)) {
      nuevos.telefono = 'El teléfono no tiene un formato válido'
    }
    if (!formulario.remuneracionBasica) {
      nuevos.remuneracionBasica = 'La remuneración se calcula según el cargo seleccionado'
    } else if (Number(formulario.remuneracionBasica) <= 0) {
      nuevos.remuneracionBasica = 'La remuneración debe ser positiva'
    }
    if (!formulario.periodicidadPago) nuevos.periodicidadPago = 'Seleccione la periodicidad de pago'
    if (!formulario.entidadBancaria.trim()) nuevos.entidadBancaria = 'La entidad bancaria es obligatoria'
    if (!formulario.cuentaBancaria.trim()) nuevos.cuentaBancaria = 'La cuenta bancaria es obligatoria'
    if (!formulario.cci) nuevos.cci = 'El CCI es obligatorio'
    else if (!/^\d{20}$/.test(formulario.cci)) nuevos.cci = 'El CCI debe tener 20 dígitos'
    if (!formulario.sistemaPensiones) nuevos.sistemaPensiones = 'Seleccione el sistema de pensiones'
    if (formulario.sistemaPensiones === 'AFP' && !formulario.fondoPensiones) {
      nuevos.fondoPensiones = 'Seleccione la AFP al elegir el sistema AFP'
    }
    if (!formulario.tipoSeguro) nuevos.tipoSeguro = 'Seleccione el seguro'
    if (!formulario.contactoEmergencia.trim()) nuevos.contactoEmergencia = 'El nombre del contacto es obligatorio'
    if (!formulario.parentescoEmergencia.trim()) nuevos.parentescoEmergencia = 'El parentesco es obligatorio'
    if (!formulario.telefonoEmergencia.trim()) nuevos.telefonoEmergencia = 'El teléfono de emergencia es obligatorio'
    else if (!/^[+]?\d[\d\s-]{6,28}$/.test(formulario.telefonoEmergencia)) {
      nuevos.telefonoEmergencia = 'El teléfono de emergencia no tiene un formato válido'
    }
    if (!formulario.nivelEducativo) nuevos.nivelEducativo = 'Seleccione el nivel educativo'
    else if (requiereCarrera(formulario.nivelEducativo)) {
      if (!formulario.carrera.trim()) nuevos.carrera = 'La carrera es obligatoria'
      if (!formulario.centroEstudios.trim()) nuevos.centroEstudios = 'El centro de estudios es obligatorio'
    }
    if (formulario.asignacionFamiliar) {
      if (!formulario.numeroBeneficiarios || Number(formulario.numeroBeneficiarios) < 1) {
        nuevos.numeroBeneficiarios = 'Indique al menos un beneficiario'
      } else {
        const cantidad = Number(formulario.numeroBeneficiarios)
        for (let indice = 0; indice < cantidad; indice += 1) {
          const dependiente = formulario.dependientes[indice] || {}
          if (!dependiente.tipoDocumento) {
            nuevos[`dependiente-${indice}-tipoDocumento`] = 'Seleccione el tipo de documento'
          }
          if (!dependiente.numeroDocumento?.trim()) {
            nuevos[`dependiente-${indice}-numeroDocumento`] = 'El número de documento es obligatorio'
          }
          if (!dependiente.nombres?.trim()) {
            nuevos[`dependiente-${indice}-nombres`] = 'Los nombres son obligatorios'
          }
          if (!dependiente.apellidos?.trim()) {
            nuevos[`dependiente-${indice}-apellidos`] = 'Los apellidos son obligatorios'
          }
        }
      }
    }
    formulario.asignaciones.forEach((asignacion, indice) => {
      if (!asignacion.concepto.trim()) nuevos[`asignacion-${indice}`] = 'El concepto es obligatorio'
      if (!asignacion.monto || Number(asignacion.monto) <= 0) {
        nuevos[`montoAsignacion-${indice}`] = 'El monto debe ser positivo'
      }
    })

    const dniDuplicado = empleados.content.some((empleado) =>
      empleado.dni === formulario.dni && (!modoEdicion || empleado.id !== empleadoEditando?.id))
    const correoCompleto = formulario.correo.includes('@') ? formulario.correo : `${formulario.correo}@gescolab.corp`
    const correoDuplicado = empleados.content.some((empleado) =>
      empleado.correo.toLowerCase() === correoCompleto.toLowerCase()
      && (!modoEdicion || empleado.id !== empleadoEditando?.id))
    if (dniDuplicado) nuevos.dni = 'Ya existe un colaborador registrado con este DNI'
    if (correoDuplicado) nuevos.correo = 'Ya existe un colaborador con este correo corporativo'

    setErrores(nuevos)
    return Object.keys(nuevos).length === 0
  }

  // Consulta Decolecta y autocompleta nombres y apellidos del DNI ingresado
  async function manejarVerificarDni() {
    if (!/^\d{8}$/.test(formulario.dni)) {
      setErrores({ ...errores, dni: 'El DNI debe tener exactamente 8 dígitos numéricos' })
      return
    }
    setVerificandoDni(true)
    setDniVerificado(false)
    try {
      const datos = await verificarDni(formulario.dni)
      setFormulario((actual) => ({
        ...actual,
        nombres: datos.nombres || actual.nombres,
        apellidos: datos.apellidos || actual.apellidos,
      }))
      setErrores((actuales) => ({ ...actuales, dni: undefined, nombres: undefined, apellidos: undefined }))
      setDniVerificado(true)
      mostrarToast('DNI verificado correctamente')
    } catch (error) {
      mostrarToast(error.response?.data?.mensaje || 'No se pudo verificar el DNI', 'error')
    } finally {
      setVerificandoDni(false)
    }
  }

  function solicitarGuardar(evento) {
    evento?.preventDefault()
    setErrorServidor('')
    if (!validar()) return
    const nombreCompleto = `${formulario.nombres.trim()} ${formulario.apellidos.trim()}`
    setConfirmacion({
      tipo: 'guardar-empleado',
      titulo: modoEdicion ? 'Confirmar modificación del colaborador' : 'Confirmar nuevo colaborador',
      mensaje: modoEdicion
        ? `¿Desea guardar los cambios de "${nombreCompleto}"?`
        : `¿Registrar a "${nombreCompleto}" y enviar sus datos al departamento de TI para crear su usuario?`,
      peligroso: false,
    })
  }

  async function guardarConfirmado() {
    setCargando(true)
    setErrorServidor('')
    try {
      const dependientes = formulario.asignacionFamiliar
        ? formulario.dependientes.slice(0, Number(formulario.numeroBeneficiarios) || 0).map((dependiente) => ({
          tipoDocumento: dependiente.tipoDocumento,
          numeroDocumento: dependiente.numeroDocumento.trim(),
          nombres: dependiente.nombres.trim(),
          apellidos: dependiente.apellidos.trim(),
          nombreArchivoDni: dependiente.nombreArchivoDni || null,
          archivoDniBase64: dependiente.archivoDniBase64 || null,
        }))
        : []
      const datos = {
        ...formulario,
        correo: formulario.correo.includes('@') ? formulario.correo : `${formulario.correo}@gescolab.corp`,
        idCargo: Number(formulario.idCargo),
        idTurno: formulario.idTurno ? Number(formulario.idTurno) : null,
        remuneracionBasica: formulario.remuneracionBasica
          ? Number(formulario.remuneracionBasica)
          : null,
        numeroBeneficiarios: formulario.numeroBeneficiarios
          ? Number(formulario.numeroBeneficiarios)
          : null,
        dependientes,
      }
      if (modoEdicion) await actualizarEmpleado(empleadoEditando.id, datos)
      else await crearEmpleado(datos)
      setDrawerAbierto(false)
      setFormulario(FORMULARIO_VACIO)
      setModoEdicion(false)
      setEmpleadoEditando(null)
      setDniVerificado(false)
      setConfirmacion(null)
      setPagina(0)
      await cargar(0)
      mostrarToast(modoEdicion
        ? 'Colaborador actualizado correctamente'
        : 'Colaborador registrado y enviado a TI')
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudo guardar el colaborador'
      setErrorServidor(mensaje)
      setConfirmacion(null)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargando(false)
    }
  }

  async function abrirEditar(emp) {
    try {
      const empleado = await obtenerEmpleado(emp.id)
      const departamento = departamentos.find((item) =>
        item.nombre.toLowerCase() === empleado.departamento.toLowerCase())
      const cargosDepartamento = departamento ? await listarCargos(departamento.id) : []
      const cargo = cargosDepartamento.find((item) =>
        item.nombre.toLowerCase() === empleado.cargo.toLowerCase())
      const correo = empleado.correo.endsWith('@gescolab.corp')
        ? empleado.correo.slice(0, -'@gescolab.corp'.length)
        : empleado.correo
      setEmpleadoEditando(empleado)
      setModoEdicion(true)
      setCargos(cargosDepartamento)
      setFormulario({
        dni: empleado.dni,
        nombres: empleado.nombres,
        apellidos: empleado.apellidos,
        correo,
        idDepartamento: departamento ? String(departamento.id) : '',
        idCargo: cargo ? String(cargo.id) : '',
        idTurno: empleado.idTurno ? String(empleado.idTurno) : '',
        fechaIngreso: empleado.fechaIngreso,
        estado: empleado.estado,
        fechaNacimiento: empleado.fechaNacimiento || '',
        sexo: empleado.sexo || '',
        nacionalidad: empleado.nacionalidad || '',
        estadoCivil: empleado.estadoCivil || '',
        direccion: empleado.direccion || '',
        telefono: empleado.telefono || '',
        remuneracionBasica: empleado.remuneracionBasica ?? empleado.sueldoBase ?? '',
        asignaciones: empleado.asignaciones || [],
        periodicidadPago: empleado.periodicidadPago || 'MENSUAL',
        entidadBancaria: empleado.entidadBancaria || '',
        cuentaBancaria: empleado.cuentaBancaria || '',
        cci: empleado.cci || '',
        sistemaPensiones: empleado.sistemaPensiones || '',
        fondoPensiones: empleado.fondoPensiones || '',
        tipoSeguro: empleado.tipoSeguro === 'EPS' ? 'SIS' : (empleado.tipoSeguro || ''),
        polizaSeguro: empleado.polizaSeguro || '',
        asignacionFamiliar: empleado.asignacionFamiliar || false,
        numeroBeneficiarios: empleado.numeroBeneficiarios || '',
        contactoEmergencia: empleado.contactoEmergencia || '',
        parentescoEmergencia: empleado.parentescoEmergencia || '',
        telefonoEmergencia: empleado.telefonoEmergencia || '',
        nivelEducativo: empleado.nivelEducativo || '',
        carrera: empleado.carrera || '',
        centroEstudios: empleado.centroEstudios || '',
        dependientes: (empleado.dependientes || []).map((dependiente) => ({
          tipoDocumento: dependiente.tipoDocumento || '',
          numeroDocumento: dependiente.numeroDocumento || '',
          nombres: dependiente.nombres || '',
          apellidos: dependiente.apellidos || '',
          nombreArchivoDni: dependiente.nombreArchivoDni || '',
          archivoDniBase64: dependiente.archivoDniBase64 || '',
        })),
        rolSolicitado: 'ROLE_EMPLEADO',
      })
      setDniVerificado(true)
      setErrores({})
      setErrorServidor('')
      setDrawerAbierto(true)
    } catch (error) {
      mostrarToast(error.response?.data?.mensaje || 'No se pudo cargar el colaborador', 'error')
    }
  }

  async function abrirPerfil(emp) {
    try {
      setPerfilEmpleado(await obtenerEmpleado(emp.id))
    } catch (error) {
      mostrarToast(error.response?.data?.mensaje || 'No se pudo cargar el perfil', 'error')
    }
  }

  async function ejecutarConfirmacion() {
    if (!confirmacion) return
    if (confirmacion.tipo === 'guardar-empleado') {
      await guardarConfirmado()
      return
    }
    setCargando(true)
    try {
      if (confirmacion.tipo === 'restablecer-contrasena') {
        await solicitarRestablecimiento(confirmacion.empleado.id)
        setConfirmacion(null)
        mostrarToast(`Solicitud de restablecimiento enviada a TI para "${confirmacion.empleado.nombreCompleto}"`)
      } else {
        await darDeBajaEmpleado(confirmacion.empleado.id)
        setConfirmacion(null)
        await cargar(pagina)
        mostrarToast(`Colaborador "${confirmacion.empleado.nombreCompleto}" dado de baja correctamente`)
      }
    } catch (error) {
      const mensaje = error.response?.data?.mensaje || 'No se pudo completar la acción'
      setConfirmacion(null)
      mostrarToast(mensaje, 'error')
    } finally {
      setCargando(false)
    }
  }

  function abrirRegistro() {
    setFormulario(FORMULARIO_VACIO)
    setModoEdicion(false)
    setEmpleadoEditando(null)
    setCargos([])
    setErrores({})
    setErrorServidor('')
    setDniVerificado(false)
    setDrawerAbierto(true)
  }

  function abrirNuevoTurno() {
    setTurnoEditando(null)
    setFormTurno(TURNO_VACIO)
    setErroresTurno({})
    setTurnoModal(true)
  }

  function abrirEditarTurno(turno) {
    setTurnoEditando(turno)
    setFormTurno({
      nombre: turno.nombre,
      horaEntrada: turno.horaEntrada?.slice(0, 5) || '',
      horaSalida: turno.horaSalida?.slice(0, 5) || '',
      horaRefrigerio: turno.horaRefrigerio ? turno.horaRefrigerio.slice(0, 5) : '',
      modalidad: turno.modalidad || 'Presencial',
      diasDescanso: turno.diasDescanso || [],
    })
    setErroresTurno({})
    setTurnoModal(true)
  }

  // Reglas de la empresa: 08:00–22:00, jornada de 9 h y refrigerio dentro de la misma
  function validarTurno() {
    const nuevos = {}
    const nombre = formTurno.nombre.trim()
    if (!nombre) nuevos.nombre = 'El nombre del horario es obligatorio'
    else if (nombre.length < 3) nuevos.nombre = 'El nombre debe tener al menos 3 caracteres'
    else if (turnos.some((t) => t.nombre.toLowerCase() === nombre.toLowerCase() && t.id !== turnoEditando?.id)) {
      nuevos.nombre = 'Ya existe un horario con este nombre'
    }
    if (!formTurno.horaEntrada) nuevos.horaEntrada = 'La hora de entrada es obligatoria'
    else if (formTurno.horaEntrada < '08:00') nuevos.horaEntrada = 'La entrada no puede ser anterior a las 08:00'
    if (!formTurno.horaSalida) nuevos.horaSalida = 'La hora de salida es obligatoria'
    else if (formTurno.horaSalida > '22:00') nuevos.horaSalida = 'La salida no puede ser posterior a las 22:00'
    if (formTurno.horaEntrada && formTurno.horaSalida && !nuevos.horaSalida) {
      const [he, me] = formTurno.horaEntrada.split(':').map(Number)
      const [hs, ms] = formTurno.horaSalida.split(':').map(Number)
      const minutos = (hs * 60 + ms) - (he * 60 + me)
      if (minutos !== 540) {
        nuevos.horaSalida = 'La jornada debe durar exactamente 9 horas (8 de trabajo + 1 de refrigerio)'
      } else if (formTurno.horaRefrigerio) {
        const [hr, mr] = formTurno.horaRefrigerio.split(':').map(Number)
        const minutosRefrigerio = hr * 60 + mr
        const minimo = he * 60 + me + 180
        const maximo = hs * 60 + ms - 180
        if (minutosRefrigerio < minimo || minutosRefrigerio > maximo) {
          nuevos.horaRefrigerio = 'El refrigerio debe quedar a 3 horas como mínimo de la entrada y de la salida'
        }
      }
    }
    setErroresTurno(nuevos)
    return Object.keys(nuevos).length === 0
  }

  async function guardarTurno() {
    if (!validarTurno()) return
    setGuardandoTurno(true)
    try {
      const datos = {
        nombre: formTurno.nombre.trim(),
        horaEntrada: formTurno.horaEntrada,
        horaSalida: formTurno.horaSalida,
        horaRefrigerio: formTurno.horaRefrigerio || null,
        modalidad: formTurno.modalidad,
        diasDescanso: formTurno.diasDescanso,
      }
      if (turnoEditando) await actualizarTurno(turnoEditando.id, datos)
      else await crearTurno(datos)
      setTurnos(await listarTurnos())
      setTurnoModal(false)
      mostrarToast(turnoEditando ? 'Horario actualizado correctamente' : 'Horario creado correctamente')
    } catch (error) {
      mostrarToast(error.response?.data?.mensaje || 'No se pudo guardar el horario', 'error')
    } finally {
      setGuardandoTurno(false)
    }
  }

  const columnasEmpleados = [
    {
      clave: 'colaborador',
      claveOrden: 'apellidos',
      titulo: 'Colaborador',
      ordenable: true,
      ocultable: false,
      renderizar: (empleado) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#CFF8EF] text-xs font-bold text-[#157069]">
            {empleado.nombres[0]}{empleado.apellidos[0]}
          </span>
          <div>
            <p className="font-medium text-slate-900">{empleado.nombreCompleto}</p>
            <p className="text-xs text-slate-500">{empleado.correo}</p>
          </div>
        </div>
      ),
    },
    { clave: 'dni', titulo: 'DNI / Doc', ordenable: true, claseCelda: 'text-slate-700' },
    { clave: 'departamento', titulo: 'Departamento', ordenable: true, claseCelda: 'text-slate-700' },
    { clave: 'cargo', titulo: 'Cargo', ordenable: true, claseCelda: 'text-slate-700' },
    {
      clave: 'sueldoBase',
      titulo: 'Sueldo',
      ordenable: true,
      alineacion: 'derecha',
      claseCelda: 'font-medium tabular-nums text-slate-900',
      renderizar: (empleado) => (empleado.sueldoBase != null
        ? `S/ ${Number(empleado.sueldoBase).toLocaleString('es-PE', { minimumFractionDigits: 2 })}`
        : '—'),
    },
    {
      clave: 'fechaIngreso',
      titulo: 'Fecha Ingreso',
      ordenable: true,
      claseCelda: 'text-slate-600',
      renderizar: (empleado) => formatearFecha(empleado.fechaIngreso),
    },
    {
      clave: 'estado',
      titulo: 'Estado',
      ordenable: true,
      alineacion: 'centro',
      renderizar: (empleado) => <ChipEstado estado={empleado.estado} />,
    },
  ]

  const columnasTurnos = [
    { clave: 'nombre', titulo: 'Horario', ordenable: true, ocultable: false, claseCelda: 'font-medium text-slate-900' },
    {
      clave: 'horaEntrada',
      titulo: 'Entrada',
      ordenable: true,
      claseCelda: 'tabular-nums text-slate-700',
      renderizar: (turno) => turno.horaEntrada?.slice(0, 5) || '—',
    },
    {
      clave: 'horaSalida',
      titulo: 'Salida',
      ordenable: true,
      claseCelda: 'tabular-nums text-slate-700',
      renderizar: (turno) => turno.horaSalida?.slice(0, 5) || '—',
    },
    {
      clave: 'horaRefrigerio',
      titulo: 'Refrigerio',
      ordenable: true,
      claseCelda: 'tabular-nums text-slate-700',
      renderizar: (turno) => (turno.horaRefrigerio ? turno.horaRefrigerio.slice(0, 5) : '—'),
    },
    { clave: 'modalidad', titulo: 'Modalidad', ordenable: true, claseCelda: 'text-slate-700' },
    {
      clave: 'diasDescanso',
      titulo: 'Días de descanso',
      ordenable: true,
      claseCelda: 'text-slate-700',
      valorBusqueda: (turno) => (turno.diasDescanso || [])
        .map((dia) => DIAS_SEMANA.find((item) => item.valor === dia)?.texto || dia)
        .join(', '),
      renderizar: (turno) => (turno.diasDescanso || [])
        .map((dia) => DIAS_SEMANA.find((item) => item.valor === dia)?.texto || dia)
        .join(', ') || 'No configurados',
    },
  ]

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <BarraLateral />
      <div className="lg:pl-64">
        <Encabezado migas={['Empleados', 'Directorio']} />
        <main className="space-y-6 p-4 lg:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl">Directorio de colaboradores</h1>
                <span className="rounded-full bg-[#CFF8EF] px-3 py-1 text-xs font-medium text-[#157069]">
                  {empleados.totalElements} colaboradores registrados
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">Administración de colaboradores, cargos, accesos y legajo digital.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={abrirRegistro} className="inline-flex items-center gap-2 rounded-lg bg-[#148D82] px-4 py-2.5 text-sm font-semibold text-white"><Icon icon="material-symbols:person-add" className="text-lg" />Registrar Empleado</button>
            </div>
          </div>

          <div className="flex gap-1 border-b border-slate-200">
            <button type="button" onClick={() => setPestana('colaboradores')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${pestana === 'colaboradores' ? 'border-[#148D82] text-[#148D82]' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>Colaboradores</button>
            <button type="button" onClick={() => setPestana('horarios')} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${pestana === 'horarios' ? 'border-[#148D82] text-[#148D82]' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>Horarios</button>
          </div>

          {pestana === 'colaboradores' && (
            <>
          <div className="grid gap-4 sm:grid-cols-2">
            <TarjetaMetrica etiqueta="Colaboradores Activos" valor={resumen?.totalActivos ?? '—'} icono="verified_user" color="teal" />
            <TarjetaMetrica etiqueta="Inactivos / Bajas" valor={resumen?.totalInactivos ?? '—'} icono="person_off" color="gris" sufijo={resumen?.porcentajeInactivos} />
          </div>

          <TablaDatos
            columnas={columnasEmpleados}
            datos={empleados.content}
            pagina={pagina}
            totalPaginas={empleados.totalPages || 1}
            totalElementos={empleados.totalElements}
            tamanoPagina={10}
            cargando={cargandoTabla}
            error={errorTabla}
            onReintentar={() => cargar(pagina)}
            onPagina={setPagina}
            orden={orden}
            onOrden={(columna, direccion) => { setOrden({ columna, direccion }); setPagina(0) }}
            onBuscar={(texto) => { setBuscar(texto); setPagina(0) }}
            placeholderBuscar="Buscar por DNI, nombres o correo..."
            etiquetaTotal="colaboradores"
            estadoVacio="No se encontraron colaboradores"
            filtros={(
              <>
                <select
                  value={filtroDepartamento}
                  onChange={(e) => { setFiltroDepartamento(e.target.value); setPagina(0) }}
                  aria-label="Filtrar por departamento"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                >
                  <option value="">Todos los Departamentos</option>
                  {departamentos.map((departamento) => <option key={departamento.id} value={departamento.id}>{departamento.nombre}</option>)}
                </select>
                <select
                  value={filtroEstado}
                  onChange={(e) => { setFiltroEstado(e.target.value); setPagina(0) }}
                  aria-label="Filtrar por estado"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#148D82] focus:ring-2 focus:ring-[#148D82]/15"
                >
                  <option value="">Estado: Todos</option>
                  <option value="ACTIVO">Activo</option>
                  <option value="INACTIVO">Inactivo</option>
                  <option value="EN_LICENCIA">En Licencia</option>
                </select>
              </>
            )}
            acciones={(empleado) => (
              <div className="flex justify-end gap-1">
                <button type="button" title="Ver perfil" onClick={() => abrirPerfil(empleado)} className="rounded p-1.5 text-slate-400 hover:text-[#148D82]"><Icon icon="material-symbols:visibility" className="text-lg" /></button>
                <button type="button" title="Editar" onClick={() => abrirEditar(empleado)} className="rounded p-1.5 text-slate-400 hover:text-[#148D82]"><Icon icon="material-symbols:edit" className="text-lg" /></button>
                <button type="button" title="Restablecer contraseña" onClick={() => setConfirmacion({ tipo: 'restablecer-contrasena', empleado, titulo: 'Restablecer contraseña', mensaje: `¿Solicitar a TI que restablezca la contraseña de "${empleado.nombreCompleto}"? RR. HH. recibirá la nueva contraseña por notificación para entregársela.`, textoConfirmar: 'Enviar solicitud' })} className="rounded p-1.5 text-slate-400 hover:text-[#148D82]"><Icon icon="material-symbols:key" className="text-lg" /></button>
                <button type="button" title="Dar de baja" onClick={() => setConfirmacion({ tipo: 'dar-baja', empleado, titulo: 'Dar de baja al colaborador', mensaje: `¿Desea cambiar el estado de "${empleado.nombreCompleto}" a INACTIVO? Se conservará su historial.`, peligroso: true })} className="rounded p-1.5 text-slate-400 hover:text-red-600"><Icon icon="material-symbols:person-remove" className="text-lg" /></button>
              </div>
            )}
          />
            </>
          )}

          {pestana === 'horarios' && (
            <TablaDatos
              titulo="Horarios de la empresa"
              subtitulo="Jornadas de 8 horas de trabajo más 1 de refrigerio, entre 08:00 y 22:00."
              cabeceraDerecha={(
                <button type="button" onClick={abrirNuevoTurno} className="inline-flex items-center gap-2 rounded-lg bg-[#148D82] px-4 py-2 text-sm font-semibold text-white">
                  <Icon icon="material-symbols:add" className="text-lg" />
                  Nuevo Horario
                </button>
              )}
              columnas={columnasTurnos}
              datos={turnos}
              tamanoPagina={10}
              cargando={cargandoTurnos}
              error={errorTurnos}
              onReintentar={cargarTurnos}
              placeholderBuscar="Buscar horario o modalidad..."
              etiquetaTotal="horarios"
              estadoVacio="No hay horarios registrados"
              acciones={(turno) => (
                <div className="flex justify-end">
                  <button type="button" title="Editar horario" onClick={() => abrirEditarTurno(turno)} className="rounded p-1.5 text-slate-400 hover:text-[#148D82]">
                    <Icon icon="material-symbols:edit" className="text-lg" />
                  </button>
                </div>
              )}
            />
          )}
        </main>
      </div>

      {drawerAbierto && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setDrawerAbierto(false)} />
          <aside className="relative flex h-full w-full max-w-3xl flex-col bg-white shadow-xl">
            <div className="flex justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{modoEdicion ? 'Editar Colaborador' : 'Registrar Nuevo Colaborador'}</h2>
                <p className="mt-1 text-sm text-slate-500">Información personal, laboral y de contacto.</p>
              </div>
              <button type="button" onClick={() => setDrawerAbierto(false)} aria-label="Cerrar">
                <Icon icon="material-symbols:close" className="text-xl" />
              </button>
            </div>
            <form onSubmit={solicitarGuardar} className="flex-1 space-y-5 overflow-y-auto px-6 py-5" noValidate>
              {errorServidor && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{errorServidor}</div>}

              <section className="space-y-4 rounded-xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">1. Datos personales</h3>
                <div>
                  <div className="mb-1.5 flex justify-between">
                    <label htmlFor="dni" className="text-sm font-medium">DNI *</label>
                    {dniVerificado && <span className="text-xs text-[#157069]">DNI verificado</span>}
                  </div>
                  <div className="flex gap-2">
                    <input id="dni" maxLength="8" value={formulario.dni} onChange={(e) => {
                      setFormulario({ ...formulario, dni: e.target.value.replace(/\D/g, '') })
                      setDniVerificado(false)
                    }} className={`flex-1 rounded-lg border px-3 py-2.5 text-sm ${errores.dni ? 'border-red-500' : 'border-slate-200'}`} />
                    <button type="button" onClick={manejarVerificarDni} disabled={verificandoDni} className="rounded-lg border border-slate-200 px-3 text-sm disabled:opacity-60">
                      {verificandoDni ? 'Verificando...' : 'Verificar'}
                    </button>
                  </div>
                  {errores.dni && <p className="mt-1 text-xs text-red-600">{errores.dni}</p>}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">Nombres *
                    <input value={formulario.nombres} onChange={(e) => setFormulario({ ...formulario, nombres: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.nombres && <span className="mt-1 block text-xs text-red-600">{errores.nombres}</span>}
                  </label>
                  <label className="text-sm font-medium">Apellidos *
                    <input value={formulario.apellidos} onChange={(e) => setFormulario({ ...formulario, apellidos: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.apellidos && <span className="mt-1 block text-xs text-red-600">{errores.apellidos}</span>}
                  </label>
                  <label className="text-sm font-medium">Fecha de nacimiento *
                    <input type="date" value={formulario.fechaNacimiento} onChange={(e) => setFormulario({ ...formulario, fechaNacimiento: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.fechaNacimiento && <span className="mt-1 block text-xs text-red-600">{errores.fechaNacimiento}</span>}
                  </label>
                  <label className="text-sm font-medium">Sexo *
                    <select value={formulario.sexo} onChange={(e) => setFormulario({ ...formulario, sexo: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      <option value="">Seleccione</option><option value="FEMENINO">Femenino</option><option value="MASCULINO">Masculino</option><option value="OTRO">Otro</option>
                    </select>
                    {errores.sexo && <span className="mt-1 block text-xs text-red-600">{errores.sexo}</span>}
                  </label>
                  <label className="text-sm font-medium">Nacionalidad *
                    <input value={formulario.nacionalidad} onChange={(e) => setFormulario({ ...formulario, nacionalidad: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.nacionalidad && <span className="mt-1 block text-xs text-red-600">{errores.nacionalidad}</span>}
                  </label>
                  <label className="text-sm font-medium">Estado civil *
                    <select value={formulario.estadoCivil} onChange={(e) => setFormulario({ ...formulario, estadoCivil: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      <option value="">Seleccione</option><option value="SOLTERO">Soltero/a</option><option value="CASADO">Casado/a</option><option value="CONVIVIENTE">Conviviente</option><option value="DIVORCIADO">Divorciado/a</option><option value="VIUDO">Viudo/a</option>
                    </select>
                    {errores.estadoCivil && <span className="mt-1 block text-xs text-red-600">{errores.estadoCivil}</span>}
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">Correo corporativo asignado *
                    <input type="email" value={formulario.correo} onChange={(e) => setFormulario({ ...formulario, correo: e.target.value })} placeholder="usuario@gescolab.corp" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.correo && <span className="mt-1 block text-xs text-red-600">{errores.correo}</span>}
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">Dirección actual *
                    <input value={formulario.direccion} onChange={(e) => setFormulario({ ...formulario, direccion: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.direccion && <span className="mt-1 block text-xs text-red-600">{errores.direccion}</span>}
                  </label>
                  <label className="text-sm font-medium">Teléfono *
                    <input value={formulario.telefono} onChange={(e) => setFormulario({ ...formulario, telefono: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.telefono && <span className="mt-1 block text-xs text-red-600">{errores.telefono}</span>}
                  </label>
                </div>
              </section>

              <section className="space-y-4 rounded-xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">2. Datos laborales y contractuales</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">Departamento *
                    <select value={formulario.idDepartamento} onChange={(e) => manejarDepartamento(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      <option value="">Seleccione</option>{departamentos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}
                    </select>
                    {errores.idDepartamento && <span className="mt-1 block text-xs text-red-600">{errores.idDepartamento}</span>}
                  </label>
                  <label className="text-sm font-medium">Cargo *
                    <select value={formulario.idCargo} onChange={(e) => {
                      const cargo = cargos.find((item) => String(item.id) === e.target.value)
                      setFormulario({ ...formulario, idCargo: e.target.value, remuneracionBasica: cargo?.sueldoBase ?? '' })
                    }} disabled={!formulario.idDepartamento} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      <option value="">Seleccione</option>{cargos.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}{c.plazasOcupadas >= c.plazasTotales
                            ? ' (sin plazas disponibles)'
                            : ` (${c.plazasOcupadas}/${c.plazasTotales} plazas)`}
                        </option>
                      ))}
                    </select>
                    {errores.idCargo && <span className="mt-1 block text-xs text-red-600">{errores.idCargo}</span>}
                  </label>
                  <label className="text-sm font-medium">Horario *
                    <select value={formulario.idTurno} onChange={(e) => setFormulario({ ...formulario, idTurno: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      <option value="">Seleccione</option>{turnos.map((t) => <option key={t.id} value={t.id}>{t.nombre} ({t.horaEntrada?.slice(0, 5)}–{t.horaSalida?.slice(0, 5)})</option>)}
                    </select>
                    {errores.idTurno && <span className="mt-1 block text-xs text-red-600">{errores.idTurno}</span>}
                  </label>
                  <label className="text-sm font-medium">Fecha de ingreso *
                    <input type="date" value={formulario.fechaIngreso} onChange={(e) => setFormulario({ ...formulario, fechaIngreso: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.fechaIngreso && <span className="mt-1 block text-xs text-red-600">{errores.fechaIngreso}</span>}
                  </label>
                  <label className="text-sm font-medium">Remuneración básica * (según cargo)
                    <input type="number" value={formulario.remuneracionBasica} readOnly tabIndex={-1} placeholder="Se calcula al elegir el cargo" className="mt-1 w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 font-normal text-slate-600" />
                    {errores.remuneracionBasica && <span className="mt-1 block text-xs text-red-600">{errores.remuneracionBasica}</span>}
                  </label>
                  <label className="text-sm font-medium">Periodicidad de pago *
                    <select value={formulario.periodicidadPago} onChange={(e) => setFormulario({ ...formulario, periodicidadPago: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      <option value="">Seleccione</option><option value="MENSUAL">Mensual</option><option value="QUINCENAL">Quincenal</option>
                    </select>
                    {errores.periodicidadPago && <span className="mt-1 block text-xs text-red-600">{errores.periodicidadPago}</span>}
                  </label>
                  <label className="text-sm font-medium">Entidad bancaria *
                    <input value={formulario.entidadBancaria} onChange={(e) => setFormulario({ ...formulario, entidadBancaria: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.entidadBancaria && <span className="mt-1 block text-xs text-red-600">{errores.entidadBancaria}</span>}
                  </label>
                  <label className="text-sm font-medium">Cuenta bancaria *
                    <input value={formulario.cuentaBancaria} onChange={(e) => setFormulario({ ...formulario, cuentaBancaria: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.cuentaBancaria && <span className="mt-1 block text-xs text-red-600">{errores.cuentaBancaria}</span>}
                  </label>
                  <label className="text-sm font-medium sm:col-span-2">CCI *
                    <input maxLength="20" value={formulario.cci} onChange={(e) => setFormulario({ ...formulario, cci: e.target.value.replace(/\D/g, '') })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                    {errores.cci && <span className="mt-1 block text-xs text-red-600">{errores.cci}</span>}
                  </label>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between"><h4 className="text-sm font-medium">Asignaciones y bonos
                    <span className="ml-2 text-xs font-normal text-slate-400">{formulario.asignaciones.length}/4</span></h4>
                    <button type="button" onClick={() => {
                      if (formulario.asignaciones.length >= 4) {
                        mostrarToast('Puede agregar un máximo de 4 bonos', 'error')
                        return
                      }
                      setFormulario({ ...formulario, asignaciones: [...formulario.asignaciones, { concepto: '', monto: '' }] })
                    }} className="text-sm font-medium text-[#148D82]">Agregar</button>
                  </div>
                  {formulario.asignaciones.map((a, i) => (
                    <div key={`asignacion-${i}`} className="grid gap-2 sm:grid-cols-[1fr_150px_auto]">
                      <input aria-label="Concepto de asignación" placeholder="Concepto" value={a.concepto} onChange={(e) => setFormulario({ ...formulario, asignaciones: formulario.asignaciones.map((item, index) => index === i ? { ...item, concepto: e.target.value } : item) })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <input aria-label="Monto de asignación" type="number" min="0.01" step="0.01" placeholder="Monto" value={a.monto} onChange={(e) => setFormulario({ ...formulario, asignaciones: formulario.asignaciones.map((item, index) => index === i ? { ...item, monto: e.target.value } : item) })} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      <button type="button" onClick={() => setFormulario({ ...formulario, asignaciones: formulario.asignaciones.filter((_, index) => index !== i) })} aria-label="Quitar asignación" className="text-sm text-red-600">Quitar</button>
                      {(errores[`asignacion-${i}`] || errores[`montoAsignacion-${i}`]) && <p className="text-xs text-red-600 sm:col-span-3">{errores[`asignacion-${i}`] || errores[`montoAsignacion-${i}`]}</p>}
                    </div>
                  ))}
                </div>
              </section>

              <section className="space-y-4 rounded-xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">3. Previsión y salud</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">Sistema de pensiones *
                    <select value={formulario.sistemaPensiones} onChange={(e) => setFormulario({
                      ...formulario,
                      sistemaPensiones: e.target.value,
                      fondoPensiones: e.target.value === 'ONP' ? '' : formulario.fondoPensiones,
                    })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      <option value="">Seleccione</option><option value="ONP">ONP</option><option value="AFP">AFP</option>
                    </select>
                    {errores.sistemaPensiones && <span className="mt-1 block text-xs text-red-600">{errores.sistemaPensiones}</span>}
                  </label>
                  <label className="text-sm font-medium">AFP {formulario.sistemaPensiones === 'ONP' ? '(no aplica con ONP)' : '*'}
                    <select value={formulario.sistemaPensiones === 'ONP' ? '' : formulario.fondoPensiones} disabled={formulario.sistemaPensiones === 'ONP'} onChange={(e) => setFormulario({ ...formulario, fondoPensiones: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal disabled:bg-slate-50 disabled:text-slate-400">
                      <option value="">Seleccione la AFP</option>
                      <option value="HABITAT">Habitat</option>
                      <option value="INTEGRA">Integra</option>
                      <option value="PRIMA">Prima</option>
                      <option value="PROFUTURO">Profuturo</option>
                    </select>
                    {errores.fondoPensiones && <span className="mt-1 block text-xs text-red-600">{errores.fondoPensiones}</span>}
                  </label>
                  <label className="text-sm font-medium">Seguro *
                    <select value={formulario.tipoSeguro} onChange={(e) => setFormulario({ ...formulario, tipoSeguro: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      <option value="">Seleccione</option><option value="ESSALUD">EsSalud</option><option value="SIS">SIS</option><option value="PRIVADO">Seguro privado</option>
                    </select>
                    {errores.tipoSeguro && <span className="mt-1 block text-xs text-red-600">{errores.tipoSeguro}</span>}
                  </label>
                  <label className="text-sm font-medium">Póliza (opcional)
                    <input value={formulario.polizaSeguro} onChange={(e) => setFormulario({ ...formulario, polizaSeguro: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={formulario.asignacionFamiliar} onChange={(e) => setFormulario({
                  ...formulario,
                  asignacionFamiliar: e.target.checked,
                  numeroBeneficiarios: e.target.checked ? formulario.numeroBeneficiarios : '',
                  dependientes: e.target.checked ? formulario.dependientes : [],
                })} />Aplica asignación familiar</label>
                {formulario.asignacionFamiliar && (
                  <div className="space-y-4">
                    <label className="block text-sm font-medium">Número de hijos o beneficiarios *
                      <input type="number" min="1" max="15" value={formulario.numeroBeneficiarios} onChange={(e) => ajustarDependientes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal" />
                      {errores.numeroBeneficiarios && <span className="mt-1 block text-xs text-red-600">{errores.numeroBeneficiarios}</span>}
                    </label>
                    {formulario.numeroBeneficiarios !== '' && Number(formulario.numeroBeneficiarios) > 0 && (
                      <div className="space-y-3">
                        {Array.from({ length: Number(formulario.numeroBeneficiarios) }, (_, indice) => (
                          <div key={`dependiente-${indice}`} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <p className="mb-2 text-sm font-medium text-slate-700">Hijo {indice + 1} *</p>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <label className="text-sm font-medium">Tipo de documento *
                                <select value={formulario.dependientes[indice]?.tipoDocumento || ''} onChange={(e) => actualizarDependiente(indice, 'tipoDocumento', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal">
                                  <option value="">Seleccione</option>{TIPOS_DOCUMENTO.map((tipo) => <option key={tipo.valor} value={tipo.valor}>{tipo.texto}</option>)}
                                </select>
                                {errores[`dependiente-${indice}-tipoDocumento`] && <span className="mt-1 block text-xs text-red-600">{errores[`dependiente-${indice}-tipoDocumento`]}</span>}
                              </label>
                              <label className="text-sm font-medium">Número de documento *
                                <input maxLength="20" value={formulario.dependientes[indice]?.numeroDocumento || ''} onChange={(e) => actualizarDependiente(indice, 'numeroDocumento', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal" />
                                {errores[`dependiente-${indice}-numeroDocumento`] && <span className="mt-1 block text-xs text-red-600">{errores[`dependiente-${indice}-numeroDocumento`]}</span>}
                              </label>
                              <label className="text-sm font-medium">Nombres *
                                <input value={formulario.dependientes[indice]?.nombres || ''} onChange={(e) => actualizarDependiente(indice, 'nombres', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal" />
                                {errores[`dependiente-${indice}-nombres`] && <span className="mt-1 block text-xs text-red-600">{errores[`dependiente-${indice}-nombres`]}</span>}
                              </label>
                              <label className="text-sm font-medium">Apellidos *
                                <input value={formulario.dependientes[indice]?.apellidos || ''} onChange={(e) => actualizarDependiente(indice, 'apellidos', e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-normal" />
                                {errores[`dependiente-${indice}-apellidos`] && <span className="mt-1 block text-xs text-red-600">{errores[`dependiente-${indice}-apellidos`]}</span>}
                              </label>
                            </div>
                            <label className="mt-3 block text-sm font-medium text-slate-600">Copia del DNI (opcional, puede entregarla después)
                              <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => manejarArchivoDependiente(indice, e.target.files?.[0])} className="mt-1 w-full text-sm font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-[#CFF8EF] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#157069]" />
                              {formulario.dependientes[indice]?.nombreArchivoDni && (
                                <span className="mt-1 block text-xs text-[#157069]">Adjunto: {formulario.dependientes[indice].nombreArchivoDni}</span>
                              )}
                            </label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section className="space-y-4 rounded-xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">4. Contacto de emergencia</h3>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-sm font-medium">Nombre del contacto *
                    <input value={formulario.contactoEmergencia} onChange={(e) => setFormulario({ ...formulario, contactoEmergencia: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal" />
                    {errores.contactoEmergencia && <span className="mt-1 block text-xs text-red-600">{errores.contactoEmergencia}</span>}
                  </label>
                  <label className="text-sm font-medium">Parentesco *
                    <input value={formulario.parentescoEmergencia} onChange={(e) => setFormulario({ ...formulario, parentescoEmergencia: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal" />
                    {errores.parentescoEmergencia && <span className="mt-1 block text-xs text-red-600">{errores.parentescoEmergencia}</span>}
                  </label>
                  <label className="text-sm font-medium">Teléfono *
                    <input value={formulario.telefonoEmergencia} onChange={(e) => setFormulario({ ...formulario, telefonoEmergencia: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal" />
                    {errores.telefonoEmergencia && <span className="mt-1 block text-xs text-red-600">{errores.telefonoEmergencia}</span>}
                  </label>
                </div>
              </section>

              <section className="space-y-4 rounded-xl border border-slate-200 p-4">
                <h3 className="font-semibold text-slate-900">5. Educación</h3>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-sm font-medium">Nivel educativo *
                    <select value={formulario.nivelEducativo} onChange={(e) => {
                      const nivel = e.target.value
                      const siguiente = { ...formulario, nivelEducativo: nivel }
                      if (!requiereCarrera(nivel)) {
                        siguiente.carrera = ''
                        siguiente.centroEstudios = ''
                      }
                      setFormulario(siguiente)
                    }} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal">
                      <option value="">Seleccione</option><option value="PRIMARIA">Primaria</option><option value="SECUNDARIA">Secundaria</option><option value="TECNICO">Técnico</option><option value="UNIVERSITARIO">Universitario</option><option value="POSGRADO">Posgrado</option>
                    </select>
                    {errores.nivelEducativo && <span className="mt-1 block text-xs text-red-600">{errores.nivelEducativo}</span>}
                  </label>
                  <label className="text-sm font-medium">Carrera{requiereCarrera(formulario.nivelEducativo) ? ' *' : ''}
                    <input value={formulario.carrera} disabled={!requiereCarrera(formulario.nivelEducativo)} onChange={(e) => setFormulario({ ...formulario, carrera: e.target.value })} placeholder={requiereCarrera(formulario.nivelEducativo) ? '' : 'No aplica para el nivel seleccionado'} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500" />
                    {errores.carrera && <span className="mt-1 block text-xs text-red-600">{errores.carrera}</span>}
                  </label>
                  <label className="text-sm font-medium">Centro de estudios{requiereCarrera(formulario.nivelEducativo) ? ' *' : ''}
                    <input value={formulario.centroEstudios} disabled={!requiereCarrera(formulario.nivelEducativo)} onChange={(e) => setFormulario({ ...formulario, centroEstudios: e.target.value })} placeholder={requiereCarrera(formulario.nivelEducativo) ? '' : 'No aplica para el nivel seleccionado'} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-normal disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500" />
                    {errores.centroEstudios && <span className="mt-1 block text-xs text-red-600">{errores.centroEstudios}</span>}
                  </label>
                </div>
              </section>

              {!modoEdicion && (
                <section className="space-y-3 rounded-xl border border-slate-200 bg-[#F0FDFA] p-4">
                  <h3 className="font-semibold text-slate-900">6. Datos para TI</h3>
                  <p className="text-sm text-slate-600">
                    Al registrar el colaborador se enviará la solicitud de creación del usuario al departamento de TI.
                  </p>
                  <label className="block text-sm font-medium">Rol solicitado *
                    <select value={formulario.rolSolicitado} onChange={(e) => setFormulario({ ...formulario, rolSolicitado: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal">
                      {ROLES_SOLICITADOS.map((rol) => <option key={rol.valor} value={rol.valor}>{rol.texto}</option>)}
                    </select>
                  </label>
                </section>
              )}
            </form>
            <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button type="button" onClick={() => setDrawerAbierto(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cancelar</button>
              <button type="button" onClick={solicitarGuardar} disabled={cargando} className="inline-flex items-center gap-2 rounded-lg bg-[#148D82] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
                <Icon icon="material-symbols:check" className="text-lg" />{cargando ? 'Guardando...' : modoEdicion ? 'Guardar Cambios' : 'Registrar Colaborador'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {perfilEmpleado && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setPerfilEmpleado(null)} />
          <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex justify-between"><div><h2 className="text-lg font-bold">{perfilEmpleado.nombreCompleto}</h2><p className="text-sm text-slate-500">DNI {perfilEmpleado.dni} · {perfilEmpleado.correo}</p></div><button type="button" onClick={() => setPerfilEmpleado(null)} aria-label="Cerrar"><Icon icon="material-symbols:close" className="text-xl" /></button></div>
            <div className="space-y-5">
              <SeccionPerfil titulo="Datos personales">
                <CampoPerfil etiqueta="Fecha de nacimiento" valor={formatearFecha(perfilEmpleado.fechaNacimiento)} />
                <CampoPerfil etiqueta="Sexo" valor={perfilEmpleado.sexo} />
                <CampoPerfil etiqueta="Nacionalidad" valor={perfilEmpleado.nacionalidad} />
                <CampoPerfil etiqueta="Estado civil" valor={perfilEmpleado.estadoCivil} />
                <CampoPerfil etiqueta="Dirección actual" valor={perfilEmpleado.direccion} />
                <CampoPerfil etiqueta="Teléfono" valor={perfilEmpleado.telefono} />
                <CampoPerfil etiqueta="Correo corporativo" valor={perfilEmpleado.correo} />
                <CampoPerfil etiqueta="Estado" valor={<ChipEstado estado={perfilEmpleado.estado} />} />
              </SeccionPerfil>

              <SeccionPerfil titulo="Datos laborales">
                <CampoPerfil etiqueta="Departamento" valor={perfilEmpleado.departamento} />
                <CampoPerfil etiqueta="Cargo" valor={perfilEmpleado.cargo} />
                <CampoPerfil etiqueta="Fecha de ingreso" valor={formatearFecha(perfilEmpleado.fechaIngreso)} />
                <CampoPerfil etiqueta="Rol" valor={TEXTO_ROL[perfilEmpleado.rol] || perfilEmpleado.rol} />
                <CampoPerfil etiqueta="Remuneración básica" valor={(perfilEmpleado.remuneracionBasica ?? perfilEmpleado.sueldoBase) != null ? `S/ ${Number(perfilEmpleado.remuneracionBasica ?? perfilEmpleado.sueldoBase).toLocaleString('es-PE', { minimumFractionDigits: 2 })}` : null} />
                <CampoPerfil etiqueta="Periodicidad de pago" valor={perfilEmpleado.periodicidadPago === 'MENSUAL' ? 'Mensual' : perfilEmpleado.periodicidadPago === 'QUINCENAL' ? 'Quincenal' : perfilEmpleado.periodicidadPago} />
                <CampoPerfil etiqueta="Entidad bancaria" valor={perfilEmpleado.entidadBancaria} />
                <CampoPerfil etiqueta="Cuenta bancaria" valor={perfilEmpleado.cuentaBancaria} />
                <CampoPerfil etiqueta="CCI" valor={perfilEmpleado.cci} />
                <CampoPerfil etiqueta="Días de vacaciones" valor={perfilEmpleado.saldoVacaciones != null ? `${Number(perfilEmpleado.saldoVacaciones).toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 1 })} de 30 días${perfilEmpleado.antiguedadMeses != null ? ` (${perfilEmpleado.antiguedadMeses} meses)` : ''}` : null} />
                {(perfilEmpleado.asignaciones || []).length > 0 && (
                  <div className="rounded-lg border border-slate-200 p-3 sm:col-span-2">
                    <p className="text-xs text-slate-500">Asignaciones y bonos</p>
                    <ul className="mt-1 space-y-1">
                      {perfilEmpleado.asignaciones.map((asignacion, indice) => (
                        <li key={`perfil-asignacion-${indice}`} className="text-sm font-medium text-slate-900">
                          {asignacion.concepto} — S/ {Number(asignacion.monto).toLocaleString('es-PE', { minimumFractionDigits: 2 })}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="sm:col-span-2 rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">Horario</p>
                  {perfilEmpleado.nombreTurno ? (<><p className="mt-1 text-sm font-medium">{perfilEmpleado.nombreTurno}</p><p className="mt-0.5 text-xs tabular-nums text-slate-500">Entrada {perfilEmpleado.horaEntrada?.slice(0, 5)} · Salida {perfilEmpleado.horaSalida?.slice(0, 5)}{perfilEmpleado.horaRefrigerio ? ` · Refrigerio ${perfilEmpleado.horaRefrigerio.slice(0, 5)}` : ''} · {perfilEmpleado.modalidadTurno}</p><p className="mt-1 text-xs text-slate-500">Descanso: {perfilEmpleado.diasDescanso?.length ? perfilEmpleado.diasDescanso.map((dia) => DIAS_SEMANA.find((item) => item.valor === dia)?.texto || dia).join(', ') : 'No configurado'}</p></>) : <p className="mt-1 text-sm font-medium text-slate-500">Sin horario asignado</p>}
                </div>
              </SeccionPerfil>

              <SeccionPerfil titulo="Previsión y salud">
                <CampoPerfil etiqueta="Sistema de pensiones" valor={perfilEmpleado.sistemaPensiones} />
                <CampoPerfil etiqueta="AFP" valor={perfilEmpleado.sistemaPensiones === 'ONP' ? 'No aplica (ONP)' : AFP_TEXTO[perfilEmpleado.fondoPensiones] || perfilEmpleado.fondoPensiones || 'Sin registrar'} />
                <CampoPerfil etiqueta="Seguro" valor={TEXTO_SEGURO[perfilEmpleado.tipoSeguro] || perfilEmpleado.tipoSeguro} />
                <CampoPerfil etiqueta="Póliza" valor={perfilEmpleado.polizaSeguro} />
                <CampoPerfil etiqueta="Asignación familiar" valor={perfilEmpleado.asignacionFamiliar ? 'Sí' : 'No'} />
                <CampoPerfil etiqueta="Número de hijos o beneficiarios" valor={perfilEmpleado.numeroBeneficiarios} />
              </SeccionPerfil>

              {(perfilEmpleado.dependientes || []).length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Hijos / beneficiarios</h3>
                  <div className="space-y-2">
                    {perfilEmpleado.dependientes.map((dependiente, indice) => (
                      <div key={`perfil-dependiente-${indice}`} className="rounded-lg border border-slate-200 p-3">
                        <p className="text-sm font-medium text-slate-900">{dependiente.nombres} {dependiente.apellidos}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{dependiente.tipoDocumento} {dependiente.numeroDocumento} · Copia del DNI: {dependiente.nombreArchivoDni || 'Pendiente de entrega'}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <SeccionPerfil titulo="Contacto de emergencia">
                <CampoPerfil etiqueta="Nombre del contacto" valor={perfilEmpleado.contactoEmergencia} />
                <CampoPerfil etiqueta="Parentesco" valor={perfilEmpleado.parentescoEmergencia} />
                <CampoPerfil etiqueta="Teléfono de emergencia" valor={perfilEmpleado.telefonoEmergencia} />
              </SeccionPerfil>

              <SeccionPerfil titulo="Educación">
                <CampoPerfil etiqueta="Nivel educativo" valor={perfilEmpleado.nivelEducativo} />
                <CampoPerfil etiqueta="Carrera" valor={perfilEmpleado.carrera} />
                <CampoPerfil etiqueta="Centro de estudios" valor={perfilEmpleado.centroEstudios} />
              </SeccionPerfil>
            </div>
            <div className="mt-6 flex justify-end"><button type="button" onClick={() => setPerfilEmpleado(null)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cerrar</button></div>
          </div>
        </div>
      )}

      {turnoModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setTurnoModal(false)} />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex justify-between">
              <div><h2 className="text-lg font-bold text-slate-900">{turnoEditando ? 'Editar Horario' : 'Nuevo Horario'}</h2><p className="mt-1 text-sm text-slate-500">Jornada de 9 horas dentro de la ventana 08:00–22:00.</p></div>
              <button type="button" onClick={() => setTurnoModal(false)} aria-label="Cerrar"><Icon icon="material-symbols:close" className="text-xl" /></button>
            </div>
            <div className="space-y-4">
              <div><label htmlFor="nombreTurno" className="mb-1.5 block text-sm font-medium">Nombre *</label><input id="nombreTurno" value={formTurno.nombre} onChange={(e) => setFormTurno({ ...formTurno, nombre: e.target.value })} placeholder="Ej. Turno Noche" className={`w-full rounded-lg border px-3 py-2.5 text-sm ${erroresTurno.nombre ? 'border-red-500' : 'border-slate-200'}`} />{erroresTurno.nombre && <p className="mt-1 text-xs text-red-600">{erroresTurno.nombre}</p>}</div>
              <div className="grid grid-cols-3 gap-3">
                <div><label htmlFor="horaEntrada" className="mb-1.5 block text-sm font-medium">Entrada *</label><input id="horaEntrada" type="time" value={formTurno.horaEntrada} onChange={(e) => setFormTurno({ ...formTurno, horaEntrada: e.target.value })} className={`w-full rounded-lg border px-3 py-2.5 text-sm tabular-nums ${erroresTurno.horaEntrada ? 'border-red-500' : 'border-slate-200'}`} />{erroresTurno.horaEntrada && <p className="mt-1 text-xs text-red-600">{erroresTurno.horaEntrada}</p>}</div>
                <div><label htmlFor="horaSalida" className="mb-1.5 block text-sm font-medium">Salida *</label><input id="horaSalida" type="time" value={formTurno.horaSalida} onChange={(e) => setFormTurno({ ...formTurno, horaSalida: e.target.value })} className={`w-full rounded-lg border px-3 py-2.5 text-sm tabular-nums ${erroresTurno.horaSalida ? 'border-red-500' : 'border-slate-200'}`} />{erroresTurno.horaSalida && <p className="mt-1 text-xs text-red-600">{erroresTurno.horaSalida}</p>}</div>
                <div><label htmlFor="horaRefrigerio" className="mb-1.5 block text-sm font-medium">Refrigerio</label><input id="horaRefrigerio" type="time" value={formTurno.horaRefrigerio} onChange={(e) => setFormTurno({ ...formTurno, horaRefrigerio: e.target.value })} className={`w-full rounded-lg border px-3 py-2.5 text-sm tabular-nums ${erroresTurno.horaRefrigerio ? 'border-red-500' : 'border-slate-200'}`} />{erroresTurno.horaRefrigerio && <p className="mt-1 text-xs text-red-600">{erroresTurno.horaRefrigerio}</p>}</div>
              </div>
              <fieldset>
                <legend className="mb-2 block text-sm font-medium">Días de descanso</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DIAS_SEMANA.map((dia) => (
                    <label key={dia.valor} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={formTurno.diasDescanso.includes(dia.valor)}
                        onChange={(evento) => setFormTurno({
                          ...formTurno,
                          diasDescanso: evento.target.checked
                            ? [...formTurno.diasDescanso, dia.valor]
                            : formTurno.diasDescanso.filter((seleccionado) => seleccionado !== dia.valor),
                        })}
                        className="rounded border-slate-300 text-[#148D82] focus:ring-[#148D82]"
                      />
                      {dia.texto}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div><label htmlFor="modalidad" className="mb-1.5 block text-sm font-medium">Modalidad</label><select id="modalidad" value={formTurno.modalidad} onChange={(e) => setFormTurno({ ...formTurno, modalidad: e.target.value })} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm"><option>Presencial</option><option>Remoto</option><option>Híbrido</option></select></div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setTurnoModal(false)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm">Cancelar</button>
              <button type="button" onClick={guardarTurno} disabled={guardandoTurno} className="inline-flex items-center gap-2 rounded-lg bg-[#148D82] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Icon icon="material-symbols:check" className="text-lg" />{guardandoTurno ? 'Guardando...' : 'Guardar'}</button>
            </div>
          </div>
        </div>
      )}

      <ModalConfirmacion abierto={Boolean(confirmacion)} titulo={confirmacion?.titulo} mensaje={confirmacion?.mensaje} textoConfirmar={confirmacion?.textoConfirmar || (confirmacion?.peligroso ? 'Confirmar baja' : 'Guardar')} peligroso={confirmacion?.peligroso} cargando={cargando} alCancelar={() => setConfirmacion(null)} alConfirmar={ejecutarConfirmacion} />
    </div>
  )
}
