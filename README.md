# ISUR · Calendario institucional — Prueba funcional 1.3

**Prototipo de transición para revisar con el senior; no es el modelo definitivo ni una integración institucional.**

## Ejecución en Windows

1. Extraer completamente el ZIP en una carpeta.
2. Tener instalado Node.js 20 o posterior.
3. Abrir `INICIAR.cmd` (doble clic) o, en **PowerShell de Windows** dentro de la carpeta, ejecutar `npm start`.
4. Abrir <http://127.0.0.1:5173/administracion.html?rol=administrativo> para administrar o <http://127.0.0.1:5173/publico.html> para consultar.
5. Para las pruebas: en **PowerShell de Windows** dentro del proyecto, ejecutar `npm test`.

Si hay un servidor anterior en el puerto 5173, cerrarlo primero con Ctrl+C.

## Ajustes de la demostración para revisión

- Las cuatro consultas están visibles para todos: **Año completo**, **Por tramo**, **Por calendario** y **Por fechas**. Los tramos son intervalos temporales; los grupos del Excel son calendarios independientes.
- Tramos: **2026-I** (23/03–09/08/2026), **2026-II** (24/08–20/12/2026), **2026-III** (24/10/2026–12/02/2027) y **Admisión 2026** (01/01–30/12/2026, administrativo). Se filtran por cruce inclusivo de fechas. Crear tramo conserva fechas de día y tipo.
- **Por calendario** ofrece los siete grupos académicos sin dividirlos en semestres, agrupados en Ingresantes, Regulares y Titulación, con nombres legibles. Consulta por origen y muestra los meses de sus actividades públicas. La ayuda distingue tramo (cuándo) y calendario (para quién). **Por fechas** usa Desde y Hasta, incluidos sus límites.
- **＋ Calendario** crea un calendario vacío con nombre único, grupo, tipo y fechas propias. El grupo se elige o se crea con ＋ Nuevo. El administrativo puede editarlo o retirarlo desde Por calendario, con historial y deshacer. El selector agrupa por el grupo elegido; los calendarios académicos muestran actividades públicas y los administrativos solo son accesibles al administrativo.
- En el formulario de actividad, **Calendarios** permite asignarla con casillas y buscador que conserva selecciones ocultas. Las actividades del Excel vienen asignadas a sus grupos. Los siete calendarios iniciales empiezan en el inicio de su grupo y terminan en su última actividad; los meses de consulta dependen de las fechas del calendario. Se conservan las selecciones de calendarios guardados en la revisión anterior al migrar a asignaciones explícitas.
- **Mostrar** tiene las pestañas Por categoría y Por actividad. La pestaña activa filtra por pastillas o por nombres únicos con cantidad de fechas, casillas y buscador. Ambas se combinan con el tiempo.
- La cabecera ofrece Administración (`administracion.html?rol=administrativo`), Alumno (`publico.html?rol=alumno`) y Vista pública (`publico.html`), con el rol activo señalado. Los roles siguen siendo locales de prueba.
- Solo el administrativo ve internas, tramos y calendarios administrativos, Vista administrativa, Gantt y herramientas de mantenimiento. Puede administrar siempre: se eliminó Modo de uso. Alumno y público consultan solo actividades públicas con Vista General o Académica. Crear categorías permanece en ＋ Nueva dentro del formulario de actividad; se retiró el botón del panel.
- Solo el alumno puede marcar **favoritas**: Mis favoritas reúne sus marcas por fecha, primero las próximas/en curso y luego las pasadas con la etiqueta Pasada. Las barras favoritas muestran ★. La descarga `.ics` permite elegir Lo que estoy viendo o Solo mis favoritas. **★ Mi calendario**, arriba de las consultas de Tiempo, muestra las favoritas entre el mes de su primer inicio y el de su último fin. Recalcula los meses al quitar estrellas y muestra un mensaje sin meses cuando queda vacío. El alumno entra allí si tiene favoritas válidas; de lo contrario, abre Año completo. Entrar o salir borra los resaltados.
- El formulario exige una categoría y rechaza nuevos duplicados por nombre y fechas, ignorando mayúsculas, tildes y espacios de más.
- La versión **1.3.7 de resaltado y categorías en lista** conserva la depuración: nombres y fechas coincidentes se consolidan, ignorando también el plural final. Las hojas, celdas, nombres y fechas originales siguen en `source.origins`. El archivo `src/data/excelCalendars.js` permanece intacto.
- **Inicio del periodo** es una excepción de vocabulario: las tres actividades y su categoría conservan el nombre propio del Excel. Al cargar se asignan también a Ingresantes marzo (24/03), abril (20/04) y agosto (31/08); mantienen el calendario administrativo Admisión 2026, visible solo al administrativo. Esta actualización se aplica una vez y conserva ediciones, retiros e historial.
- Cada tarjeta tiene un resaltador independiente de la estrella dorada del alumno. Se pueden resaltar varias actividades y quitar cada una o todas con Quitar resaltados. Al activar con un mes elegido, salta al mes de la actividad; al desactivar conserva el mes. Los días se pintan #FFE45C, las barras llevan contorno dorado de 3 px y sombra amarilla, y las demás barras quedan a opacidad 0,3. Las tarjetas se marcan en amarillo claro. Solo al activar hay un pulso de 0,6 segundos, deshabilitado con movimiento reducido. Los resaltados son temporales y desaparecen al recargar. El detalle sigue abriéndose al pulsar la tarjeta. Si una barra resaltada estaba oculta por saturación anual, se amplían las bandas de esa semana para mostrarla.
- **Mostrar → Por categoría** presenta casillas en lista vertical, punto de color, nombre y cantidad, con Todas arriba y buscador sin distinguir tildes ni mayúsculas. Las selecciones ocultas por la búsqueda siguen filtrando.
- El Gantt enfoca el mes elegido en el selector, incluido su año; Todos los meses vuelve al inicio del rango consultado. La escala Mes ofrece ‹ › sincronizados con el selector y limitados a ese rango.
- Solo el administrativo puede configurar una predecesora opcional en **Depende de**, con buscador por nombre y fechas. Se rechazan autorreferencias y ciclos. El Gantt dibuja flechas de fin a inicio; si una actividad empieza antes del fin de su predecesora, muestra flecha y borde rojos con aviso. Las fechas nunca cambian automáticamente. El detalle administrativo muestra Depende de y La siguen. Los cambios se registran en el historial y se pueden deshacer. Al cargar se incorpora una vez la cadena Examen de Admisión (07/02) → Matrículas (16–18/03) → Bienvenida (23/03) → Dictado de clases (24/03), conservando las elecciones explícitas.
- Quedan **134 actividades**, de las cuales **22 son internas** (Cierre y Registro de notas), y **25 días de almanaque**, que se marcan en Clásico y en el detalle del día para todos los roles, sin contarlos como actividades. Las etiquetas desconocidas se llaman `Por clasificar (consultar)`. Bienvenida y los títulos con «periodo» se unifican en los datos.
- Los fragmentos de `Dictado de clases` se unen **por calendario de origen**, con huecos de hasta seis días sin clases. Quedan 18 bloques distintos. Los bloques semanales de un grupo se llaman `Clases de los sábados · <grupo>` (o el día que corresponda); los compartidos se llaman `Dictado de clases` y muestran sus grupos en el detalle.
- Clave de datos actual: `isur:planificacion:prueba-v1_3-consultas-v4`. Migra la revisión anterior `grupos-v3` sin cambiar sus actividades editadas, retiros, historial o categorías ni sobrescribir esa clave. Las preferencias de paneles se conservan. Las favoritas mantienen la clave anterior `isur:planificacion:alumno-importantes-v1`; la antigua preferencia de calendario de grupo se elimina al cargar y ya no se consulta.
- Las tarjetas de Actividades muestran solo nombre y fechas; conservan color y estrella del alumno. Seleccionar un mes del Clásico lo amplía al ancho disponible, con celdas altas y todas las barras; el contador y la lista consultada se limitan a actividades que se cruzan con ese mes. Todos los meses recupera la consulta anterior. Mis favoritas conserva su lista independiente de los filtros de tiempo.
- El detalle dice Área responsable, separa los grupos con nombres claros y omite Procedencia y Clasificación. El formulario permite buscar áreas sin distinguir tildes ni mayúsculas y conserva las casillas marcadas aunque estén ocultas. La cabecera permite que los enlaces bajen de línea para mostrar el título completo. La interfaz mantiene el azul ISUR; exclusivamente la cuadrícula del Clásico recupera los colores originales, con el almanaque diferenciado.
- Retirar una actividad pide confirmación dentro de la página, con nombre, fechas, Retirar rojo y foco inicial en Cancelar. Cancelar, Escape o clic fuera conservan el formulario.
- **Historial**, solo administrativo, reúne los cambios de actividades, tramos, calendarios, áreas y categorías con fecha/hora, acción y nombre. Ver historial local de una actividad filtra este mismo registro. Se puede deshacer el último cambio pendiente de cada elemento, previa confirmación; después se habilita el anterior. Los deshacer se guardan como constancias, sin ofrecer rehacer. Se bloquean restauraciones duplicadas y retirar por deshacer áreas/categorías todavía usadas. Los registros antiguos sin instantáneas se conservan para consulta.
- Verificación: **199 pruebas de Node.js**, incluidas las de varias barras resaltadas y sus días. Chrome comprobó para los tres roles resaltados independientes, limpieza conjunta, colores, borde de 3 px, atenuación, contraste mínimo de 4,5 en barras y tarjetas resaltadas, pulso único, movimiento reducido, Gantt, salto solo al activar y borrado al recargar, sin errores JavaScript. La cabecera se verificó en una revisión anterior a 1280, 1366, 1920 y 375 px.

