# Calendario Académico — frontend

Frontend local con JavaScript puro (módulos ES) y Bootstrap 5.3.8. No utiliza React, Vinext, TypeScript ni backend. No requiere instalación de paquetes ni compilación.

## Ejecutar

Con Node.js instalado:

```sh
npm start
```

Abre `http://127.0.0.1:5173/`. El proceso únicamente sirve archivos estáticos: no tiene API ni base de datos. También puede utilizarse cualquier servidor estático. Abrir `index.html` con `file://` no es compatible con la carga de módulos ES.

## Estructura

```text
assets/css/                 Estilos de aplicación e impresión
assets/vendor/bootstrap/    Bootstrap distribuido localmente
src/main.js                 Composición e inyección de dependencias
src/core/                   Store y Event Bus independientes del DOM
src/state/                  Estado inicial, acciones, reducer y selectores
src/components/             App, calendario, meses, leyenda y formularios
src/domain/                 Generación y validación de calendarios
src/data/                   Datos importados de las siete hojas visibles del Excel
src/services/               Operaciones y respaldo de datos
src/repositories/           Persistencia local intercambiable
src/utils/                  Fechas y escape seguro de texto
tests/                      Pruebas con node:test, sin dependencias
scripts/serve.js            Servidor de archivos para desarrollo
```

## Patrones

- **Store:** `createStore(reducer, initialState)` centraliza calendarios, filtros, año, día seleccionado y borradores de formularios. `getState()` devuelve estado inmutable. Los cambios pasan por `dispatch(action)`.
- **Componentes:** fábricas que exponen `mount()` y `destroy()`. `MonthGrid` también expone `render(model)`. Cada componente libera sus eventos y suscripciones al destruirse.
- **Event Bus:** `on()`, `once()`, `emit()` y funciones de cancelación. Transporta intenciones puntuales, como `calendar:daySelected`, `calendar:categorySelected`, `activity:new`, `activity:edit` y `period:new`. No guarda otra copia de los datos.
- **Reactividad:** `store.subscribe(selector, listener, options)` notifica únicamente si cambia el valor seleccionado. `sameItems` compara selecciones de varias referencias para evitar renders por cambios ajenos al componente.
- **Inyección de dependencias:** `main.js` crea y entrega Store, Event Bus, repositorio, servicios y constructor Offcanvas de Bootstrap. No hay contenedor global ni singleton del Store. El servicio acepta un generador de IDs y los componentes aceptan fábricas reemplazables.

Flujo: interacción → componente → Event Bus/servicio → acción → reducer → Store → componentes suscritos. El repositorio guarda solamente los calendarios; los filtros y formularios no se persisten.

## Funciones de esta etapa

- Calendario anual con semanas académicas, vista de actividades y navegación por año.
- Selección de periodo, filtros por categoría y detalle de actividades de un día.
- Creación de periodos de 1 a 52 semanas; creación, edición y eliminación de actividades.
- Aviso cuando pagos o evaluaciones coinciden con feriados/recesos introducidos por el usuario.
- Guardado automático en `localStorage` y descarga de respaldo JSON.

Los calendarios iniciales se importaron de las siete hojas visibles de `Calendario Academico 2026 V1 16 semanas - 15ene2026.xls`. Se conservan las fechas, los rótulos de actividad, las semanas numeradas y las referencias a hoja/celdas. Los días consecutivos con la misma actividad se agrupan sin unir huecos, domingos o feriados. La importación es una captura estática: no modifica ni sincroniza el Excel.

La vista inicial muestra «2026 REG MARZO Y REG AGOSTO». También se incluyen Admisión, los tres calendarios de ingresantes y las dos hojas PES. Las nueve hojas ocultas históricas no se importan. Las fechas de pago se toman de las tablas de pagos; los demás eventos se interpretan a partir de los formatos y la leyenda. Se distinguen texto rojo en negrita para exámenes y domingos rojos normales. Los últimos días del mes que aparecen en la primera fila se asignan a su mes real.

Los colores sin etiqueta se muestran como actividades sin clasificar. Las discrepancias de nombres PES y de feriados se conservan como observaciones junto al calendario. Los calendarios importados siguen siendo editables localmente. Los periodos nuevos proponen matrícula, clases, bienvenida, evaluaciones y cierre; sus pagos y feriados deben añadirse explícitamente.

Al actualizar desde la versión de muestra se sustituyen solo los ejemplos intactos. Los ejemplos editados y los calendarios creados por el usuario se conservan. Las importaciones existentes no se sobrescriben en cada recarga. El botón de respaldo permite guardar una copia JSON.

El importador de desarrollo `scripts/import-excel.py` requiere Python y xlrd; no es una dependencia de la aplicación. El archivo generado `src/data/excelCalendars.js` incluye el SHA-256 del original y es suficiente para ejecutar el frontend sin Python ni Excel.

