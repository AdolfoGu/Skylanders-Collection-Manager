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

## Android — v0.8.3 RC1 (en validación)

Lectura de identidad de juguetes propios, solo MIFARE Classic 1K con UID de cuatro bytes cuando Android expone esa tecnología. Se autentica únicamente el sector 0 con su constante pública de interoperabilidad y se leen exclusivamente bloques 0 y 1 dos veces. Se compara UID, BCC, ambas lecturas y CRC-16/CCITT-FALSE del encabezado (30 bytes, inicial 0xffff, checksum little endian). Personaje y variante son uint16 little endian, desplazamientos 0 y 12 del bloque 1. No se leen sectores de progreso ni claves del tráiler, no se escribe, clona ni modifica el juguete. No se almacenan bloques o UID en SAV/Drive. Si falta soporte, falla autorización, se retira la figura o falla integridad, solo se muestran metadatos y una alternativa de portal. La lectura es en un hilo aparte y se descartan resultados de sesiones canceladas.

Se reutiliza el diccionario de 43 pares ya documentados, no una cobertura de todo el catálogo. Nunca se identifica por UID ni por aproximación; puede haber ediciones físicas con el mismo código. Se muestran fotografía, nombre, colección, elemento y cantidad; si existen varias coincidencias se exige elegir el registro, no hay selección automática. Ver ficha abre la ficha ATLAS. Registrar adquisición abre el diálogo existente con +1 preparado, sin POST hasta confirmación explícita. Se utiliza el mismo movimiento, control de cantidad anterior, historial y guardado automático ya validados. Se puede ajustar cantidad antes de guardar. No hay adquisición de portales ni referencias no lanzadas. El resultado se limpia al abrir un diálogo o salir de Escanear: volver a escanear para otra operación. La sincronización automática respeta el diálogo abierto.

Referencias de interoperabilidad: https://nfc.toys/interop-sky.html ; https://gist.github.com/skylandersNFC/5c9fb3debc11c1ea194ed6ddc9fb8faf ; https://github.com/RPCS3/rpcs3/blob/master/rpcs3/Emu/Io/Skylander.cpp ; https://developer.android.com/reference/android/nfc/tech/MifareClassic .

La lectura real de identidad, CRC en juguetes físicos, variaciones por hardware, accesibilidad y sincronización del movimiento NFC requieren validación. Pruebas de decodificador con encabezados sintéticos y simulación de UI se incorporan al proceso de compilación.

## v0.8.3 RC2 — Diccionario compartido (en validación)

644 pares únicos, 501 aparecen en ambas referencias, 60 son mitades SWAP Force, 9 tienen nomenclatura dudosa. Se excluyeron 74 filas de pruebas, plantillas y personajes/vehículos digitales de Texthead. Se normalizan hechos (IDs y nombres), no se incorpora código, documentación literal, imágenes, volcados ni datos de escritura de terceros. Texthead1 no declara licencia; no se presupone licencia de su código o textos. Fuentes: [Texthead1/Skylander-IDs](https://github.com/Texthead1/Skylander-IDs/blob/main/README.md), blob c1ef44a2ae88568dcd15976896ca692d6bd6e21a; [Dolphin](https://github.com/dolphin-emu/dolphin/blob/master/Source/Core/Core/IOS/USB/Emulated/Skylanders/Skylander.cpp), blob 06338f21384ba54d66e84916df199958ad96e1e9, archivo GPL-2.0-or-later. No se copia código GPL. Coincidencias entre fuentes no son validaciones físicas independientes.

Cruce estricto por colección y nombre, normalización de acentos, orden de términos y S2/S3/S4, alias de nombres comerciales. No se usa similitud difusa ni UID. El código de una mitad no confirma una figura completa. Variantes físicas con identidad compartida pueden ser indistinguibles. El seed local no está versionado; la cobertura real debe calcularse en el equipo. No se afirma 100%.

La compilación RC2 ejecuta la auditoría contra `data/seed.json` y guarda `dist/android/cobertura-nfc.json`: nombre, colección, ID interno y pares candidatos por registro. No contiene progreso, imágenes, cantidades, cuentas, notas ni historial. No se incorpora al APK. Las mitades y variantes dudosas permiten consultar la ficha, no adquisición NFC. El estado listo/leyendo se presenta centrado y los detalles técnicos en un desplegable. Validar visualmente ambos temas y probar figuras reales de cada generación.

## v0.8.3 RC3 — Ajustes de adquisición y navegación

Sustituye la restricción anterior de adquisición de mitades SWAP Force: si existe coincidencia coleccionable se habilita Registrar adquisición, con advertencia en resultado y diálogo para verificar figura completa (ambas mitades) y edición, incluso si la nomenclatura de esa mitad es dudosa. No se añade inventario por escanear ni se registra la mitad como pieza independiente. No SWAP dudoso continúa sin adquisición NFC. La ficha y el diálogo de cantidad conservan la lectura finalizada; al guardar se actualiza el resultado con la cantidad recargada. Abrir un diálogo mientras se busca una etiqueta cancela esa búsqueda. Abandonar Escanear, ir a segundo plano o iniciar otro escaneo limpia la lectura. No se guarda UID ni identidad de sesión. Mantiene 644 pares y el informe de cobertura.
