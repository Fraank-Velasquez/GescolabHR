package GescolabHR.Backend.auditoria;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import GescolabHR.Backend.model.AccionAuditoria;

// Marca métodos de servicio cuya ejecución debe quedar registrada en la bitácora
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.RUNTIME)
public @interface Auditable {

	AccionAuditoria accion();

	String entidad();
}
