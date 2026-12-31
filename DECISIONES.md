# Decisiones de implementación — Cambios solicitados 1 a 15

Registro del desarrollador · 11 de diciembre de 2026

Los 15 cambios solicitados en este prototipo **ya están publicados en línea** en Omova HUB desde el 11 de diciembre de 2026.

Al programarlos hubo cuatro puntos en los que el prototipo no definía el comportamiento, o en los que se cambia una regla anterior. Esto es lo que se decidió y lo que ya funciona en línea. Si alguno no es lo que esperas, avísanos y se ajusta.

## 1. Las ventas sin stock regresan a Carga de ventas diarias

**Cambio relacionado:** #3

Una venta reportada como *Sin stock físico*, en *Panel de surtido* o en *Ver ventas*, **sale del Panel de surtido** y regresa a *Carga de ventas diarias* con la etiqueta **SIN STOCK** y el botón **↺ Habilitar / Estatus**. Al habilitarla se pide una nueva fecha y hora de entrega, y la venta queda otra vez como cargada.

Esto **reemplaza una regla anterior**: en la bitácora (fila 82) se había pedido que las ventas sin stock se quedaran visibles en el Panel de surtido. Con este cambio ya no aparecen ahí.

## 2. Eliminar una venta que ya salió de almacén regresa sus piezas al inventario

**Cambio relacionado:** #10

En el prototipo, eliminar una venta solo borra el registro. En Omova HUB, si la venta ya tenía **salida de almacén** (o incluso devolución):

- sus piezas regresan a la misma entrada y al mismo almacén de donde salieron;
- se borran sus movimientos de *VENTA* y *DEVOLUCIÓN* del kardex;
- la existencia queda exactamente como estaba antes de esa venta.

Si las piezas devueltas a DEV ya se movieron a otro almacén, el sistema no deja eliminar la venta y explica por qué.

Así, al limpiar ventas de prueba, el inventario no queda descontado por ventas que ya no existen.

## 3. Eliminar un movimiento del kardex solo borra el registro

**Cambio relacionado:** #10

En *Movimientos*, el botón **Eliminar** borra únicamente el renglón del kardex. **Las existencias no cambian**, igual que en el prototipo. La confirmación lo advierte.

Para quitar piezas de verdad, se usan las acciones que sí ajustan existencias:

- eliminar la venta;
- eliminar o cancelar el traslado (un traslado activo regresa sus piezas al almacén de origen);
- cancelar la entrada (una entrada ya cancelada se puede eliminar definitivamente con sus movimientos).

## 4. Un `# VENTA` se puede repetir solo si la venta anterior está cancelada

**Cambio relacionado:** #4

Se puede cargar otra vez un número de venta cuando **todas** las ventas anteriores con ese número están canceladas. Si existe una venta activa con ese número, se sigue bloqueando.

Por la misma razón, *Habilitar* una venta cancelada se bloquea si mientras tanto se cargó otra venta activa con el mismo número.

## Notas sobre los demás cambios

- **#6 Excepciones de surtido:** con una regla de *pieza equivalente*, sale del almacén la pieza que se escaneó. Con una regla de *código UPC*, sale la pieza que pide la receta. Una regla inactiva o vencida no se acepta, y el escáner dice por qué.
- **#7 Costos de la orden:** los releases que aún no se ingresan usan el costo nuevo. Las entradas ya ingresadas conservan su costo, salvo que se marque *Aplicar también a las entradas ya ingresadas*.
- **#9 Escaneo incompleto:** ya estaba en línea desde la bitácora (fila 214). No se guarda ningún avance parcial.
- **#10 y #15:** estas eliminaciones son **temporales**, para limpiar pruebas, como se pidió.

---

# Cambios solicitados 16 a 28 — implicaciones y dudas

Registro del desarrollador · 16 de diciembre de 2026

Los cambios 16 a 28 **ya están publicados en línea** en Omova HUB desde el 17 de diciembre de 2026, con las respuestas D1 a D7 confirmadas abajo. Las notas de cada cambio describen cómo estaba el sistema antes de publicarlos.

Al publicar, las ventas Full que seguían en el Panel de surtido pasaron a *Ver ventas* como *Por revisar* y se borraron sus escaneos parciales (D3).

Las dudas también están en el prototipo (**ⓘ Ver → Dudas para confirmar antes de publicar**), con las respuestas confirmadas ya precargadas.

## Dudas confirmadas (16 de diciembre de 2026)

| # | Cambio | Duda | Respuesta confirmada |
|---|---|---|---|
| D1 | 16 | ¿La impresión masiva incluye las ventas cuya comanda ya se imprimió? Hoy sí (para reimprimir); el prototipo las salta. | **Dejarlo así: incluye las ya impresas y uso el filtro Sin imprimir** |
| D2 | 17 | ¿Al dar salida a una venta Full se descuentan de FULL las piezas de su receta (incluida la editada en la venta)? No hay escaneos porque surte Mercado Libre. | **Sí, descontar la receta de la venta** |
| D3 | 17 | Las ventas Full que ya estén en el Panel de surtido al publicar, ¿se quedan ahí o pasan a Ver ventas? | **Moverlas a Ver ventas para validación** |
| D4 | 20 | ¿La urgencia se calcula por día de calendario (como hoy) o por horas (como el prototipo: 4 h / 24 h)? En ambos casos las vencidas son *VENCIDA · URGENTE* y van primero. | **Por día de calendario + VENCIDA · URGENTE para las vencidas** |
| D5 | 21 | ¿El buscador de Ver ventas busca solo en el periodo seleccionado o en todas las fechas? | **En todas las fechas** |
| D6 | 23 | ¿La Carga histórica deja la existencia disponible de inmediato, igual que una fila de la Hoja 6 (recibidas − disponibles = salidas previas)? Hoy solo crea un release por recibir. | **Sí, igual que una fila de la Hoja 6** |
| D7 | 23 | ¿La Carga histórica admite varias partidas por carga (hoy sí; el prototipo solo una)? | **Varias partidas por carga** |

