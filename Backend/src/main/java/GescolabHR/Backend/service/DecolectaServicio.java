package GescolabHR.Backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import GescolabHR.Backend.dto.DecolectaRespuestaDTO;
import GescolabHR.Backend.dto.VerificacionDniDTO;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ServicioExternoException;

// Consulta de DNI contra la API de Decolecta con el token del backend
@Service
public class DecolectaServicio {

	private static final Logger LOGGER = LoggerFactory.getLogger(DecolectaServicio.class);
	private static final String RUTA_DNI = "/v1/reniec/dni";

	private final RestClient restClient;
	private final String token;

	public DecolectaServicio(@Value("${decolecta.api.url}") String urlApi,
			@Value("${decolecta.api.token}") String token) {
		this.token = token;
		this.restClient = RestClient.builder().baseUrl(urlApi).build();
	}

	public VerificacionDniDTO verificarDni(String dni) {
		if (token == null || token.isBlank()) {
			throw new ServicioExternoException(
					"La verificación de DNI no está configurada (falta el token de Decolecta)",
					HttpStatus.SERVICE_UNAVAILABLE);
		}

		try {
			DecolectaRespuestaDTO respuesta = restClient.get()
					.uri(uriBuilder -> uriBuilder.path(RUTA_DNI).queryParam("numero", dni).build())
					.header("Authorization", "Bearer " + token)
					.retrieve()
					.body(DecolectaRespuestaDTO.class);

			if (respuesta == null || respuesta.getFirstName() == null) {
				throw new RecursoNoEncontradoException("No se encontró información para el DNI " + dni);
			}

			String apellidos = (respuesta.getFirstLastName() == null ? "" : respuesta.getFirstLastName())
					+ (respuesta.getSecondLastName() == null ? "" : " " + respuesta.getSecondLastName());
			return new VerificacionDniDTO(dni, respuesta.getFirstName(), apellidos.trim(),
					respuesta.getFullName());
		} catch (RestClientResponseException excepcion) {
			int codigoEstado = excepcion.getStatusCode().value();
			if (codigoEstado == 404) {
				throw new RecursoNoEncontradoException("No se encontró información para el DNI " + dni);
			}
			LOGGER.warn("Decolecta respondió con HTTP {}", codigoEstado);
			throw new ServicioExternoException(obtenerMensajeError(codigoEstado), HttpStatus.BAD_GATEWAY,
					excepcion);
		} catch (RestClientException excepcion) {
			throw new ServicioExternoException(
					"No se pudo conectar con el servicio de verificación de DNI. Intente nuevamente",
					excepcion);
		}
	}

	private String obtenerMensajeError(int codigoEstado) {
		if (codigoEstado == 401 || codigoEstado == 403) {
			return "Decolecta rechazó la credencial (HTTP " + codigoEstado
					+ "). Verifique que la clave siga activa y tenga acceso al servicio";
		}
		if (codigoEstado == 429) {
			return "Decolecta limitó las consultas (HTTP 429). Verifique la cuota o inténtelo más tarde";
		}
		if (codigoEstado == 400 || codigoEstado == 422) {
			return "Decolecta rechazó los datos de la consulta (HTTP " + codigoEstado
					+ "). Verifique el DNI y vuelva a intentarlo";
		}
		return "Decolecta respondió con HTTP " + codigoEstado
				+ ". Verifique la clave, los permisos y la disponibilidad del servicio";
	}
}
