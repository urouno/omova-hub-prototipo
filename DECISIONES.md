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

# Cambios solicitados 16 y 17 — implicaciones y dudas

Registro del desarrollador · 16 de diciembre de 2026 · **programados, aún no publicados**

## Cambio 16 · Imprimir comandas en el orden de la lista

- La impresión masiva imprime **las mismas ventas que muestra la lista con los filtros puestos** (Ver, canal, tipo de producto), en el mismo orden.
- Cada comanda del lote lleva **"COMANDA N DE TOTAL · VENTA #…"** (ticket térmico y etiqueta 4×2). La impresión de una sola comanda no lleva consecutivo.
- Si una comanda falla, el lote se detiene y avisa en qué comanda y venta se quedó.

**Duda para confirmar:** hoy la impresión masiva también incluye ventas cuya comanda ya se imprimió (para reimprimir), y así se dejó; para imprimir solo las nuevas se usa el filtro *Sin imprimir*. El prototipo, en cambio, salta las ya impresas. ¿Prefieren que se salten siempre?

## Cambio 17 · Ventas Full directo a Ver ventas

- **Una venta Full se descuenta solo del almacén FULL, nunca de AZ.** Esta regla existe desde el 9 de noviembre (antes la salida tomaba de AZ porque era el único almacén con piezas) y ya fue confirmada como correcta.
- **Sin existencia en FULL** una venta Full se puede autorizar, pero no se le puede dar salida de almacén; primero hay que pasar las piezas de AZ a FULL en *Inventario → Traslados*. Con este cambio todas las ventas Full llegan a *Ver ventas*, así que este aviso se verá más seguido.

**Dudas para confirmar:**

1. Como Mercado Libre surte la venta y nadie la escanea, al darle salida se descuentan de FULL **las piezas de la receta de esa venta** (incluida la receta editada en la venta, cambio 2). ¿Es correcto?
2. Las ventas Full que ya estén en el *Panel de surtido* al publicar el cambio **se quedan ahí** y se surten como siempre; el cambio aplica a lo que se mande a surtir desde entonces. ¿Está bien, o prefieren moverlas a *Ver ventas*?
