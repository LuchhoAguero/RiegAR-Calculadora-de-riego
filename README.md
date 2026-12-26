# RiegAR

RiegAR gestiona fincas, simula riego por surcos y permite registrar riegos con el modo de campo.

| Entorno | Rama | API | Base MySQL |
| --- | --- | --- | --- |
| QA | qa | Servicio independiente de Render | riegar_qa |
| Producción | main | API pública de Render | riegar_prod, una vez migrada |

El sitio público actual sigue en https://riegar-academico.netlify.app. Durante la transición, su API conserva la base anterior. Su estado se comprueba con /api/health y /api/ready.

## Desarrollo con datos de QA

Con Node.js 24, ejecutá npm ci. Guardá los siguientes valores en .env.qa.local con la URL real del servicio de QA.

~~~dotenv
VITE_API_URL=https://URL-DE-LA-API-DE-QA
VITE_RIEGAR_REAL_V2=true
~~~

Ejecutá npm run dev y abrí http://localhost:5173. Las fincas y simulaciones guardadas van al entorno de QA. El servidor se detiene si falta la URL de QA o si se configuró la API pública actual.

## Backend y MySQL locales

En Windows, npm run dev:local arranca el backend y MySQL local. Para agregar el flujo de verificación y recuperación por correo, usá npm run dev:local -- -Correo. El lanzador de correo pide la clave de Brevo en una entrada oculta y la conserva cifrada para tu usuario de Windows.

Usá npm run dev:local -- -Pwa para probar el funcionamiento sin conexión en http://localhost:5285/modo-de-campo. Con conexión, iniciá sesión y marcá una finca como disponible sin conexión. Registrá un riego sin señal y verificá que aparezca una sola vez en el historial al volver a sincronizar.

## Compilaciones

Ejecutá npm test antes de promover cambios. En Netlify configurá el origen HTTPS del frontend en VITE_APP_ORIGIN, el de su API en VITE_API_URL y habilitá VITE_RIEGAR_REAL_V2 cuando el backend correspondiente pueda guardar simulaciones.

- Producción. npm run build, con las variables del entorno público.
- QA web. npm run build -- --mode qa, con las variables del sitio de pruebas.

Para probar la compilación en el origen correcto usá la URL HTTPS del entorno correspondiente. El modo de campo local permite verificar instalación y persistencia sin publicar.
