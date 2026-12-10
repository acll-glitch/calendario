# ISUR · Calendario institucional — Prototipo AppStudio

Este prototipo sirve para **revisar el funcionamiento** del calendario institucional. Corre en el navegador, sin servidor de datos. No es el sistema definitivo: los roles, las áreas y las personas son de demostración, y todo se guarda en el navegador de cada equipo.

> **07/12/2026 · Datos «2027 Aprobado Tere» (reemplaza a «2027 v2» y a los procesos de demostración).** Fuente: `Calendario Academico 2027.xls Aprobado Tere.xls.xlsx` (en `prototipo/Documentos`): 6 hojas visibles, 135 registros, 25 feriados. Se unen en 94 actividades y se agregan 2 padres de PES: **96 actividades**, 30 compartidas y 17 internas. La hoja nueva **PES 2027** (grupo Titulación) trae las clases solo los sábados: cada sábado es hija de «Dictado de clases 2027-I (sábados)» o «… 2027-II». Los pagos de Regulares quedan en un solo rango (22/02–12/03). Los procesos ficticios «Matrícula periodo 1 y 2» salieron de los datos (siguen solo como escenario de pruebas en `tests/fixtures/demoActivityParents.js`). Clave de datos vigente: **isur:planificacion:prueba-v1_3-consultas-v15**; el cambio de base se realizó en la ronda 44. La ronda 45 conserva esa clave y los datos ya guardados. Lo que sigue sobre «2027 v2», las 74 actividades, los dos procesos de matrícula y la clave v14 es historia anterior.

> **10/12/2026 · Ronda 46: calendario principal.** «Calendario padre» y «Actividad padre» pasan a llamarse **«Calendario principal»** y **«Actividad principal»** (reemplaza los nombres de las rondas 37 y 43.4). Los directores también ven el campo en ambos formularios (reemplaza la ocultación de la ronda 42.3). En la lista de Calendarios cada hijo va justo debajo de su principal, indentado. Mientras un principal está en borrador, el público y el alumno no ven a sus hijos ni sus actividades, aunque estén publicados; un principal retirado no oculta a sus hijos. Sin cambio de clave de datos (consultas-v15).

> **10/12/2026 · Ronda 46.4: el selector de usuario de prueba vuelve a mostrarse** (reemplaza la 46.1, que lo ocultaba). Para ocultarlo y entrar como Administrador general: `administracion.html?rol=administrativo&usuarios=0`.

> **10/12/2026 · Datos 2026 para probar (ronda 46.6).** `datos-prueba/isur-calendario-2026-y-2027.json` trae 2027 (Tere) y 2026 (`Calendario Academico 2026 con Octubre v1.1 - 7may2026.xlsx`): 14 calendarios, 248 actividades. Se carga desde **Paneles ▸ Importar datos (.json)** y reemplaza solo los datos de ese navegador; la clave sigue en v15 y nadie más pierde nada. PES 2026 y PES 2026 GOT van separados; sus sábados son actividades normales. Se omiten la «Hoja1» y las fechas de enero de 2026 (2025-II). Regenerar: `node scripts/importar-2026.mjs "..\Documentos\Calendario Academico 2026 con Octubre v1.1 - 7may2026.xlsx"` y `node scripts/armar-datos-2026-y-2027.mjs`. Detalle en `datos-prueba/revision-2026.md`.

> **10/12/2026 · Ronda 46.5:** el panel Categorías muestra solo categorías, sin el nivel de procesos.

> **10/12/2026 · Ronda 46.8: 2026 visible para todos, sin parámetro ni reinicio.** Al abrir el prototipo se agregan una vez los 8 calendarios 2026 (Admisión, Regulares, Ingresantes marzo/abril/agosto/octubre, PES 2026 y PES 2026 GOT) a los datos de cada navegador: lo ya probado se conserva y la clave sigue en v15 (`src/planning/data2026.js`). Las actividades compartidas con 2027 (06–08/01 y 15/01/2027) no se duplican. Reemplaza el `?datos=2026` de la ronda 46.7. El arranque y las pruebas automáticas siguen con 2027; los flujos de Playwright esperan 6 calendarios y hay que actualizarlos.

> **10/12/2026 · Ronda 46.9–46.11:** «Limpiar papelera» con confirmación e ícono de papelera con reciclaje; en el catálogo, confirmación corta «Confirmar» y combo «Calendario» que oculta las actividades que ya están en el calendario elegido.

