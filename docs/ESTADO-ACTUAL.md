# Estado actual y por dónde retomar -- Nexit Front

> Ultima actualizacion: 2026-12-15 (auditoria); antes 2026-10-23, sesion de revision con Claude (estructura, bugs de
> autenticacion, bugs silenciosos). Este archivo es el "donde quedamos": cuando se cumpla un
> pendiente, se borra de aqui. Para como encaja el front con el resto del sistema, ver
> `CONTEXTO-PROYECTO.md`.

## Errores visibles corregidos (2026-12-22, noche)

- Inicio se salia de la pantalla en el celular con nombres de proyecto largos (cifras con `minmax(0, 1fr)`). La prueba de
  pantallas ya incluye Inicio y nombres largos.
- Modo oscuro: las etiquetas de estado, rol y pais usan `--tono-*` (globals.css) y se oscurecen; en Configuracion se leen el
  icono y el conteo activos.
- Formulario de proveedor: ya no pone 3 estrellas por defecto, y quitarlas manda `null` (antes 0, que el back rechaza).
- Project Managers: la cifra cuenta a los que salen en la lista. "Facturado sin pago" dice cuantos son si no tienen valor.
  Un 0 ya no va en color de alerta.
- Pie de las tarjetas alineado; titulos de formularios en una linea y pestanas deslizables en el celular.
- "Evento en 7 dias" (back) ya cuenta los eventos de hoy, segun el dia de Colombia.
- Un borrador vacio de antes ya no devuelve las 3 estrellas; si el perfil tarda en cargar sale "Cargando Nexit…" y no una pantalla en blanco.
- Pendiente en Railway: parece que `RateLimiting__PermitLimit` sigue en 100 (el servidor frena cerca de 100/min); ponerla en 300.
- Verificado: Vitest 211/211, Playwright 133/133, `tsc` y `eslint` limpios.

## Estrellas de proveedores por proyecto (2026-12-22)

- Detalle del proyecto > Proveedores asignados: el Project Manager del proyecto o un admin califica con estrellas; el resto
  solo las ve. En Proveedores se muestra el promedio y en cuantos proyectos (`src/lib/puntuacion.ts`). Las estrellas a mano
  solo se editan mientras el proveedor no tenga calificaciones en proyectos.
- El back nuevo ya esta publicado (su script SQL 37 ya se corrio en produccion el 2026-12-22).

## Auditoria de la pagina oficial (2026-12-22)

- Recorrido de solo lectura con la sesion de Alicia en produccion: las 7 secciones, fichas, buscador, tablero, formularios, Configuracion.
- Al recargar varias veces en un minuto se pasaba el limite de solicitudes: cifras en 0 y tablero sin columnas. Ahora el limite del back es
  300/min, las lecturas frenadas se repiten solas (`api-client.ts`), las cifras dicen "—" si no cargan y el tablero deja reintentar.
- El buscador de Clientes y Proveedores ignora tildes y tambien busca por pais, y en Proveedores por ubicacion y categoria (`src/lib/buscar.ts`).
- Inicio > Todo el equipo muestra unos 970 pendientes: casi todos son proyectos importados sin Project Manager ni proveedor. Decide Alicia.

## Recorrido como usuario real (2026-12-22)

- App y back reales sobre una copia aislada: invitacion completa, crear/calificar/borrar cliente, proveedor y proyecto, cada seccion en
  computador y celular.
- Formularios de cliente, proveedor y proyecto: si no se pudo guardar, el motivo queda fijo junto al boton (antes solo salia el aviso
  flotante) y no se pierde el borrador; un doble clic ya no manda dos registros (`src/hooks/use-guardado.ts`).
- La lupa ya no tapa el texto en "Buscar proveedor" y se limpiaron textos con "--".
- Verificado: Vitest 208/208, Playwright 126/126, `tsc` y `eslint` limpios. Falta probar correos y almacenamiento reales tras publicar.

## Invitaciones y comentarios de Juliana (2026-12-22)