## Cambio 16 · Imprimir comandas en el orden de la lista

- La impresión masiva imprime **las mismas ventas que muestra la lista con los filtros puestos** (Ver, canal, tipo de producto), en el mismo orden.
- Cada comanda del lote lleva **"COMANDA N DE TOTAL · VENTA #…"** (ticket térmico y etiqueta 4×2). La impresión de una sola comanda no lleva consecutivo.
- Si una comanda falla, el lote se detiene y avisa en qué comanda y venta se quedó.
- **D1 confirmada:** dejarlo así (incluye las ya impresas y se usa el filtro *Sin imprimir*).

## Cambio 17 · Ventas Full directo a Ver ventas

- **Una venta Full se descuenta solo del almacén FULL, nunca de AZ.** Esta regla existe desde el 9 de noviembre (antes la salida tomaba de AZ porque era el único almacén con piezas) y ya fue confirmada como correcta.
- **Sin existencia en FULL** una venta Full se puede autorizar, pero no se le puede dar salida de almacén; primero hay que pasar las piezas de AZ a FULL en *Inventario → Traslados*. Con este cambio todas las ventas Full llegan a *Ver ventas*, así que este aviso se verá más seguido.
- **D2 confirmada:** sí, al dar salida se descuenta la receta de la venta (incluida la editada) del almacén FULL.
- **D3 confirmada:** las ventas Full que ya estén en el Panel de surtido al publicar se mueven a *Ver ventas* para validación.

## Cambios 18 a 28 · revisión

- **18.** Confirmado: al guardar una venta el switch Full se apaga. Se corrige. Sin dudas.
- **19.** Confirmado: al crear la venta la respuesta no trae el estatus *cargada*. En ventas conjuntas, la columna RECETA mostrará cada ID con su ✎ Editar receta. Sin dudas.
- **20.** Confirmado: la urgencia se calcula solo por día, así que una venta de ayer sale *A TIEMPO*. Las vencidas serán *VENCIDA · URGENTE*, contarán en Urgentes y saldrán primero (también en la impresión masiva). **D4 confirmada:** por día de calendario + *VENCIDA · URGENTE* para las vencidas.
- **21.** Confirmado: Ver ventas no tiene buscador. Buscará por # de venta, publicación, ID Omova o número de parte. **D5 confirmada:** buscar en todas las fechas.
- **22.** Confirmado: el servidor pagina de 25 en 25 pero la pantalla no tiene controles. Se agregan Anterior / Siguiente y 25 / 50 / 100 por página. Sin dudas.
- **23.** Confirmado: la Carga histórica solo crea un release por recibir. Se agregan Almacén, Pedimento / Folio, Costo neto MXN y Piezas recibidas vs. disponibles. **D6 confirmada:** sí, deja existencia disponible de inmediato, igual que una fila de la Hoja 6. **D7 confirmada:** admite varias partidas por carga.
- **24.** Confirmado: Órdenes y releases y Traslados no tienen buscador, filtros, paginación ni XLSX; Ingresos solo tiene XLSX. La descarga XLSX bajará lo filtrado. Sin dudas.
- **25.** Ajuste de tablas para laptop 1280×800; se revisará en pantalla con datos reales. Sin dudas.
- **26.** Confirmado: en Cargar ventas los canales dicen *ML* y *Amazon*, y Ver detalle no avisa del surtido con pieza equivalente. Se corrigen ambos. Sin dudas.
- **27.** Los paquetes que causan los errores de consola (`sanctum-tokens`, `nova-media-field`) no se usan en ninguna pantalla; se retiran. Sin cambio visible.
- **28.** Ya incluido en el cambio 17. Sin dudas.

# Cambio 29 · Fibra y Resina (OCF) — revisión contra Omova HUB

Revisado el 17 de diciembre de 2026. **Publicado completo en línea el 22 de diciembre de 2026**: partes A y B (carga, recetas, ventas y Panel) y parte C (compras y recepción en m² y kg, con D13 confirmada).

## Qué hay hoy en Omova HUB

- La carga de Omova Hub solo reconoce la clasificación *Fibra de carbono* (cambio 14). Las 7 categorías OCF (`KIT FIBRA`, `KIT FORRAR`, `FIBRA`, `RESINA` y las 3 con `+ FLAKES`) marcarían error: piden transmisión, marca, modelo y años, y `RESINA` ni siquiera se reconoce como fibra o aceite.
- Año_Inicio y Año_Final se validan como años (1950–2100, inicio ≤ final) y se guardan como enteros.
- Los códigos cortos (`OM1`, `CF1`, `RN1`, `CN1`, `OMUV2`, `CFUV2`) solo se aceptan en *Fibra de carbono*. El slot 32 se llama `CRN1`, y `CCF-` no avisa.
- La unidad de cada número de parte ya existe (texto libre, hasta 40 caracteres) y se carga con el XLSX de Números de parte.
- El Panel de surtido cuenta **1 unidad por escaneo**.
- Existencias, entradas, releases, órdenes y traslados guardan **números enteros**.

## Qué se programaría sin dudas