> **10/12/2026 · Ronda 48 (Codex):** caret en los calendarios principales con hijos, ícono SVG de papelera dentro del botón y sin la nota al editar un calendario.

> **10/12/2026 · Ronda 49: borradores privados.** Un calendario en borrador lo ven y administran solo su autor y el Administrador general; uno institucional (sin área) en borrador, solo el Administrador general. Ni los compañeros del área ni el director ven borradores ajenos (panel, catálogo, «Calendario principal», papelera, Historial). Publicado, vuelve la regla de siempre. Pasar a borrador: solo el autor o el AD. El nombre repetido se revisa contra lo que el usuario ve y otra vez al publicar. Las actividades no se ocultan. Reemplaza «los administrativos ven todos los borradores» (R42).

## Cómo abrirlo

1. Tener instalado **Node.js 20 o posterior**.
2. Hacer doble clic en `INICIAR.cmd`, o ejecutar `npm start` en PowerShell dentro de la carpeta.
3. Abrir:
   - Administración: <http://127.0.0.1:5173/administracion.html?rol=administrativo>
   - Alumno: <http://127.0.0.1:5173/publico.html?rol=alumno>
   - Vista pública: <http://127.0.0.1:5173/publico.html>
4. Dejar abierta la ventana del servidor mientras se usa. Ctrl+C la cierra.

El rol se elige en la cabecera o con `?rol=`. Solo sirve para probar: no hay inicio de sesión ni permisos reales.

## De dónde salen los datos

La única fuente es `Calendario Academico 2027 v2.xlsx`. El importador lee sus **5 hojas visibles** y genera `src/data/calendario-2027.json`; `revision-2027.md`, fuera de `src`, permite comparar los datos y consultar lo omitido.

| Calendario del Excel | Registros de origen |
|---|---:|
| Regulares 2027 | 32 |
| Ingresantes marzo 2027 | 31 |
| Ingresantes abril 2027 | 15 |
| Ingresantes agosto 2027 | 12 |
| Ingresantes octubre 2027 (2027-III) | 13 |
| **Registros del Excel (antes de unir)** | **103** |

El almanaque contiene **25 feriados distintos**, con las fechas y el título del JSON. No se añaden recurrencias ni fechas futuras. Las categorías son clases, matrícula, modificatoria, pago, registro, evaluación, bienvenida, admisión y cierre. La carga une los 103 registros en **64 actividades independientes**, 29 compartidas entre calendarios. La unión usa nombre normalizado, inicio, fin y área responsable; exige también categoría, visibilidad, colaboradoras y predecesoras compatibles. Conserva el primer id y todos los orígenes (hojas y celdas), y registra los conflictos sin unirlos. Cada actividad tiene una lista opcional `calendarIds`: editar una compartida la cambia en todos sus calendarios; quitar un calendario solo la desvincula. El Excel aporta **17 actividades internas** únicas. Todas las actividades tienen área y conservan sus fechas, hojas y celdas; el JSON identifica el Excel por nombre y SHA-256.

Solo se importa lo que tiene fecha o rango. Se ignoran los días blancos, las letras de los márgenes, los colores fuera de la leyenda y las tablas de pagos sin fecha. Los cuatro días morados de notas de Regulares quedan fuera. No se completan bienvenidas, pagos de abril ni cuotas. El pago fechado del 17 al 20 de agosto en la hoja de Ingresantes abril se conserva tal como está en la fuente.

La base empieza con el historial vacío, sin favoritas, resaltados, marcas de inicio ni dependencias. La cobertura de los calendarios va de enero de 2027 a abril de 2028. Al abrir, se usa el año actual si tiene actividades; si no, se usa el primer año con datos: **2027 cuando hoy es 2026**.

Para regenerar los datos:

```
node scripts/importar-2027.mjs "..\Documentos\Calendario Academico 2027.xls Aprobado Tere.xls.xlsx"
node scripts/importar-2027.mjs "..\Documentos\Calendario Academico 2027.xls Aprobado Tere.xls.xlsx" --check
```

El primer comando escribe `src/data/calendario-2027.json` y `revision-2027.md`; el segundo solo muestra el resumen. También se puede usar `npm run importar-2027 -- "ruta al Excel" [--check]`. El importador usa `scripts/read-xlsx.mjs` y mantiene las reglas de limpieza de la fuente original en `Institucional_Isur/importador/scripts/importar-2027.mjs`.

