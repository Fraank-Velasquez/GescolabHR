package GescolabHR.Backend.controller;

import java.security.Principal;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import GescolabHR.Backend.dto.EmpleadoRequestDTO;
import GescolabHR.Backend.dto.EmpleadoResponseDTO;
import GescolabHR.Backend.dto.ResumenEmpleadosDTO;
import GescolabHR.Backend.dto.VerificacionDniDTO;
import GescolabHR.Backend.dto.VacacionesDTO;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.SesionInvalidaException;
import GescolabHR.Backend.model.Empleado;
import GescolabHR.Backend.repository.EmpleadoRepository;
import GescolabHR.Backend.service.DecolectaServicio;
import GescolabHR.Backend.service.EmpleadoService;
import GescolabHR.Backend.service.VacacionesServicio;
import GescolabHR.Backend.util.OrdenamientoUtil;
import jakarta.validation.Valid;

// Directorio y registro centralizado de colaboradores
@RestController
@RequestMapping("/api/empleados")
public class EmpleadoController {

	private final EmpleadoService empleadoService;
	private final DecolectaServicio decolectaServicio;
	private final VacacionesServicio vacacionesServicio;
	private final EmpleadoRepository empleadoRepository;

	public EmpleadoController(EmpleadoService empleadoService, DecolectaServicio decolectaServicio,
			VacacionesServicio vacacionesServicio, EmpleadoRepository empleadoRepository) {
		this.empleadoService = empleadoService;
		this.decolectaServicio = decolectaServicio;
		this.vacacionesServicio = vacacionesServicio;
		this.empleadoRepository = empleadoRepository;
	}

	private static final Map<String, String> CAMPOS_ORDEN = Map.of(
			"colaborador", "apellidos",
			"nombreCompleto", "apellidos",
			"apellidos", "apellidos",
			"nombres", "nombres",
			"dni", "dni",
			"departamento", "cargo.departamento.nombre",
			"cargo", "cargo.nombre",
			"sueldoBase", "cargo.sueldoBase",
			"fechaIngreso", "fechaIngreso",
			"estado", "estado");

	@GetMapping
	@PreAuthorize("hasRole('ADMIN_RRHH')")
	public ResponseEntity<Page<EmpleadoResponseDTO>> listar(
			@RequestParam(required = false) String buscar,
			@RequestParam(required = false) Long departamento,
			@RequestParam(required = false) String estado,
			@RequestParam(defaultValue = "0") int pagina,
			@RequestParam(defaultValue = "10") int tamano,
			@RequestParam(required = false) String ordenarPor,
			@RequestParam(defaultValue = "asc") String direccion) {
		Sort orden = OrdenamientoUtil.construirOrden(ordenarPor, direccion, CAMPOS_ORDEN,
				Sort.by("apellidos").ascending());
		return ResponseEntity.ok(empleadoService.listar(buscar, departamento, estado,
				PageRequest.of(pagina, tamano, orden)));
	}

	@GetMapping("/resumen")
	@PreAuthorize("hasRole('ADMIN_RRHH')")
	public ResponseEntity<ResumenEmpleadosDTO> obtenerResumen() {
		return ResponseEntity.ok(empleadoService.obtenerResumen());
	}

	// Verifica el DNI en Decolecta y devuelve nombres/apellidos para autocompletar
	@GetMapping("/verificar-dni")
	@PreAuthorize("hasRole('ADMIN_RRHH')")
	public ResponseEntity<VerificacionDniDTO> verificarDni(@RequestParam String dni) {
		if (dni == null || !dni.matches("\\d{8}")) {
			return ResponseEntity.badRequest().build();
		}
		return ResponseEntity.ok(decolectaServicio.verificarDni(dni));
	}

	// Estado vacacional: admin ve el de cualquier colaborador, el empleado el propio
	@GetMapping("/{id}/vacaciones")
	@PreAuthorize("hasAnyRole('ADMIN_RRHH', 'EMPLEADO', 'TI')")
	public ResponseEntity<VacacionesDTO> obtenerVacaciones(@PathVariable Long id, Principal principal) {
		if (!esAdmin(principal)) {
			Long idPropio = empleadoRepository.findByCorreo(principal.getName())
					.map(Empleado::getId)
					.orElseThrow(() -> new SesionInvalidaException("Sesión inválida"));
			if (!id.equals(idPropio)) {
				throw new RecursoNoEncontradoException("No autorizado");
			}
		}
		return ResponseEntity.ok(vacacionesServicio.calcular(id));
	}

	@GetMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN_RRHH')")
	public ResponseEntity<EmpleadoResponseDTO> obtenerPorId(@PathVariable Long id) {
		return ResponseEntity.ok(empleadoService.obtenerPorId(id));
	}

	@PostMapping
	@PreAuthorize("hasRole('ADMIN_RRHH')")
	public ResponseEntity<EmpleadoResponseDTO> crear(Principal principal,
			@Valid @RequestBody EmpleadoRequestDTO peticion) {
		return ResponseEntity.ok(empleadoService.crear(peticion, principal.getName()));
	}

	@PutMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN_RRHH')")
	public ResponseEntity<EmpleadoResponseDTO> actualizar(@PathVariable Long id,
			@Valid @RequestBody EmpleadoRequestDTO peticion) {
		return ResponseEntity.ok(empleadoService.actualizar(id, peticion));
	}

	@DeleteMapping("/{id}")
	@PreAuthorize("hasRole('ADMIN_RRHH')")
	public ResponseEntity<Void> darDeBaja(@PathVariable Long id) {
		empleadoService.darDeBaja(id);
		return ResponseEntity.noContent().build();
	}

	private boolean esAdmin(Principal principal) {
		if (principal instanceof org.springframework.security.core.Authentication autenticacion) {
			return autenticacion.getAuthorities().stream()
					.anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN_RRHH"));
		}
		return false;
	}
}
