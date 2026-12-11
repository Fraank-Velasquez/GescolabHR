package GescolabHR.Backend.model;

// Estados de una marcación de asistencia diaria
public enum EstadoAsistencia {
	PUNTUAL,
	TARDANZA,
	AUSENTE,
	SIN_REGISTRO,
	// Conservado para compatibilidad con registros anteriores al cierre por cambio de día.
	EN_CURSO,
	JUSTIFICADA
}