En el modo de comparación, cada hoja tiene su leyenda original, con sus nombres, agrupaciones y colores propios. La interfaz conserva el matiz del Excel y aumenta su saturación para mejorar la visibilidad. Los números usan negro o blanco con contraste mínimo 4.5:1; los rellenos tramados de recuperación se representan con rayas diagonales. Las leyendas distinguen, por ejemplo, «Pagos» de «Vencimiento de cuotas». La vista combinada ofrece filtros comunes por actividad. La actualización visual de datos ya guardados conserva ediciones y eliminaciones locales.

## Selección múltiple y modos de visualización

Las casillas permiten seleccionar calendarios de forma independiente, seleccionar todos o dejar la selección vacía. Las etiquetas `REG`, `ADM`, `ING-MAR`, `ING-ABR`, `ING-AGO`, `PES` y `PES-GOT` identifican las hojas del Excel; los calendarios locales usan etiquetas `CAL-n` únicas dentro de la colección.

- **Vista combinada:** calendario con franjas continuas sobre las columnas de fechas y carriles que mantienen su posición al continuar en otra semana. Las flechas señalan continuación desde/hacia otra semana o mes; los extremos redondeados indican el inicio o fin real del evento. Cada semana aumenta su altura para mostrar todos los eventos, sin límite de carriles ni contadores «+N más». No se fusionan registros distintos aunque tengan el mismo color.
- **Comparar con Excel:** una vista anual independiente por calendario seleccionado, cada una con sus colores y leyenda de origen. Las semanas corresponden a cada hoja. Seleccionar un día limita su detalle al calendario pulsado.

La lista de actividades identifica el calendario de cada registro. Editar actúa sobre el calendario de origen; añadir permite elegir el calendario de destino entre los seleccionados. Cambiar de modo conserva la selección múltiple y limpia los filtros y el día seleccionado. La selección es estado de interfaz y se reinicia al recargar, como los demás filtros.

La cuadrícula muestra únicamente fechas y franjas, sin listas ni botones de edición entre semanas. Al seleccionar una franja, un offcanvas derecho muestra el nombre completo, calendario de origen e inicio y fin reales. «Cambiar fechas / editar» abre desde ese panel el formulario del evento correcto. Seleccionar un día muestra allí todas sus actividades. La pestaña Actividades conserva la lista completa.

El selector «Mes visible» permite trabajar en un mes a ancho completo o volver a «Todos los meses». Pulsar una fecha de pago lateral abre su mes y resalta el día, manteniendo visibles las demás coincidencias de los calendarios seleccionados.

## Calendario principal y coordinación con Tesorería

La pantalla dedica el ancho disponible al calendario. «Tesorería · Pagos» abre un offcanvas derecho y «Mis calendarios» abre otro a la izquierda, ambos con Bootstrap 5 e inyección de dependencias. En modo flotante se cierran con su botón o Escape; la selección múltiple se conserva al cerrarlos. Se retiraron las tarjetas de resumen y el encabezado decorativo; las observaciones del Excel quedan contraídas. El detalle del evento o del día se abre en otro offcanvas derecho, sin cambiar el ancho del calendario. El botón de edición abre el formulario en otro panel anclable; un detalle anclado permanece visible.

Los eventos de pago se almacenan en calendarios independientes con `kind: 'treasury'`, `department: 'Tesorería'`, `period` y `parentCalendarId`. Cada grupo académico conserva su vínculo con los calendarios de pago de sus periodos; los eventos de pago dejan de pertenecer al calendario académico. La migración local mueve los registros conservando IDs, fechas, referencias al Excel y ediciones existentes. Se ejecuta una sola vez y no reconstruye pagos eliminados.

El panel lateral muestra matrícula, cuotas y pagos ESP por periodo con sus fechas exactas. Los plazos de pago coloreados en la cuadrícula del Excel quedan en un bloque desplegable separado de los vencimientos. Los pagos ESP de enero de 2027 continúan asociados al periodo 2026-II, tal como están rotulados en el archivo.

Los calendarios de Tesorería aparecen en **Mis calendarios**, con las mismas casillas de selección que los académicos. Cada calendario de pagos se puede seleccionar solo o junto con cualquier otro; seleccionar un académico no activa automáticamente sus pagos. Al abrir la aplicación se seleccionan inicialmente el primer calendario académico y sus calendarios de pagos. La lista lateral es otra vista de los calendarios de pagos seleccionados, no una selección independiente. No hay un interruptor especial para Tesorería.

Pulsar un concepto lleva a su fecha; editar o añadir trabaja sobre el calendario de Tesorería correspondiente. Los nuevos periodos incluyen un calendario de pagos vacío para registrar las fechas posteriormente. Esta organización representa la coordinación entre áreas; no añade backend, autenticación ni un envío automático entre usuarios.

El almacenamiento es exclusivo de este navegador y origen. No existe autenticación, colaboración entre dispositivos ni sincronización entre pestañas en esta etapa. Si el navegador bloquea el almacenamiento, la interfaz lo informa y permite seguir trabajando en memoria.

## Pruebas

```sh
npm test
```

