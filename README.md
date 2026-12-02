# BioRed · Next.js + Tailwind CSS (rem)

Interfaz BioRed con autenticación y gobernanza persistidas en MySQL.

## Puesta en marcha

Requisitos: Node.js 20.9 o posterior y MySQL 8.0.16 o posterior.

1. Crea una base de datos vacía y un usuario MySQL para la aplicación.
2. Copia `.env.example` a `.env.local` y completa las credenciales de conexión.
3. Instala las dependencias con `npm install`.
4. Ejecuta `npm run migrate` desde una terminal interactiva. El comando usa `.env.local`, muestra
   la base de destino y requiere confirmar su nombre y escribir `BORRAR <nombre-base>` antes de
   ejecutar cualquier SQL. Reconstruye las tablas con [schema.sql](./database/schema.sql) y luego
   instala la vista y el evento de [views-events.sql](./database/views-events.sql).
   **Es destructivo:** elimina los datos de las tablas BioRed administradas por el esquema y
   reinicia el esquema. Haz un respaldo si hay información que quieras conservar. No ejecutes el
   [script base remoto antiguo](https://github.com/AngelPrz8a/BioRed_BD/blob/0d6e2cddf78d5ff702cf7f638fd51349d4b8c59f/crear_bd_v2.sql),
   porque también elimina y recrea la base completa.
5. Crea el primer administrador desde una terminal interactiva:

   ```bash
   npm run bootstrap:admin
   npm run dev
   ```

El bootstrap pide el nombre, correo y contraseña sin mostrarla. Solo crea la primera cuenta
administradora si no hay ya un administrador activo. No carga cuentas de demostración.
El usuario MySQL necesita permisos para crear, alterar y eliminar tablas, además de gestionar
vistas y eventos. Para que la tarea de caducidad se ejecute automáticamente, `event_scheduler` debe
estar habilitado en el servidor MySQL (por ejemplo, con `SET GLOBAL event_scheduler = ON;`, usando
una cuenta con privilegios para modificar variables globales).

Las variables requeridas son `MYSQL_HOST`, `MYSQL_USER`, `MYSQL_PASSWORD` y `MYSQL_DATABASE`.
`MYSQL_PORT` (3306), `MYSQL_CONNECTION_LIMIT` (10) y `MYSQL_SSL` (`false`) son opcionales.
El proceso de bootstrap carga `.env.local`; Next.js carga ese mismo archivo para la aplicación.
Al actualizar una instalación existente que aún no tiene estaciones, ejecuta una sola vez
`npm run migrate:stations`. Es una migración aditiva: crea la tabla de estaciones y conserva los
datos actuales. Para recibir lecturas de sensores, ejecuta también `npm run migrate:telemetry`;
añade el hash de credenciales de dispositivo y las tablas de telemetría sin eliminar datos.
Para que cada usuario conserve una sola configuración por sensor, ejecuta `npm run migrate:visualizations`;
conserva la configuración más reciente de cada usuario y sensor y elimina las anteriores duplicadas.

Los archivos de datos locales preexistentes en `.biored` se conservan, pero la aplicación ya no
los lee ni escribe. La fuente de datos es MySQL. El backend guarda la telemetría que recibe; las
lecturas públicas y los módulos autorizados consultan telemetría de los últimos 30 días. Cada
detalle de módulo muestra simultáneamente los gráficos de sus métricas; `Mis visualizaciones`
guarda el tipo y el rango por usuario y sensor, y el filtro de variable determina qué métricas se
ven. Las lecturas no tienen aún una política automática de eliminación.

## Rutas principales

| Rol | Ruta base |
| --- | --- |
| Explorar público | `/` |
| Usuario autenticado | `/espacio` |
| Coordinador de grupo | `/coordinador` |
| Administrador global | `/admin` |

Las áreas privadas validan la cookie y los permisos en el servidor; escribir otra ruta no cambia
el rol. Los usuarios nuevos reciben el rol global `usuario`. El rol global `coordinador` se
concede al aprobar una solicitud de cambio de rol, sin requerir una membresía previa. Los roles de
coordinación dentro de cada grupo siguen registrados en `grupo_usuarios`.

Desde **Mi espacio → Mis módulos → Registrar estación ESP32** se registra la estación con su MAC,
nombre, ubicación y sensores instalados. `POST /api/stations` valida que la MAC no esté registrada
y guarda la estación, su módulo asociado y los sensores en una transacción. La respuesta muestra una
clave API generada aleatoriamente una sola vez; se guarda solo su hash. En **Mis módulos** se puede
renovar la clave si se pierde o se compromete. Configura el firmware para enviar la MAC en
`device_uid` y la clave en el encabezado `x-api-key`. El registro web no configura la red Wi-Fi ni
instala firmware en el ESP32. En producción, comunica con la API mediante HTTPS.

En **Mis módulos**, cada propietario puede administrar sus módulos, estaciones y sensores. Desde
la administración de un módulo puede asociarlo explícitamente a un grupo donde tenga membresía
activa; al seleccionarlo, la visibilidad privada cambia a **Grupo** para que sus miembros puedan
consultarlo, aunque el propietario puede elegir otra visibilidad. Los coordinadores pueden
administrar módulos de grupos que coordinan y la administración global puede operar sobre
cualquier módulo. Los cambios se guardan en auditoría. Antes de borrar, la API comprueba las
lecturas históricas: si existen,
responde con conflicto y conserva el dispositivo y sus datos. El tipo de un sensor con lecturas no
se puede cambiar, aunque sí su alias.

El firmware puede enviar lecturas con `POST /api/v1/readings/ingest` o el alias
`POST /api/v1/lecturas`, con `Content-Type: application/json`. La API valida el contrato de
sensores, verifica que los modelos estén registrados en la estación y guarda cada lectura y sus
detalles en una transacción. La respuesta exitosa tiene `{ "data": { "reading_id", "station_id",
"received_at", "saved", "discarded_estimates" } }`. La estación debe tener seleccionados los
sensores que reporta; el MQ-135 durante el calentamiento no genera una fila de gas.

`POST /api/auth/register`, `POST /api/auth/login` y `POST /api/auth/logout` gestionan el acceso.
Las rutas de gobernanza requieren administrador y registran los cambios en `auditorias`.

Las solicitudes de ingreso se crean con `POST /api/groups/join`. El coordinador activo del grupo
puede aprobarlas o rechazarlas mediante
`PATCH /api/groups/{id}/requests/{requestId}`; la aprobación crea o reactiva la membresía. Las
solicitudes pendientes se muestran al solicitante y no se pueden duplicar para el mismo grupo.

El menú lateral centraliza el acceso a **Solicitudes**: cada persona consulta sus trámites y envía
solicitudes de cambio de rol o acceso a módulos desde **Mis solicitudes**. Los ingresos a grupos se
solicitan desde la ficha del grupo; coordinadores y administración tienen secciones propias para
revisar las solicitudes recibidas. Todos los trámites, incluido `cambio_rol_global` para solicitar
el rol de coordinador, se guardan en la tabla existente `solicitudes` y aparecen en el mismo
historial con su estado y respuesta. Administración los resuelve mediante
`PATCH /api/admin/requests/{id}`. Una vez coordinador, el
usuario puede crear grupos con `POST /api/groups` sin suscripción o membresía previa; se crea su
membresía coordinadora para ese grupo. Al cambiar su rol global a `usuario`, administración retira
también sus roles de coordinador dentro de grupos y conserva sus membresías como miembro.

El administrador gestiona etiquetas en `GET`/`POST /api/admin/labels`; consulta una etiqueta con
`GET /api/admin/labels/{id}`, cambia su nombre o estado con `PATCH /api/admin/labels/{id}` y la
elimina con `DELETE /api/admin/labels/{id}`. Solo se permite eliminar etiquetas sin asignaciones;
retira primero las asignaciones existentes para conservar su historial. Puede asignarlas con
`POST /api/admin/users/{id}/labels` y retirarlas con
`DELETE /api/admin/users/{id}/labels/{labelId}`. Las asignaciones se registran en auditoría; cada
persona ve en su perfil solo las etiquetas activas que tiene asignadas.

## Estructura

```text
src/
  app/                         rutas públicas y áreas por rol
  app/api/stations/            registro autenticado de estaciones ESP32
  app/api/v1/                  ingesta autenticada de lecturas ESP32
  components/telemetry/        gráficas e historial de mediciones
  components/layout/           header, sidebar, navegación y footer
  components/modules/          formularios de estación y sensores
  lib/navigation.ts            menús, textos y usuario de cada rol
  lib/server/auth-store.ts     autenticación y gobernanza MySQL
  lib/server/reading-ingestion.ts validación y transacciones de ingesta
  lib/server/telemetry-store.ts consultas de telemetría con límites de acceso
  lib/server/mysql.ts          pool, consultas y transacciones MySQL
database/schema.sql            esquema base (reinicio explícito)
database/migrations/           cambios aditivos para instalaciones existentes
database/views-events.sql      vistas y eventos programados
```

## Convención de unidades

Todo en rem (1rem = 16px). La escala de Tailwind ya es rem (`--spacing: 0.25rem`),
así que `px del diseño ÷ 4` = número de la utilidad: 230px → `w-57.5`, 41px → `size-10.25`.
Los tamaños de texto del diseño que no existen en Tailwind son tokens en `globals.css`:
`text-micro` (10px), `text-caption` (11px), `text-label` (13px), `text-brand` (25px).
Solo quedan en px los bordes de 1px.