Estas reglas de demostración sustituyen las referencias a asociaciones explícitas de periodos, agrupación solo visual, conteos y persistencia de la documentación original que sigue y de `REVISION_FUNCIONAL_1_3.md`. Los campos de origen heredados se conservan para trazabilidad; no condicionan las fechas de una actividad.

## Qué cambia respecto de la versión 1.2

### Un solo calendario institucional

Las ocho fuentes originales (siete hojas de Excel y una referencia provisional) conservan su procedencia, pero **no originan calendarios de trabajo separados**. Las actividades forman un único conjunto, con filtros por periodos, vistas, dirección, área, categoría y visibilidad. No se eliminaron ni fusionaron registros de origen: las coincidencias se agrupan **solo al mostrarlas**. Al abrir una agrupación se puede revisar cada origen por separado.

- **419 registros de origen** con sus fechas, títulos, periodo asociado y referencias históricas. El total en pantalla puede disminuir por coincidencias visuales, año, periodo o filtros.
- **Periodos** (`2026-I`, etc.): intervalos temporales y asociaciones explícitas; se conservan, pueden solaparse y no se infieren a partir de la vista.
- **Vistas** (`General`, `Académica`, `Administrativa`): filtros de consulta de demostración sobre el mismo calendario, **no** periodos ni calendarios independientes. Su significado deberá acordarse con el senior.
- **Área responsable**: una actividad nueva debe asociarse con al menos un área, **o** declararse `Institucional / transversal` y no tener área. Esto distingue el origen de la decisión (por ejemplo, reunión directiva) de la ejecución concreta por áreas. Los datos previos creados manualmente sin área conservan el estado pendiente, en lugar de inventarles un responsable.
- **Procedencia**: el Excel de origen se conserva solo en el detalle de los registros importados.