- El boton del correo de invitacion no dejaba entrar: Supabase vuelve con la sesion en `#access_token` y `@supabase/ssr` (PKCE) la
  rechaza. Ahora se lee en `src/lib/enlace-invitacion.ts` y lleva a `/registro`; si el enlace vencio, el login explica como entrar con codigo.
- Volver a invitar a quien ya habia abierto una invitacion cancelada daba "ya tiene una cuenta". El back nuevo la registra y le avisa por
  correo (necesita `Email:*` configurado en Railway).
- Inicio: "Para resolver" se llama "Pendientes" y se quito Mis tareas.

## Auditoria completa en copia aislada (2026-12-22)

- App y back reales contra una copia de la base local, con cuentas y archivos simulados (no toca Supabase). Se probo por pantalla,
  con cada rol: archivos y links, registrar/invitar/editar/desactivar/reactivar/eliminar usuarios, solicitudes, avisos, Excel, Configuracion.
- Corregido (necesita el back nuevo): no se podia agregar un estado de proyecto en una fase intermedia, ni mover estados o etapas con las
  flechas. El orden es unico en toda la lista; ahora el back corre o intercambia los puestos.
- Archivos y links avisa con "Reintentar" si no carga; Usuarios avisa si fallan solicitudes o invitaciones.
- No se probo: el envio real de correos ni el almacenamiento real de Supabase (son los de produccion).
- Verificado: Vitest 208/208, Playwright 125/125, `tsc` y `eslint` limpios.

## Revision con sesion real (2026-12-22)

- Con la base local `nexit_dev` y la sesion de Alicia: Inicio, Proveedores y Proyectos daban 500 porque faltaban las columnas
  del script SQL 37 del back. Ya se corrio en `nexit_dev`; en produccion tambien (2026-12-22).
- Probado de verdad: crear, editar y borrar cliente, proveedor y proyecto; estrellas por proyecto; bloqueo al borrar un cliente
  con proyectos. Usuarios y Configuracion avisan con "Reintentar" cuando falla la carga (antes parecian vacios).
- Ojo: el Supabase de `appsettings.Development.json` (cuentas y archivos) es el MISMO de produccion. Desde local no subir archivos
  de prueba ni invitar o editar usuarios. Por eso eso no se probo con datos reales.
- Verificado: Vitest 204/204, Playwright 121/121, `tsc` y `eslint` limpios.

## Auditoria visual (2026-12-22)

- Celular: Project Managers muestra los nombres (nombre arriba, cifras debajo); botones Tabla/Tarjetas/Tablero bajo el titulo;
  en Usuarios el correo va debajo del nombre; sin hueco encima del titulo en paginas cortas.
- Modo oscuro: enlaces de las fichas y texto sobre verde legibles (`text-ink` sobre `bg-green`, nunca `text-text`).
- Usuarios y Configuracion solo salen en el menu de admin/super_admin (`navPara` en `nav-items.ts`); la pagina sigue bloqueando.
- Inicio: las cifras en 0 no van en rojo. Fichas y formularios con nombre para lectores de pantalla; las tarjetas se abren
  con teclado desde el nombre.
- Pendiente menor: los numeros verdes "01, 02" de los formularios tienen poco contraste en modo claro (color del diseno aprobado).

## Errores de la capacitacion (2026-12-22)

- Guardar un proveedor daba "restriccion de datos": el formulario mandaba "$ Bajo (< 20k)" y "$$$$ Premium (> 500k)"
  con un espacio que la base no acepta, y la cobertura era texto libre. Ahora ambas son listas con los valores
  exactos (`src/lib/opciones-proveedor.ts`) y el back tambien los reconoce o explica que campo esta mal.
- Montos en MXN: coma de miles y punto decimal (`src/lib/money.ts`). Antes 1,500,000 quedaba como 1,50.
- Pendiente (decide Alicia): cliente no tiene campos RFC ni razon social (requiere migracion), y un cliente nuevo
  siempre entra como Activo: "Prospecto" solo se elige al editarlo.

