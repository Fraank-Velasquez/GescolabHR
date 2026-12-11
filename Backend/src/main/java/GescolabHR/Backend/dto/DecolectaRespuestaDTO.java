package GescolabHR.Backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.Getter;
import lombok.Setter;

// Respuesta  del endpoint /v1/reniec/dni de Decolecta
@Getter
@Setter
public class DecolectaRespuestaDTO {

	@JsonProperty("first_name")
	private String firstName;

	@JsonProperty("first_last_name")
	private String firstLastName;

	@JsonProperty("second_last_name")
	private String secondLastName;

	@JsonProperty("full_name")
	private String fullName;

	@JsonProperty("document_number")
	private String documentNumber;
}
