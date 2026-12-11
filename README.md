# Omova HUB — Prototipo Visual 1:1

Réplica visual y funcional 1:1 de **Omova HUB** (`omova-comercializadora.com`), con las mismas validaciones reales de inventario y un switch en la barra superior para comparar el comportamiento actual en línea contra los cambios solicitados al desarrollador.

## Switch global: `Cambios solicitados`
En la barra superior derecha puedes encender o apagar **Cambios solicitados** (y consultar el detalle en **ⓘ Ver (5)**):
1. **Ver y editar la receta en Carga de ventas diarias:** con el switch apagado (modo actual en línea), la columna `RECETA` muestra únicamente el ID (`KFT-0001`). Con el switch encendido, muestra sus piezas y permite abrir **✎ Editar receta** tanto al capturar como en la tabla.
2. **Modificar solo la venta sin tocar la base del HUB:** las piezas y cantidades editadas aplican únicamente a esa venta (y viajan a *Panel de surtido* y *Ver ventas*); la receta original en *Omova Hub* permanece intacta.
3. **Regresar ventas canceladas o sin stock a Carga de ventas diarias:** cualquier venta reportada como *Sin stock físico* o *Cancelada* en *Panel de surtido* o *Ver ventas* regresa a *Carga de ventas diarias* con el botón **↺ Habilitar / Estatus** para reactivarla y volverla a mandar a surtir.
4. **Reutilizar `# VENTA` si la anterior está cancelada:** con el switch encendido, se permite cargar de nuevo un `# VENTA` si su registro previo está `CANCELADA` (sigue bloqueado si existe una venta activa con ese número o si el switch está apagado).
5. **Selector inteligente para 800+ números de parte:** en *Órdenes (Nueva/Ampliar)*, *Ingresos (Carga histórica)*, *Traslados* y *Editar receta*, reemplaza los desplegables largos por un filtro opcional de **Categoría** + **buscador instantáneo** por clave, OEM o descripción mostrando existencias disponibles.

## Decisiones de implementación
Las decisiones que tomó el desarrollador al programar los cambios 1 a 15 están en [DECISIONES.md](DECISIONES.md).

## Validaciones reales implementadas en Inventario
- **Bloqueo por integridad referencial:** al intentar eliminar una entidad fiscal, proveedor, almacén, número de importación, número de parte, orden o release que tenga registros dependientes, se bloquea con el mismo mensaje de alerta que en producción.
- **Filtrado de inactivos:** los registros inactivados en *Listados base* dejan de aparecer en los selectores operativos de *Órdenes*, *Recepción*, *Ingresos*, *Existencias*, *Traslados* y *Cargar ventas*.