Cubren inmutabilidad, suscripciones, despacho anidado, limpieza del Event Bus, fechas, validación, persistencia y recuperación ante datos corruptos.

Bootstrap se obtuvo de su distribución oficial a través de jsDelivr: https://getbootstrap.com/docs/5.3/getting-started/download/ . Los archivos conservan el encabezado de licencia MIT. Fuente: https://github.com/twbs/bootstrap/tree/v5.3.8 .

La implementación anterior se conserva fuera de este proyecto en `../archivo/version-react-vinext/`.


## Paneles anclables

Mis calendarios, Tesorería, el detalle, el formulario de eventos y el de calendarios usan `DockablePanel`, un componente con Bootstrap Offcanvas inyectado. Los paneles flotantes permiten seguir usando el calendario. El botón Anclar los fija al lado correspondiente; Desanclar los oculta en una pestaña lateral, que los abre superpuestos al calendario. Se pueden mantener varios paneles anclados, apilados en cada lado. Cerrar conserva la preferencia de anclaje para la próxima apertura, incluso después de recargar. En pantallas pequeñas los anclados se apilan antes o después del calendario.

El estado de apertura y anclaje vive en `ui.panels` del Store. Abrir un panel flotante cierra otros flotantes, conservando los anclados. Los formularios de creación y edición ya no usan modales. La selección del calendario y los datos locales se conservan.


El borde interior de cada zona anclada permite ajustar su ancho arrastrando. Los paneles apilados comparten el ancho de su lado, como las ventanas de herramientas de una IDE. También se puede enfocar el separador y usar las flechas (Mayús para pasos mayores), Inicio/Fin para sus límites o doble clic para volver al ancho inicial. El calendario conserva un espacio mínimo y los paneles se adaptan al ancho de la ventana sin sobrescribir la medida guardada.

`localWorkspaceRepository` guarda anclaje y anchos en `calendario-academico:workspace:v1`, separado de los datos de calendarios. Mis calendarios y Tesorería recuperan su visibilidad; detalle y formularios recuerdan su anclaje para la próxima apertura, sin restaurar borradores ni selecciones de eventos. La escritura se agrupa durante el arrastre y se completa al salir o recargar. La chincheta SVG utiliza orientación y contraste para indicar su estado, con etiqueta accesible y tooltip.


Al desanclar, el panel se oculta y queda como pestaña en el borde correspondiente. Pulsar esa pestaña muestra un offcanvas sobre el calendario, conservando su ancho; volver a pulsarla, pulsar fuera o Escape lo oculta de nuevo. El contenido y los borradores se conservan mientras se alterna entre pestaña y panel. La × cierra el panel y retira la pestaña. Volver a anclar recupera su zona y ancho guardados. Las pestañas de Mis calendarios y Tesorería se restauran al recargar, inicialmente contraídas; detalle y formularios requieren contenido de la sesión y no restauran borradores.


Los encabezados permiten arrastrar cualquier panel hacia el borde izquierdo o derecho, o dentro de una zona anclada para reordenarlo. Durante el arrastre aparecen las zonas de destino y una línea de inserción. Soltar en el centro sin una zona válida o pulsar Escape cancela la operación. Los botones de la cabecera conservan su función y no inician arrastres. Al mover un panel superpuesto se ancla en el destino y conserva su contenido. La pestaña de ocultación sigue al lado elegido.

La colocación se guarda como `ui.panelOrder`, con listas ordenadas por lado, en las mismas preferencias locales. Se restaura también para los paneles contextuales cuando se vuelvan a abrir. Enfocando un encabezado, Alt + Izquierda/Derecha cambia de lado; Alt + Arriba/Abajo reordena los paneles visibles de su zona. Los tamaños guardados pertenecen a cada zona y siguen siendo ajustables desde el borde.


## Compartir la app e importar respaldos

Distribuye el ZIP completo y consulta `INSTRUCCIONES.txt`. En Windows, `INICIAR.cmd` comprueba Node.js e inicia el servidor local. No hay dependencias que instalar ni compilación. El ZIP incluye las bibliotecas vendorizadas, datos iniciales, código y pruebas; no incluye el Excel original, versiones archivadas, capturas ni datos privados de localStorage.

«Importar JSON» abre un panel anclable. Acepta el respaldo `{version: 1, calendars: [...]}`, hasta 10 MB, y muestra una revisión del número de calendarios y eventos. La importación reemplaza los datos locales después de pulsar «Importar y reemplazar» y descarga primero un respaldo de los datos actuales. Validar o cancelar el selector no modifica calendarios. Si el almacenamiento falla, se conserva el estado anterior. Las preferencias de paneles permanecen independientes.

La importación valida fechas, IDs únicos, leyendas, semanas y vínculos de Tesorería, y admite respaldos anteriores separando los pagos en sus calendarios. Los datos restaurados se marcan en la persistencia para evitar que al recargar se añadan otra vez hojas del Excel ausentes del respaldo, incluso si se importó una colección vacía.
