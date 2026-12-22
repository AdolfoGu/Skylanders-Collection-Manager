# Atlas Design System v1.0

Guía para diseñar y mantener Skylanders Collection Manager. La referencia inicial es la interfaz integrada en [dec722a](https://github.com/AdolfoGu/Skylanders-Collection-Manager/commit/dec722a8499e49a3897fb71ce7e9e707047f6f01). Consulta el código vigente para saber qué está funcionando hoy.

[Componentes](COMPONENTS.md) · [Tokens](TOKENS.md) · [Verificación](UX-CHECKLIST.md) · [Capturas](REFERENCES/README.md)

## Objetivo de la experiencia

En una tienda, el coleccionista debe poder reconocer una figura, comprobar si ya la tiene y registrar una pieza en pocos pasos. En casa, debe poder explorar variantes, consultar compatibilidad y seguir su avance. La fotografía, el nombre y la cantidad tienen prioridad sobre las herramientas administrativas.

![Catálogo Atlas oscuro con fotografía, estado y acciones por artículo](REFERENCES/catalogo.jpg)

## Cómo decidir dónde integrar una función

| Necesidad | Patrón recomendado | Ejemplo |
|---|---|---|
| Consultar un dato frecuente | Mostrarlo en contexto | Cantidad junto a las acciones de la tarjeta |
| Consultar información extensa | Abrir una ficha | Restricciones por videojuego |
| Hacer un cambio puntual | Diálogo con resultado previsto y confirmación | Retirar una pieza |
| Explorar un conjunto de datos | Vista dentro de Atlas | Historial o faltantes |
| Ajustar preferencias | Sección en Mi perfil | Elegir tema |
| Ejecutar una utilidad ocasional | Menú de herramientas | Exportar CSV |

Al proponer una acción nueva, identifica primero si ya existe un acceso equivalente. Evita repetir botones y etiquetas en todas las tarjetas. Usa español de México, verbos concretos y mensajes que expliquen cómo corregir un error.

## Principios que deben mantenerse

1. **Reconocer antes de editar.** Reserva un área estable para la fotografía. Conserva sus colores y proporciones. Usa la etiqueta de estado para distinguir piezas adquiridas y faltantes.
2. **Navegar sin perder contexto.** Mantén la estructura de Atlas en las vistas locales. Al volver del perfil restaura filtros, modo, página y posición. Al cambiar de colección aplica los filtros propios de ese destino.
3. **Confirmar los cambios.** Muestra el total anterior y el nuevo. Permite cancelar sin escribir. Explica el impacto de eliminar un registro o recuperar un respaldo.
4. **Diseñar para dos temas y distintas pantallas.** Ajusta prioridades y ubicación de las acciones. Reserva la barra inferior para cinco destinos. Mantén disponible el resto en Secciones.
5. **Separar información de catálogo y datos privados.** No muestres ubicación, notas o precio de compra en la ficha. Usa contenido verificado y expresa cuándo se desconoce una variante.
6. **Conservar una interfaz accesible.** Objetivo WCAG 2.2 AA. La conformidad requiere pruebas. Incluye alternativa textual, contraste, navegación por teclado y estados comprensibles sin color.

## Datos y operaciones

- Calcula el avance con artículos coleccionables distintos de cantidad positiva entre el total de coleccionables. Si el denominador es cero, muestra 0 %. Excluye portales y referencias no lanzadas de ambos términos.
- Suma los duplicados por registro con `max(0, cantidad - 1)`. Por ejemplo, tres copias de Bash y una de Camo representan dos artículos distintos, cuatro piezas y dos extras.
- Obtén totales del catálogo en ejecución. Los conteos visibles en las capturas son ejemplos.
- Conserva las rutas de autenticación, las verificaciones de sesión y el historial. Muestra datos externos como texto. Valida entradas y formatos antes de utilizarlos.
- El respaldo JSON actual no contiene las fotografías. Explica la diferencia entre descargar ese archivo y respaldar la instalación completa.

## Alcance de las siguientes versiones

| Disponible | Pendiente de implementación o validación |
|---|---|
<!-- Histórico: flujo de cuenta/nube retirado en RC2. -->
| Consulta experimental del JSON del lector auxiliar USB | Lectura NFC nativa y pruebas físicas por dispositivo |

Para una futura lectura NFC, contempla lector ausente, lectura, resultado desconocido, coincidencia, revisión y confirmación. Nunca escribas etiquetas ni agregues piezas automáticamente. Para Drive, contempla conexión, pendientes, progreso, error, reintento, conflicto por dispositivo y copia previa a restaurar. Mantén separado el consentimiento de Drive del inicio de sesión con Google.

## Cómo solicitar el siguiente cambio

> Implementa [función] para que [usuario] pueda [objetivo] desde [vista]. Sigue Atlas, identifica el componente reutilizable y conserva [estado]. Cubre carga, vacío, error y confirmación cuando apliquen. Revisa ambos temas, navegación móvil, teclado y los datos que deben permanecer intactos. Entrega evidencia de pruebas y límites pendientes.

## Mantenimiento de la guía

| Versión | Fecha | Alcance |
|---|---|---|
| 1.0 | 2026-12-14 | Catálogo, resumen, navegación móvil, perfil integrado, estados y verificación |

Registra los cambios de patrones en esta tabla. Si reemplazas un comportamiento, indica la migración y actualiza los ejemplos afectados. Mantén la versión del diseño independiente de Cargo y de los identificadores de caché de los recursos web.

RC2 Local Save: inicio directo, perfil local con apariencia y partidas SAV. Exportar/importar y copia previa; sin cuenta ni sincronización. Las pruebas de referencia de cuenta/nube son históricas.