## Vistas rapidas (2026-12-17, rama `feat/vistas-rapidas`, sin push)

- `/inicio` es la pagina de entrada: saludo, cifras de la semana, "Pendientes" (flechas y Enter) y proximos eventos; "Mis proyectos" / "Todo el equipo".
- Proyectos: solo Tabla y Tablero (se quitaron Tarjetas y Vistas guardadas). Estado, Project Manager y proveedor se
  cambian desde la fila, con seleccion multiple, atajos de una tecla (se apagan en el riel) y Deshacer (Ctrl+Z).
  Tablero: "Mover a…" con boton o tecla M, sin arrastrar.
- Clientes y proveedores: estado desde la tarjeta o la fila, seleccion multiple y "+ Contacto".
  Proveedores: calificacion con estrellas desde la tarjeta.
- Cliente "Inactivo" se muestra como "Pausado". Solo interfaz: el back sigue guardando `Inactivo`.
- Pendiente en el back: renombrar el valor a `Pausado` (migracion, validadores, importar/exportar); endpoints de
  tareas, de pendientes y de actualizacion en lote (hoy se manda un PUT por registro).

## Auditoria 2026-12-15 (sesion con Claude, recorrido en el navegador con cada rol)

Sin commit todavia. Verificado: `tsc` limpio, `eslint` limpio, Vitest 91/91, `next build` OK.

- Ediciones simultaneas: clientes, proveedores y proyectos mandan `version` al guardar; si otra persona
  guardo antes, el back responde 409 `codigo: "conflicto_edicion"` y sale `ConflictoEdicionDialog`
  (Ver los cambios / Guardar mis cambios / Seguir editando). En el tablero se recarga y avisa.
  Ver `src/lib/concurrency.ts`.
- Cliente con proyectos: no se puede eliminar (regla del back); el aviso ofrece "Marcar como Inactivo".
- Login/registro: errores de Supabase traducidos (`src/lib/auth-errors.ts`), sin doble envio con Enter,
  enlaces como botones (teclado), codigo pegado con espacios, "Volver" en recuperar contrasena, aviso al
  sacar a una cuenta desactivada (`/login?motivo=cuenta-inactiva`).
- `/registro`: recargar entre el perfil y la contrasena ya no deja entrar sin contrasena (muestra ese paso
  si la cuenta no tiene la marca `password_set`).
- Buscador superior sincronizado con el filtro de cada pantalla (evento `nexit:search-value`); en pantallas
  sin lista abre el buscador global.
- "Con proyecto activo" ya no cuenta proyectos cerrados (`ESTADOS_PROYECTO_TERMINALES` en constants.ts).
- Rol con su nombre visible (no `super_admin`) en el riel y en el menu movil; tu propia cuenta sale
  "Conectado ahora" en Usuarios; Usuarios sin barra de Excel para no admins; "Mis proyectos" sin filas en 0.
- Modales/paneles cerrados ocultos a lectores de pantalla (`inert`), Escape cierra solo el modal de arriba,
  avisos (toasts) por encima del pie de los formularios y anunciados (`aria-live`).
- El proxy manda a /clientes por defecto (antes /proveedores).

Segunda pasada (mismo dia), boton por boton con super admin, admin, director, miembro e inactivo:
- Tablas: nombres muy largos se cortan con "…" (antes empujaban las demas columnas fuera de la pantalla).
- "Copiar" contacto: avisa si el navegador no deja copiar y no deja lineas vacias.
- Archivos y links: el boton de borrar uno ya guardado solo sale a admin/super admin (el back responde 403 al
  resto). `api-client.ts` explica 401/403/404/429 sin mensaje en vez de "Ocurrio un error inesperado".
- Formularios: el error de un campo se quita al corregirlo; al cerrarse tras guardar ya no cambian a "nuevo".
- Escape cierra paneles y formularios (pila compartida con los modales, `src/hooks/use-escape-stack.ts`); un
  desplegable abierto o el buscador Ctrl+K se cierran primero sin cerrar el panel de abajo.
