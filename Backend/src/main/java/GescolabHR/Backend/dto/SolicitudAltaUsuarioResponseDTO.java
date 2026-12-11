package GescolabHR.Backend.dto;

import java.time.LocalDateTime;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class SolicitudAltaUsuarioResponseDTO {

	private Long id;
	private String estado;
	private String rolSolicitado;
	private String motivoRechazo;
	private LocalDateTime fechaSolicitud;
	private LocalDateTime fechaResolucion;
	private String solicitante;
	private EmpleadoResumenTIResponseDTO empleado;
}
