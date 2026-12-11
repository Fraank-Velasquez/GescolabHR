package GescolabHR.Backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

// Datos de entrada para registrar o actualizar un colaborador
@Getter
@Setter
public class EmpleadoRequestDTO {

	@NotBlank(message = "El DNI es obligatorio")
	@Pattern(regexp = "\\d{8}", message = "El DNI debe tener exactamente 8 dígitos numéricos")
	private String dni;

	@NotBlank(message = "Los nombres son obligatorios")
	@Size(min = 2, max = 80, message = "Los nombres deben tener entre 2 y 80 caracteres")
	private String nombres;

	@NotBlank(message = "Los apellidos son obligatorios")
	@Size(min = 2, max = 80, message = "Los apellidos deben tener entre 2 y 80 caracteres")
	private String apellidos;

	@NotBlank(message = "El correo es obligatorio")
	@Email(message = "Debe ingresar un correo válido")
	@Size(max = 120, message = "El correo no puede superar los 120 caracteres")
	private String correo;

	@NotNull(message = "El cargo es obligatorio")
	private Long idCargo;

	@NotNull(message = "El horario es obligatorio")
	private Long idTurno;

	@NotNull(message = "La fecha de ingreso es obligatoria")
	private LocalDate fechaIngreso;

	@NotNull(message = "El estado es obligatorio")
	private String estado;

	@NotNull(message = "La fecha de nacimiento es obligatoria")
	@Past(message = "La fecha de nacimiento debe ser anterior a hoy")
	private LocalDate fechaNacimiento;

	@NotBlank(message = "El sexo es obligatorio")
	@Size(max = 30, message = "El sexo no puede superar los 30 caracteres")
	private String sexo;

	@NotBlank(message = "La nacionalidad es obligatoria")
	@Size(max = 80, message = "La nacionalidad no puede superar los 80 caracteres")
	private String nacionalidad;

	@NotBlank(message = "El estado civil es obligatorio")
	@Size(max = 40, message = "El estado civil no puede superar los 40 caracteres")
	private String estadoCivil;

	@NotBlank(message = "La dirección es obligatoria")
	@Size(max = 240, message = "La dirección no puede superar los 240 caracteres")
	private String direccion;

	@NotBlank(message = "El teléfono es obligatorio")
	@Pattern(regexp = "^[+]?\\d[\\d\\s-]{6,28}$", message = "El teléfono no tiene un formato válido")
	private String telefono;

	@Positive(message = "La remuneración básica debe ser positiva")
	private BigDecimal remuneracionBasica;

	private List<@jakarta.validation.Valid AsignacionEmpleadoDTO> asignaciones;

	@NotBlank(message = "La periodicidad de pago es obligatoria")
	@Pattern(regexp = "^(MENSUAL|QUINCENAL)$", message = "La periodicidad debe ser MENSUAL o QUINCENAL")
	private String periodicidadPago;

	@NotBlank(message = "La entidad bancaria es obligatoria")
	@Size(max = 100, message = "La entidad bancaria no puede superar los 100 caracteres")
	private String entidadBancaria;

	@NotBlank(message = "La cuenta bancaria es obligatoria")
	@Size(max = 40, message = "La cuenta bancaria no puede superar los 40 caracteres")
	private String cuentaBancaria;

	@NotBlank(message = "El CCI es obligatorio")
	@Pattern(regexp = "\\d{20}", message = "El CCI debe tener exactamente 20 dígitos")
	private String cci;

	@NotBlank(message = "El sistema de pensiones es obligatorio")
	@Pattern(regexp = "^(ONP|AFP)$", message = "El sistema de pensiones debe ser ONP o AFP")
	private String sistemaPensiones;

	@Size(max = 80, message = "El CUSPP no puede superar los 80 caracteres")
	private String fondoPensiones;

	@NotBlank(message = "El tipo de seguro es obligatorio")
	@Size(max = 30, message = "El tipo de seguro no puede superar los 30 caracteres")
	private String tipoSeguro;

	@Size(max = 100, message = "La póliza no puede superar los 100 caracteres")
	private String polizaSeguro;

	private boolean asignacionFamiliar;

	@Positive(message = "El número de beneficiarios debe ser positivo")
	private Integer numeroBeneficiarios;

	private List<@jakarta.validation.Valid DependienteDTO> dependientes;

	@NotBlank(message = "El nombre del contacto de emergencia es obligatorio")
	@Size(max = 120, message = "El nombre del contacto no puede superar los 120 caracteres")
	private String contactoEmergencia;

	@NotBlank(message = "El parentesco es obligatorio")
	@Size(max = 60, message = "El parentesco no puede superar los 60 caracteres")
	private String parentescoEmergencia;

	@NotBlank(message = "El teléfono de emergencia es obligatorio")
	@Pattern(regexp = "^[+]?\\d[\\d\\s-]{6,28}$", message = "El teléfono de emergencia no tiene un formato válido")
	private String telefonoEmergencia;

	@NotBlank(message = "El nivel educativo es obligatorio")
	@Size(max = 30, message = "El nivel educativo no puede superar los 30 caracteres")
	private String nivelEducativo;

	// Obligatorias solo para nivel técnico, universitario o posgrado (se validan en el servicio)
	@Size(max = 120, message = "La carrera no puede superar los 120 caracteres")
	private String carrera;

	@Size(max = 160, message = "El centro de estudios no puede superar los 160 caracteres")
	private String centroEstudios;

	private boolean enviarSolicitudTi;

	@Pattern(regexp = "^ROLE_(EMPLEADO|ADMIN_RRHH|TI)$", message = "El rol solicitado debe ser Empleado, Admin RR. HH. o Admin TI")
	private String rolSolicitado = "ROLE_EMPLEADO";
}