## Reglas que ya están alineadas con el modelo consolidado (Oracle)

- **Área y responsable obligatorios.** Cada actividad tiene una sola área principal y una persona responsable, y puede tener áreas y personas colaboradoras. No existe un área «Institucional».
- **Categoría opcional.** «Sin clasificar» equivale a no tener categoría. Al desactivar una categoría, sus actividades quedan sin categoría; reactivarla no las devuelve.
- **El historial es solo de consulta.** Registra Creación, Actualización, Retiro, Desactivación y demás acciones del modelo, y tiene un buscador. No permite deshacer ni restaurar.
- **Papelera de calendarios.** El botón junto a Agregar, solo en Administración, permite buscar y recuperar calendarios retirados. Conserva su estado, actividades y asociaciones; si hay otro calendario activo con el mismo nombre, exige otro nombre. Registra Recuperación (RS) y su autor. Actividades y categorías no se recuperan desde la papelera ni desde el Historial.
- **Marcas y notas (ANTCNES_TRAMOS).** Desde **＋ Nuevo → Marca / Nota**, completar el texto y colocar con un clic en un día; Escape o clic fuera cancela. La marca ocupa un día y es única por fecha y dirección efectiva. La nota de un trabajador exige un calendario elegido; la de un director o Administrador general pertenece a una dirección, sin calendario. El Administrador general elige la dirección al crear.
- **Anotaciones en Meses de Administración.** Se ven las de la dirección del usuario (el Administrador general ve todas). Las notas de área se filtran por calendarios elegidos; las de un calendario retirado se conservan y reaparecen al recuperarlo. Cada nota tiene su carril sobre las actividades; los cruces muestran +N. Solo el autor puede editar texto o fecha final y alargar arrastrando la manija. El detalle ofrece también un campo de fecha. El autor, el director de la dirección y el Administrador general pueden eliminar; el autor o ese director pueden mover marcas. No se replican, no generan colisiones ni aparecen en el Gantt o la página pública, incluido el alumno. Crear, editar, mover y eliminar registran CR, ED y EL con autor. El Historial de anotaciones también respeta la dirección del lector.
- **Tramos** (cuándo) y **calendarios** (para quién) son cosas distintas. Hay tres tramos: 2027-I (23/03/2027–05/08/2027), 2027-II (01/09/2027–14/01/2028) y 2027-III (26/10/2027–03/03/2028). No hay tramo de Admisión.
- **Dependencias.** Se pueden crear predecesoras desde la interfaz; el Gantt avisa sobre conflictos y permite mover sucesoras. La base comienza sin vínculos de ejemplo. Los tipos FI, II, FF e IF con desfase del modelo Oracle no están implementados.

## Qué puede hacer cada rol

| Rol | Puede |
|---|---|
| Administrativo | Ver todo, incluidas 27 actividades internas: 17 del Excel y 10 de los procesos de demostración. Editar según el alcance del usuario de prueba (AD/ED/EA/CO). La gestión de calendarios depende de su área dueña; categorías, organización y almanaque quedan para el Administrador general. |
| Alumno | Consultar las actividades públicas. Marcar favoritas, usar «Mi calendario» y quitar todas las favoritas de una vez. Descargar `.ics`. |
| Público | Consultar las actividades públicas. |

Consultas disponibles: año completo, por tramo, por calendario y por fechas. El grupo Filtros reúne Calendarios, Categorías y, solo en administración, Organización. Se puede ver como calendario clásico, vista de meses, Gantt o listado.

El Gantt conserva el diseño del senior de la ronda 35: una sola barra con Vincular y Desvincular a la izquierda y la escala Año · Mes · Semana a la derecha; tabla N.º · Actividad · Días, alternable a Inicio/Fin con fechas cortas; filas en tres niveles categoría ▸ padre ▸ hijas, plegadas al abrir; la categoría conserva su cantidad y no tiene barra, mientras el padre tiene un resumen delgado; nombre en la barra o a su derecha; feriados en rojo suave y línea «Hoy». Mientras no se mueva el divisor, la tabla recupera su ancho normal cuando vuelve a haber espacio.