- Detalle de proyecto sin fecha: ya no sale una etiqueta vacia "—". Tarjeta: "0 proveed…" con puntos suspensivos.
- Configuracion: los avisos de borrar ya no dicen "el backend va a rechazar".
- Login: el aviso de cuenta desactivada sale en cualquier paso (antes no se veia si abria en "Bienvenido de nuevo").
- Celular: boton "+" en la cabecera para crear (antes no habia como registrar nada desde el telefono).

Pipeline de CI (2026-12-15, noche): fallaba en todas las corridas desde octubre en `npm audit` (Next.js y otras
dependencias con vulnerabilidades altas y criticas). Arreglado:
- Next.js 16.3.1 -> 16.5.2 (y `eslint-config-next`), mas `npm audit fix`: 0 vulnerabilidades.
- `playwright.config.ts` tenia fija la ruta `/opt/pw-browsers/chromium`, que no existe en GitHub: ahora solo se
  usa si se define `PLAYWRIGHT_CHROMIUM_PATH`.
- `ci.yml`: valores de respaldo para las variables de Supabase (las PR de Dependabot no reciben secretos) y
  `actions/setup-node@v6`.
- Pruebas nuevas: mensajes de error sin cuerpo (401/403/404/429), pila de Escape, aviso de cuenta desactivada y
  correo de otro dominio en el login. Total: Vitest 99/99, Playwright 15/15, lint, tsc y build OK en local.
- Ojo: el back limita a 300 solicitudes (antes 100) por minuto por usuario. Recargar paginas completas muy seguido (F5 en
  cada seccion) puede dar 429; navegando normal dentro de la app no pasa.

Pruebas de toda la app, boton por boton (2026-12-15, madrugada): 73 pruebas end-to-end que corren en el pipeline.
- Como funcionan: `e2e/support/fake-supabase.cjs` es un Supabase falso (puerto 54321; clave `Qa-Clave-2026!`,
  codigo `123456`, cuentas `qa.<rol>@agencianextmkt.com`) y `e2e/support/fake-api.ts` simula el backend dentro del
  navegador con datos nuevos en cada prueba. Una prueba falla si la app llama una ruta que el simulador no conoce o
  si hay un error de JavaScript. No tocan el back real ni crean cuentas reales.
- Correr en local: `npm run e2e:build` y despues `npm run test:e2e`. Ese build apunta al Supabase falso: al
  terminar, `npm run build` para volver al normal.
- Cubren: login (contrasena, codigo, recuperar, invitado nuevo, cuenta desactivada, cerrar sesion), clientes,
  proveedores, proyectos (vistas, filtros, tablero arrastrando, conflictos de edicion), usuarios, invitaciones,
  solicitudes de eliminacion (miembro -> director -> admin), Project Managers, Configuracion, permisos por rol,
  celular, modo oscuro, Ctrl+K y notificaciones.
- Bugs que encontraron y quedaron arreglados:
  - Quien ya tenia contrasena no podia entrar con codigo ("¿Prefieres iniciar con codigo?" no hacia nada).
  - El director no tenia donde aprobar o rechazar la eliminacion de un proyecto a su cargo: la solicitud quedaba
    para siempre en "Espera al gerente". Ahora sale arriba en Mis proyectos (`SolicitudesParaMi.tsx`).
  - La notificacion de una solicitud llevaba a la lista de clientes/proyectos; ahora lleva a donde se decide.
  - Proyectos se salia de la pantalla a lo ancho en el celular.
  - El aviso de eliminar no se cerraba con Escape y guardaba el motivo escrito la vez anterior.
  - Un admin veia "Editar" en el rol Super admin (el back responde 403).
  - Etiquetas de los formularios unidas a su campo (lectores de pantalla), modales y paneles marcados como
    dialogo, menu "Mas" del celular oculto cuando esta cerrado.

Tercera pasada (2026-12-16): mas pruebas, limpieza y estructura.
- Pruebas: Vitest 182 (antes 99) y Playwright 97, incluidas `e2e/app/pantallas.spec.ts` (celular, tablet vertical y
  horizontal, portatil, monitor, girar el celular, zoom al 200%). Los arreglos nuevos se hicieron con la prueba primero.
