package GescolabHR.Backend.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;

// Almacena y sirve los PDF de evidencia de justificaciones
@Service
public class ArchivoServicio {

	private static final long TAMANO_MAXIMO = 5 * 1024 * 1024;

	private final Path directorio;

	public ArchivoServicio(@Value("${app.archivos.evidencias:data/evidencias}") String rutaDirectorio) {
		this.directorio = Paths.get(rutaDirectorio).toAbsolutePath().normalize();
	}

	// Guarda el PDF con nombre UUID y devuelve el nombre para la ruta pública
	public String guardarEvidencia(MultipartFile archivo) {
		if (archivo == null || archivo.isEmpty()) {
			throw new ReglaNegocioException("Debe adjuntar un archivo de evidencia");
		}
		String nombreOriginal = archivo.getOriginalFilename() == null ? "" : archivo.getOriginalFilename();
		if (!nombreOriginal.toLowerCase().endsWith(".pdf")) {
			throw new ReglaNegocioException("La evidencia debe ser un archivo PDF");
		}
		if (archivo.getSize() > TAMANO_MAXIMO) {
			throw new ReglaNegocioException("El archivo no puede superar los 5 MB");
		}
		try {
			Files.createDirectories(directorio);
			String nombreGuardado = UUID.randomUUID() + ".pdf";
			Path destino = directorio.resolve(nombreGuardado).normalize();
			Files.copy(archivo.getInputStream(), destino, StandardCopyOption.REPLACE_EXISTING);
			return nombreGuardado;
		} catch (IOException excepcion) {
			throw new ReglaNegocioException("No se pudo guardar el archivo de evidencia");
		}
	}

	// Devuelve la ruta absoluta validando que el nombre no salga del directorio
	public Path obtenerEvidencia(String nombre) {
		if (nombre == null || !nombre.matches("[0-9a-fA-F-]+\\.pdf")) {
			throw new RecursoNoEncontradoException("Evidencia no encontrada");
		}
		Path ruta = directorio.resolve(nombre).normalize();
		if (!ruta.startsWith(directorio) || !Files.exists(ruta)) {
			throw new RecursoNoEncontradoException("Evidencia no encontrada");
		}
		return ruta;
	}
}
