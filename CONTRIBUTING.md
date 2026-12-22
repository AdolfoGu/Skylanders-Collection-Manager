# Contribuir / Contributing

Gracias por ayudar a mejorar Skylanders Collection Manager. Se aceptan reportes en español o inglés.

## Flujo

1. Busca una incidencia existente y describe el problema o propuesta en Issues.
2. Para cambios de código, crea un fork cuando el repositorio esté público, una rama desde main y un PR pequeño.
3. Sigue [AGENTS.md](AGENTS.md) y [ATLAS](docs/design/ATLAS.md), conserva los flujos local-first y actualiza CHANGELOG.md cuando corresponda.
4. Prueba en datos ficticios y ejecuta `powershell -ExecutionPolicy Bypass -File .\scripts\validar.ps1`. Para Android, consulta [la guía](docs/android.md). Documenta pruebas no realizadas.
5. Adjunta capturas sin datos personales y explica cambios, pruebas y límites.

No subas bases SQLite, partidas SAV, archivos .env, claves, fotos privadas o material sin permiso. Las correcciones de catálogo requieren fuente, juego, variante y evidencia verificable. NFC nunca debe escribir etiquetas ni identificar por UID solamente. Las contribuciones originales se ofrecen bajo MIT; no envíes material de terceros que no puedas licenciar.

English: report issues in Spanish or English, use a small branch/PR, follow ATLAS and AGENTS.md, test against synthetic data, document limitations and avoid private data or unauthorized assets.