- Arreglado: "Valor anterior escrito a mano" mostraba el codigo (`${...}`) en vez del texto; telefono, correo o miembro
  del equipo escrito sin pulsar "Agregar" se perdia al guardar; detalle de proyecto sin fechas decia "—" en vez de
  "Sin fecha"; el dialogo de confirmar recordaba el comentario anterior y su campo no tenia etiqueta; paginacion,
  selectores (`role="listbox"`/`option`) y estrellas ahora se anuncian a lectores de pantalla.
- Crear contrasena con la misma que la cuenta ya tenia (cuenta antigua sin la marca) ya no se queda en "debe ser
  distinta": se acepta y se pone la marca (`guardarContrasena` en `password-status.ts`).
- Estructura: hooks en `src/hooks/`; `Dropdown` y `Pagination` en sus propios archivos (se siguen importando desde
  `primitives`). Se borro codigo sin uso (`lib/id.ts`, exportar CSV, tabla GEO, paleta de avatares, permisos viejos en
  `.claude/settings.json`, planes de diseno de septiembre).
- Ojo: no compilar (`npm run build` / `e2e:build`) mientras corre `npm run dev` en la misma carpeta: comparten `.next`
  y el servidor de desarrollo se rompe (hay que reiniciarlo).

Pendiente de esta auditoria:
- La descripcion del rol Admin en Configuracion dice "No toca usuarios", pero el back si le deja crear y editar
  usuarios. Es texto editable: corregirlo ahi o cambiar el permiso en el back.
- Tablero de proyectos: mover tarjetas es solo arrastrando con mouse (no hay forma con teclado ni en pantallas
  tactiles); en esos casos se cambia el estado desde el formulario.
- `.env.local` apunta a `http://localhost:5031` para probar en local; la URL de produccion quedo comentada
  en el mismo archivo. Restaurarla antes de compilar para produccion (Vercel usa sus propias variables).
- Cuentas antiguas sin la marca `password_set` que entren a `/registro` a mano veran el paso de contrasena.
- El back devuelve Project Managers con 0 proyectos a quien no es admin (el front ya los oculta).

## Donde quedamos

- Los cambios de esta sesion estan hechos pero **sin commit ni push** (ver lista abajo).
- Verificado en una copia con binarios de Linux: pruebas 81/81, `tsc --noEmit` limpio, `eslint` limpio.
- Falta: probar el flujo a mano (seccion "Prueba manual"), commit y push.

## Bug corregido: pedia crear la contrasena dos veces

Causa: quien entra por `/login` con codigo ANTES de registrarse crea su contrasena ahi, pero el
backend solo puede anotar "ya tiene contrasena" (`usuarios.contrasena_configurada`) cuando existe
su fila en `usuarios`. Sin fila, `POST /api/auth/confirmar-contrasena` no hace nada, y el error se
tragaba en silencio. Despues el dashboard lo mandaba a `/registro` (estado `sin-perfil`), que le
volvia a pedir una contrasena.

Arreglo (solo front, el backend no cambio):

- La marca `password_set: true` se guarda en `user_metadata` de Supabase en el mismo `updateUser`
  que crea la contrasena (`src/lib/password-status.ts`). Nace junto con la contrasena y no depende
  de que exista el perfil.
- `/login`, tras verificar el codigo: si la cuenta ya tiene la marca, no pide crear contrasena.
- `/registro`, tras crear el perfil: si ya tiene la marca, entra directo; si no, pide la contrasena
  como antes.
- `confirmarContrasenaEnBackend()` reintenta una vez y avisa por consola si falla (antes el error
  desaparecia sin rastro).
- Si alguien entra por el enlace manual "¿Ya tienes contrasena?" y logra iniciar sesion, se corrige
  la marca del backend para que el siguiente ingreso vaya directo al paso de contrasena.
