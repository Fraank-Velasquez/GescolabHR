package GescolabHR.Backend;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import GescolabHR.Backend.service.ArchivoServicio;

class ArchivoServicioTest {

	@Test
	void subeYDescargaEvidenciaConCredencialesPrivadasDeSupabase() throws Exception {
		byte[] contenidoPdf = "%PDF-1.7 evidencia".getBytes(StandardCharsets.UTF_8);
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer servidor = MockRestServiceServer.bindTo(builder).build();
		ArchivoServicio servicio = new ArchivoServicio(
				builder,
				"data/evidencias",
				"supabase",
				"https://proyecto.supabase.co",
				"clave-de-prueba",
				"evidencias");
		AtomicReference<String> nombreArchivo = new AtomicReference<>();

		servidor.expect(peticion -> {
			assertEquals(HttpMethod.POST, peticion.getMethod());
			assertTrue(peticion.getURI().getPath().matches("/storage/v1/object/evidencias/"
					+ "[0-9a-fA-F-]{36}\\.pdf"));
			nombreArchivo.set(peticion.getURI().getPath().substring(
					"/storage/v1/object/evidencias/".length()));
		})
				.andExpect(header("Authorization", "Bearer clave-de-prueba"))
				.andExpect(header("apikey", "clave-de-prueba"))
				.andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));

		String nombre = servicio.guardarEvidencia(
				new MockMultipartFile("archivo", "prueba.pdf", MediaType.APPLICATION_PDF_VALUE, contenidoPdf));
		assertEquals(nombreArchivo.get(), nombre);

		servidor.reset();
		servidor.expect(peticion -> {
			assertEquals(HttpMethod.GET, peticion.getMethod());
			assertEquals("/storage/v1/object/evidencias/" + nombre, peticion.getURI().getPath());
		})
				.andExpect(header("Authorization", "Bearer clave-de-prueba"))
				.andExpect(header("apikey", "clave-de-prueba"))
				.andRespond(withSuccess(contenidoPdf, MediaType.APPLICATION_PDF));

		Resource evidencia = servicio.obtenerEvidencia(nombre);
		assertArrayEquals(contenidoPdf, evidencia.getContentAsByteArray());
		servidor.verify();
	}
}