- Reconocer las 7 categorías OCF con sus reglas: O = Tejido / Tipo de resina, P = Color (no en RESINA), Q × R = Largo × Alto en cm > 0 (no en RESINA), aviso si Largo × Alto ≠ cm³ de la fibra.
- Aceptar los 6 códigos cortos en recetas OCF, `CN1` en el slot `CRN1` y aviso para `CCF-` → `CFF-`.
- Filtro Automotriz / Fibra y Resina en Omova Hub y Recetas, las 7 categorías en el filtro de tipo de producto de Surtido, unidades junto a existencias y cantidades, e instrucción de corte en la comanda y el Panel.

## Dudas confirmadas (17 de diciembre de 2026)

| # | Duda | Respuesta confirmada | Notas / detalle operativo |
|---|---|---|---|
| D8 | ¿Cómo se surten fibra (cm³) y resina (g) en el Panel: un escaneo confirma toda la cantidad, o se confirman con una casilla Cortado / Pesado? | **Un escaneo por componente confirma toda su cantidad (ej. 1 escaneo = 2,500 cm³)** | 1 escaneo del rollo o envase de resina/catalizador confirma toda la cantidad de la receta; los flakes (`CFF-###`, `PZA`) se escanean pieza por pieza como siempre. |
| D9 | ¿Las resinas necesitan gramos con decimales (28.125 g)? | **No, gramos enteros alcanzan** | Todo el inventario se mantiene en enteros (`cm²`/`cm³` para fibra en rollo, `g` para chopped/resinas/catalizadores y `PZA` para flakes). Si una receta en Excel trae decimales en gramos, se redondea a entero. |
| D10 | ¿Largo y Alto pueden llevar decimales? | **Siempre centímetros enteros** | Largo y Alto siempre son centímetros enteros (`Largo × Alto` = superficie en `cm²`, llamada `cm³` en el recetario). |
| D11 | ¿Órdenes, releases y entradas de fibra y resina se capturan en cm³ y gramos? | **Se compran por rollo / kilo y hay que convertir** | Inventario tiene el dato de fibra en rollo en **metros cuadrados (`m²`)** y la fibra chopped (`OCF-006`, `OCF-007`) + resinas en **kilos**. El inventario y recetas viven en enteros (`cm²`/`cm³` y `g`), convirtiendo al recibir: **`1 m² = 10,000 cm²`** (sin depender del ancho del rollo) y **`1 kg = 1,000 g`**. Confirmar que el costo unitario neto MXN acepte decimales pequeños o se calcule desde el costo total. |
| D12 | ¿Los 21 números de parte se dejan cargados al publicar o los cargan ustedes con el XLSX? | **Los cargamos nosotros con el XLSX** | Ya se cargaron **31 números de parte OCF** en Omova HUB (`CFF-001` a `CFF-020` en `PZA`; `OCF-001` a `OCF-005` y `OCF-008` a `OCF-011`; `OCF-006 CHOPPED` y `OCF-007 CHOPPED DIAMOND`). Se actualizarán las unidades de `M LINEAL` → `CM3`/`CM2` y `KILOS` → `GR` para alinearlas con las recetas. |

## Qué quedó publicado (22 de diciembre de 2026)

**Parte A · Carga de Omova Hub y Recetas**

- Las 7 categorías OCF ya no piden transmisión, marca, modelo ni años. En todas, Marca_Auto (tejido o tipo de resina) es obligatoria. Salvo en `RESINA`, también lo son Modelo_Auto (color) y Año_Inicio × Año_Final (largo × alto en centímetros enteros mayores a 0).
- Aviso si la fibra de la receta no coincide con Largo × Alto (ej. 1,000 contra 60 × 20 = 1,200). La fibra chopped (`OCF-006`, `OCF-007`, en gramos) no entra en esa cuenta.
- Se aceptan los 6 códigos cortos y `CN1` en el slot `CRN1`. `CCF-###` marca aviso para corregir a `CFF-###`. Las cantidades OCF con decimales se redondean a entero (D9).
- Filtro *Todas · Automotriz (AFZ) · Fibra y Resina (OCF)* en Omova Hub, filtro *Línea* en Recetas Omova Hub, y el detalle muestra tejido, color y medida.

**Parte B · Ventas, Panel de surtido y Existencias**

- Un escaneo confirma toda la cantidad de una parte en `CM2`, `CM3` o `GR` (D8): 1 escaneo de `OCF-001` = 2,500 cm³. Las piezas (`PZA`, flakes `CFF-###`) se siguen escaneando una por una. La salida de almacén descuenta la cantidad confirmada.
- El progreso del Panel cuenta escaneos. Las unidades (`cm³`, `g`, `pza`) se ven junto a cantidades y existencias, y la instrucción de corte aparece en el Panel y en la comanda (`Cortar 100 × 25 cm → descuenta 2,500 cm³ de OCF-001`).
- Las 7 categorías están en el filtro *Tipo de producto* del Panel, y la receta de una venta acepta cantidades de hasta 999,999.

**Importante antes de vender OCF:** el sistema decide si una parte se surte con un solo escaneo por la **unidad del número de parte**. Actualicen las unidades de las 31 claves OCF a `CM3`/`CM2` y `GR` (D12). Las partes `OCF-###` y los 6 códigos cortos sin unidad también se tratan así.

## Duda confirmada D13 (22 de diciembre de 2026) · captura de fibra y resina al comprar y recibir