- `user_metadata` lo puede editar la propia persona: es solo una pista de interfaz para saltarse un
  paso, nunca se usa para autorizar nada.

## Otros bugs silenciosos corregidos

- `src/store/auth-store.ts`: cada refresco de token de la misma cuenta reemplazaba el nombre y las
  iniciales reales (de `/api/usuarios/me`) por los derivados del correo. Ahora solo actualiza el rol.
- `src/lib/last-section.ts`: restauraba cualquier ruta guardada, incluso de secciones eliminadas
  (Informes, Calendario) -> 404 al iniciar sesion. Ahora valida contra `NAV`.
- `src/app/login/page.tsx`: la deteccion automatica de cuenta recurrente podia arrebatar a la
  persona de un paso que ya habia avanzado (por ejemplo, el del codigo) si la respuesta llegaba tarde.
- `.gitignore`: se agrego `.claude/settings.local.json` (archivo local, no debe versionarse).

## Archivos tocados

- Nuevos: `src/lib/password-status.ts`, `src/lib/password-status.test.ts`, `src/lib/last-section.test.ts`,
  este archivo.
- Modificados: `src/app/login/page.tsx`, `src/app/registro/page.tsx`, `src/store/auth-store.ts`,
  `src/store/auth-store.test.ts`, `src/lib/last-section.ts`, `docs/CONTEXTO-PROYECTO.md`, `CLAUDE.md`,
  `.gitignore`.

## Prueba manual recomendada (todavia no hecha)

1. Invitado nuevo que entra por `/login`: correo -> codigo -> crea contrasena -> `/registro` pide solo
   nombre y apellido y entra, sin volver a pedir contrasena.
2. Invitado que llega directo a `/registro` desde el correo: nombre y apellido -> crea contrasena -> entra.
3. Cerrar sesion y volver a entrar con ese correo: debe ir directo al paso de contrasena.
4. Cuenta antigua con contrasena pero sin marca: "¿Ya tienes contrasena?" -> inicia sesion -> cerrar
   sesion -> el siguiente ingreso va directo a contrasena.
5. Dejar la pestana abierta o cambiar de pestana y volver (refresca el token): el nombre de la
   cabecera no cambia.

## Limitaciones conocidas y pendientes

- Cuentas creadas antes de este cambio no tienen `password_set`; dependen de `contrasena_configurada`
  del backend (se autocorrige con el enlace manual, ver arriba).
- Si alguien recarga `/registro` entre el paso de perfil y el de contrasena, el perfil ya existe y
  entra al dashboard sin contrasena; la proxima vez usara codigo y se le pedira crearla. Posible
  mejora: un guard de "perfil completo sin contrasena".
- Recargar `/login` justo despues de verificar el codigo hace que `proxy.ts` lo mande al dashboard
  sin pasar por crear contrasena (mismo efecto que el punto anterior).
- `login/page.tsx` llama `signInWithOtp` sin `shouldCreateUser: false`: cualquier correo de un
  dominio permitido crea una cuenta en Supabase aunque no este invitado (queda en "sin invitacion").
  Antes de cambiarlo, confirmar como se crean las cuentas invitadas.
- `supabase-proxy.ts` (`DEFAULT_AUTHENTICATED_PATH = /proveedores`) y `last-section.ts` (por defecto
  `/clientes`) no coinciden. Menor.
- `next build` NO se pudo verificar: se colgo en el entorno virtual de la sesion y se cancelo. Correr
  `npm run build` en Windows antes de subir.

## Notas de entorno

- El `node_modules` de este repo es de Windows (binarios `win32`): Vitest/Next no corren desde Linux/WSL
  sin reinstalar. En esta sesion se verifico en una copia temporal en `/tmp` con `npm ci`.
- En Windows: `npm test`, `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Como retomar con Claude

Decir: "Lee `docs/ESTADO-ACTUAL.md` y sigue con los pendientes". `CLAUDE.md` ya importa este archivo
y `CONTEXTO-PROYECTO.md`, asi que Claude los carga solo.
