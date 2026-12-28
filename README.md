# MCM INVENTORY

[Ver la web en GitHub Pages](https://yeray0110.github.io/mcm-inventory/)

El inventario funciona desde el móvil, la tableta o el ordenador. La aplicación se publica desde la carpeta `docs/` de la rama `feature/inventario`. Supabase guarda los artículos y las fotos.

## Uso

La dirección pública abre una demostración con fotografías de ejemplo. Los cambios de la demostración se pierden al recargar. El inventario real se abre con su enlace privado, sin formularios de registro.

1. Guarda el enlace privado completo en tus favoritos. Para usar otro dispositivo, abre **Ajustes** y pulsa **Copiar enlace privado**. Quien tenga ese enlace puede consultar, modificar y eliminar artículos y fotos. No lo publiques en el repositorio.
2. Elige **Nueva sección** y selecciona un nombre, un icono y un color. Al guardar tu primera sección o artículo desaparecen los ejemplos.
3. Dentro de una sección, pulsa **Añadir artículo** y después **Subir fotos**. Elige la portada, escribe la cantidad y guarda el artículo.
4. Usa **Ajustes** para actualizar los datos o exportarlos en CSV. El listado se actualiza al volver a la ventana y cada 30 segundos con la web abierta. Para guardar cambios necesitas conexión.

Admite hasta ocho fotos por artículo. El navegador convierte cada foto a JPEG de hasta 1920 píxeles por lado y 5 MiB. HEIC requiere un navegador compatible. Conserva los originales si quieres mantener sus metadatos o resolución.

## Desarrollo

Requiere Node.js 22.14 o posterior y npm.

```sh
npm ci
npm test
npm run dev
npm run build
```

La compilación genera los archivos estáticos en `docs/`. Incluye el resultado junto al código fuente cuando subas cambios a esta rama. GitHub Pages usa **Deploy from a branch**, **feature/inventario** y **/docs**.

## Configuración de Supabase

El proyecto usa las tablas y las políticas de `supabase/migrations/` y el bucket privado `inventory-photos`. La migración se ejecuta una sola vez al instalar un nuevo proyecto. Las políticas de acceso aíslan las filas y fotos por propietario. Cada edición comprueba la revisión para evitar sobrescribir cambios de otro dispositivo.

El navegador usa solo la URL y una clave publicable. Para otra instalación configura las variables de `.env.example` localmente y ajusta el origen permitido de la función `mcm-session`. Mantén las credenciales de administración exclusivamente en el servidor.

La parte privada del enlace va después de `#mcm=` y contiene 32 bytes aleatorios en base64url sin relleno. El navegador la envía exclusivamente a la función de Supabase por HTTPS. El código de `session-edge.ts` incluye solo el resumen SHA-256 del valor de acceso. La función comprueba el enlace antes de iniciar la sesión interna. Los permisos de esa sesión son los de un usuario normal. La app mantiene la sesión en memoria.

Para cambiar el enlace, genera otro valor privado aleatorio, actualiza únicamente su resumen en la función y vuelve a desplegarla. Las sesiones ya emitidas se deben revocar por separado en Supabase si se ha perdido el enlace. Antes de rotar las claves del proyecto, prepara la migración de la identidad interna, que se deriva de la clave del servidor.

Las pruebas ejecutan la migración en PostgreSQL mediante PGlite y simulan los esquemas gestionados de Supabase. También comprueban la apertura de enlaces, los filtros, los límites de fotos y las ediciones simultáneas.

La fuente DM Sans se incluye con su licencia en `public/fonts/LICENSE`. Las fotografías de ejemplo son ilustraciones generadas para esta web.
