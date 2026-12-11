package GescolabHR.Backend.auditoria;

import java.lang.reflect.Method;
import java.lang.reflect.RecordComponent;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.service.AuditoriaService;

// Intercepta métodos mutadores de negocio para registrar eventos sin acoplar la auditoría a cada servicio
@Aspect
@Component
public class AspectoAuditoria {

	private static final Logger LOGGER = LoggerFactory.getLogger(AspectoAuditoria.class);

	private static final Set<String> CAMPOS_SENSIBLES = Set.of(
			"contrasena", "password", "clave", "token", "secret", "claveSecreta");

	private final AuditoriaService auditoriaService;

	public AspectoAuditoria(AuditoriaService auditoriaService) {
		this.auditoriaService = auditoriaService;
	}

	@Around("@annotation(auditable)")
	public Object auditarAnotado(ProceedingJoinPoint punto, Auditable auditable) throws Throwable {
		return ejecutarYRegistrar(punto, auditable.accion(), auditable.entidad());
	}

	@Around("(execution(* GescolabHR.Backend.service.EmpleadoService.crear(..))"
			+ " || execution(* GescolabHR.Backend.service.EmpleadoService.actualizar(..))"
			+ " || execution(* GescolabHR.Backend.service.EmpleadoService.darDeBaja(..))"
			+ " || execution(* GescolabHR.Backend.service.DepartamentoService.crear(..))"
			+ " || execution(* GescolabHR.Backend.service.DepartamentoService.actualizar(..))"
			+ " || execution(* GescolabHR.Backend.service.DepartamentoService.eliminar(..))"
			+ " || execution(* GescolabHR.Backend.service.CargoService.crear(..))"
			+ " || execution(* GescolabHR.Backend.service.CargoService.actualizar(..))"
			+ " || execution(* GescolabHR.Backend.service.CargoService.eliminar(..))"
			+ " || execution(* GescolabHR.Backend.service.TurnoServicio.crear(..))"
			+ " || execution(* GescolabHR.Backend.service.TurnoServicio.actualizar(..))"
			+ " || execution(* GescolabHR.Backend.service.AsistenciaService.marcar*(..))"
			+ " || execution(* GescolabHR.Backend.service.AsistenciaService.registrarRefrigerio(..))"
			+ " || execution(* GescolabHR.Backend.service.AsistenciaService.justificar*(..))"
			+ " || execution(* GescolabHR.Backend.service.AsistenciaService.auditar(..))"
			+ " || execution(* GescolabHR.Backend.service.SolicitudAusenciaService.crear(..))"
			+ " || execution(* GescolabHR.Backend.service.SolicitudAusenciaService.aprobar(..))"
			+ " || execution(* GescolabHR.Backend.service.SolicitudAusenciaService.rechazar(..)))"
			+ " && !@annotation(GescolabHR.Backend.auditoria.Auditable)")
	public Object auditarServiciosMutadores(ProceedingJoinPoint punto) throws Throwable {
		String clase = punto.getSignature().getDeclaringType().getSimpleName();
		String metodo = punto.getSignature().getName();
		AccionAuditoria accion = resolverAccion(metodo);
		String entidad = resolverEntidad(clase);
		return ejecutarYRegistrar(punto, accion, entidad);
	}

	private Object ejecutarYRegistrar(ProceedingJoinPoint punto, AccionAuditoria accion, String entidad)
			throws Throwable {
		Object resultado = punto.proceed();
		try {
			Long idEntidad = extraerIdEntidad(resultado, punto.getArgs());
			Map<String, Object> detalle = construirDetalle(punto, resultado);
			auditoriaService.registrarConContexto(accion, entidad, idEntidad, detalle);
		} catch (RuntimeException excepcion) {
			LOGGER.warn("No se pudo registrar evento de auditoría para {}.{}: {}",
					entidad, punto.getSignature().getName(), excepcion.getMessage());
		}
		return resultado;
	}

	private AccionAuditoria resolverAccion(String metodo) {
		if (metodo.startsWith("crear")) {
			return AccionAuditoria.CREAR;
		}
		if (metodo.startsWith("actualizar")) {
			return AccionAuditoria.ACTUALIZAR;
		}
		if (metodo.startsWith("eliminar") || metodo.startsWith("darDeBaja")) {
			return AccionAuditoria.ELIMINAR;
		}
		if (metodo.startsWith("aprobar")) {
			return AccionAuditoria.APROBAR;
		}
		if (metodo.startsWith("rechazar")) {
			return AccionAuditoria.RECHAZAR;
		}
		if (metodo.startsWith("justificar")) {
			return AccionAuditoria.JUSTIFICAR;
		}
		if (metodo.startsWith("auditar")) {
			return AccionAuditoria.AUDITAR;
		}
		return AccionAuditoria.MARCAR;
	}

