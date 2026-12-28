# MCM INVENTORY

[Abre el inventario privado](https://mcm-inventory.sarangoyeraydavid.chatgpt.site)

Aplicación en español para guardar artículos con fotos y consultarlos desde el móvil, la tableta o el ordenador. La rama de desarrollo independiente es `feature/inventario`.

## Primer uso

1. Abre el enlace con la cuenta de ChatGPT propietaria de la web. Entras directamente al inventario, sin otro registro. Usa ese mismo enlace y cuenta en tus demás dispositivos.
2. Pulsa **Nueva sección**. Escoge un nombre, un color y un icono. Dentro de esa sección, pulsa **Añadir artículo** y después **Subir fotos**. Toca una foto para elegir la portada y guarda el artículo.
3. Toca una tarjeta para ampliar la imagen, recorrer las fotos y editar datos. Puedes buscar por nombre, notas, ubicación o sección. En **Ajustes** puedes actualizar los datos o exportar el listado a CSV.

Los artículos de ejemplo desaparecen en cuanto guardas una sección o artículo. Puedes ocultarlos también desde Ajustes. Las fotos reales y tus registros quedan en Supabase.

## Desarrollo

Usa Node.js 22.14 o posterior y npm. Tras descargar la rama, ejecuta los siguientes comandos desde la carpeta del proyecto.

```sh
npm ci
npm test
npm run dev
```

La vista de desarrollo funciona en memoria para no modificar datos reales. Ejecuta `npm run build` para generar el cliente y el Worker que sirve la aplicación en `dist/server/index.js`. El sitio y la rama de GitHub se publican por separado. Un alojamiento exclusivamente estático no proporciona la identidad necesaria para el inventario privado.

## Supabase

El [proyecto MCM INVENTORY](https://supabase.com/dashboard/project/dhiwjqthtikaafadsead) ya dispone de las tablas, permisos y almacenamiento. La migración en `supabase/migrations/` se ha aplicado una vez. Solo hace falta ejecutarla al preparar otro proyecto vacío.

- El navegador usa una URL y una clave **publicable** en `src/project.ts`. Para otra instalación configura las dos variables de `.env.example` en `.env.local`. Nunca incluyas claves privadas, de servicio o de administración en el cliente.
- El servidor de ChatGPT Sites autentica al visitante y aporta su identificador verificado. El Worker solo acepta una petición de sesión desde la propia web y usa el secreto de servidor `MCM_API_TOKEN`. No publiques este Worker en un entorno que acepte cabeceras de identidad sin verificarlas.
- La función de Supabase `mcm-session`, cuyo código está en `session-edge.ts`, valida la credencial del servidor y proporciona una sesión de usuario con permisos ordinarios. Se vincula una identidad técnica privada por visitante sin usar su correo real ni enviar correos. La clave de administración de Supabase solo se utiliza dentro de esa función para crear la identidad técnica. La aplicación accede a las tablas y fotos con las políticas de cada usuario.
- Al trasladar esta instalación debes configurar una credencial aleatoria de servidor de 32 bytes codificada en hexadecimal. Su resumen SHA-256 debe coincidir con el configurado en la función de Supabase. Conserva el secreto y la identidad del sitio para mantener el vínculo con los datos existentes.
- Supabase Auth identifica al propietario de cada fila. Las políticas de acceso restringen tanto las tablas como la carpeta del usuario en el bucket privado `inventory-photos`. Cada edición comprueba la revisión guardada para evitar que dos dispositivos sobrescriban cambios.
- El navegador convierte cada foto a JPEG de hasta 1920 píxeles por lado y 5 MiB. Admite hasta ocho por artículo. HEIC requiere un navegador compatible. Conserva los originales si necesitas sus metadatos o su resolución original.
- El listado se actualiza al volver a la ventana y cada 30 segundos con la página activa. Es necesaria una conexión para guardar. Una sección con artículos solo se elimina una vez que los hayas movido o borrado.
- Las pruebas locales ejecutan la migración en PostgreSQL con PGlite y simulan los esquemas gestionados de Supabase. También prueban los filtros, los límites de fotos y las ediciones simultáneas.

La tipografía DM Sans se incluye con su licencia en `public/fonts/LICENSE`. Las fotos ilustrativas son ejemplos generados para esta aplicación.
