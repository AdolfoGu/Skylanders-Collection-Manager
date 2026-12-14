# Acceso con Google — v0.6.0 RC1

Modo personal de un propietario. SQLite, imágenes, cantidades e historial se conservan. No hay registro público ni separación multiusuario. La cuenta se autoriza por correo verificado y se vincula de manera permanente al identificador de Google (sub) después del primer acceso. El servidor comprueba firma RSA del ID token, audiencia, emisor, caducidad, nonce y estado de un solo uso con PKCE. Las sesiones caducan a siete días, se guardan como hashes y se revocan al cerrar sesión. Las mutaciones requieren el origen exacto. No se conservan tokens de Google.

## Configuración local

1. Respalda la carpeta data con Docker detenido.
2. En https://console.cloud.google.com/auth/overview crea un proyecto para Skylanders y configura marca y público. Si usas modo de pruebas externo, agrega tu cuenta a usuarios de prueba.
3. En Clientes crea un cliente OAuth de tipo Aplicación web. URI de redirección autorizada: http://localhost:8080/auth/google/callback. No se necesita JavaScript de Google en la app.
4. Copia .env.example a .env (si no existe). Completa GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y GOOGLE_OWNER_EMAIL. Usa preferentemente una cuenta Gmail propia. Cambia AUTH_MODE a google. No publiques el archivo ni compartas el secreto.
5. Ejecuta docker compose up -d --build. Entra por http://localhost:8080, no por 127.0.0.1. Inicia sesión con el correo autorizado.
6. Comprueba el perfil y el inventario. Cierra sesión y verifica que /api/items y /api/backup devuelvan 401. Una cuenta distinta debe recibir 403.

Modo local inicial: la aplicación permanece accesible sin login exclusivamente para desarrollo en el equipo local. El puerto Compose sigue ligado a 127.0.0.1. Una vez arrancada con Google, la base marca autenticación obligatoria y no vuelve a modo local por ausencia de configuración. Si se pierde el secreto, crea uno nuevo en Google y actualiza .env. No uses una versión anterior sin autenticación para publicar la base.

## Acceso desde otros dispositivos

Todavía no hay alojamiento ni sincronización entre copias independientes. Se requiere una única instancia persistente, un dominio HTTPS y un proxy TLS configurado para no cachear datos privados. Configura PUBLIC_ORIGIN con la URL HTTPS sin rutas y añade la URI exacta /auth/google/callback en Google. Mueve una copia consistente de data (SQLite e imágenes, con Docker detenido) al servidor privado; conserva respaldo y no subas data a GitHub. Protege el puerto del contenedor: no publicar modo local en Internet. Antes de desplegar, validar acceso real, rechazo de cuentas ajenas, protección CSRF, restauración, HTTPS y sesiones en dos dispositivos. No se proporciona hosting ni se contrata servicio alguno en esta versión.

Referencias:
- https://developers.google.com/identity/openid-connect/openid-connect
- https://developers.google.com/identity/protocols/oauth2/web-server

Pendiente de prueba con credenciales reales y despliegue remoto.