	private String resolverEntidad(String nombreServicio) {
		return switch (nombreServicio) {
			case "EmpleadoService" -> "Empleado";
			case "DepartamentoService" -> "Departamento";
			case "CargoService" -> "Cargo";
			case "TurnoServicio" -> "Turno";
			case "AsistenciaService" -> "Asistencia";
			case "SolicitudAusenciaService" -> "SolicitudAusencia";
			default -> nombreServicio.replace("Service", "").replace("Servicio", "");
		};
	}

	private Long extraerIdEntidad(Object resultado, Object[] argumentos) {
		Long idResultado = leerIdObjeto(resultado);
		if (idResultado != null) {
			return idResultado;
		}
		if (argumentos != null) {
			for (Object arg : argumentos) {
				if (arg instanceof Long idArg) {
					return idArg;
				}
			}
		}
		return null;
	}

	private Long leerIdObjeto(Object objeto) {
		if (objeto == null) {
			return null;
		}
		for (String nombreMetodo : new String[] { "getId", "id" }) {
			try {
				Method metodo = objeto.getClass().getMethod(nombreMetodo);
				metodo.trySetAccessible();
				Object valor = metodo.invoke(objeto);
				if (valor instanceof Long id) {
					return id;
				}
			} catch (ReflectiveOperationException ignorado) {
				// Intenta con el siguiente accessor
			}
		}
		return null;
	}

	private Map<String, Object> construirDetalle(ProceedingJoinPoint punto, Object resultado) {
		Map<String, Object> detalle = new LinkedHashMap<>();
		String servicio = punto.getSignature().getDeclaringType().getSimpleName();
		String metodo = punto.getSignature().getName();
		detalle.put("operacion", servicio + "." + metodo);

		Map<String, Object> parametros = new LinkedHashMap<>();
		String[] nombres = null;
		if (punto.getSignature() instanceof MethodSignature firma) {
			nombres = firma.getParameterNames();
		}
		Object[] args = punto.getArgs();
		if (args != null) {
			for (int i = 0; i < args.length; i++) {
				String clave = nombres != null && i < nombres.length && nombres[i] != null
						? nombres[i]
						: "arg" + i;
				parametros.put(clave, sanitizarValor(clave, args[i], 0));
			}
		}
		detalle.put("parametros", parametros);

		if (resultado != null) {
			detalle.put("resultado", sanitizarValor("resultado", resultado, 0));
		}
		return detalle;
	}

	// Convierte DTOs y primitivos en mapas JSON seguros ocultando campos sensibles
	private Object sanitizarValor(String nombreCampo, Object valor, int profundidad) {
		if (valor == null) {
			return null;
		}
		if (nombreCampo != null && CAMPOS_SENSIBLES.stream()
				.anyMatch(s -> nombreCampo.toLowerCase().contains(s.toLowerCase()))) {
			return "***";
		}
		if (valor instanceof String || valor instanceof Number || valor instanceof Boolean) {
			return valor;
		}
		if (valor instanceof Enum<?> enumerado) {
			return enumerado.name();
		}
		if (valor.getClass().getName().startsWith("java.time.")) {
			return valor.toString();
		}
		if (profundidad >= 2) {
			return valor.toString();
		}
		if (valor instanceof Collection<?> coleccion) {
			List<Object> lista = new ArrayList<>();
			for (Object item : coleccion) {
				lista.add(sanitizarValor(null, item, profundidad + 1));
			}
			return lista;
		}
		if (valor instanceof Map<?, ?> mapa) {
			Map<String, Object> limpio = new LinkedHashMap<>();
			for (Map.Entry<?, ?> entrada : mapa.entrySet()) {
				String k = String.valueOf(entrada.getKey());
				limpio.put(k, sanitizarValor(k, entrada.getValue(), profundidad + 1));
			}
			return limpio;
		}
		if (valor.getClass().getPackageName().startsWith("GescolabHR.Backend")) {
			return extraerPropiedadesDto(valor, profundidad + 1);
		}
		return valor.toString();
	}

	private Map<String, Object> extraerPropiedadesDto(Object dto, int profundidad) {
		Map<String, Object> mapa = new LinkedHashMap<>();
		Class<?> tipo = dto.getClass();
		if (tipo.isRecord()) {
			for (RecordComponent comp : tipo.getRecordComponents()) {
				try {
					Object val = comp.getAccessor().invoke(dto);
					if (val != null) {
						mapa.put(comp.getName(), sanitizarValor(comp.getName(), val, profundidad));
					}
				} catch (ReflectiveOperationException ignorado) {
					// Ignora propiedades inaccesibles
				}
			}
			return mapa;
		}
		for (Method metodo : tipo.getMethods()) {
			String nombre = metodo.getName();
			if (metodo.getParameterCount() == 0 && nombre.startsWith("get") && !nombre.equals("getClass")) {
				String prop = Character.toLowerCase(nombre.charAt(3)) + nombre.substring(4);
				try {
					Object val = metodo.invoke(dto);
					if (val != null) {
						mapa.put(prop, sanitizarValor(prop, val, profundidad));
					}
				} catch (ReflectiveOperationException ignorado) {
					// Ignora getters inaccesibles
				}
			}
		}
		return mapa;
	}
}
