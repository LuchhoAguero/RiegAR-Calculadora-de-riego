# RiegAR. Gestión agrícola y eficiencia hídrica

## Implementación y estado

La evolución se aplicó en las copias activas `frontend-owners` y `backend-owners` de `logs/riegar-publicacion-controlada-20261130`. El cálculo de las simulaciones V1 y V2 sigue usando sus módulos y resultados versionados.

| Módulo | Estado anterior | Entrega local | Evidencia y alcance |
| --- | --- | --- | --- |
| Sectores y cultivos | Referencias de sector como texto | Alta, edición, filtros, archivo y reactivación. Superficie registrada, advertencia por exceso y último riego. | El ensayo enlazó un sector a un riego y rechazó un sector de otro propietario. Los registros anteriores conservan su texto. |
| Riegos y turnos | Riegos realizados con filtros de fecha y texto | Sector vinculado, caudal, duración, superficie, fuente, sistema y método de volumen. Turnos planificados, en curso, cancelados o finalizados. | MySQL verificó el cálculo de 72 m³ para 20 L/s durante 60 minutos. El reintento de un turno finalizado conservó el mismo riego. |
| Tareas | Lista y estados básicos | Categorías, prioridades, filtros, calendario mensual, transiciones con historial y recurrencias. Una tarea puede vincularse a un riego existente o registrar uno al cerrar. | MySQL verificó la transición a En progreso, el cierre y la generación de una sola próxima ocurrencia. La próxima se genera al completar la actual. |
| Cuaderno de campo | Sin módulo propio | Observaciones, autor, sector, revisión, recomendaciones y creación de una tarea vinculada. | La API devolvió la misma tarea al repetir la creación desde una observación y rechazó el acceso de otro propietario. |
| Tratamientos | Sin módulo propio | Registro y búsqueda de aplicaciones, dosis y unidades informadas, carencia y reingreso, vínculos con observaciones y tareas. | Alta, consulta y aislamiento verificados. Cada registro admite un producto. |
| Clima | Sin integración | Coordenadas por finca, consulta a Open-Meteo, pronóstico, precipitación reciente, ET₀ y manejo de falta de servicio. | Se probó el contrato del proveedor con respuestas controladas. La conexión en vivo queda por verificar. |
| Resumen | Resumen de finca y simulaciones recientes | Indicadores de riegos, sectores y tareas, consumo por sector y mes, próximas revisiones y turnos, cronología con enlaces al detalle. | Los indicadores y los permisos se comprobaron con datos del ensayo MySQL. |
| Informes | Sin exportación de gestión | Informes por finca, fechas y sector con descarga CSV e impresión para guardar PDF. | La API y el escape de fórmulas CSV tienen pruebas. Se limita cada sección a 500 registros y se pide acotar el período al superar el límite. |
| Modo de campo | PWA y carga diferida de riegos | Se conserva el flujo offline existente de riegos. Las nuevas secciones persisten en el servidor cuando hay conexión. | Pruebas de regresión PWA. La sincronización general de tareas, observaciones y tratamientos queda pendiente. |

## Base de datos

Las migraciones nuevas son `20261208000003_create_farm_sectors.js`, `20261208000004_extend_water_and_tasks.js` y `20261208000005_create_field_records.js`. Agregan `sectores_finca`, `turnos_agua`, `observaciones_campo`, `tratamientos_finca` y `tareas_historial`, y amplían fincas, riegos, tareas y simulaciones. El ensayo ejecutó las 18 migraciones en MySQL 8.4.11 aislado.

Las asociaciones opcionales usan la finca como parte de la relación. Los índices cubren búsquedas por finca, fechas y estado. Las claves únicas conservan un solo riego por turno, una tarea por observación y una próxima ocurrencia por tarea recurrente. Los registros históricos sin sector siguen siendo válidos. El archivado conserva los vínculos existentes.

Los riegos que tienen caudal y duración permiten obtener el volumen con `L/s × segundos ÷ 1000`. Los indicadores suman riegos realizados y conservan la diferencia entre falta de volumen y cero registros. Las simulaciones pueden guardar sector, y las vinculadas a un riego toman el sector de ese registro.

## API y permisos

Las rutas se agrupan bajo `/api/fincas/:fincaId/gestion`. Todas requieren sesión y validación de propiedad en el backend. Las escrituras compuestas se realizan en una transacción sobre la finca. Los reintentos de altas usan un identificador de registro.

