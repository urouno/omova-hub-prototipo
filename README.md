# Omova HUB — Prototipo Visual (HTML + CSS + Google Sheets)

Réplica visual fiel en HTML y CSS de los módulos inherentes a **Omova HUB** (incluyendo **Usuarios, Roles y Permisos**), diseñada para hacer pruebas rápidas y solicitar cambios desde la nube.

## Pantallas incluidas (20 módulos + Panel de Control)
- **Omova Hub:** herramienta principal (`Omova Hub`) y recursos (`Recetas`, `Componentes`, `Importaciones`, `Errores`)
- **Inventario:** `Listados base` (4 pestañas), `Números de parte`, `Movimientos`, `Carga inicial`, `Órdenes y releases`, `Recepción de material`, `Ingresos`, `Existencias`, `Traslados`
- **Ventas:** `Cargar ventas`, `Panel de surtido`, `Ver ventas`
- **Accesos:** `Usuarios`, `Roles`, `Permisos`

## Base de datos en Google Sheets (sin datos fijos en el HTML)
Toda la información se lee en vivo desde Google Sheets usando las 3 plantillas oficiales (`Numeros_de_parte`, `Base_inicial_HUB` y `Recetario_OMOVA_HUB`) más las pestañas operativas (`Listados_base`, `Traslados`, `Ventas`, `Usuarios`, `Roles_Permisos`).

- **Hoja de cálculo:** `https://docs.google.com/spreadsheets/d/1sc78wLjmQJXNyr18GVo8gaaSMM3JYRsQXa4jToez5gY/edit`
- Para que el prototipo en GitHub Pages lea los datos en vivo, asegúrate de compartir la hoja como **Cualquier persona con el enlace (Lector)**.
- También puedes cambiar de hoja desde el botón **Google Sheets** en la barra superior o pasando `?sheet=TU_ID` en la URL.
