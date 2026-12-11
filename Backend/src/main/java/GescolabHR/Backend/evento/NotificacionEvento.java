package GescolabHR.Backend.evento;

import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.model.TipoNotificacion;
import lombok.Getter;

// Evento interno de Spring para emitir notificaciones de forma desacoplada y asíncrona
@Getter
public class NotificacionEvento {

	private final Long idUsuarioDestino;
	private final RolUsuario rolDestino;
	private final String titulo;
	private final String mensaje;
	private final TipoNotificacion tipo;
	private final String rutaDestino;
	private final String entidadRef;
	private final Long idRef;
	private final String contrasenaTemporal;

	private NotificacionEvento(Long idUsuarioDestino, RolUsuario rolDestino, String titulo, String mensaje,
			TipoNotificacion tipo, String rutaDestino, String entidadRef, Long idRef, String contrasenaTemporal) {
		this.idUsuarioDestino = idUsuarioDestino;
		this.rolDestino = rolDestino;
		this.titulo = titulo;
		this.mensaje = mensaje;
		this.tipo = tipo;
		this.rutaDestino = rutaDestino;
		this.entidadRef = entidadRef;
		this.idRef = idRef;
		this.contrasenaTemporal = contrasenaTemporal;
	}

	public static NotificacionEvento paraUsuario(Long idUsuario, String titulo, String mensaje,
			TipoNotificacion tipo, String rutaDestino, String entidadRef, Long idRef) {
		return new NotificacionEvento(idUsuario, null, titulo, mensaje, tipo, rutaDestino, entidadRef, idRef, null);
	}

	// Entrega una contraseña temporal al usuario en la propia notificación (TTL controlado por el servicio)
	public static NotificacionEvento paraUsuarioConContrasena(Long idUsuario, String titulo, String mensaje,
			TipoNotificacion tipo, String rutaDestino, String entidadRef, Long idRef, String contrasenaTemporal) {
		return new NotificacionEvento(idUsuario, null, titulo, mensaje, tipo, rutaDestino, entidadRef, idRef,
				contrasenaTemporal);
	}

	public static NotificacionEvento paraRol(RolUsuario rol, String titulo, String mensaje,
			TipoNotificacion tipo, String rutaDestino, String entidadRef, Long idRef) {
		return new NotificacionEvento(null, rol, titulo, mensaje, tipo, rutaDestino, entidadRef, idRef, null);
	}
}