Confirmada la **opción a), con decimales y costo unitario neto por `m²` o `kg`**. La fibra en rollo se compra por **`m²`**, la fibra chopped y las resinas por **`kg`**, y el inventario vive en **`cm²` y `g` enteros** (`1 m² = 10,000 cm²` y `1 kg = 1,000 g`):

| # | Duda | Respuesta confirmada | Notas / detalle operativo |
|---|---|---|---|
| D13.1 | ¿En qué unidad capturan las órdenes de compra, los releases y las entradas de estas partes? | **a) En `m²` y `kg`, como compran** | El sistema convierte automáticamente a `cm²`/`cm³` (`× 10,000`) y `g` (`× 1,000`) enteros al registrar la entrada (ej. `2.5 m² → 25,000 cm²`, `1.25 kg → 1,250 g`), mostrando la equivalencia como vista previa antes de guardar. |
| D13.2 | ¿Las cantidades de compra pueden llevar decimales (ej. `2.5 m²` o `1.25 kg`)? | **Sí, permitir decimales (hasta 2 o 3)** | En órdenes de compra, releases y entradas de estas partes se admiten decimales; al convertir al inventario, el resultado final se guarda en enteros (`cm²`/`cm³` y `g`). |
| D13.3 | ¿El costo unitario neto (MXN) lo capturan por `m²` o `kg`, o por `cm²` o `g`? | **Por `m²` o `kg` (igual que en factura)** | También al editar costos en la OC se edita por `m²` o `kg`. El sistema calcula y guarda el costo unitario interno por `cm²`/`g` con 6 decimales para evitar que se redondee a `$0.00`. |

**Parte C publicada en línea el 22 de diciembre de 2026.** En *Órdenes y releases* e *Ingresos* (nueva orden, ampliación, release, ingreso a stock, edición de costos y carga histórica), las partes con unidad `CM2`, `CM3` o `GR` se capturan y se muestran en `m²` o `kg` con hasta 3 decimales, con la equivalencia debajo de cada campo (ej. `2.5 m²` = `25,000 cm³`). Al guardar, el inventario recibe `cm²` / `g` enteros. El costo unitario neto se captura por `m²` o `kg` y se guarda por `cm²` o `g` con 6 decimales (ej. $873.45 por m² = $0.087345 por cm²); el importe de cada partida no cambia. Las tarjetas de *piezas* ya no suman `cm²` ni `g`.

Existencias, ventas, traslados, kardex, la carga inicial y las descargas XLSX siguen en `cm²` / `g`, que son las unidades del inventario.

## Dudas confirmadas D14 (22 de diciembre de 2026) · carga de FLAKES y kits solo de resina

Confirmadas las respuestas de **D14.1 a D14.4** para ajustar el importador de *Omova Hub* con el archivo de pruebas de fibra (*Copia de OMOVA_HUB_Recetario - fibra*):

| # | Duda | Respuesta confirmada | Notas / detalle operativo |
|---|---|---|---|
| D14.1 | ¿Cuáles son las 7 categorías de Fibra y Resina? | **`FLAKES`, `KIT FIBRA`, `FIBRA`, `RESINA`, `KIT FORRAR`, `KIT FORRAR + FLAKES` y `KIT FIBRA + FLAKES`** | Son 7 categorías (ya no se usa `FIBRA + FLAKES`). |
| D14.2 | En una fila `FLAKES`, ¿qué datos son obligatorios? | **Solo `Marca_Auto` obligatoria; color opcional y sin Largo × Alto** | `Modelo_Auto` (color) es opcional y sin Largo × Alto (`0000` o vacío = sin medida). |
| D14.3 | ¿Los `KIT FIBRA` que solo llevan resina y catalizador, sin Largo × Alto, son así a propósito? | **Sí, son kits solo de resina: cargarlos sin Largo × Alto** | Que el sistema pida Largo × Alto únicamente cuando la receta lleve fibra que se corta. |
| D14.4 | ¿`CCF-###` y `CFF-###` son los mismos flakes? | **Sí, son los mismos: nosotros corregimos `CCF-###` a `CFF-###` en el recetario** | 100% confirmados como los mismos (error de captura en 17 filas; ej. cobre aparece como `CCF-006` en `FLA10100-10104` y como `CFF-006` en `FLA10100-10115`; igual con `003` verde, `007` plateado y `009` violeta). Corregiremos `CCF-###` a `CFF-###` directamente en el recetario. |

**También falta (pendiente operativo en Omova HUB):** cambiar la unidad de las claves OCF (`M LINEAL` → `CM2`/`CM3`, `KILOS` → `GR`) y dar de alta `OMUV2` en Números de parte.

**Publicado en línea el 22 de diciembre de 2026.** `FLAKES` reemplaza a `FIBRA + FLAKES` en las 7 categorías; las filas `FLAKES` solo piden Marca_Auto; los kits OCF piden Largo × Alto solo cuando la receta lleva fibra que se corta; y el precio de lista acepta coma de miles (`$1,199.00`; `1,5` o `1.199,00` siguen marcando error). Con el archivo de pruebas de fibra, 96 de 97 filas pasan la validación.

**Para revisar en el archivo de pruebas:** `KFI10100-10110` trae `750` en la cantidad de CF1 sin código (marca error). En 40 filas (ej. `KFI10100-10103`, `KFI10100-10118`, `KFO10100-10110`) la fibra solo viene en RECETA y no en la columna `OCF_Fibra`: como se usan las columnas, esas recetas quedarían sin fibra (aviso *RECETA no coincide*). En 7 filas `FIBRA` (ej. `FIB10100-10103`, `FIB10100-10109`) no hay ninguna columna de componente llena.

