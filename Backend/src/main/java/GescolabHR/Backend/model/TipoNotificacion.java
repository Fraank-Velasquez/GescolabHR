package GescolabHR.Backend.model;

// Categorías de notificaciones in-app mostradas en la campana e historial
public enum TipoNotificacion {
	SOLICITUD,
	APROBACION,
	ASISTENCIA,
	SISTEMA,
	// Se conserva para leer notificaciones históricas persistidas.
	PLANILLA,
	USUARIO
}