En Administración, el selector de usuarios de prueba ofrece un Administrador general por defecto, dos directores, 14 trabajadores que reutilizan las personas existentes y «Docente de prueba» (consultor), al final en Consulta. El rango, área y dirección efectiva se consultan desde `users.js`. El Administrador general (AD) edita todas las actividades; los directores (ED), las de las áreas de su dirección; los trabajadores (EA), las de su área principal. Colaborar no concede edición. El consultor (CO) ve todas, incluidas las internas, sin editar y sin marcas, notas o paneles Historial, Colisiones, Gestionar categorías y Almanaque. Las anotaciones conservan los permisos por autor y dirección; `?rol=` sigue decidiendo el rol. Cada cambio del Historial guarda el id y nombre del usuario seleccionado y muestra «por Nombre». Cambiar el selector no genera historial. También está accesible desde la cabecera de las capas para actualizar un formulario abierto: si pierde permiso pasa a detalle de solo lectura; al crear se limitan las áreas y se conserva el borrador compatible. En la página pública se oculta Visibilidad para público y alumno; el alumno conserva Calendarios en el detalle.

Las reglas puras de `src/planning/permissions.js` se comparten con el servicio, el formulario y el Gantt. Antes de persistir se comprueba el cambio completo, incluidos ambos lados de una reasignación y todas las actividades de renombrados, vínculos o movimientos de sucesoras. Si alguna queda fuera del alcance, se rechaza el lote con sus nombres, sin cambios parciales. El área responsable solo ofrece las autorizadas; una única área se preselecciona y bloquea. Las colaboradoras pueden pertenecer a cualquier área. Las categorías y los días no laborables siguen disponibles para consulta de directores y trabajadores.

## Filtros y listado (ronda 39)

A la izquierda están Calendarios, Categorías y Organización (esta última solo para administración). El menú Paneles los reúne en **Filtros**, en ese orden. El nuevo panel **Categorías** está disponible también para alumno y público. Su buscador «Buscar categorías o procesos» ignora tildes y mayúsculas. Cada categoría muestra su color y cantidad de actividades; debajo aparecen solamente sus actividades padre, nunca las hijas ni las actividades sueltas. Las categorías sin procesos no tienen flecha. Las categorías con procesos se abren inicialmente y cada usuario puede plegarlas; no se impone ocultación al panel nuevo.

Las casillas admiten selección múltiple y estado parcial. Elegir una categoría conserva la selección por nombres normalizados del árbol anterior; elegir un proceso usa ids y reúne al padre y todas sus hijas, aunque tengan otra categoría. La selección se cruza con las consultas de tiempo, calendarios y organización. Sin casillas marcadas se muestran todas. Los filtros no cambian los datos ni el historial. El público y el alumno no reciben padres administrativos y conservan las hijas públicas como actividades sueltas.

A la derecha, **Actividades** queda como listado rápido, sin las pestañas Listado / Por categoría. Conserva buscador, conteo y Agregar según permisos. La administración de categorías mantiene su id y permisos, pero se llama **Gestionar categorías**. Filtrar no abre capas ni formularios.

La distribución usa ahora appstudio.v4.isur-calendario-v3-<página>-<rol>: el diseño v2 deja de cargarse. Tema, menú, usuario y datos se conservan; la clave de datos vigente es **consultas-v14**. En Meses, elegir un proceso muestra sus hijas, respetando que el padre no ocupa días; en el Gantt aparecen el padre y las hijas en la jerarquía de la ronda 38.

## Gantt en tres niveles (ronda 38)

La categoría clasifica y se puede plegar, sin ocupar tiempo con una barra. Cada padre aparece dentro de su propia categoría, con un resumen más delgado y sin casilla de Vincular. Sus hijas van debajo con sangría y el punto de su categoría original: Promoción de carreras mantiene el color de Admisión dentro de Matrícula periodo 1. Las actividades sueltas siguen bajo su categoría.

Las categorías y los padres empiezan plegados. Expandir todo y Contraer todo actúan sobre ambos niveles; el estado solo dura mientras esté abierta la página. Cerrar una categoría conserva el plegado elegido para sus padres. Las cantidades incluyen padres e hijas que pasan los filtros.