# Cambio 30 · Cantidades separadas por coma emparejadas con los códigos

**Publicado en línea el 22 de diciembre de 2026.** En un slot con varios códigos y varias cantidades separados por coma (ej. `OMAC-MTL-DCT,OMAC-MTL-MHF` con `3, 1`), cada cantidad se guarda con el código de su posición. Una sola cantidad sigue aplicando a todos los códigos del slot. Si el número de cantidades no coincide con el de códigos, o alguna cantidad no es un número mayor a 0, la fila marca un error claro en ese slot. La columna RECETA se lee igual (`OMAC-MTL-DCT,OMAC-MTL-MHF, 3, 1`).

# Cambio 34 · Fibra y Resina (OCF): 1 solo escaneo por código en almacén (la cantidad de la receta solo descuenta stock)

Solicitud del cliente · 22 de diciembre de 2026 (ajuste sobre Cambio 29 / D8).

**Problema detectado en línea:** al subir recetas de fibra y resina, el HUB está tomando la columna **Cantidad** de la receta (ej. `2,500` cm² de fibra o `300` g de resina) como el número de escaneos que debe hacer almacén en el *Panel de surtido*.

**Regla esperada (solo para Fibra y Resina OCF):**

- **Cantidad de la receta = solo descuento de inventario.** La fibra se almacena en `m²` y se descuenta en `cm²`/`cm³`; la resina/catalizador (y fibra chopped) se almacena en `kg` y se descuenta en `g`. Ese número **no** representa escaneos.
- **Escaneo en almacén = 1 solo escaneo por código de fibra o resina.** En el *Panel de surtido*, para fibra y resina/catalizador únicamente es necesario escanear **1 vez** el código de la fibra y **1 vez** el código de la resina/catalizador para validar que se está surtiendo el material correcto, porque no hay manera de validar con un escáner la cantidad física cortada o pesada. Al confirmar ese único escaneo, el componente queda al 100% y al dar salida se descuenta del stock la cantidad completa de la receta.
- **No depender únicamente de la unidad `CM2`/`CM3`/`GR`:** aplicar esta regla de 1 escaneo a **todas las claves de fibra y resina/catalizador** (`OCF-###`, `OM1`, `CF1`, `RN1`, `CN1`, `CRN1`, `OMUV2`, `CFUV2`, `OMP1`) y también a unidades `M2`, `M LINEAL`, `KG`, `KILOS`, además de `CM2`, `CM3`, `GR` — de modo que nunca pida escanear cientos o miles de veces aunque la unidad en Números de parte diga `M LINEAL`, `M2`, `KG` o `KILOS`.
- **Sin cambios para piezas:** los **flakes (`CFF-###`, `PZA`)** y toda la línea **Automotriz (`AFZ`)** se siguen escaneando pieza por pieza como siempre.

**Publicado en línea el 22 de diciembre de 2026.** 1 escaneo confirma toda la cantidad de la receta para `OCF-###`, `OM1`, `CF1`, `RN1`, `CN1`, `CRN1`, `OMUV2`, `CFUV2`, `OMP1` y cualquier parte en `CM2`, `CM3`, `GR`, `M2`, `M LINEAL`, `KG` o `KILOS`. Los flakes y la línea Automotriz siguen pieza por pieza. La instrucción de corte siempre habla en `cm²`.

**Para revisar:** las existencias de fibra cargadas el 18 de diciembre están en metros (ej. `OCF-001`: 1,000 con costo $160.61), pero las recetas descuentan `cm²` (ej. 2,500). Al cambiar la unidad a `CM2` conviene recargar esas existencias en `cm²` (1 m² = 10,000 cm²); si no, la salida de almacén de una venta de 2,500 cm² se bloquea por existencia insuficiente (hay 1,000).

# Cambio 35 · Prioridad 1 — Unidades base en Panel de Surtido, Ver Ventas y Existencias + aviso de pesado para fibra forjada

Solicitud del cliente · 23 de diciembre de 2026.

- **Unidad base de descuento en Panel de surtido (`/ventas/surtido`) y Ver ventas (`/ventas`):** el modal de escaneo, la tabla de *Ver ventas* y *Ver detalle* ya no concatenan la unidad de compra del catálogo (`m lineal`, `kilos`), sino la **unidad base de descuento**: `cm²` para fibra en rollo, `g` para fibra forjada (`OCF-006`, `OCF-007`) y resinas/catalizadores, y `pza` para flakes (`CFF-###`).
- **Aviso naranja en Panel de surtido para fibra forjada (`OCF-006` y `OCF-007`):** como se pesan en gramos y no se cortan, el banner muestra `⚖ Pesar X g de OCF-006` (o `OCF-007`) en lugar de `✂ Cortar ... cm²`. Para fibra en rollo (`OCF-001..005`, `008..011`) muestra `✂ Cortar L × A cm → descuenta X cm²`.
- **Existencias (`/inventario/existencias`):** corregido el texto `cm³` → `cm²` en las 9 fibras en rollo (`OCF-001` a `005`, `008` a `011`), `OCF-006`/`OCF-007` en `GR` (`g`), y asegurada la unidad `GR` (`g`) para Resina UV (`OMUV2` / alias `OMV2`) para que nunca aparezca el número sin sufijo.

# Cambio 36 · Prioridad 2 — Activar `purchase_unit` (`m²` y `kg`) en Ingresos + regla de Carga inicial

Solicitud del cliente · 23 de diciembre de 2026 (**actualizado con D15 el 28 de diciembre de 2026**).

