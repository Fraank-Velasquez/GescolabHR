package GescolabHR.Backend.exception;

import org.springframework.http.HttpStatus;

// Error al consumir un servicio externo (p. ej. Decolecta)
public class ServicioExternoException extends RuntimeException {

	private final HttpStatus estado;

	public ServicioExternoException(String mensaje) {
		this(mensaje, HttpStatus.BAD_GATEWAY, null);
	}

	public ServicioExternoException(String mensaje, HttpStatus estado) {
		this(mensaje, estado, null);
	}

	public ServicioExternoException(String mensaje, Throwable causa) {
		this(mensaje, HttpStatus.BAD_GATEWAY, causa);
	}

	public ServicioExternoException(String mensaje, HttpStatus estado, Throwable causa) {
		super(mensaje, causa);
		this.estado = estado;
	}

	public HttpStatus getStatusCode() {
		return estado;
	}
}
