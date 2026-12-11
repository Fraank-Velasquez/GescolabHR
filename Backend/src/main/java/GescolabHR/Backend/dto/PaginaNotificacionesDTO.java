package GescolabHR.Backend.dto;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;

// Respuesta paginada de notificaciones junto con el contador de no leídas
@Getter
@AllArgsConstructor
public class PaginaNotificacionesDTO {

	private List<NotificacionResponseDTO> content;
	private int number;
	private int size;
	private long totalElements;
	private int totalPages;
	private long noLeidas;
}
