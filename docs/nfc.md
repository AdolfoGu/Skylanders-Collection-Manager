# Identificación NFC — v0.5.0 RC1

El lector Windows es un ejecutable independiente de Rust. No se instala en Docker, no expone puertos, no cambia controladores ni escribe en etiquetas. Únicamente prepara/activa el portal y consulta el bloque 1 de identidad dos veces. No lee datos de partida ni UID. El objetivo inicial es verificar el transporte real, no identificar todas las figuras.

1. Conectar un portal USB no Xbox. Ejecutar `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\diagnosticar-portal.ps1` desde la raíz.
2. Si aparece 1430:0150, obtener el artefacto skylanders-portal-reader-windows del workflow de esta rama cuando termine correctamente. Extraerlo en una carpeta local. Si se prefiere y ya se dispone de Rust y herramientas de compilación de Windows, compilar con `cargo build --release --manifest-path tools/portal-reader/Cargo.toml`.
3. Cerrar otros programas que usen el portal. Colocar una sola figura, ejecutar el EXE desde PowerShell. Copiar el JSON de salida. En la aplicación, abrir Identificar NFC y pegarlo. La coincidencia abre la ficha mediante el botón Ver ficha. No añade cantidades.
4. Si no hay respuesta, no instalar Zadig ni sustituir drivers todavía; registrar el error y el modelo de portal. Xbox, otros VID/PID, múltiples etiquetas y SWAP Force de dos mitades quedan fuera de esta prueba. No usar con otras aplicaciones que controlen simultáneamente el portal.

La tabla inicial contiene 43 pares documentados, principalmente figuras originales. Un código puede representar más de una edición física; verificar la apariencia y el nombre. No se afirma cubrir las 623 entradas. Los valores desconocidos no se asocian por aproximación. La comunicación automática entre auxiliar y navegador se reserva para una siguiente etapa tras validar hardware.

Fuentes técnicas:
- https://docs.docker.com/desktop/troubleshoot-and-support/faqs/general/
- https://wiki.cemu.info/wiki/Skylanders_Portal_FAQ
- https://github.com/tresni/PoweredPortals/wiki/USB-Protocols
- https://docs.rs/hidapi/2.6.7/hidapi/struct.HidDevice.html
- https://github.com/irehsrg/skylanders-reader
- https://github.com/Texthead1/Skylander-IDs (pares numéricos)
- https://github.com/RPCS3/rpcs3/blob/master/rpcs3/Emu/Io/Skylander.cpp (desplazamientos de identidad)

No se copian programas de terceros ni volcados de figuras. La lectura física no se ha validado en este entorno.


## Android — v0.8.2 RC1 (en validación)

En Escanear, pulsar Iniciar lectura, acercar una figura a la antena trasera del teléfono y consultar UID, longitud, tecnologías, ATQA/SAK (NFC-A), y tamaño/sectores/bloques cuando Android exponga MIFARE Classic. Estos datos son metadatos de descubrimiento, no el contenido de sectores. Se omite NDEF para evitar operaciones adicionales. No se conecta a las tecnologías ni se autentican sectores. El UID no identifica por sí solo el personaje, variante ni autenticidad. MIFARE Classic es opcional según el hardware Android; que no se enumere no demuestra que la figura no sea compatible.

Una lectura por acción: al detectar la etiqueta, agotar 25 segundos, cancelar, salir de la vista, cambiar a Perfil o enviar la aplicación al fondo, se detiene el lector. Se puede escanear de nuevo expresamente. Sin hardware se conserva el resto de la app; si NFC está desactivado se ofrece abrir ajustes. No se necesita internet; permiso NFC normal, sin diálogo de permiso en ejecución. No se envían ni guardan UID ni resultados en SQLite/Drive. La sincronización RC4 permanece intacta. La alternativa JSON del portal USB se conserva en Android y Windows.

Pruebas físicas: dispositivo con NFC apagado/encendido, sin etiqueta, figura real, lectura repetida manteniendo una figura cerca, cancelar, cambio de vista, fondo y retorno, dos temas, rotación, offline y comprobación de cantidades e historial sin cambios. No se afirma compatibilidad universal. Identificación nativa personaje/variante y adquisición quedan para v0.8.3, según los datos realmente accesibles. No se escriben etiquetas.

Referencias: https://developer.android.com/reference/android/nfc/NfcAdapter ; https://developer.android.com/reference/android/nfc/tech/MifareClassic ; https://developer.android.com/develop/connectivity/nfc/advanced-nfc .
