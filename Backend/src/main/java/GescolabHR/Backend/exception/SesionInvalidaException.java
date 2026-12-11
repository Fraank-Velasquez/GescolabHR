package GescolabHR.Backend.exception;

// Token válido pero el usuario ya no existe en el sistema (debe cerrar sesión)
public class SesionInvalidaException extends RuntimeException {

	public SesionInvalidaException(String mensaje) {
		super(mensaje);
	}
}
