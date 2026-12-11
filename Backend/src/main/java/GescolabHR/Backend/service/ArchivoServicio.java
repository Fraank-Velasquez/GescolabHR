package GescolabHR.Backend.service;

import java.io.IOException;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardOpenOption;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import GescolabHR.Backend.exception.ReglaNegocioException;
import GescolabHR.Backend.exception.RecursoNoEncontradoException;
import GescolabHR.Backend.exception.ServicioExternoException;

// Almacena y sirve los PDF de evidencia de justificaciones
@Service
public class ArchivoServicio {

	private static final long TAMANO_MAXIMO = 5 * 1024 * 1024;
	private static final String PATRON_NOMBRE_PDF = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-"
			+ "[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\\.pdf";

	private final Path directorio;
	private final RestClient clienteSupabase;
	private final String claveServicioSupabase;
	private final String bucketSupabase;

	@Autowired
	public ArchivoServicio(
			@Value("${app.archivos.evidencias:data/evidencias}") String rutaDirectorio,
			@Value("${app.archivos.provider:filesystem}") String proveedor,
			@Value("${app.archivos.supabase.url:}") String urlSupabase,
			@Value("${app.archivos.supabase.service-role-key:}") String claveServicioSupabase,
			@Value("${app.archivos.supabase.bucket:evidencias}") String bucketSupabase) {
		this(RestClient.builder(), rutaDirectorio, proveedor, urlSupabase, claveServicioSupabase, bucketSupabase);
	}

	public ArchivoServicio(
			RestClient.Builder restClientBuilder,
			String rutaDirectorio,
			String proveedor,
			String urlSupabase,
			String claveServicioSupabase,
			String bucketSupabase) {
		this.directorio = Paths.get(rutaDirectorio).toAbsolutePath().normalize();
		this.claveServicioSupabase = claveServicioSupabase;
		this.bucketSupabase = bucketSupabase;

		if ("filesystem".equalsIgnoreCase(proveedor)) {
			this.clienteSupabase = null;
		} else if ("supabase".equalsIgnoreCase(proveedor)) {
			validarConfiguracionSupabase(urlSupabase, claveServicioSupabase, bucketSupabase);
			this.clienteSupabase = restClientBuilder
					.baseUrl(urlSupabase.replaceAll("/+$", ""))
					.build();
		} else {
			throw new IllegalStateException("ARCHIVOS_STORAGE_PROVIDER debe ser filesystem o supabase");
		}
	}

	// Guarda el PDF con nombre UUID y devuelve el nombre para la ruta de descarga autenticada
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

		String nombreGuardado = UUID.randomUUID() + ".pdf";
		try {
			byte[] contenido = archivo.getBytes();
			if (clienteSupabase != null) {
				clienteSupabase.post()
						.uri("/storage/v1/object/{bucket}/{nombre}", bucketSupabase, nombreGuardado)
						.header("Authorization", "Bearer " + claveServicioSupabase)
						.header("apikey", claveServicioSupabase)
						.header("x-upsert", "false")
						.contentType(MediaType.APPLICATION_PDF)
						.body(contenido)
						.retrieve()
						.toBodilessEntity();
			} else {
				Files.createDirectories(directorio);
				Files.write(directorio.resolve(nombreGuardado), contenido,
						StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
			}
			return nombreGuardado;
		} catch (IOException excepcion) {
			throw new ReglaNegocioException("No se pudo guardar el archivo de evidencia");
		} catch (RestClientException excepcion) {
			throw new ServicioExternoException("No se pudo guardar el archivo en Supabase Storage", excepcion);
		}
	}

	public Resource obtenerEvidencia(String nombre) {
		validarNombre(nombre);
		if (clienteSupabase != null) {
			try {
				byte[] contenido = clienteSupabase.get()
						.uri("/storage/v1/object/{bucket}/{nombre}", bucketSupabase, nombre)
						.header("Authorization", "Bearer " + claveServicioSupabase)
						.header("apikey", claveServicioSupabase)
						.retrieve()
						.body(byte[].class);
				if (contenido == null) {
					throw new ServicioExternoException("Supabase Storage devolvió una evidencia vacía");
				}
				return new ByteArrayResource(contenido);
			} catch (RestClientResponseException excepcion) {
				if (excepcion.getStatusCode().value() == 404) {
					throw new RecursoNoEncontradoException("Evidencia no encontrada");
				}
				throw new ServicioExternoException("No se pudo recuperar el archivo de Supabase Storage", excepcion);
			} catch (RestClientException excepcion) {
				throw new ServicioExternoException("No se pudo recuperar el archivo de Supabase Storage", excepcion);
			}
		}

		Path ruta = directorio.resolve(nombre).normalize();
		if (!ruta.startsWith(directorio) || !Files.exists(ruta)) {
			throw new RecursoNoEncontradoException("Evidencia no encontrada");
		}
		return new FileSystemResource(ruta);
	}

	private void validarNombre(String nombre) {
		if (nombre == null || !nombre.matches(PATRON_NOMBRE_PDF)) {
			throw new RecursoNoEncontradoException("Evidencia no encontrada");
		}
	}

	private void validarConfiguracionSupabase(String url, String clave, String bucket) {
		URI uri;
		try {
			uri = URI.create(url);
		} catch (IllegalArgumentException excepcion) {
			throw new IllegalStateException("SUPABASE_URL no es una URL válida");
		}
		String ruta = uri.getRawPath();
		if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
				|| uri.getRawQuery() != null || uri.getRawFragment() != null
				|| ruta != null && !ruta.isEmpty() && !ruta.equals("/")) {
			throw new IllegalStateException("SUPABASE_URL debe ser el origen HTTPS del proyecto");
		}
		if (clave == null || clave.isBlank()) {
			throw new IllegalStateException("Configure SUPABASE_SERVICE_ROLE_KEY en el backend");
		}
		if (bucket == null || !bucket.matches("[A-Za-z0-9._-]{1,100}")) {
			throw new IllegalStateException("SUPABASE_STORAGE_BUCKET no es válido");
		}
	}
}