### Organización FICTICIA, únicamente para probar el flujo

Se agregaron seis áreas de simulación bajo cinco direcciones referenciales: Vida Estudiantil, Coordinación de Docencia, Coordinación de Evaluaciones, Registro Académico, Tesorería y Admisión. Las actividades importadas reciben una **asignación provisional y reversible**, derivada de categoría o título, o quedan como transversales para la prueba. **Ninguna de esas asignaciones representa un organigrama o una responsabilidad oficial.** Por ejemplo, una actividad de matrícula académica se sugiere a Registro Académico y un pago a Tesorería. Hay ambigüedades y casos que requieren revisión humana.

Las fechas, periodo e identificadores importados se preservan; las asociaciones no se graban sobre la versión 1.2. La vista pública no representa permisos de autenticación: son restricciones de interfaz local.

### Paneles: reutilización efectiva de la V9

Los paneles **Filtros de consulta** y **Actividades** utilizan `DockablePanel.js`, `PanelDrag.js` y `DockResize.js` originales, a través de un adaptador al Store (almacén de estado) de planificación. Soportan anclaje, pestañas laterales para ocultación automática, cambios de lado por arrastre, ajuste del tamaño y apertura temporal con Bootstrap Offcanvas. Los paneles son independientes y el calendario usa el espacio restante. Se eliminó la interfaz paralela antigua de V9 y la implementación visual falsa de anclaje de la versión 1.2. Las utilidades V9 que siguen siendo probadas o reutilizadas se mantienen como fuente, no como una segunda interfaz.

