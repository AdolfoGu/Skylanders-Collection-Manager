# Auditoría inicial del catálogo v0.2.0 RC1

Base local inspeccionada: seed v0.1.1, 603 registros. Distribución: Spyro's Adventure 75; Giants 93; Swap Force 99; Trap Team 150; SuperChargers 78; Imaginators 94; Eon's Elite 14. SCL anuncia 603 figuras únicas; la coincidencia numérica no prueba cobertura exhaustiva. La lista de Spyro's Adventure 2025 coincide con los 75 registros (se cuentan los Sidekicks como variantes en el seed). Imaginators identifica seis artículos sin lanzamiento: Heartbreaker Buckshot, Air Acorn, Earth Rune, Fire Angel, Light Angel, Tech Pyramid. Los seis tenían cantidad cero en el seed. Se conservan y muestran aparte; el catálogo coleccionable original pasa a 597 con 43 adquiridos y 554 faltantes si no se ha cambiado el inventario. No se afirma que los otros 597 estén completamente auditados.

Primera ampliación verificada: seis familias de portales Swap Force y Trap Team, tres grupos por juego (PS3/PS4/Wii/Wii U, Xbox 360, Xbox One). No había portales en el seed. Se agregan como accesorios independientes del avance de figuras, inicialmente cantidad cero, sin fotografías (pendientes de obtener con permiso); no se confunden con variantes de figuras. No se pretende enumerar todos los modelos de portales ni sus SKU. Las familias de plataformas son agrupaciones, no cuatro artículos distintos. Se preservan IDs existentes, imágenes, cantidades, historial y notas. Migración única transaccional con metadata catalog_portals_v1; no repone entradas borradas por el usuario. Si el catálogo no está inicializado, no se ejecuta. Las etiquetas de no lanzados se identifican por serie y nombre exacto. No se utiliza ninguna API de precios.

Fuentes:
- https://skylanderscharacterlist.com/ (cantidad de referencia)
- https://skylanderscharacterlist.com/wp-content/uploads/2025/04/Skylanders-Spyros-Adventure-Figure-Checklist_2025.pdf
- https://skylanderscharacterlist.com/wp-content/uploads/2024/05/Skylanders-Imaginators-Figure-Checklist_2024.pdf
- https://skylanderscharacterlist.com/getting-started/portal-compatibility/

Pendiente: comparación exhaustiva de los otros juegos y fuentes independientes, fotos de portales autorizadas, variantes físicas adicionales con evidencia, identificación por elemento. No agregar prototipos, cosméticos exclusivamente digitales ni cambios de empaque como figuras comerciales sin evidencia.
