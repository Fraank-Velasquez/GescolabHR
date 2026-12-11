package GescolabHR.Backend.dto;

import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Getter;

// Representación de una notificación in-app para la campana y el historial
@Getter
@AllArgsConstructor
public class NotificacionResponseDTO {

	private Long id;
	private String titulo;
	private String mensaje;
	private String tipo;
	private Boolean leida;
	private LocalDateTime fecha;
	private String rutaDestino;
	private String entidadRef;
	private Long idRef;
	private String contrasenaTemporal;
	private LocalDateTime contrasenaExpira;
}
