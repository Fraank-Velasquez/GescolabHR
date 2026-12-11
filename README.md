# Gescolab HR

GescolabHR es una aplicación web para la gestión integral de recursos humanos. Centraliza la información de empleados y departamentos, facilita el control de asistencia y solicitudes, y ofrece herramientas diferenciadas para Recursos Humanos, empleados, personal de TI y administración.
## Funciones principales

Integrantes: 
- Albornoz Bounlangger Jaret Adriano
- Velasquez Lopez Frank Edgar
- Vilchez Puelles Anthony Jasiel
  
## Correcciones en la carga de documentos PDF
se configuro las variables de entorno necesarias en render para la carga de Documentos PDF como evidencia, Ahora se pueden subir y mostrar PDF para evidencia ante alguna solicitud 

## Funciones principales

- Gestión de empleados, departamentos y cargos.
- Registro de entradas, salidas y refrigerios.
- Control de asistencia, tardanzas, ausencias y justificaciones.
- Solicitudes de vacaciones y permisos con flujo de aprobación.
- Generación de planillas y consulta de información laboral.
- Dashboard ejecutivo con indicadores y gráficos.
- Administración de perfiles, contraseñas y notificaciones.
- Bitácora de auditoría y gestión de usuarios por el área de TI.
- Consulta de DNI mediante la integración opcional con Decolecta.
- Evidencias PDF almacenadas en el sistema de archivos local o en Supabase.

## Tecnologías

### Frontend

- React 19
- Vite 8
- React Router
- Axios
- Tailwind CSS
- Apache ECharts
- Iconify
- ESLint

### Backend

- Java 21
- Spring Boot 4.1
- Spring Security con JWT
- Spring Data JPA
- PostgreSQL
- Maven
- Lombok

## Arquitectura

```text
Gescolab-HR
├── Frontend/                 Interfaz web en React
│   └── src/
│       ├── componentes/      Componentes reutilizables
│       ├── contexto/         Estado de autenticación
│       ├── paginas/          Vistas por módulo
│       ├── servicios/        Cliente HTTP y comunicación con la API
│       └── utilidades/       Funciones auxiliares
└── Backend/                  API REST en Spring Boot
    ├── src/main/java/        Controladores, servicios y persistencia
    ├── src/main/resources/  Configuración de la aplicación
    └── database/             Migraciones y datos de demostración
```

La interfaz consume el backend mediante una API REST bajo la ruta `/api`. Las solicitudes autenticadas incluyen un token JWT y el backend aplica control de acceso por roles.

## Roles del sistema

| Rol | Acceso principal |
| --- | --- |
| `ROLE_ADMIN_RRHH` | Dashboard, empleados, departamentos, asistencia, vacaciones y solicitudes |
| `ROLE_EMPLEADO` | Asistencia personal, vacaciones, perfil y notificaciones |
| `ROLE_TI` | Usuarios, restablecimiento de credenciales y bitácora |

## Requisitos

- Java 21
- Maven 3.9 o superior, o el Maven Wrapper incluido
- Node.js 20 o superior
- PostgreSQL 14 o superior

## Configuración

### 1. Crear la base de datos

```sql
CREATE DATABASE gescolab_hr_db;
```

Spring JPA puede crear o actualizar las tablas durante el desarrollo cuando `DB_DDL=update`.

Para cargar datos de demostración, ejecute primero una vez el script desde una base vacía:

```powershell
psql -d gescolab_hr_db -f Backend\database\seed_demo.sql
```

El script evita insertar datos cuando la base ya contiene información.

### 2. Configurar el backend

Copie el archivo de ejemplo y complete los valores locales:

```powershell
Copy-Item Backend\.env.example Backend\.env
```

Variables requeridas:

```dotenv
DB_URL=jdbc:postgresql://localhost:5432/gescolab_hr_db
DB_USER=postgres
DB_PASS=tu_contraseña
JWT_CLAVE_SECRETA=una_clave_larga_y_segura
JWT_EXPIRACION_MS=86400000
APP_CORS_ORIGINS=http://localhost:5173
```

La configuración completa, con almacenamiento de evidencias, datos iniciales, integración de Decolecta y programación de tareas, está documentada en `Backend/.env.example`.

No agregue archivos `.env` reales al control de versiones.

### 3. Configurar el frontend

```powershell
Copy-Item Frontend\.env.example Frontend\.env
```

Ejemplo:

```dotenv
VITE_API_URL=http://localhost:8080/api
VITE_APP_NOMBRE=Gescolab HR
VITE_APP_ENTORNO=local
```

## Ejecución local

Abra dos terminales desde la raíz del repositorio.

### Backend

```powershell
cd Backend
.\mvnw.cmd spring-boot:run
```

La API estará disponible en `http://localhost:8080`.

### Frontend

```powershell
cd Frontend
npm install
npm run dev
```

Abra `http://localhost:5173`.

## Construcción

Frontend:

```powershell
cd Frontend
npm run build
```

Backend:

```powershell
cd Backend
.\mvnw.cmd clean package
```

El paquete generado se encuentra en `Backend/target/Backend-0.0.1-SNAPSHOT.jar`.

## Pruebas

Ejecute las pruebas del backend:

```powershell
cd Backend
.\mvnw.cmd test
```

Las pruebas se generan en `Backend/target/surefire-reports`.

Para verificar el frontend:

```powershell
cd Frontend
npm run lint
npm run build
```

## Ejecución con Docker

El backend incluye un `Dockerfile` preparado para Java 21:

```powershell
docker build -t gescolabhr-backend ./Backend
docker run --name gescolabhr-backend `
  -p 8080:8080 `
  --env-file Backend/.env `
  gescolabhr-backend
```

El contenedor necesita una instancia de PostgreSQL accesible desde su configuración de red y debe recibir los secretos mediante variables de entorno.

## Seguridad y configuración

- Todas las rutas protegidas requieren autenticación JWT.
- Los permisos se restringen en el backend según el rol del usuario.
- Las contraseñas temporales deben cambiarse al ingresar.
- Los secretos no se incluyen en el repositorio.
- El modo de datos demo debe permanecer deshabilitado en producción.
- Para producción, use `DB_DDL=validate` y aplique las migraciones correspondientes.

## Datos y migraciones

Los recursos SQL disponibles se encuentran en `Backend/database`:

- `seed_demo.sql`: carga inicial controlada para demostraciones.
- `reset_demo_passwords.sql`: restablece las credenciales temporales de las cuentas demo.
- `migrations/fase_5_ti.sql`: cambios asociados a la gestión de TI.
- `migrations/fase_6_asistencia.sql`: cambios asociados al control de asistencia.

## Base de la API

La URL base predeterminada es `http://localhost:8080/api`. Los principales recursos son:

- `/autenticacion`
- `/empleados`
- `/departamentos`
- `/asistencia`
- `/solicitudes`
- `/vacaciones`
- `/dashboard`
- `/notificaciones`
- `/perfil`
- `/auditoria`
- `/ti`
- `/archivos`

## Contribuciones

1. Cree una rama a partir de `main`.
2. Mantenga los cambios enfocados en una funcionalidad o corrección.
3. Actualice la configuración de ejemplo si agrega nuevas variables.
4. Ejecute las pruebas y verificaciones de lint antes de solicitar revisión.