### Actividades que no caben en los días

El mes mantiene **como máximo dos barras por semana** y un indicador de exceso por fecha. Con mouse, pasar por el día muestra una previsualización; seleccionar la fecha abre el detalle completo de esa fecha. En pantallas táctiles, tocar la fecha abre el detalle. No se añadió una vista Día independiente.

### Mantenimiento e historial

La creación rápida de categorías permanece en el formulario de actividad, sin perder su contenido. El historial local se consulta desde el detalle en **Administración → Administrar actividades**; no está disponible en la vista pública. Los cambios se guardan solo en el navegador, sin identidad verificada ni control de acceso real.

## Persistencia de esta prueba

- Nueva clave de datos: `isur:planificacion:prueba-v1_3`.
- Si existe información de la base funcional anterior (`isur:planificacion:base-funcional-v1`), la 1.3 la lee y la transforma **en memoria**; no sobrescribe la versión anterior.
- Claves de distribución de paneles independientes: `isur:planificacion:paneles-prueba-v1_3` (escritorio) y `isur:planificacion:paneles-prueba-v1_3:movil` (móvil). En un móvil nuevo ambos paneles aparecen como pestañas para priorizar el calendario.
- Abrir la prueba desde otro navegador, equipo u origen web no recupera esos registros automáticamente. El repositorio es local y está preparado mediante una interfaz asíncrona `load` / `save`, pero **no implementa sincronización**.

**Atención:** la clasificación ficticia, los permisos simulados, las vistas y las fechas de periodos provisionales deben sustituirse o validarse cuando llegue el modelo de datos del senior. No utilizar estos datos para decisiones operativas.

## Organización técnica

| Módulo | Uso actual |
|---|---|
| `src/planning/organization.js` | Catálogo ficticio, clasificación provisional, vistas |
| `src/planning/domain.js` | Modelo funcional temporal, validaciones y filtros |
| `src/planning/state.js` | Estado institucional y acciones del Store |
| `src/planning/dockAdapter.js` | Puente hacia los componentes reales de la V9 |
| `src/components/shared/{DockablePanel,PanelDrag,DockResize}.js` | Paneles reutilizados |
| `src/planning/service.js` | Operaciones y auditoría local |
| `src/planning/repository.js` | Persistencia separada de la versión previa |
| `src/planning/app.js` | Interfaz, formularios y navegación |
| `src/planning/ganttAdapter.js` | Representación Gantt sin dependencias automáticas |