Si un filtro deja visible una hija, el Gantt añade su padre consultable como encabezado, incluso si está en otro calendario, sin traer hermanas que no pasan el filtro. Solo Ingresantes marzo muestra así Matrícula periodo 2 con tres hijas de agosto: 31 actividades filtradas y un encabezado de contexto. Si el rol no puede consultar al padre, la hija queda suelta en su categoría. Las dependencias solo unen filas desplegadas y visibles.

Se conservan controles, escalas, pantalla completa, permisos y doble clic por id. Las fechas mantienen 40 px o 52 px al cruzar de año. La ronda 38 no cambió los datos; la clave vigente desde la ronda 42 es consultas-v14.

## Áreas y personas de demostración

Hay 7 áreas en 5 direcciones: Vida Estudiantil, Coordinación de Docencia, Coordinación de Evaluaciones, Registro Académico, Tesorería, Admisión y Unidad Académica. Las 21 personas son ficticias, 3 por área; se conservan las 18 anteriores. Unidad Académica pertenece a Dirección Académica (`direccion-2`) y es responsable del Consolidado del periodo académico, sin áreas colaboradoras. El cierre del proceso de admisión corresponde a Admisión y la Revisión de grupos a cerrar, de categoría matrícula, a Registro Académico. Se mantienen las demás reglas de `demoAssignments.js`: **no representan el organigrama oficial**.

## Actividades padre e hijas

La base suma **10 actividades administrativas de demostración** a las 64 del Excel: dos padres y ocho hijas nuevas. Hay **74 actividades** en total, 27 internas. Las seis hijas restantes ya procedían del Excel; las de agosto siguen compartidas entre Regulares e Ingresantes marzo. Los ejemplos están en Regulares y usan la persona A del área indicada. No son datos del Excel y no aparecen al alumno ni al público.

- **Matrícula periodo 1**: 01/02–22/03/2027, siete hijas de Registro Académico, Unidad Académica y Admisión.
- **Matrícula periodo 2**: 19/07–30/08/2027, otras siete hijas de esas áreas.

El padre es una actividad real, independiente de calendarios y categorías. Solo se permite un nivel mediante el campo opcional `parentId` de la hija. Cada hija conserva su área, categoría, calendarios y visibilidad. El padre toma el inicio más temprano y el fin más tardío de sus hijas activas. Esas fechas se recalculan al crear, mover, retirar o quitar el padre de una hija; no se editan a mano mientras tenga hijas activas. Sin ellas conserva las últimas fechas y vuelve a ser editable. No se puede retirar un padre con hijas activas.

El vínculo lo modifica quien puede editar la hija. El ajuste automático exacto de fechas del padre no amplía permisos: Admisión puede mover su Promoción de carreras y ajustar el padre de Registro, pero no editar otros campos de este. El historial registra la operación de la hija, sin otra entrada por el recálculo.

El formulario ofrece Actividad padre (opcional) con buscador. El detalle enlaza al padre o a sus hijas. Meses muestra hijas y actividades sueltas, sin bandas del padre; el listado muestra Proceso · N actividades o Parte de. Un padre administrativo queda oculto al alumno y al público, y sus hijas públicas se muestran sueltas. En el Gantt el padre se despliega dentro de su categoría y contiene sus hijas, aunque sean de otra categoría. Al replicar un calendario se excluyen los padres, incluso si sus hijas están retiradas, y las copias de las hijas quedan sin parentId.

## Dónde se guarda

- Los datos se guardan en el `localStorage` del navegador, con la clave `isur:planificacion:prueba-v1_3-consultas-v14`. Las favoritas nuevas usan `isur:planificacion:prueba-v1_3-consultas-v14:alumno-importantes`. Cada navegador y cada equipo tiene su propia copia.
- Al abrir se eliminan las claves anteriores `isur:planificacion:*`, incluidas `alumno-importantes-v1`, `alumno-mi-calendario-v1`, y las claves antiguas ya descartadas. Se conservan los datos nuevos de v14 y las preferencias `appstudio.v4.*`, `isur:calendario:tema`, `isur:calendario:menu-lateral` e `isur:calendario:perspectiva-visible`.
- El usuario actual se recuerda en `isur:calendario:usuario-actual`, independiente de los datos y conservado durante la purga. Un id inválido vuelve al Administrador general. v14 carga las actividades unidas y los procesos padre/hijas con soporte para calendarios de área; descarta los datos anteriores, incluidos los de v13, y conserva las preferencias de pantalla.
- Para volver a los datos originales, borrar esa clave desde las herramientas del navegador (F12 → Aplicación → Almacenamiento local). «Restablecer distribución» solo reordena los paneles.