- **Confirmado en D15 (`m²` en todo el proceso, como D13):** dado que los rollos de fibra llegan en **distintos anchos**, no se aplica conversión fija por `M LINEAL` (`× 15,000` / `× 10,000`). Todo el flujo de compras (orden, release, ingreso, costos y carga histórica) permanece en:
  - **`M2` → `cm²` con factor `10,000`** (sin depender del ancho del rollo): `OCF-001`, `OCF-002`, `OCF-003`, `OCF-004`, `OCF-005`, `OCF-008`, `OCF-009`, `OCF-010`, `OCF-011`.
  - **`KILOS` → `g` con factor `1,000`**: `OCF-006`, `OCF-007`, `OM1`, `RN1`, `OMUV2` (y alias `OMV2`), `CF1`, `CFUV2`, `CN1`.
- **Confirmación de Existencias iniciales (`/inventario/carga-inicial`):** **no aplica** conversión `purchase_unit`; siempre recibe cantidades ya en unidad base de inventario (`cm²`, `g`, `pza`) para permitir cargar rollos empezados o botes abiertos sin inflar saldos.

# Dudas confirmadas D15 a D22 · cambios 33, 36, 39, 40, 43 y 46

Confirmadas el **28 de diciembre de 2026**. Ya están precargadas en el prototipo (**ⓘ Ver → Dudas para confirmar antes de publicar**) y reflejadas en su comportamiento y matriz de roles.

| # | Cambio | Duda | Respuesta confirmada | Notas / detalle operativo |
|---|---|---|---|---|
| D15 | 36 | La fibra en rollo, ¿se compra y se captura en m² o en metros lineales? | **a) En m² en todo el proceso (como D13)** | Los rollos de fibra llegan en distintos anchos, por lo que un factor fijo por metro lineal descuadraría existencias y costos. Orden, release e ingreso siguen en `m²` (`× 10,000`); fibra forjada y resinas siguen en `kg` (`× 1,000`); Carga inicial sigue en unidad base (`cm²`, `g`, `pza`). Se descarta el cambio a `M LINEAL` del cambio 36. |
| D16 | 46 | Al activar los roles, ¿se retiran los borrados temporales de los cambios 10 y 15? | **a) Sí, retirarlos al activar los roles (la limpieza se termina antes)** | Se termina la limpieza de pruebas antes de activar roles; al activarlos, el borrado de movimientos del kardex, traslados y ventas con salida queda bloqueado para todos los perfiles, incluido Superadministrador. |
| D17 | 46 | ¿Operaciones y Coordinación deben entrar al Panel de surtido? | **a) Sí: consultar e imprimir, sin escanear** | Operaciones y Coordinación pueden abrir el Panel de surtido para consultar pendientes/urgencias e imprimir o reimprimir comandas, pero sin permiso para escanear ni confirmar surtido (se mantiene segregación de funciones). |
| D18 | 33 | Si una venta se surtió con piezas de menos o de más, ¿cómo se destraba? | **a) Siempre se vuelve a surtir; nadie autoriza la diferencia** | No abrir excepciones de cantidad. Si hay una diferencia real, la venta se cancela o reporta sin stock, se reactiva en *Carga de ventas* (editando su receta puntual si aplica) y se vuelve a surtir para que coincida 100 % con lo escaneado. |
| D19 | 33 | Si se reactiva una venta y su receta cambió en Omova Hub, ¿con cuál se surte? | **a) Con la receta original, avisando que cambió** | Congelar la receta (*snapshot*) desde que se carga la venta y conservarla al surtir o reactivar (protege ediciones manuales puntuales). Si cambió en Omova Hub, mostrar el aviso para que Operaciones decida si la edita manualmente antes de mandarla a surtir. |
| D20 | 39 | La fibra ya cortada y la resina ya usada, ¿se pueden devolver al inventario? | **b) Se registran como merma** | En devoluciones, la fibra cortada (`cm²`) y la resina/catalizador (`g`) se registran como **merma** (en kardex/bitácora) **sin sumarlos a existencias disponibles** (ni en `AZ` ni en `DEV`). Los flakes (`PZA`) y piezas automotrices sí pueden regresar a `DEV` confirmando cuáles vuelven. |
| D21 | 40 | ¿Quién confirma el ajuste a la baja de un release? | **a) Solo Coordinación** | Planeación solicita el ajuste a la baja y únicamente **Coordinación** (además de Superadministrador) puede confirmarlo o rechazarlo, validando en el servidor que el usuario en sesión que confirma sea distinto al que solicitó. |
| D22 | 43 | ¿Dónde se corrige un pedimento dañado (`E+14`) y quién puede hacerlo? | **a) Con un botón para editar el pedimento en Ingresos** | Habilitar edición del pedimento en *Ingresos* únicamente para **Coordinación** y **Finanzas** (además de Superadministrador), validando 15 dígitos completos como texto sin notación científica (`E+`) y guardando registro en bitácora del valor anterior y nuevo. |

# Dudas confirmadas D23 a D35 · cambios 36, 43, 46, 52 y Capa 3 Finanzas

Confirmadas el **31 de diciembre de 2026**. Ya están precargadas en el prototipo (**ⓘ → Historial publicados → Dudas para confirmar antes de publicar**).

