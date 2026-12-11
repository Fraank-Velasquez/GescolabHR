package GescolabHR.Backend.controller;

import java.nio.file.Path;

import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.model.RolUsuario;
import GescolabHR.Backend.repository.AsistenciaRepository;
import GescolabHR.Backend.service.ArchivoServicio;

// Subida y descarga de PDFs de evidencia para justificaciones
@RestController
@RequestMapping("/api/archivos")
public class ArchivoController {

	private final ArchivoServicio archivoServicio;
	private final AsistenciaRepository asistenciaRepository;

	public ArchivoController(ArchivoServicio archivoServicio, AsistenciaRepository asistenciaRepository) {
		this.archivoServicio = archivoServicio;
		this.asistenciaRepository = asistenciaRepository;
	}

	@PostMapping("/evidencias")
	public ResponseEntity<String> subirEvidencia(@RequestParam("archivo") MultipartFile archivo) {
		return ResponseEntity.ok(archivoServicio.guardarEvidencia(archivo));
	}

	// El admin descarga cualquier evidencia; el empleado solo las de sus marcaciones
	@GetMapping("/evidencias/{nombre}")
	@PreAuthorize("hasAnyRole('ADMIN_RRHH', 'EMPLEADO', 'TI')")
	public ResponseEntity<Resource> descargarEvidencia(@PathVariable String nombre, Authentication autenticacion) {
		Path ruta = archivoServicio.obtenerEvidencia(nombre);

		boolean esAdmin = autenticacion.getAuthorities().stream()
				.anyMatch(autoridad -> autoridad.getAuthority().equals(RolUsuario.ROLE_ADMIN_RRHH.name()));
		if (!esAdmin) {
			boolean esPropia = asistenciaRepository.findByEvidenciaRuta(nombre)
					.map(asistencia -> asistencia.getEmpleado() != null
							&& autenticacion.getName().equals(asistencia.getEmpleado().getCorreo()))
					.orElse(false);
			if (!esPropia) {
				throw new RecursoNoEncontradoException("Evidencia no encontrada");
			}
		}

		Resource recurso = new FileSystemResource(ruta);
		return ResponseEntity.ok()
				.contentType(MediaType.APPLICATION_PDF)
				.header(HttpHeaders.CONTENT_DISPOSITION,
						"attachment; filename=\"" + ruta.getFileName() + "\"")
				.body(recurso);
	}
}
