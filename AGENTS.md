# Skylanders Collection Manager

## Antes de modificar la interfaz

1. Lee [Atlas v1.0](docs/design/ATLAS.md) y las [reglas del componente](docs/design/COMPONENTS.md) que vas a tocar. Comprueba la implementación vigente y el estado de la rama antes de editar.
2. Identifica el recorrido del usuario y los estados que podrían perderse. Conserva cambios locales ajenos. Usa una rama de trabajo y respeta el alcance autorizado para publicar o fusionar.
3. Reutiliza HTML, CSS y JavaScript del proyecto. Mantén Rust, Axum y SQLite. Para un cambio visual evita dependencias nuevas y migraciones de datos.

## Al implementar

- Integra vistas locales en la estructura de [index.html](web/index.html). Conserva navegación lateral, barra móvil y tema. El perfil integrado es el ejemplo para regresar a una vista sin perder su estado.
- Usa [tokens de Atlas](docs/design/TOKENS.md), iconos SVG locales y [theme.js](web/theme.js). Comprueba también el inicio directo si cambias la paleta compartida.
- Mantén la separación entre ficha y edición. Calcula el progreso con coleccionables únicos. Nunca alteres registros, fotografías, cantidades ni etiquetas NFC como efecto de una prueba visual.
- Usa datos de prueba aislados. Conserva las protecciones de origen local y CSP. No incluyas en commits, capturas o registros archivos de datos personales, secretos, tokens, respaldos ni correos reales.
- Presenta las funciones experimentales con sus límites. No habilites controles de servicios aún inexistentes.

## Antes de entregar

Aplica la [lista de verificación](docs/design/UX-CHECKLIST.md). Informa qué ejecutaste, qué falló y qué quedó sin validar. Si cambia un patrón compartido, actualiza su guía, pruebas y ejemplos en el mismo cambio. Al modificar únicamente documentación, comprueba enlaces, archivos de referencia y alcance del diff.


## Mensajes de commit y trazabilidad

- Cada commit debe tener un título breve, concreto y en español: `vX.Y.Z RCn: acción y cambio`. Para documentación sin cambio de versión, usar `Docs: acción y cambio`. Procurar un máximo de 72 caracteres, sin perder el dato principal.
- Incluir en el cuerpo del commit el cambio y, cuando aplique, las pruebas realizadas y los límites pendientes. No anunciar pruebas no ejecutadas.
- El título de cada fusión debe incluir la versión y el alcance aprobado. Conservar el historial de commits; no reescribirlo para modificar mensajes anteriores.
- Actualizar [CHANGELOG.md](CHANGELOG.md) en el mismo commit de cada cambio funcional o documental relevante. Mantener los cambios no integrados bajo la versión correspondiente, con su estado real. Al cerrar una versión, registrar la validación y el PR.
- Después de fusionar, comprobar el commit de main, el árbol de archivos y el estado del PR. No modificar archivos sin necesidad para actualizar sus fechas o mensajes visibles.
