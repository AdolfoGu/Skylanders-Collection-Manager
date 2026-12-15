# Android — v0.8.3 RC3

Primera base APK autónoma. El paquete integra la interfaz ATLAS, catálogo base, fotografías disponibles, núcleo Rust compilado para Android y SQLite. No hay servidor HTTP, puerto abierto, Docker, computadora remota ni servidor remoto; desde v0.8.1 RC1 se permite internet para autorización y lectura nativas de Google Drive. Se utiliza WebView del sistema con origen HTTPS local, recursos internos, navegación externa bloqueada y puente JNI limitado a operaciones de colección. El sistema Android aporta WebView; no se incluye un motor de navegador separado.

## Compilar en Windows

Usa Docker Desktop con contenedores Linux únicamente como entorno de compilación. No se instala Android Studio, Java, Gradle ni Rust en Windows y no se instala Docker en Android.

Desde la raíz de la misma instalación, cambia a la rama Android y ejecuta:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\compilar-android.ps1
```

El script prepara la imagen automáticamente si falta y solicita aceptar las licencias del SDK. Descarga las herramientas oficiales, verifica SHA-256 de las distribuciones de Gradle y command-line tools, instala SDK 35, NDK 28.2 y cargo-ndk 4.1.2. Reutiliza cachés locales de Docker. La primera preparación necesita internet y varios GB disponibles. La imagen es para Linux amd64; ARM64 y x86_64 son las arquitecturas del APK.

Opcionalmente ejecutar preparar-android.ps1 por separado. El código se obtiene de git archive del commit actual; el script rechaza cambios rastreados sin confirmar. Solo monta seed.json e images en lectura, no .env, ni SQLite, ni SAV. La firma debug se conserva en %LOCALAPPDATA%\Skylanders-Collection-Manager\android-firma; respáldala en privado, no la borres ni publiques. No es firma de producción.

La APK aparece en dist/android/Skylanders.apk junto a su SHA-256 y validacion.txt tras verificar la firma, alineación, contenido, arquitecturas y catálogo sin progreso personal. Si falla, no se publica el resultado de esa ejecución; un APK previo puede seguir en la carpeta. Para repetir la comprobación sin red, ejecutar scripts/validar-android.ps1. No se instala automáticamente en el teléfono.

Referencias: https://developer.android.com/studio, https://developer.android.com/tools/sdkmanager, https://gradle.org/release-checksums/, https://developer.android.com/build/releases/agp-8-10-0-release-notes.

## Primer uso

Al abrir sin una cuenta vinculada aparece el login ATLAS: iniciar sesión con Google o continuar en modo local de manera explícita. La cuenta vinculada se recuerda y permite volver al catálogo incluso sin internet; no implica autorización de Drive vigente. Cerrar sesión desde Mi perfil retira la vinculación de esta instalación sin borrar SQLite ni partidas remotas. La colección local es única y no se aísla por cuenta; no es un bloqueo de seguridad del dispositivo.

Se inicia con el catálogo base y las cantidades a cero, para no distribuir el progreso personal. Desde Windows exporta un SAV y transfiérelo al teléfono. En Mi perfil > Datos y respaldo > Recuperar colección, selecciona el archivo, revisa y confirma. Los registros, cantidades e historial se conservan en SQLite privado; las fotografías empaquetadas se consultan por nombre. Las fotos que no estén en la APK no se recuperan mediante SAV. Exportar e importar usan el selector de documentos del sistema. La lectura del archivo se limita a 16 MB y la URI del proveedor no se entrega a WebView; el SAV llega al mismo flujo de validación y confirmación que en Windows. Al desinstalar se elimina la base local; exporta un SAV antes.

## Alcance y límites

Desde v0.8.1 RC1 permite [vinculación de cuenta Google y recuperación manual de partidas privadas](android-google.md). RC4 añade sincronización automática optativa y publicación de SAV inmutables. v0.8.2 RC1 añade [lectura NFC nativa de UID y tecnologías](nfc.md), sin escribir etiquetas ni modificar cantidades. El flujo de identificación JSON del portal sigue disponible. No copiar secretos OAuth de escritorio a Android. No se garantiza disponibilidad del catálogo completo si faltan archivos originales en el equipo de compilación.

La APK es debug, no una publicación de Play Store. La validación web mediante Docker sigue aislada de Android; el compilador Android ejecuta las comprobaciones estructurales con Node incluido. Compilación Android, instalación real, selector de documentos, imágenes, recuperación SAV y regresión desktop deben validarse. Las pruebas Linux no prueban JNI ni Android. No se debe anunciar un binario listo hasta generarlo y verificarlo.

Desde v0.8.3 RC1, Escanear intenta leer exclusivamente el encabezado de identidad MIFARE Classic 1K y permite revisar una adquisición mediante el diálogo de cantidad existente. Cobertura inicial limitada a 43 pares; sin escritura de etiqueta. Ver [NFC](nfc.md).

RC2 integra 644 pares NFC y genera `cobertura-nfc.json` en `dist/android` durante la compilación. El informe excluye cantidades, notas y progreso. Ver [NFC](nfc.md).

RC3 conserva el resultado tras cerrar la ficha o el diálogo de cantidad, actualiza la cantidad tras guardar y permite adquirir SWAP Force con advertencia de verificación física. No cambia el protocolo NFC ni la sincronización.
