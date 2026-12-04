# Omova HUB — Prototipo Visual 1:1

Réplica visual y funcional 1:1 de **Omova HUB** (`omova-comercializadora.com`), lista para pruebas de operación, validación de flujos y referencia de diseño.

## Estructura replicada 1:1
- **Barra lateral izquierda completa (`220px`):** `Panel de Control`, `Recursos` (los 10 grupos desplegables en el mismo orden, con los módulos externos marcados únicamente como referencia visual), `Productos` (referencia), `Inventario` (9 pantallas funcionales), `Omova Hub` (herramienta principal), `Ventas` (3 pantallas funcionales), `Carrito de Compra` (referencia), `Políticas de Privacidad` (referencia) y acceso WhatsApp (referencia).
- **Barra superior (`60px`):** enlace `OMOVA`, buscador global (`/`), etiqueta `Sin nivel`, carrito y menú de usuario `GOD`.
- **Pantallas funcionales del HUB:**
  - `Omova Hub` (`/omova-hub`): carga y validación de recetarios `.xlsx`, 7 tarjetas de resumen, corroboración de 11 columnas, detalle de fila con cabecera + receta y componentes, tabla de issues y descarga CSV, e historial de importaciones.
  - `Inventario`: `Listados base` (4 pestañas), `Números de parte` (alta, edición, importación/descarga `.xlsx`), `Movimientos` (kardex con detalle y trazabilidad), `Carga inicial` (vista previa de encabezados `.xlsx`), `Órdenes y releases` (OC/OP automáticas, ampliar, releases con importación, cierre), `Recepción de material`, `Ingresos` (ingreso a stock y carga histórica), `Existencias` (FIFO con etiqueta *Primera para tomar* y modal *Trazabilidad* de 5 pasos) y `Traslados` (con cancelación).
  - `Ventas`: `Cargar ventas` (5 canales, switch *Full*, envío a surtido y cancelación), `Panel de surtido` (selector QZ Tray, impresión de comandas, escaneo y reporte), `Ver ventas` (revisión, drawer *Ver detalle*, salida FIFO de almacén, *Trazabilidad* y *Devolución* a `DEV`).
  - `Recursos Nova del HUB`: `Recetas`, `Componentes`, `Importaciones`, `Errores`, `Usuarios`, `Roles` y `Permisos`.

## Datos y Google Sheets
- Funciona de inmediato con datos de prueba operativos guardados localmente en el navegador (`localStorage`), incluyendo trazabilidad completa PEPS/FIFO.
- Se conecta también en vivo con Google Sheets (`1sc78wLjmQJXNyr18GVo8gaaSMM3JYRsQXa4jToez5gY`) desde el menú `GOD → Google Sheets (Base)`.
