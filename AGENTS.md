# Skylanders Collection Manager

## Antes de modificar la interfaz

1. Lee [Atlas v1.0](docs/design/ATLAS.md) y las [reglas del componente](docs/design/COMPONENTS.md) que vas a tocar. Comprueba la implementación vigente y el estado de la rama antes de editar.
2. Identifica el recorrido del usuario y los estados que podrían perderse. Conserva cambios locales ajenos. Usa una rama de trabajo y respeta el alcance autorizado para publicar o fusionar.
3. Reutiliza HTML, CSS y JavaScript del proyecto. Mantén Rust, Axum y SQLite. Para un cambio visual evita dependencias nuevas y migraciones de datos.

## Al implementar

- Integra vistas autenticadas en la estructura de [index.html](web/index.html). Conserva navegación lateral, barra móvil y tema. El perfil integrado es el ejemplo para regresar a una vista sin perder su estado.
- Usa [tokens de Atlas](docs/design/TOKENS.md), iconos SVG locales y [theme.js](web/theme.js). Comprueba también el acceso si cambias la paleta compartida.
- Mantén la separación entre ficha y edición. Calcula el progreso con coleccionables únicos. Nunca alteres registros, fotografías, cantidades ni etiquetas NFC como efecto de una prueba visual.
- Usa datos de prueba aislados. Conserva las protecciones de sesión y CSP. No incluyas en commits, capturas o registros archivos de datos personales, secretos, tokens, respaldos ni correos reales.
- Presenta las funciones experimentales con sus límites. No habilites controles de servicios aún inexistentes.

## Antes de entregar

Aplica la [lista de verificación](docs/design/UX-CHECKLIST.md). Informa qué ejecutaste, qué falló y qué quedó sin validar. Si cambia un patrón compartido, actualiza su guía, pruebas y ejemplos en el mismo cambio. Al modificar únicamente documentación, comprueba enlaces, archivos de referencia y alcance del diff.
