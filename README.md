# RiegAR · MVP Académico

RiegAR organiza fincas y presenta escenarios versionados de riego por surcos. La calculadora histórica de Manning sigue disponible desde el pie de página.

- [Aplicación pública](https://riegar-academico.netlify.app)
- [Salud de la API](https://riegar-api-demo.onrender.com/api/health)
- [Conexión segura a MySQL](https://riegar-api-demo.onrender.com/api/ready)

La rama publicada de ambos repositorios es demo-academica. El frontend usa Netlify y la API Render Free, conectada por TLS a riegar_academic_staging en Aiven.

| Función | Estado de la presentación |
|---|---|
| Inicio, registro/login, guía y contacto | Pantallas verificadas contra la publicación real. El correo de contacto está deshabilitado. |
| Registro, login y alta de finca mediante API | Verificados con datos sintéticos reales, HTTP 201/200/201. Edición y borrado pendientes. |
| Historial y resultados V1/V2 | Historial vacío y detalle inexistente verificados. Snapshots poblados pendientes. |
| Asistente y resultados V2 de demostración | Disponibles públicamente con el fixture oficial GV2-01, sin sesión, cálculo nuevo ni guardado. Las entradas se pueden explorar y validar; los resultados son fijos. |
| Creación V2 real | POST deshabilitado en las builds públicas; Render conserva RIEGAR_DEMO_ENABLE_V2=false. |
| Manning | Cálculo y validación locales verificados en la publicación. Guardado real fuera del ensayo mínimo. |

## Instalación y presentación

Con Node 24, ejecutar npm ci y npm test. Para compilar como Netlify, definir VITE_API_URL=https://riegar-api-demo.onrender.com y ejecutar npm run build -- --mode staging.

### Probar la instalación PWA

Después de compilar, ejecutá `npm run preview -- --host localhost --port 4173`. Abrí http://localhost:4173 y usá **Instalar RiegAR** en el pie de página. Desde un celular, usá la versión publicada por HTTPS.

Una vez que la app cargó con conexión, Inicio, la guía de riego y el modo de campo abren sin señal. La consulta del historial completo y el cálculo de las simulaciones requieren conexión.

### Probar el modo de campo con MySQL local

En PowerShell, detené el entorno anterior con **Ctrl+C** y ejecutá `npm.cmd run dev:local -- -Pwa -Reiniciar`. El lanzador prepara la base local, compila la PWA del entorno de prueba y la sirve en [Modo de campo](http://localhost:5285/modo-de-campo).

Con conexión, iniciá sesión y prepará una finca con **Disponible sin conexión**. Probá desconectarte, registrar un riego, cerrar y volver a abrir la PWA. Un borrador conserva su progreso y un registro completo queda **Pendiente de sincronizar**. Al reconectar, verificá que aparezca una sola simulación en el historial de esa finca.

Los registros de campo se guardan por cuenta en el almacenamiento de ese navegador. Si la sesión vence, el envío espera a que la misma cuenta vuelva a entrar. El backend desplegado requiere la migración de registros de campo, la creación V2 para propietarios y `RIEGAR_FIELD_SYNC_ENABLED=true` para aceptar la sincronización.

### Desarrollo local con cuentas y guardado

En la copia de trabajo `frontend-owners`, ejecutá `npm run dev:local` desde PowerShell en Windows. El comando arranca Vite, el backend de la carpeta vecina `backend-owners` y MySQL 8.4.11. En [RiegAR local](http://localhost:5174) están disponibles el registro por correo, la recuperación de contraseña, las fincas y las simulaciones.

El primer arranque te pide la clave API de Brevo en una entrada oculta y la guarda cifrada para tu usuario de Windows. Si cambiás la clave, ejecutá `.\scripts\Iniciar-RiegAR-Local.ps1 -ActualizarClave` en el próximo arranque.

El entorno habitual usa la base local en `C:\Riegar\Labs\riegar-desarrollo-local\datos`. Las cuentas, fincas y simulaciones se conservan al cerrar la terminal. Para detener el entorno, presioná **Ctrl+C**. El ensayo independiente en el puerto 5284 usa la carpeta `verificacion-correo`.

La [guía académica](docs/MVP-ACADEMICO-GUIA.md) contiene configuración, arquitectura, modelo de datos, manual, guion de ocho minutos y contingencia por arranque lento de Render.

Abrí el [asistente de cinco pasos](https://riegar-academico.netlify.app/demo/simulacion-v2) y los [resultados del ejemplo oficial](https://riegar-academico.netlify.app/demo/resultados-v2). Las rutas de demo están incluidas en la build `staging` de Netlify y reutilizan el formulario y renderer existentes. No consultan la API. Los cambios se mantienen solo en memoria mientras navegás dentro de la demo; salir, recargar o cerrar los descarta. Los identificadores y la fecha de resultados pertenecen al fixture y no representan una finca de tu cuenta.

DEMO-02 publicó los correctivos y completó 27 comprobaciones autenticadas reales. Consumió tres POST, con una cuenta y una finca sintéticas nuevas, y verificó creationEnabled=false. Las credenciales de la demo se conservan privadamente. [Publicación y migración de base](docs/PUBLICACION-ACADEMICA.md)
