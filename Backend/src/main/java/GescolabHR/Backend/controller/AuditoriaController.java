package GescolabHR.Backend.controller;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import GescolabHR.Backend.dto.EventoAuditoriaResponseDTO;
import GescolabHR.Backend.model.AccionAuditoria;
import GescolabHR.Backend.service.AuditoriaService;
import GescolabHR.Backend.util.OrdenamientoUtil;

// Expone la bitácora de auditoría con filtros y ordenamiento (gestión del rol TI)
@RestController
@RequestMapping("/api/auditoria")
public class AuditoriaController {

	private static final Map<String, String> CAMPOS_ORDEN = Map.of(
			"fecha", "fecha",
			"usuario", "usuario",
			"rol", "rol",
			"accion", "accion",
			"entidad", "entidad",
			"idEntidad", "idEntidad",
			"ip", "ip");

	private final AuditoriaService auditoriaService;

	public AuditoriaController(AuditoriaService auditoriaService) {
		this.auditoriaService = auditoriaService;
	}

	@GetMapping
	@PreAuthorize("hasRole('TI')")
	public ResponseEntity<Page<EventoAuditoriaResponseDTO>> listar(
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaDesde,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaHasta,
			@RequestParam(required = false) String usuario,
			@RequestParam(required = false) String accion,
			@RequestParam(required = false) String entidad,
			@RequestParam(required = false) String buscar,
			@RequestParam(defaultValue = "0") int pagina,
			@RequestParam(defaultValue = "15") int tamano,
			@RequestParam(required = false) String ordenarPor,
			@RequestParam(defaultValue = "desc") String direccion) {
		Sort orden = OrdenamientoUtil.construirOrden(ordenarPor, direccion, CAMPOS_ORDEN,
				Sort.by(Sort.Direction.DESC, "fecha"));
		return ResponseEntity.ok(auditoriaService.listar(
				fechaDesde, fechaHasta, usuario, accion, entidad, buscar,
				PageRequest.of(pagina, tamano, orden)));
	}

	@GetMapping("/filtros")
	@PreAuthorize("hasRole('TI')")
	public ResponseEntity<Map<String, List<String>>> obtenerFiltros() {
		List<String> acciones = Arrays.stream(AccionAuditoria.values())
				.map(Enum::name)
				.toList();
		List<String> entidades = auditoriaService.listarEntidades();
		return ResponseEntity.ok(Map.of("acciones", acciones, "entidades", entidades));
	}
}
