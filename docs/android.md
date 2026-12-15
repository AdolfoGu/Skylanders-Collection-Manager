# Android — v0.8.0 RC1

Primera base APK autónoma. El paquete integra la interfaz ATLAS, catálogo base, fotografías disponibles, núcleo Rust compilado para Android y SQLite. No hay servidor HTTP, puerto abierto, Docker, computadora remota ni permiso INTERNET. Se utiliza WebView del sistema con origen HTTPS local, recursos internos, navegación externa bloqueada y puente JNI limitado a operaciones de colección. El sistema Android aporta WebView; no se incluye un motor de navegador separado.

## Compilar en Windows (solo una vez para obtener la APK)

1. Instalar Android Studio, JDK 17, Android SDK Platform 35, Build Tools 35.0.0 y NDK 28.2.13676358. Configurar JAVA_HOME con JDK 17.
2. Instalar Gradle 8.11.1 en PATH (o proporcionar su ruta con -Gradle). No se incluye wrapper binario en esta primera RC.
3. Instalar Rust con rustup y Python 3. Ejecutar:
   `rustup target add aarch64-linux-android x86_64-linux-android`
   `cargo install cargo-ndk --locked`
4. Conservar data/seed.json y data/images originales. El script limpia cantidades, deseos, notas, precios y ubicación del catálogo que se empaqueta; no copia collection.db, SAV ni .env. No se publica el catálogo ni las fotos en Git.
5. Desde la raíz ejecutar `powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\compilar-android.ps1`.
6. La APK debug queda en android/app/build/outputs/apk/debug/app-debug.apk. Copiar al teléfono e instalarla. ARM64 físico y x86_64 emulador; Android 8 o posterior, con WebView actualizado. No se incluye ARM de 32 bits.

## Primer uso

Se inicia con el catálogo base y las cantidades a cero, para no distribuir el progreso personal. Desde Windows exporta un SAV y transfiérelo al teléfono. En Mi perfil > Datos y respaldo > Recuperar colección, selecciona el archivo, revisa y confirma. Los registros, cantidades e historial se conservan en SQLite privado; las fotografías empaquetadas se consultan por nombre. Las fotos que no estén en la APK no se recuperan mediante SAV. Exportar e importar usan el selector de documentos del sistema. La lectura del archivo se limita a 16 MB y la URI del proveedor no se entrega a WebView; el SAV llega al mismo flujo de validación y confirmación que en Windows. Al desinstalar se elimina la base local; exporta un SAV antes.

## Alcance y límites

No incluye Google Login, Drive ni NFC físico todavía. Los controles de Drive se deshabilitan y se anuncia la fase pendiente. Se reutiliza el flujo de identificación JSON experimental, no se escribe una etiqueta. La aplicación no se comunica con la versión web. No copiar secretos OAuth de escritorio a Android. La fase siguiente requiere OAuth nativo y almacenamiento seguro de credenciales. No se garantiza disponibilidad del catálogo completo si faltan archivos originales en el equipo de compilación.

La APK es debug, no una publicación de Play Store. La validación web mediante Docker sigue aislada de Android; el script Android ejecuta comprobaciones estructurales si Node está disponible. Compilación Android, instalación real, selector de documentos, imágenes, recuperación SAV y regresión desktop deben validarse. Las pruebas Linux no prueban JNI ni Android. No se debe anunciar un binario listo hasta generarlo y verificarlo.
