package GescolabHR.Backend.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;

// Subtipo de solicitud para la cascada tipo → subtipo → sub-subtipo
@Getter
@Setter
@AllArgsConstructor
public class SubtipoSolicitudDTO {

	private Long id;
	private String nombre;
	private Long idSubtipoPadre;
}