## Organización del código

| Carpeta | Contenido |
|---|---|
| `administracion.html`, `publico.html` | Las dos páginas. Comparten código y el rol decide qué se muestra. |
| `src/planning/` | La aplicación: estado (`state.js`), reglas (`domain.js`), operaciones e historial (`service.js`), guardado (`repository.js`), interfaz (`app.js` y módulos por panel) |
| `src/components/` | Vista de meses y Gantt |
| `src/domain/`, `src/core/`, `src/state/`, `src/utils/` | Utilidades compartidas: almacén de estado, categorías, periodos, fechas |
| `src/data/` | `calendario-2027.json`, generado desde el Excel 2027 v2, y su cargador |
| `assets/` | Estilos, logos y librerías locales: Bootstrap 5.3, Bootstrap Icons, AppStudio y el selector de fechas |
| `scripts/` | `serve.js` (servidor local), `importar-2027.mjs` y `read-xlsx.mjs` |
| `tests/` | Pruebas de Node (`npm test`) |

## Fuera de alcance

No incluye base de datos, inicio de sesión institucional ni permisos reales, sincronización entre equipos, el organigrama oficial ni dependencias automáticas. Para la versión definitiva, la referencia es el modelo de datos consolidado Oracle v3 (16 tablas). Las marcas y notas de ANTCNES_TRAMOS quedan para la ronda 33; esta ronda conserva la marca de inicio de periodo actual.

## Catálogo real y actividades compartidas (ronda 41)

En **Agregar actividad → Catálogo**, el árbol muestra áreas, actividades reales con sus fechas y sus hijas por parentId. Las hijas de otra área permanecen bajo su padre. La búsqueda conserva al padre si coincide una hija; el área del usuario se abre inicialmente. El catálogo ya no reduce nombres iguales a una plantilla: cada fila seleccionable representa un id real y las fechas permiten distinguirlo.

Primero elige el **Calendario actual**. **Agregar existente** admite varias actividades y crea únicamente asociaciones, sin cambiar ids ni fechas. La selección se conserva al buscar. Una actividad ya asociada indica «Esta actividad ya está incluida». Antes de confirmar se explica que los cambios se verán en todos los calendarios que la incluyen. **Crear a partir de esta** requiere una sola selección: reutiliza nombre, duración, categoría, áreas y participantes, pide un nuevo inicio y calcula el fin. Crea otro id solo en el calendario elegido, sin padre ni dependencias de la referencia. Siguen vigentes los permisos por área; ver una actividad ajena no autoriza editarla o retirarla; se puede asociar o desasociar si se administra el calendario destino.

Al guardar una actividad nueva o cambiar su nombre o fechas se bloquea un nombre normalizado con inicio y fin idénticos a otro registro vigente, aunque cambie el área. El formulario muestra la coincidencia consultable y ofrece Agregar existente. Si las fechas solo se cruzan, avisa y permite **Crear otra de todas formas**; sin cruce no hay aviso. Los conflictos no consultables se informan sin datos. El servicio repite la comprobación antes de persistir; un rechazo no cambia los datos ni el Historial.

Desde el menú del calendario, **Nuevo calendario con las mismas actividades** crea un borrador que comparte sus actividades, sin copiarlas. **Replicar calendario** sigue creando registros con fechas desplazadas para otro año; se bloquea si produce copias exactas y su mensaje sugiere compartir. En el detalle, **Quitar del calendario** elimina solo la asociación; **Retirar actividad** sigue siendo la operación de retiro habitual. Se conservan las filas únicas y la edición compartida de la ronda 36.

Las funciones históricas de plantillas continúan disponibles para compatibilidad de datos y pruebas; no aparecen como registros seleccionables del nuevo árbol. Los borradores de Crear a partir de esta usan esas utilidades para calcular duración y depurar áreas/personas inactivas. La ronda 42 amplía los calendarios con área dueña y usa **consultas-v14**, como se detalla a continuación.

## Calendarios con área dueña (ronda 42)

El calendario tiene un área dueña opcional: sin área es **Institucional**, administrado solo por AD. Los cinco calendarios del Excel siguen sin área. El autor queda como dato histórico; cambiar de persona o salir del área no cambia la titularidad.