El antiguo punto de entrada `src/main.js`, la interfaz paralela y las páginas en `legacy/` se eliminaron del proyecto 1.3. Los ZIP originales V9 y 1.2 permanecen separados.

## Documentación

| Archivo | Para qué sirve |
|---|---|
| `README.md` | Ejecución, cambios de la 1.3 y módulos (este archivo) |
| `REVISION_FUNCIONAL_1_3.md` | Decisiones, reglas de muestra y límites de la 1.3 |
| `PREGUNTAS_SENIOR.md` | Todas las preguntas pendientes para el senior, sin repeticiones y con espacio para la respuesta |
| `INSTRUCCIONES.txt` | Arranque rápido en texto plano |
| `docs/historial/` | Bitácoras de versiones anteriores (V4 a V13 y 1.0 a 1.2) y el README e instrucciones originales del senior |

**Atención:** los documentos de `docs/historial/` describen versiones anteriores y **contradicen a la 1.3** en varios puntos: calendarios separados por hoja, otras áreas, barras sin límite o componentes que ya no existen. Sirven para entender por qué se tomó cada decisión, no para saber cómo funciona hoy el prototipo. Ninguno equivale a un esquema de base de datos aprobado. `README_SENIOR_ORIGINAL.md` describe los patrones de arquitectura que la 1.3 conserva (Store, Event Bus, componentes), pero sus rutas y funciones ya no coinciden.

## Prototipo AppStudio · ronda 9

- El portal y el calendario tienen barras separadas. El título del portal usa 20 px; los controles se reducen a iconos en celular.
- Tiempo está en un desplegable con calendario incrustado. Solo Aceptar o Enter aplica el rango; Cancelar, Escape y clic afuera descartan el borrador. La ✕ limpia el borrador y Aceptar vuelve al año actual.
- Listado usa el color de categoría como borde izquierdo. Por categoría usa filas sin tarjetas, con sangría constante.
- Las acciones de las capas quedan fijas bajo la cabecera. Los campos se desplazan conservando su formulario, las validaciones y el cierre por niveles.
- AppStudio y su persistencia no se modifican. Las verificaciones usan un perfil aislado y guardan sus capturas e informe en `.ronda9-browser/`; los registros de consola van en `test-*.log`.

## Prototipo AppStudio · ronda 10

- Los roles pasan al portal, antes de Tema. Nuevo, Paneles y Tiempo inician la barra del calendario, seguidos del contexto y Calendario/Gantt.
- Se eliminan los botones Cancelar. La ✕, Escape y clic afuera conservan el cierre sin guardar.
- Por categoría no ofrece resaltar; se conserva la edición y las estrellas del alumno. Las acciones de ambas listas usan 24 px, relleno y separación.

## Validaciones de la entrega

- `npm test`: **428 pruebas correctas**, incluidas las de rango, separación de barras y acciones de las capas de la ronda 9.
- `npm run test:browser`: ejecuta `scripts/verificar-ronda10.js` en Chrome o Edge, con los archivos locales servidos mediante CDP por tuberías. No necesita abrir un puerto ni usa el almacenamiento del navegador del usuario.
- La matriz cubre ambas páginas, tres roles, anchos de 1366, 1920 y 375 px, en claro y oscuro: **36 de 36 combinaciones correctas, sin errores de consola**. El informe queda en `.ronda10-browser/resultado.json`. Se repitieron escritorio claro y celular oscuro tras ajustar la visibilidad de los avisos de validación.

**Fuera de alcance por ahora:** diseñar tablas definitivas, integrar sistemas existentes, autenticación y permisos institucionales, decidir el catálogo organizativo oficial, resolver duplicados reales de negocio o programar dependencias automáticas del Gantt.

Consulta [REVISION_FUNCIONAL_1_3.md](./REVISION_FUNCIONAL_1_3.md) para las decisiones y límites, y [PREGUNTAS_SENIOR.md](./PREGUNTAS_SENIOR.md) para los temas pendientes de contrastar.
