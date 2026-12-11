package GescolabHR.Backend.dto;

import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Getter;

// Datos de lectura de cada evento de auditoría expuesto a la bitácora
@Getter
@AllArgsConstructor
public class EventoAuditoriaResponseDTO {

	private Long id;
	private LocalDateTime fecha;
	private String usuario;
	private String rol;
	private String accion;
	private String entidad;
	private Long idEntidad;
	private String detalle;
	private String ip;
}
