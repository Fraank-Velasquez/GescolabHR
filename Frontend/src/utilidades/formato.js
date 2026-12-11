// Helpers de formato compartidos por las tablas y fichas del sistema

// Hora "HH:MM" o "HH:MM:SS" → "08:30 AM" (devuelve el valor si no es hora válida)
export function formatearHora(hora) {
  const partes = String(hora ?? '').split(':')
  const horaNum = parseInt(partes[0], 10)
  if (Number.isNaN(horaNum)) return hora ?? '—'
  const sufijo = horaNum >= 12 ? 'PM' : 'AM'
  const hora12 = horaNum % 12 || 12
  return `${String(hora12).padStart(2, '0')}:${partes[1] ?? '00'} ${sufijo}`
}

// Fecha ISO "yyyy-MM-dd" (acepta fecha y hora) → "12 Ene 2026" (o "—" si está vacía)
export function formatearFecha(iso) {
  if (!iso) return '—'
  const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']
  const soloFecha = String(iso).split('T')[0]
  const [a, m, d] = soloFecha.split('-')
  if (!a || !m || !d) return String(iso)
  return `${d} ${meses[parseInt(m, 10) - 1] || ''} ${a}`
}

// Fecha ISO con hora "yyyy-MM-ddTHH:mm:ss" → "06 Dic 2026 23:58" (o "—" si está vacía)
export function formatearFechaHora(iso) {
  if (!iso) return '—'
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return formatearFecha(iso)
  const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']
  const dia = String(fecha.getDate()).padStart(2, '0')
  const hora = String(fecha.getHours()).padStart(2, '0')
  const minuto = String(fecha.getMinutes()).padStart(2, '0')
  return `${dia} ${meses[fecha.getMonth()]} ${fecha.getFullYear()} ${hora}:${minuto}`
}

// Fecha ISO → "Lun, 12 Ene 2026" (o "—" si está vacía)
export function formatearFechaLarga(iso) {
  if (!iso) return '—'
  const dias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
  const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic']
  const soloFecha = String(iso).split('T')[0]
  const fecha = new Date(`${soloFecha}T00:00:00`)
  if (Number.isNaN(fecha.getTime())) return String(iso)
  return `${dias[fecha.getDay()]}, ${fecha.getDate()} ${meses[fecha.getMonth()]} ${fecha.getFullYear()}`
}

// Date → "yyyy-MM-dd" (por defecto, la fecha de hoy)
export function fechaIso(fecha = new Date()) {
  const anio = fecha.getFullYear()
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${anio}-${mes}-${dia}`
}

// Días incluyendo ambos extremos; 0 si el rango es inválido
export function calcularDias(fechaInicio, fechaFin) {
  if (!fechaInicio || !fechaFin) return 0
  const inicio = new Date(`${fechaInicio}T00:00:00`)
  const fin = new Date(`${fechaFin}T00:00:00`)
  if (fin < inicio) return 0
  return Math.floor((fin - inicio) / 86400000) + 1
}

// Días con un decimal máximo: 12.5 → "12.5" (o "—" si no hay valor)
export function formatearDias(valor) {
  if (valor == null) return '—'
  return Number(valor).toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 1 })
}

// Método de marcación → texto legible
export function traducirMetodo(metodo) {
  const metodos = { PORTAL_WEB: 'Portal Web', APP_MOVIL: 'App Móvil', BIOMETRICO: 'Biométrico', MANUAL: 'Manual', AUTOMATICO: 'Automático' }
  return metodos[metodo] || 'Portal Web'
}

// Tipo de justificación → texto legible
export function traducirTipoJustificacion(tipo) {
  const tipos = {
    ENFERMEDAD: 'Enfermedad',
    ACCIDENTE_LABORAL: 'Accidente laboral',
    ASUNTOS_FAMILIARES: 'Asuntos familiares',
    TRAMITE_PERSONAL: 'Trámite personal',
    OTRO: 'Otro',
  }
  return tipos[tipo] || tipo || '—'
}