| # | Cambio | Duda | Respuesta confirmada | Detalle / regla |
|---|---|---|---|---|
| D23 | 36 | ¿Las existencias de fibra y resina ya están en `cm²` y `g`? | **a) Sí, todas ya están en cm² y g: cambiar solo la unidad** | Los valores existentes (`OCF-001`, `OM1`, `CF1`, etc.) ya están en `cm²` y `g`. El cambio 36 solo corrige la unidad en catálogo sin volver a multiplicar las cantidades (excepto el ajuste puntual de `OMV2` en D24). |
| D24 | 36 | `OMV2` tiene existencia de 80: ¿son gramos, kilos o es la misma resina que `OMUV2`? | **c) Es la misma resina que OMUV2: hay que dejar una sola clave** | Los `80` de `OMV2` corresponden a **80 kg (`80,000 g`)**. Dejar una sola clave (`OMUV2`) con la existencia correcta en gramos (`80,000 g` correspondientes a esos 80 kg). |
| D25 | 52 | ¿A qué categoría oficial pasa cada una de las 29 que no están en la lista? | **a) Sí, unirlas como dice la sugerencia y dejar las demás** | Aplicar las 13 equivalencias sugeridas (fibra, resina/catalizador, flakes, lubricante, sensores/solenoides, sellos, radiador, filtro cuerpo válvulas, junta de cárter, cárter) y conservar las 16 categorías restantes sin equivalente claro. |
| D26 | 43 | ¿El pedimento de importación lleva exactamente 15 dígitos al capturarlo? | **a) Sí, exactamente 15 dígitos en importaciones** | Validar exactamente 15 dígitos numéricos desde la captura en pedimentos de importación (sin letras ni `E+`). Los folios de proveedores nacionales no cambian. |
| D27 | 46 | ¿Qué rol lleva cada usuario de Omova HUB? | **b) La lista está en el comentario, pero esperen nuestro aviso para encenderlos** | **Administrador:** GOD, Luis Erick, MASTER, Omar Montoya · **BIZOP:** Iris · **Finanzas:** Perla Morales (y auxiliar de contabilidad si usa HUB) · **Planeación de Materiales:** Armando Lara · **Coordinador de Operaciones:** Arturo Chaires (solamente) · **Almacén Surtido:** Braulio Loy · **Almacén Ventas:** Marco González · **Gestión de Plataformas:** Daniel. Asignar roles primero y esperar aviso para encenderlos. |
| D28 | 46 | Lo que se asignó por lógica al Coordinador de Operaciones, ¿es correcto? | **a) Sí, así está bien** | Se confirman órdenes, recepción, ingresos, traslados, excepciones y cancelación/eliminación de ventas canceladas para Coordinador de Operaciones (Arturo Chaires), respetando la restricción de D33 para órdenes ya autorizadas. |
| D29 | 52 | ¿Quién puede editar la lista de Categorías de Listados base? | **a) Planeación, BIZOP y Administrador** | Planeación de Materiales gestiona Números de parte y requiere mantener sus categorías junto con BIZOP y Administrador. |
| D30 | C3-15 | ¿BIZOP también puede validar un cambio de costo en el inventario? | **b) Sí, también BIZOP** | BIZOP también puede validar cambios de costo PEPS en inventario (junto con Planeación, Coordinador de Operaciones y Administrador), siempre validando alguien distinto a quien hizo el ajuste. |
| D31 | C3-08 | Las órdenes que ya existen, ¿deben aparecer como deuda al encender Finanzas? | **a) No: empezar en cero, solo cuentan las órdenes nuevas** | Arrancar Cuentas por pagar en cero solo con órdenes nuevas a partir del encendido de Finanzas, para no inflar deuda con órdenes anteriores ya pagadas. |
| D32 | C3-10 | Al ingresar material comprado en otra moneda, ¿qué tipo de cambio se usa para su costo en pesos? | **a) El del pedimento** | Usar el tipo de cambio del pedimento como criterio estándar para costo PEPS en pesos (manteniendo el campo editable en cada entrada para compras en moneda extranjera sin pedimento). |
| D33 | C3-06 | Si una orden ya está Autorizada y se quiere ampliar, ¿cómo debe ser? | **a) Así está bien** | Solo la amplía alguien con permiso para autorizar órdenes y distinto a quien la solicitó; así se respeta la regla de no retroceder estatus y el control financiero. |
| D34 | C3-08 | Si se cierra una orden con faltante y ya se había pagado de más, ¿qué se hace con la diferencia? | **a) Mostrarlo como saldo a favor del proveedor** | Mantener el pago registrado, dejar el saldo de la orden en cero y mostrar la diferencia pagada de más como saldo a favor del proveedor para aplicarlo después o registrar devolución. |
| D35 | C3-06 | ¿Hay un monto desde el que solo BIZOP o el Administrador puedan autorizar una orden? | **a) No, sin tope** | Sin tope por ahora; Finanzas puede autorizar cualquier monto siempre que no haya solicitado la misma orden. El parámetro queda configurable si Dirección define un umbral después. |

---

# Faltantes al 31 de diciembre de 2026

Las tres capas ya están programadas y publicadas en Omova HUB. Roles y Finanzas siguen apagados.

| # | Falta | Quién | Dónde |
|---|---|---|---|
| 1 | Confirmar el ajuste a la baja de `OMV2` (80, almacén AZ, duplicada con `OMUV2`). La solicitud ya está registrada. | Un administrador distinto a quien la solicitó | HUB · Existencias |
| 2 | Crear el usuario de Omar Montoya y ponerle el rol de Administrador (`god`). | Un administrador | HUB · Usuarios |
| 3 | Decidir qué rol lleva Ivan y asignarlo. Hoy entra igual que siempre, pero sin rol perdería el acceso al HUB cuando se enciendan. | Arturo decide, un administrador lo asigna | HUB · Usuarios |
| 4 | Encender los roles. | Arturo avisa, Luis los enciende | Servidor |
| 5 | Probar la subida de archivos de más de 4 MB de Finanzas. | Luis | Servidor |
| 6 | Encender Finanzas. | Arturo y Perla avisan, Luis la enciende | Servidor |

