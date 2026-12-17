# Deploy de los cambios 16 a 27 — contexto para hacerlo desde local

## Estado (17 dic 2026, ~17:45 UTC)

- **Producción NO cambió.** Sigue el deploy `7756512` (commit `883ed2a`, "Print comandas in panel order").
- El intento `7782522` ("Client changes 16-27", commit `0792e3f`) quedó **failed** en Vapor: AWS no aceptó el código y las migraciones **no** corrieron.
- El 302 en `https://omova-comercializadora.com/` es normal: manda al visitante sin sesión a `/login`, y `/login` responde 200 (así estaba también antes).
- `master` de `OrxataMX/afinazone-mayoreo` ya está en `0792e3f` (12 commits: cambios 16 a 27 + pruebas).

## Por qué falló

El paquete pesó **292 MB** y Lambda permite **262 MB** (código + layers).

1. **El SDK de AWS completo (217 MB).** El recorte de servicios no usados está en el commit `e6e27ab9`, en la rama `feat/fichas-tecnicas-qr`, que **nunca se pasó a master**. Los deploys anteriores entraron porque la máquina que los hizo ya tenía `vendor/aws` recortado.
2. En la nube, GitHub solo me dejaba instalar paquetes clonándolos con git, y así traen pruebas y documentación que la descarga normal no incluye. **En tu máquina esto no pasa.**

## Cómo hacerlo desde local

En `afinazone-mayoreo`, en `master` actualizado (`0792e3f`):

```bash
git checkout master && git pull
```

Recortar el SDK de AWS. Opción A: traer el recorte a master (recomendado, así ya no vuelve a pasar). Agregar a `composer.json`:

```json
"scripts": {
    "pre-autoload-dump": [
        "Aws\\Script\\Composer\\Composer::removeUnusedServices"
    ],
    ...
},
"extra": {
    "laravel": { "dont-discover": [] },
    "aws/aws-sdk-php": ["S3", "Sqs", "DynamoDb", "Ses", "SesV2", "Lambda", "Ssm", "Sts", "SSO", "SSOOIDC", "Kms"]
}
```

(Opción B: si tu `vendor/aws` local ya está recortado de los deploys anteriores, basta con no borrarlo.)

Instalar sin dependencias de desarrollo y verificar el tamaño de `vendor/aws` (debe quedar en ~29 MB):

```bash
composer install --no-dev
```

```bash
du -sh vendor/aws
```

Respaldar la base antes. Hora de referencia para restaurar a un punto en el tiempo: **2026-12-17T17:15:44Z** (o la hora en que hagas tu deploy). Luego:

```bash
vapor deploy production --commit=0792e3f --message="Client changes 16-27"
```

Si algo sale mal con el código:

```bash
vapor rollback production
```

`rollback` regresa el código, **no** la base de datos.

## Qué hace el deploy además del código

- `php artisan migrate --force` corre 1 migración nueva: `2026_12_17_100000_move_pending_full_sales_to_review`. **Pasa las ventas Full que estén en el Panel de surtido a Ver ventas como "Por revisar" y borra sus escaneos parciales** (respuesta D3 del cliente). No tiene vuelta atrás automática.
- `php artisan permissions:generate-inventory` (igual que siempre).

## Qué probar justo después

1. Entrar al HUB y abrir Ver ventas, Panel de surtido, Movimientos, Órdenes, Ingresos, Traslados.
2. **Imprimir un lote corto de comandas** con "Imprimir comandas pendientes" (cambio 16): orden igual al panel y "COMANDA N DE TOTAL".
3. Cargar una venta Full y mandarla a surtir: debe ir a Ver ventas, no al Panel (cambio 17).
4. Consola del navegador sin los errores de `sanctum-tokens` / `nova-media-field` (cambio 27).

## Pruebas automáticas

Las 20 pruebas pasan con MariaDB, pero necesitan PHPUnit 9 (el repo pide 10, que no funciona con Laravel 9; se decidió dejarlo así). Para correrlas en local sin subir el cambio:

```bash
composer require --dev "phpunit/phpunit:^9.5" -W --no-scripts && php vendor/bin/phpunit
```

```bash
git checkout composer.json composer.lock
```

## Pendientes fuera de este deploy

- Cambio 29 (Fibra y Resina OCF): espera respuestas D8–D12 del cliente en el prototipo.