| Tipo | Calendarios que administra | Área al crear | Cambiar área dueña |
|---|---|---|---|
| AD | Todos, incluidos institucionales | Cualquier área o Institucional | Sin límite |
| ED | Áreas de su dirección | Debe elegir una de su dirección | Entre áreas de su dirección |
| EA | Sus áreas | Automática si tiene una; elige si tiene varias | No |
| CO | Ninguno | No crea | No |

Administrar incluye datos, publicación y vuelta a borrador sin aprobación, asociaciones, retiro y recuperación. La papelera muestra solo calendarios administrables y mantiene la validación global de nombre único. La capa de calendario y el panel muestran el área, o Institucional, y el motivo de solo lectura. El selector reacciona al cambiar de usuario.

Asociar o quitar una actividad requiere **administrar el calendario o poder editar la actividad**. Admisión puede incluir Matrículas de Registro en su calendario, pero no cambiarle las fechas. Tesorería conserva la posibilidad de poner sus pagos en Regulares, aunque no administre ese calendario institucional. El catálogo distingue Agregar existente de Crear a partir de esta con esos dos permisos. El servicio y assertPlanningChanges aceptan la excepción ajena solo si calendarIds es el único campo cambiado y todos los calendarios afectados son administrables; cualquier cambio mixto se rechaza entero.

Los calendarios pueden elegir un calendario padre real, aparte del grupo de presentación y de los padres de actividades. Se exige administrar al padre al crear o cambiar ese vínculo; solo AD puede colgar hijos de institucionales. Se validan referencias y ciclos. Se guarda una constancia del alcance que autorizó el vínculo, sin depender de que el autor continúe en el selector. Al transferir un padre, el servicio revalida sus hijos; AD puede ratificar vínculos entre áreas sin trasladar sus actividades.

Replicar y Nuevo calendario con las mismas actividades piden el área del calendario nuevo. Compartir conserva ids, áreas y parentesco de las actividades. Replicar crea actividades nuevas solo para las que el usuario puede editar; las ajenas se omiten con diagnóstico previo y no se asocian al destino. Administrar el calendario no permite copiarlas como nuevas en otra área. Los grupos del Excel no se convierten en calendarios padre.

Los nuevos datos opcionales son areaId, parentId, authorId, authorName, createdAt y parentAuthorization. Al incorporar la relación padre y su constancia además del área, la clave pasa a **isur:planificacion:prueba-v1_3-consultas-v14**, descartando la base v13 y anteriores. Tema, menú, usuario y disposición de paneles se conservan. El historial usa las operaciones existentes, con autor, y muestra el cambio de área en Actualización. Categorías, organización y días no laborables siguen reservados al AD. El rol público/alumno mantiene su visibilidad: solo calendarios públicos publicados, independientemente del dueño.

## Replicar solo las actividades propias (ronda 42.1)

La réplica consulta los permisos de edición actuales. Copia y desplaza solo las actividades editables del usuario; para AD incluye todas las candidatas. El diálogo muestra cuántas se replicarán y enumera las omitidas con su área: no se copian ni se asocian al nuevo calendario. La lista se puede plegar y, si hay más de ocho omitidas, empieza plegada. El aviso indica que, cuando sus áreas creen las actividades del siguiente periodo, se añadan mediante **Agregar existente**.

El resultado y la entrada de Replicación del Historial repiten la cantidad copiada y omitida, con el actor habitual. Las exclusiones manuales permanecen disponibles para las actividades propias y se distinguen de las omitidas por permisos. Si no hay actividades editables, o se desmarcan todas, el diálogo indica **No se replicará ninguna actividad** y exige confirmar **Crear calendario vacío**. El servicio también exige esa confirmación: cancelar no guarda calendario, actividades ni historial.

Se mantienen el desplazamiento desde el inicio del calendario original, el área dueña y la autoría de la ronda 42. Los padres no se replican, las copias no llevan parentId, y las dependencias a registros no copiados se omiten como antes. Un choque exacto de una actividad propia rechaza toda la transacción: no se guarda una réplica parcial. No cambian permisos, datos iniciales ni estructura persistida; la clave sigue en **consultas-v14**.

## Almanaque: avisos y reprogramación (ronda 43)

