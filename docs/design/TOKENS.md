# Atlas v1.0 · Valores visuales

[Volver a Atlas](ATLAS.md)

La interfaz usa propiedades CSS en [style.css](../../web/style.css). El acceso tiene sus definiciones en [login.css](../../web/login.css). Mantén ambos juegos de variables sincronizados. Reutiliza los nombres en los componentes. El selector de tema es `:root[data-theme="dark"]`.

| Variable | Claro | Oscuro | Aplicación |
|---|---|---|---|
| `--bg` | #F4F3FA | #10111B | Fondo general |
| `--surface` | #FFFFFF | #1C1E2E | Tarjetas, paneles y diálogos |
| `--surface-soft` | #FFFFFF | #242638 | Controles secundarios |
| `--ink` | #1C1931 | #FAF9FF | Texto principal |
| `--muted` | #5E5A73 | #BBBCD4 | Metadatos y ayuda |
| `--line` | #DFDEEA | #383B50 | Separadores |
| `--accent` | #5737BE | #C3ADFF | Énfasis y foco |
| `--tint` | #EAE6FF | #373155 | Fondo de selección |
| `--primary` | #5632BC | #C8B4FF | Acción principal |
| `--on-primary` | #FFFFFF | #211535 | Texto sobre acción principal |

## Estado y elemento

- Adquirido o éxito con texto #115D42 sobre #E0F6EB. Faltante con #504C61 sobre #F1EFF6.
- Corazón seleccionado #C5215A sobre la fotografía con fondo blanco. Añade estado accesible con `aria-pressed`.
- Usa ámbar para advertencias y rojo para errores. Comprueba texto, contraste y foco en el fondo real.
- Reserva los degradados para el perfil y el avance. El anillo usa #C5FA77 sobre índigo #272151.

Usa el atributo `data-element` y la propiedad local `--dot` junto al nombre. Para valores pendientes o sin elemento usa el tono secundario. Los puntos son decorativos.

| Elemento | Color | Elemento | Color |
|---|---|---|---|
| Magia | #985CE5 | Tecnología | #B97719 |
| Vida | #29925A | Agua | #2084D9 |
| Tierra | #AB6439 | Fuego | #DC482C |
| Aire | #37ADBF | Muertos | #74668C |
| Luz | #D7A630 | Oscuridad | #42356F |
| Kaos | #79728A | Sin clasificar | `--muted` |

## Jerarquía tipográfica

Usa Inter si está disponible, con system-ui y sans-serif como alternativas locales. Evita descargar fuentes para añadir una vista. Medidas en píxeles CSS.

| Rol | Escritorio | Móvil |
|---|---:|---:|
| Encabezado principal | 36 | 26, con 22 en pantallas de hasta 355 |
| Título de tarjeta | 19 | 17 |
| Título de panel del perfil | 20 | 20 |
| Origen y metadatos | 13 | 12 |
| Etiqueta superior | 11 | 10 o 9 en anchos reducidos |

Para componentes nuevos usa 14–15 px en texto general, 14 px en acciones, pesos 600–650 en controles y 700–800 en títulos. Permite salto de línea en nombres largos.

## Geometría y movimiento

| Patrón | Medida o regla |
|---|---|
| Espaciado recomendado | 4, 8, 12, 16, 20, 24 y 32 px. Mantén los huecos del componente existente |
| Navegación | Lateral de 235 px por encima de 880 px. Barra inferior hasta 880 px con área segura |
| Cuadrícula | Mínimo de 216 px y separación de 20 px. En móvil 155 px y 10 px. Hasta 355 px, dos columnas y 6 px |
| Zona fotográfica | Alto de 212 px o 160 px en móvil. Imagen contenida y fondo blanco |
| Radios | Controles 12–13 px, tarjetas 21 px o 16 px en móvil, diálogos 22 px, estados 20 px |
| Contorno | Borde de 1 px. Foco de 3 px separado 2 px cuando hay espacio |
| Sombra de tarjeta | `0 4px 12px #19133105` |
| Iconos | SVG con caja de 24, trazo 1.7–1.8 y tamaño visible habitual 18–20 px |

Si se añade movimiento, limitarlo a cambios breves de estado de 150–250 ms. Respetar `prefers-reduced-motion`. Evitar que una animación retrase el uso de las acciones.

### Barras nativas Android (RC4)

Las áreas de estado y navegación usan `--bg` (#F4F3FA / #10111B) con iconos oscuros en claro y claros en oscuro. La preferencia se transmite desde theme.js empaquetado, sin modificar el tema del sistema ni el layout web. Mantener los insets existentes, gestos, tres botones y teclado. Comprobar en dispositivo ambos temas, inicio y reanudación.