| Ruta relativa | Operaciones |
| --- | --- |
| `/sectores`, `/sectores/:id`, `/sectores/:id/estado` | Listar, consultar, registrar, editar, archivar o reactivar. |
| `/riegos`, `/riegos/:id` | Listar, filtrar, consultar, registrar y editar aplicaciones reales. |
| `/turnos`, `/turnos/:id`, `/turnos/:id/estado` | Programar y editar turnos, iniciarlos, cancelarlos o finalizarlos con un riego. |
| `/tareas`, `/tareas/:id`, `/tareas/:id/estado` | Crear, filtrar, editar, consultar historial y cambiar estado. |
| `/observaciones`, `/observaciones/:id`, `/observaciones/:id/tarea` | Gestionar observaciones y crear una tarea vinculada. |
| `/tratamientos`, `/tratamientos/:id` | Registrar, editar, filtrar y consultar tratamientos. |
| `/ubicacion`, `/clima` | Guardar ubicación y consultar el pronóstico. |
| `/resumen`, `/indicadores`, `/simulaciones-informe` | Consultar datos agregados y simulaciones filtradas para informes. |

Para el entorno publicado, `RIEGAR_FARM_MANAGEMENT_ENABLED=true` exige que la verificación de esquema y privilegios pase. La cuenta de aplicación requiere los permisos delimitados que valida `src/staging-runtime-grants.js`. `tareas_historial` requiere solo `INSERT` y `SELECT`. Las credenciales y privilegios de migración corresponden a una cuenta separada.

`RIEGAR_OPEN_METEO_ENABLED` controla el pronóstico externo en staging. La consulta se hace a pedido y envía coordenadas redondeadas a tres decimales. El servicio guarda en memoria resultados por 30 minutos y fallos por cinco minutos. La opción gratuita del proveedor es para uso no comercial. [Condiciones de Open-Meteo](https://open-meteo.com/en/terms)

## Probar en Windows

1. Cerrá la ejecución local anterior con **Ctrl+C** en su terminal si sigue abierta.
2. Abrí PowerShell y ejecutá lo siguiente.

```powershell
Set-Location 'C:\Riegar\RiegAR-Calculadora-de-riego\logs\riegar-publicacion-controlada-20261130\frontend-owners'
node scripts/iniciar-desarrollo-local.mjs --pwa --reiniciar
```

3. Abrí [RiegAR local](http://localhost:5285/) e ingresá con una cuenta local. Abrí una finca propia.
4. Creá un sector en **Sectores y cultivos**. Registrá un riego en **Riegos** y comprobá que aparece al filtrar por ese sector. En **Riegos → Turnos de agua** programá un turno y finalizalo con los datos de un riego ya ejecutado.
5. Creá una observación desde **Cuaderno de campo** y la tarea vinculada. Iniciá y completá la tarea. Revisá su historial y el registro de actividad en **Resumen**.
6. En **Informes**, filtrá por fechas y sector, generá el informe, descargá el CSV y usá **Imprimir o guardar PDF**. En **Clima**, guardá las coordenadas y consultá el pronóstico.

El lanzador aplica las migraciones pendientes en la instancia MySQL local que verifica. Para iniciar con la configuración de correo de Windows, desde la misma carpeta ejecutá `npm.cmd run dev:local -- -Pwa -Reiniciar`.

## Pruebas y publicación

- Frontend. 443 pruebas aprobadas. Las compilaciones de la PWA local y de staging terminaron correctamente.
- Backend. 335 pruebas aprobadas con transporte HTTP local por IPC.
- MySQL 8.4.11 aislado. 18 migraciones aplicadas y ensayo de API con dos propietarios aprobado. Incluye regresión de riegos y simulaciones, integridad de registros históricos, reintentos y búsqueda por nombre del sector vinculado.
- Entorno local. API y base de prueba verificadas. La revisión visual y la exportación PDF desde el navegador siguen pendientes. La revisión automática detuvo el arranque de prueba al detectar una conexión a `dc.services.visualstudio.com` que podía enviar telemetría. La búsqueda de ese dominio y de dependencias de Application Insights en el código y las dependencias declaradas de RiegAR no encontró coincidencias. El origen de la conexión sigue sin confirmar.
- Pronóstico en vivo. El comportamiento del adaptador y sus estados de falla se verificaron con respuestas de prueba. Falta comprobar una consulta real desde el entorno donde se vaya a utilizar.
- Entorno publicado. Pendiente de certificación. La consulta a GitHub falló por DNS desde el entorno de trabajo. No se verificaron las versiones remotas actuales ni se aplicaron migraciones, permisos o despliegues remotos.

Antes de publicar, confirmar la rama y las versiones servidas, generar un respaldo verificable y contrastar el historial de migraciones y los permisos de ambas cuentas. Probar la restauración y las migraciones en un esquema separado. Coordinar la activación de la API y el frontend después de verificar el esquema. Para recuperar la versión anterior del servicio, volver a los ejecutables o despliegues previos y desactivar la capacidad nueva según corresponda. Conservar las tablas y registros aditivos durante esa operación.

La carga de fotos queda condicionada a un almacenamiento persistente autorizado. La vista de calendario entregada es mensual. Las opciones futuras no forman parte de las rutas o controles activos.