# Cambio 47 · Ajuste a la baja de existencias por diferencia (29 de diciembre de 2026)

Reglas confirmadas por Arturo el **29 de diciembre de 2026**:

1. **Solo hacia abajo:** el ajuste de existencias únicamente descuenta faltantes por diferencia (conteo físico, pieza dañada o merma). **No existe ajuste hacia arriba**; cualquier entrada de inventario hacia arriba se realiza por orden de compra y release.
2. **Confirmación de Coordinación (BIZOP):** la solicitud queda en estado *Ajuste por confirmar* sin alterar existencias hasta que otra persona con perfil **Coordinación (BIZOP)** (o Superadministrador, validando que sea distinta a quien solicitó) la confirme o rechace.
3. **Trazabilidad en Kardex:** al confirmarse descuenta por **PEPS** (o de la entrada seleccionada) en el almacén indicado (`AZ`, `FULL` o `DEV`) y registra movimiento tipo `AJUSTE` (−) en *Movimientos* con motivo, quién solicitó y quién confirmó.


---

# Cambio 46 · Nuevo reparto de roles (29 de diciembre de 2026)

Definido por Arturo. Sustituye a los 9 perfiles anteriores; donde D16, D17, D21, D22 y el cambio 47 dicen *Coordinación* léase **BIZOP**, donde dicen *Superadministrador* léase **Administrador** y donde dicen *Operaciones* léase **Coordinador de Operaciones**. Los permisos vigentes son los de la Matriz de permisos.

| Rol | Qué hace |
|---|---|
| **Administrador** | Todo: HUB, Afinazone, Omova Carbon Fiber y demás recursos. Único que administra usuarios y permisos. |
| **BIZOP** | Todo el HUB. Valida ajustes de existencia, ajustes de release y salidas de almacén. Audita permisos. |
| **Finanzas** | Entidades fiscales, proveedores, costos, pedimentos, órdenes de pago y consulta. Sin carga inicial ni recetas. |
| **Planeación de Materiales** | Solo Números de parte (alta, carga por Excel, edición y baja), sin ver recetas. |
| **Coordinador de Operaciones** | Órdenes, releases, recepción, ingresos, carga inicial, existencias, traslados y toda la parte de ventas. Solicita ajustes y valida salidas. |
| **Almacén Surtido** | Solo Panel de surtido. |
| **Almacén Ventas** | Solo Cargar ventas (incluye mandar a surtir) y Ver ventas en consulta. |
| **Gestión de Plataformas** | Sube y mantiene recetas; consulta números de parte. |

- **Asignado por lógica (Arturo no lo indicó):** crear y ampliar órdenes de compra, recepción, ingresos, traslados y excepciones quedan en Coordinador de Operaciones; cancelar o eliminar ventas también, separado de *Enviar ventas a surtir*.
- **Quien solicita no confirma:** el Coordinador de Operaciones solicita el ajuste de existencia o de release y lo confirma BIZOP (o Administrador).
- **Roles retirados:** Coordinación, Almacén Recepción, Recetario y Consulta.
- **Sin capas** se sigue mostrando la matriz de 9 perfiles, tal como está en línea.

## Capa 3 · Finanzas y Compras — Feedback confirmado por Perla (`C3-15`, 30-dic-2026)

1. **Requisitos por etapa y descarga para firma física:**
   - **Para pasar a `Autorizada`:** la firma se hace en **físico**; el HUB debe permitir **descargar la orden para imprimirla**, y **`Orden firmada`** es únicamente el estatus previo a autorizar (no requiere firma digital ni PDF firmado obligatorio).
   - **Para pasar a `Recibida` en ODC (inventario):** se exige **Factura PDF/XML** o documento de recepción (`Evidencia de recepción` / `Remisión / acuse`) que valide qué llegó y cuánto, además de releases completos.
   - **Para pasar a `Recibida` en ODP (gastos):** se exige **Factura PDF/XML** (o documento de respaldo) **y Comprobante de pago** registrado.
   - **Pagos en CXP:** el **Comprobante de pago** es obligatorio al registrar cualquier pago o anticipo.
2. **Sin retrocesos ni rechazos de estatus:** una orden nunca puede regresar a una etapa anterior. Si por cualquier motivo no se cumple y **no** tiene pagos ni releases activos, se marca **`Cancelada`** (estatus final) y se genera una **nueva orden**; si ya tuvo pagos o entregas parciales, se usa **Cerrar con faltante**.
3. **Edición antes de autorizar y validación real contra factura:** se pueden editar costos antes de autorizar, pero la validación definitiva de **qué se recibió realmente y cuánto costó** se registra al llegar la factura / en la etapa de **Recibida** mediante `✎ Ajustar real` (*Planeado vs. real*).
4. **Actualización de costo en inventario (PEPS) sujeta a validación:** cuando se ajusta el costo real en una orden de inventario, Cuentas por pagar se actualiza de inmediato y el cambio de costo en **inventario (releases pendientes y entradas PEPS)** queda **pendiente de validación** por **Coordinador de Operaciones** o **Planeación de Materiales** (o Administrador), quienes pueden aprobarlo (actualizando `ENT` y releases pendientes **sin** recalcular ventas históricas ya cerradas) o rechazarlo (dejándolo solo en CXP).


