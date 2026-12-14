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