Solo el Administrador general gestiona el almanaque. Feriado admite hasta 31 días; Suspensión y Receso, hasta 366. Se rechazan coincidencias del mismo tipo; tipos distintos pueden cubrir las mismas fechas. El detalle del día, las bandas y los tooltips muestran todas las entradas coincidentes.

**Feriado avisa y permite continuar.** Al agregarlo sobre actividades, se confirma cuántas están afectadas. Al crear, editar o mover una actividad cuyo rango incluye feriados, se muestran sus nombres y fechas y se pide Aceptar o Cancelar. Dictado de clases queda exceptuado del aviso en ambos sentidos.

**Suspensión permite elegir.** El diálogo ofrece Seguir sin cambios o Reprogramar; al elegir lo segundo se marcan inicialmente todas las actividades afectadas. Solo se mueven las seleccionadas. Si una empieza dentro de la suspensión, se traslada completa al día siguiente del fin, conservando su duración. Si empezó antes, conserva el inicio y alarga el fin por los días que perdió dentro de la suspensión.

**Receso exige resolver todas las actividades afectadas:** Reprogramar (predeterminado) o Suspender. Suspender retira la actividad con el mecanismo habitual, sin papelera. Por decisión del usuario, reprogramar ante un receso traslada siempre la actividad completa después del receso, aun si había empezado antes; conserva su duración y evita que el rango siga tocándolo. También se evitan los recesos posteriores. Se usan días corridos, sin partir actividades ni mover sucesoras automáticamente. Los padres calculados no se ofrecen como actividades a mover: sus fechas se recalculan con las hijas.

El servicio bloquea guardar o mover actividades dentro de un receso. La réplica conserva su excepción: puede crear copias en receso, pero el resultado y el Historial enumeran las afectadas para revisión. Los recesos anuales fijos se expanden en los años de los datos; agregar un año de fecha variable resuelve únicamente ese año nuevo. Si una reprogramación automática termina sobre un feriado, también pide confirmación.

El día no laborable, todos los movimientos y los retiros se guardan en una sola transacción. El Historial conserva autor, antes y después y la pausa que causó cada cambio. Un rechazo o una cancelación no guarda cambios parciales. No cambia la estructura persistida ni la clave **isur:planificacion:prueba-v1_3-consultas-v14**.


## Decisiones de vínculo y opciones del Gantt (ronda 45)

Las flechas pendientes se muestran en color de aviso. Al pasar el puntero o enfocarlas con Tab aparecen **Dejar así** y **Mover**, si se puede editar la sucesora. Dejar así acepta el cruce sin cambiar fechas y deja la línea punteada; la decisión se guarda en el campo opcional **acceptedOverlapIds**, que se limpia al desvincular. Mover usa el servicio existente para desplazar la sucesora y su cadena, con las validaciones de permisos y almanaque. Si una actividad de la cadena está fuera del alcance, no se guarda ningún movimiento parcial.

Clic o Enter en una flecha selecciona la relación y resalta sus dos actividades en el Gantt y en el listado. Desvincular actúa sobre esa relación; Escape o clic afuera quita la selección sin tomar una decisión. Se conservan Vincular, las casillas y Avisos de dependencias. La columna Pred. y su editor de celda desaparecen: las predecesoras se editan desde el mosaico del formulario. Consulta ve las flechas sin controles de edición.

La tabla empieza con **N.º · Actividad · Días** (días corridos inclusivos). Pulsar Días cambia a Inicio/Fin y permite volver. **Opciones** ajusta ancho de columnas y alto de filas, oculta nombres o flechas y permite Restablecer. Estas preferencias y el modo de la tabla se guardan en **isur:calendario:gantt-opciones-v1**, independientes de los datos. Año, Mes y Semana conservan sus escalas. La clave de planificación sigue siendo **consultas-v15**: los datos guardados sin el campo nuevo cargan sin resiembra ni migración.

Las filas tienen más aire, las cabeceras separan mes y días, y un clic en una barra abre nombre, fechas, duración y Ver detalle. Escape cierra primero esa ventanita u Opciones y después la pantalla completa. El desplazamiento usa scrollLeft con requestAnimationFrame y listeners pasivos; no reconstruye filas o flechas mientras se desplaza. Los textos exteriores no amplían el rango desplazable: al llegar al límite temporal se recortan, con texto completo en el tooltip y el detalle. No se incorpora Frappe ni otra dependencia.
