# Casos de uso UML · Calendario Institucional ISUR

**Sustentación: 10/12/2026.** Partida **ff66662** (46.4); revisión actualizada a **a78fa0c** (46.9), incorporado mientras se preparaba esta entrega. Los diagramas describen lo implementado, no todas las aspiraciones del Word. **Solo documentación; datos y clave consultas-v15 intactos.**

## Matriz de actores × casos

Se presenta transpuesta para poder leerla: casos en filas y actores en columnas. **✔** significa que existe un flujo permitido **dentro del alcance y las condiciones de su ficha**, no permiso global. **—**: no participa. **✔ᵀ**: preparación técnica, sin autenticación de rol en el script. **UA*** es abstracto: la marca expresa el contrato común heredado por EA/ED/AD, no un usuario adicional. Para editar anotaciones, por ejemplo, ✔ exige ser autor; AD no puede editar las ajenas por ser AD.

| Caso | Público | Alumno | CO | UA* | EA | ED | AD |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| [G01 · Administrar calendarios](#g01) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [G02 · Asociar actividades](#g02) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [G03 · Gestionar actividades](#g03) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [G04 · Organizar actividades](#g04) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [G05 · Gestionar anotaciones](#g05) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [G06 · Configurar referencias](#g06) | — | — | — | — | — | — | ✔ |
| [G07 · Importar Excel](#g07) | — | — | — | — | — | — | ✔ᵀ |
| [G08 · Consultar historial](#g08) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [G09 · Consultar programación](#g09) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| [G10 · Gestionar favoritas](#g10) | — | ✔ | — | — | — | — | — |
| [CAL-01 · Crear calendario](#cal-01) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-02 · Editar calendario](#cal-02) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-03 · Publicar calendario](#cal-03) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-04 · Elegir público](#cal-04) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-05 · Pasar a borrador](#cal-05) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-06 · Retirar calendario](#cal-06) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-07 · Recuperar calendario](#cal-07) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-08 · Replicar calendario](#cal-08) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-09 · Asignar calendario principal](#cal-09) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-10 · Agregar actividades por fechas](#cal-10) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-12 · Limpiar papelera](#cal-12) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CAL-11 · Compartir actividades](#cal-11) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-01 · Crear actividad](#act-01) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-02 · Editar actividad](#act-02) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-03 · Agregar existente](#act-03) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-04 · Retirar del calendario](#act-04) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-05 · Eliminar actividad](#act-05) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-06 · Mover fechas](#act-06) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-07 · Asignar actividad principal](#act-07) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-08 · Vincular predecesoras](#act-08) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-09 · Aceptar cruce](#act-09) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-10 · Mover sucesoras](#act-10) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [ACT-11 · Unir idénticas](#act-11) | — | — | — | — | — | — | ✔ᵀ |
| [ACT-12 · Crear a partir de otra](#act-12) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [AN-01 · Crear nota](#an-01) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [AN-02 · Editar anotación](#an-02) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [AN-03 · Crear marca](#an-03) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [AN-04 · Mover marca](#an-04) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [AN-05 · Eliminar anotación](#an-05) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [AN-06 · Consultar anotaciones](#an-06) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CFG-01 · Registrar feriado](#cfg-01) | — | — | — | — | — | — | ✔ |
| [CFG-02 · Registrar suspensión](#cfg-02) | — | — | — | — | — | — | ✔ |
| [CFG-03 · Registrar receso](#cfg-03) | — | — | — | — | — | — | ✔ |
| [CFG-04 · Reprogramar afectadas](#cfg-04) | — | — | — | — | — | — | ✔ |
| [CFG-05 · Importar Excel](#cfg-05) | — | — | — | — | — | — | ✔ᵀ |
| [CFG-06 · Gestionar categorías](#cfg-06) | — | — | — | — | — | — | ✔ |
| [CFG-07 · Registrar área](#cfg-07) | — | — | — | — | — | — | ✔ |
| [CFG-08 · Consultar historial](#cfg-08) | — | — | — | ✔ | ✔ | ✔ | ✔ |
| [CFG-09 · Consultar organización](#cfg-09) | — | — | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-01 · Consultar Meses](#con-01) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-02 · Consultar Gantt](#con-02) | — | — | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-03 · Filtrar por tiempo](#con-03) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-04 · Filtrar por calendarios](#con-04) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-05 · Filtrar por categorías](#con-05) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-06 · Filtrar por áreas](#con-06) | — | — | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-07 · Consultar detalle](#con-07) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-08 · Gestionar favoritas](#con-08) | — | ✔ | — | — | — | — | — |
| [CON-09 · Resaltar actividades](#con-09) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| [CON-10 · Consultar página pública](#con-10) | ✔ | ✔ | — | — | — | — | — |
| [CON-11 · Descargar mi calendario](#con-11) | — | ✔ | — | — | — | — | — |
| [CON-12 · Consultar listado](#con-12) | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |

## Actores, alcance y lectura UML

- **Público**: consulta pública sin escritura. **Alumno** especializa a Público e incorpora favoritas/Mi calendario y descarga ICS.
- **Consultor / Docente (CO)**: usa el rol de página administrativo para consultar también datos internos, sin editar; no ve anotaciones ni los paneles Historial, Colisiones, Gestionar categorías o Almanaque. No se confunde con el rol de página Público.
- **Usuario administrativo (UA)** es abstracto; lo especializan **EA** (trabajador de área), **ED** (director) y **AD** (administrador general). El tipo de usuario no sustituye al rol de página.
- **EA** trabaja sobre sus áreas; **ED** sobre áreas de su dirección; **AD** sobre todas. Participar como colaborador o elegir un filtro no amplía el alcance.
- El **área dueña del calendario** permite administrarlo; el **área principal de la actividad** permite editarla. Una actividad compartida se edita una sola vez para todos sus calendarios. Agregar/quitar asociación puede hacerlo el administrador del calendario **o** quien edita la actividad.
- Un calendario **institucional** no tiene área; solo AD lo administra. **No existen calendarios de dirección: posible ampliación**, pendiente de decisión y fuera del modelo implementado.
- **Calendario principal** vincula calendarios. **Actividad principal** vincula actividades (un nivel) y calcula sus fechas con hijas activas. Ninguno es una categoría o un grupo por nombre.
- Un calendario principal en borrador o administrativo oculta a sus hijos de la consulta pública, aunque estén publicados. Si el principal está retirado, la comprobación de ancestros se detiene: no produce ese ocultamiento por sí solo. Una actividad principal administrativa, en cambio, no convierte a sus hijas públicas en internas.
- **Retirar** una actividad quita asociaciones autorizadas; **Eliminar** usa eliminación lógica global (deletedAt). Ambos piden **«Confirme su acción»**. Solo los calendarios tienen papelera; Historial nunca restaura.

En UML, las asociaciones son continuas y sin punta. La generalización tiene triángulo hueco **hacia el actor general**: Alumno → Público y EA/ED/AD → UA. Los nombres de los actores abstractos van en cursiva. **«include»** va del caso base al paso obligatorio; **«extend»** va de la conducta opcional al caso base y lleva su condición. Los paquetes organizan objetivos; no son actores ni calendarios. Los permisos de una asociación se completan con la ficha y las notas, no con ocultamiento de botones.

## Diagramas para abrir en diagrams.net

Archivos XML mxGraph sin comprimir. Abrir en **app.diagrams.net → Archivo → Abrir desde → Dispositivo**; elegir el .drawio. No requiere plugins, fuentes externas ni subir código del prototipo. En Actividades usar las dos pestañas inferiores.

| Archivo | Página / diagrama | Casos |
|---|---|---:|
| [00-general.drawio](00-general.drawio) | General | 10 |
| [01-calendarios.drawio](01-calendarios.drawio) | Calendarios | 12 |
| [02-actividades.drawio](02-actividades.drawio) | Registro y asociaciones | 8 |
| [02-actividades.drawio](02-actividades.drawio) | Vínculos y anotaciones | 10 |
| [03-configuracion.drawio](03-configuracion.drawio) | Configuración e historial | 11 |
| [04-consulta.drawio](04-consulta.drawio) | Consulta | 12 |

Hay **61 casos únicos con ficha**, de los cuales 10 son objetivos generales de resumen. Hay **63 elipses** entre las seis páginas: ACT-11 y CON-05 se repiten en Configuración para mostrar la unión y FILTROS sin inventar otros casos. Ninguna página supera 12 elipses. Los actores del diagrama general fijan la jerarquía común; no todos se repiten en cada página temática.

## Diferencias verificadas frente al Word

Referencia de solo lectura: **ISUR_Especificacion_Requerimientos_29148_Revision_2_0.docx**, carpeta hermana **../Documentos/** del repositorio (04/12/2026). Se leyó el contenido de word/document.xml, incluidos los párrafos de tablas. En las diferencias siguientes **prevalece el código actual**; no se modificó el Word.

| ID | Word / contexto | Código vigente y efecto en estos casos | Evidencia |
|---|---|---|---|
| D01 | RF-10 y RF-24 reservan calendarios/papelera al AD. | EA y ED también administran calendarios de sus áreas/dirección, publican sin aprobación y recuperan su papelera. Institucional solo AD; área dueña independiente del autor. | [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js). |
| D02 | RF-10 exige que el hijo esté dentro del intervalo del principal. | saveCalendar/validateCalendarOwnership validan dueño, autorización, referencias y ciclos, pero no contención temporal entre calendarios. No se presenta como validación implementada. | [service.js](../../src/planning/service.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [domain.js](../../src/planning/domain.js). |
| D03 | RF-03 llama Retirar al retiro lógico global. RF-06 prohíbe retirar una actividad padre con hijas activas. | R46.2 usa Retirar para desasociar. Eliminar invoca deleteActivity y escribe deletedAt, no borra físicamente. La prohibición con hijas activas corresponde a Eliminar la principal, no a quitarla de un calendario. Ambas acciones confirman. | [app.js](../../src/planning/app.js) confirmRetirement, [service.js](../../src/planning/service.js) deleteActivity/associateActivities. |
| D04 | RF-12 describe replicar sin el diagnóstico por permisos. | Solo se copian actividades editables; ajenas se omiten sin asociarlas al destino. Principal de actividad no se replica. Se admite calendario vacío confirmado; copia exacta bloquea todo. | [calendarReplication.js](../../src/planning/calendarReplication.js), [service.js](../../src/planning/service.js). |
| D05 | RF-14: almanaque advierte y no impide guardar. | Feriado avisa (salvo Dictado de clases); Receso bloquea rangos de actividad. Suspensión permite dejar igual o mover seleccionadas; Receso exige mover o suspender todas las afectadas. Límites 31/366 y coincidencia prohibida solo entre iguales tipos. Réplica avisa de receso sin bloquear. | [nonWorkingDays.js](../../src/planning/nonWorkingDays.js), [reschedule.js](../../src/planning/reschedule.js), [service.js](../../src/planning/service.js). |
| D06 | RF-09 enumera FI/II/FF/IF y desfases; RF-28 posterga recalcular sucesoras. | Hay dependencias simples sin ciclos y movimiento explícito de sucesoras/cadena; no se implementan los cuatro tipos ni sus desfases. R45 añade Dejar así persistido por vínculo. No se mueve por clic afuera ni existe arrastre de barras. | [dependencies.js](../../src/planning/dependencies.js), [service.js](../../src/planning/service.js), [dependencyControls.js](../../src/components/Gantt/dependencyControls.js). |
| D07 | RF-19 muestra Inicio/Fin/Predecesoras como tabla fija. | R45 usa Días alternable a Inicio/Fin; elimina Pred. y su editor de celda. Sigue el mosaico del formulario, las flechas, Vincular/Desvincular y avisos. Opciones son preferencias independientes. | [ganttRows.js](../../src/components/Gantt/ganttRows.js), [ganttOptions.js](../../src/components/Gantt/ganttOptions.js). |
| D08 | RF-20 solo menciona estado/tipo del calendario asociado. | R46 comprueba también sus principales: borrador/administrativo oculta a sus hijos. Un principal retirado detiene esa comprobación, sin ocultarlos automáticamente. | [access.js](../../src/planning/access.js). |
| D09 | RF-22 describe TODOS estrictamente sin edición. | La consulta general/perspectiva no impone ese bloqueo global: isEditable delega en service.canEdit y el alcance de área. Ver todas las áreas no autoriza editar ajenas, pero tampoco quita el permiso propio. | [app.js](../../src/planning/app.js) isEditable, [service.js](../../src/planning/service.js) canEdit, [permissions.js](../../src/planning/permissions.js). |
| D10 | RF-26 dice gestionar direcciones, áreas y personas. | Se consulta el catálogo de direcciones/áreas/personas y se registra un área bajo una dirección existente. No hay CRUD web de direcciones/personas; no se dibuja una función inexistente. | [organization.js](../../src/planning/organization.js), [organizationSelection.js](../../src/planning/organizationSelection.js), [service.js](../../src/planning/service.js) addArea. |
| D11 | Contexto: Excel 2027 v2, cinco calendarios; RF-05 requiere área/responsable confirmados. | La base 2027 proviene del Excel Aprobado Tere y añade PES. R46.8 incorpora además los ocho calendarios 2026 a los datos locales una sola vez, sin reinicio ni cambio de v15; se preparan asignaciones/personas de demostración sin un flujo de confirmación institucional. La unión va por nombre+fechas+área y compatibilidad, antes de asignar personas demo. | [domain.js](../../src/planning/domain.js), [activityMerge.js](../../src/planning/activityMerge.js), [demoAssignments.js](../../src/planning/demoAssignments.js), [data2026.js](../../src/planning/data2026.js), [README.md](../../README.md). |
| D12 | RT-02/03 plantean integración con usuarios y Oracle 11g. | El prototipo usa roles/usuarios simulados y almacenamiento local consultas-v15; no se documentan autenticación institucional ni persistencia Oracle como casos implementados. | [users.js](../../src/planning/users.js), [repository.js](../../src/planning/repository.js), [storageKeys.js](../../src/planning/storageKeys.js). |

| D13 | RF-18 describe categorías con actividades padre debajo. | R46.5 pide processes:false al árbol: el panel FILTROS muestra solo categorías; no lista principales ni hijas. Los procesos continúan en detalle, listado y Gantt. | [activityTree.js](../../src/planning/activityTree.js), [app.js](../../src/planning/app.js). |

| D14 | RF-24 describe recuperar calendarios desde Papelera. | R46.9 añade Limpiar papelera: confirma, marca purgedAt en retirados administrables y deja historial EL; esos calendarios ya no se recuperan. Las actividades se conservan. | [calendarTrash.js](../../src/planning/calendarTrash.js), [service.js](../../src/planning/service.js). |

### Precisiones respecto del pedido y límites

- El contexto cita R46.1 (selector oculto salvo usuarios=1), pero desde **46.4** se muestra normalmente; **usuarios=0** lo oculta. Se verifica en [userSelection.js](../../src/planning/userSelection.js). **Es una herramienta de prueba y NO un caso de uso**, visible u oculta. No se modificó.
- **Importar Excel** se incluye porque fue solicitado, pero se rotula como preparación técnica. No hay carga de .xlsx por interfaz ni autenticación de AD en el script. No se agrega un actor de producción ficticio: AD figura como responsable de coordinar esa preparación, con marca técnica en matriz/diagramas. La unión automática ocurre en createReferencePlanning después del JSON, no como botón de fusión manual.
- **FILTROS** tiene Calendarios, Categorías y, en administración, Organización. **Gestionar categorías** es otro panel, solo modificable por AD. Desde R46.5, Categorías muestra solo categorías, sin procesos. Los diagramas diferencian consultar de configurar.
- **Resaltar** no es exclusivo del alumno: también está en el listado general para los otros roles; **favoritas e ICS sí son exclusivos del Alumno**. El detalle público tampoco muestra exactamente los mismos campos que el de alumno.
- **Anotaciones**: no se dibujan en Gantt ni llegan a público/alumno. Solo el autor edita. ED puede mover marcas de su dirección; AD no mueve una ajena solo por rango. Existe además la excepción de eliminación por área si el autor dejó esa dirección; ver AN-05.
- **Agregar existentes por fechas** exige contención completa; no basta tocar un día del calendario. Crear calendario y luego asociar son llamadas sucesivas. No se promete una transacción conjunta ni fusión silenciosa.
- **Posible ampliación:** calendarios de dirección. No existe dirección dueña de calendario en el código y no se incluye como capacidad vigente.

## Fichas de casos de uso

Los Gxx resumen paquetes; las fichas detalladas explican cada operación. Todos los flujos tienen entre tres y seis pasos. Las precondiciones y la regla de permiso son acumulativas. Cancelar una confirmación no ejecuta la acción; los errores de validación impiden el guardado correspondiente.

<a id="g01"></a>
### G01 · Administrar calendarios

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Página administrativa y área autorizada.

**Flujo principal:**

1. Consultar calendario y área dueña.
2. Elegir la operación de gestión.
3. Completar datos y confirmar; revisar resultado.

**Postcondición:** Calendario administrado con trazabilidad.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** Detalle: CAL-01 a CAL-12. No existen calendarios de dirección.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="g02"></a>
### G02 · Asociar actividades

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad y calendario destino vigentes.

**Flujo principal:**

1. Consultar existentes y elegir destino.
2. Agregar o quitar asociaciones autorizadas.
3. Confirmar y verificar ids sin duplicados.

**Postcondición:** Mismos registros compartidos, sin copiar ni borrar actividades.

**Regla de permiso:** Puede asociar o desasociar quien administra el calendario O quien puede editar la actividad. Solo se modifica calendarIds, sin conceder edición del contenido.

**Reglas y alcance:** Detalle: ACT-03/04 y CAL-10/11.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="g03"></a>
### G03 · Gestionar actividades

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad dentro del alcance para crear, editar o eliminar.

**Flujo principal:**

1. Buscar o iniciar actividad.
2. Completar datos o distinguir Retirar de Eliminar.
3. Atender validaciones y confirmar.

**Postcondición:** Datos o asociaciones actualizados según la operación.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** Retirar asociaciones usa G02; detalle ACT-01 a ACT-06 y ACT-12.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="g04"></a>
### G04 · Organizar actividades

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad modificada editable.

**Flujo principal:**

1. Abrir principal o predecesoras.
2. Asignar relaciones sin ciclos.
3. Guardar y decidir cruces explícitamente.

**Postcondición:** Jerarquía y vínculos coherentes; principal recalculada.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** Detalle ACT-07 a ACT-10. Mover una cadena requiere permiso sobre todas las afectadas.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="g05"></a>
### G05 · Gestionar anotaciones

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Administración, origen autorizado y calendario para nota de área.

**Flujo principal:**

1. Consultar o iniciar marca/nota.
2. Introducir contenido y colocar en un día.
3. Editar, mover o eliminar según permiso específico.

**Postcondición:** Anotación con autor; no es actividad ni produce colisiones.

**Regla de permiso:** Solo en administración; EA, ED y AD según origen/autoría. CO no ve ni crea anotaciones. Los permisos específicos de la ficha prevalecen sobre el mero rango.

**Reglas y alcance:** Detalle AN-01 a AN-06.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="g06"></a>
### G06 · Configurar referencias

**Actores:** Administrador general (AD).

**Precondición:** Página administrativa con AD.

**Flujo principal:**

1. Abrir Almanaque, Gestionar categorías u Organización.
2. Registrar referencias implementadas.
3. Resolver validaciones y confirmar.

**Postcondición:** Referencias actualizadas con historial.

**Regla de permiso:** Solo AD modifica estas referencias; CO/EA/ED pueden tener consulta, pero eso no autoriza escritura.

**Reglas y alcance:** Detalle CFG-01 a CFG-04, CFG-06 y CFG-07. No se promete CRUD de direcciones/personas inexistente en pantalla.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="g07"></a>
### G07 · Importar Excel

**Actores:** Administrador general (AD).

**Precondición:** Acceso técnico al repositorio y Excel fuente.

**Flujo principal:**

1. Ejecutar el importador en preparación.
2. Revisar JSON, omisiones y unión de idénticas.
3. Validar la base preparada sin sustituir datos guardados silenciosamente.

**Postcondición:** Fuente preparada y revisable.

**Regla de permiso:** Operación técnica de preparación atribuida al AD como responsable de la entrega. El script no comprueba rol: no es autorización implementada ni una carga de Excel desde la web.

**Reglas y alcance:** Detalle CFG-05 y ACT-11. El importador no se ejecutó en esta ronda.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js), [importar-2027.mjs](../../scripts/importar-2027.mjs), [importar-2026.mjs](../../scripts/importar-2026.mjs).

<a id="g08"></a>
### G08 · Consultar historial

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Panel autorizado en administración.

**Flujo principal:**

1. Abrir Historial o historial de actividad.
2. Filtrar por texto, calendario o acción.
3. Leer autor, fecha y cambios; cerrar.

**Postcondición:** Consulta sin deshacer ni restaurar.

**Regla de permiso:** EA, ED y AD consultan Historial sin exigir edición de las actividades. CO/Público/Alumno no acceden. Las anotaciones históricas respetan la dirección del lector; el panel es solo consulta.

**Reglas y alcance:** No exige editar las actividades consultadas. CO no accede. Detalle CFG-08; anotaciones históricas se filtran por dirección.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="g09"></a>
### G09 · Consultar programación

**Actores:** Público; Alumno; Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Página cargada y rol definido.

**Flujo principal:**

1. Abrir Meses/listado o Gantt autorizado.
2. Filtrar y seleccionar actividad.
3. Consultar datos permitidos sin modificarlos.

**Postcondición:** Vistas coherentes con rol y filtros.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** Detalle CON-01 a CON-07, CON-09/10/12.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="g10"></a>
### G10 · Gestionar favoritas

**Actores:** Alumno.

**Precondición:** Alumno y actividad consultable.

**Flujo principal:**

1. Marcar o quitar estrella.
2. Activar Mi calendario.
3. Cambiar filtros conservando favoritas.

**Postcondición:** Favoritas locales, sin historial institucional.

**Regla de permiso:** Solo Alumno y actividades consultables. Es una preferencia/exportación local; no cambia actividades ni historial institucional.

**Reglas y alcance:** Detalle CON-08; descarga opcional en CON-11.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [access.js](../../src/planning/access.js), [app.js](../../src/planning/app.js).

<a id="cal-01"></a>
### CAL-01 · Crear calendario

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Permiso para crear y área dueña elegible.

**Flujo principal:**

1. Abrir Agregar e indicar nombre único e intervalo.
2. Elegir área y opcionalmente grupo, principal o existentes.
3. Guardar en borrador o continuar con Publicar.

**Postcondición:** Calendario con autor histórico y área dueña.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** EA con un área la recibe automáticamente; con varias elige. ED elige un área de su dirección; AD cualquiera o Institucional.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-02"></a>
### CAL-02 · Editar calendario

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Calendario vigente administrable.

**Flujo principal:**

1. Abrir edición y revisar dueño.
2. Cambiar nombre, intervalo o grupo y los campos autorizados.
3. Guardar y comprobar que conserva asociaciones.

**Postcondición:** Calendario actualizado sin cambiar su autor original.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** Solo AD convierte a/desde institucional. ED transfiere entre sus áreas; EA no cambia el dueño.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-03"></a>
### CAL-03 · Publicar calendario

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Calendario administrable en borrador.

**Flujo principal:**

1. Elegir Publicar.
2. Elegir público mediante CAL-04.
3. Confirmar y verificar estado.

**Postcondición:** Publicado para el público elegido, sujeto al calendario principal.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** EA/ED no requieren aprobación del director.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-04"></a>
### CAL-04 · Elegir público

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Paso de publicación autorizado.

**Flujo principal:**

1. Abrir la elección de público.
2. Elegir Todos o Solo administración.
3. Aceptar y completar publicación.

**Postcondición:** Tipo academic o administrative elegido.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** Un calendario público no vuelve públicas sus actividades internas.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-05"></a>
### CAL-05 · Pasar a borrador

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Calendario administrable publicado.

**Flujo principal:**

1. Abrir el menú.
2. Elegir pasar a borrador.
3. Verificar estado y desaparición de la página pública.

**Postcondición:** Tipo conservado; calendario e hijos no visibles al público.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** La cadena de principales también se comprueba para el alumno.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-06"></a>
### CAL-06 · Retirar calendario

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Calendario administrable vigente.

**Flujo principal:**

1. Elegir Retirar.
2. Leer que va a la papelera y conserva asociaciones.
3. Confirmar y comprobar su presencia en papelera.

**Postcondición:** Calendario con deletedAt, sin borrar actividades ni notas.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** Un principal retirado NO oculta por sí mismo a sus calendarios hijos; access.js detiene allí la cadena. No confundir con borrador. La limpieza posterior de Papelera impide recuperarlo; ver CAL-12.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-07"></a>
### CAL-07 · Recuperar calendario

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Retirado administrable visible en papelera, sin purgedAt.

**Flujo principal:**

1. Buscar por nombre y elegir Recuperar.
2. Si hay choque, introducir un nombre único.
3. Confirmar y comprobar estado/asociaciones.

**Postcondición:** Se quita el retiro y se registra Recuperación (RS).

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** Solo desde Papelera; Historial no recupera nada.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-08"></a>
### CAL-08 · Replicar calendario

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Origen accesible desde su menú y permiso para crear destino.

**Flujo principal:**

1. Definir nombre, fecha desplazada y área.
2. Revisar propias seleccionadas y ajenas omitidas.
3. Confirmar réplica o calendario vacío y revisar avisos.

**Postcondición:** Calendario nuevo con copias independientes, o rechazo completo si hay duplicados exactos.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** Solo se copian actividades editables; AD copia todas las candidatas. No se copian principales de actividad, parentId, notas, marcas o favoritas. Copias en receso se avisan al final sin bloquear. Sin desplazamiento, un duplicado exacto se bloquea.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-09"></a>
### CAL-09 · Asignar calendario principal

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Calendario editable y principal vigente autorizado.

**Flujo principal:**

1. Abrir Calendario principal.
2. Elegir un principal permitido o quitar la relación.
3. Guardar tras validar referencia y ausencia de ciclos.

**Postcondición:** Relación entre calendarios, distinta de actividad principal.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** Se exige administrar el principal; solo AD crea hijos bajo institucionales. No se valida que las fechas del hijo estén contenidas en el principal.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-10"></a>
### CAL-10 · Agregar actividades por fechas

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Creación de calendario con opción de existentes marcada.

**Flujo principal:**

1. Definir intervalo y marcar Agregar las actividades existentes de estas fechas.
2. Guardar el calendario.
3. Asociar las vigentes contenidas completamente y revisar lista.

**Postcondición:** Ids conservados; puede quedar vacío si no hay coincidencias.

**Regla de permiso:** Puede asociar o desasociar quien administra el calendario O quien puede editar la actividad. Solo se modifica calendarIds, sin conceder edición del contenido.

**Reglas y alcance:** Regla exacta: a.start >= c.start y a.end <= c.end. Un cruce parcial no basta. Guardar calendario y asociar son llamadas sucesivas, no una transacción conjunta.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-12"></a>
### CAL-12 · Limpiar papelera

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Papelera con calendarios retirados administrables y no limpiados.

**Flujo principal:**

1. Abrir Papelera y elegir Limpiar papelera.
2. Leer «Confirme su acción» y que no se podrán recuperar.
3. Confirmar y comprobar la desaparición de los retirados autorizados.

**Postcondición:** Calendarios marcados con purgedAt; historial EL por cada uno, sin recuperación.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** R46.9 conserva registros para la trazabilidad, pero los excluye de Papelera/Recuperar. No elimina las actividades ni amplía el alcance.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cal-11"></a>
### CAL-11 · Compartir actividades

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Origen accesible y permiso para crear destino.

**Flujo principal:**

1. Elegir Nuevo calendario con las mismas actividades.
2. Indicar nombre único y área autorizada.
3. Guardar y revisar ids y fechas.

**Postcondición:** Nuevo borrador con las mismas actividades, sin copiarlas.

**Regla de permiso:** EA administra calendarios de sus áreas; ED los de áreas de su dirección; AD todos. Sin área es institucional y solo AD. Administrar el calendario no concede edición de actividades ajenas.

**Reglas y alcance:** A diferencia de Replicar, no aumenta la cantidad de actividades. Asociar no concede edición sobre contenido ajeno.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [calendarOwnership.js](../../src/planning/calendarOwnership.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="act-01"></a>
### ACT-01 · Crear actividad

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Área principal autorizada y responsable de esa área.

**Flujo principal:**

1. Abrir Actividad e indicar nombre, fechas, categoría opcional y tipo.
2. Elegir área/persona responsable, colaboradoras y calendarios opcionales.
3. Atender duplicados/avisos y guardar.

**Postcondición:** Actividad con id propio e historial, en cero o varios calendarios.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** Nombre normalizado y fechas exactas duplicadas se bloquean. Si solo se cruzan se avisa; fechas separadas son válidas. Receso bloquea; feriados avisan salvo Dictado de clases.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="act-02"></a>
### ACT-02 · Editar actividad

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad vigente editable.

**Flujo principal:**

1. Abrir formulario desde detalle, listado o Gantt.
2. Cambiar datos autorizados y revisar asociaciones.
3. Atender validaciones y guardar.

**Postcondición:** El único registro cambia en todos sus calendarios.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** La pertenencia a un calendario no concede permiso para editarla. Se valida el alcance antes y después de una reasignación.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="act-03"></a>
### ACT-03 · Agregar existente

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad consultable y calendario destino vigente.

**Flujo principal:**

1. Abrir Catálogo, elegir destino y buscar.
2. Marcar una o varias actividades y revisar las ya incluidas.
3. Aceptar aviso de cambios compartidos y asociar.

**Postcondición:** Mismos ids asociados, sin duplicados ni copia de datos.

**Regla de permiso:** Puede asociar o desasociar quien administra el calendario O quien puede editar la actividad. Solo se modifica calendarIds, sin conceder edición del contenido.

**Reglas y alcance:** Una hija de otra área sigue bajo su principal. Una asociación repetida no se agrega.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="act-04"></a>
### ACT-04 · Retirar del calendario

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad con asociaciones removibles autorizadas.

**Flujo principal:**

1. Elegir calendario y abrir Retirar o Quitar del calendario concreto.
2. Revisar las asociaciones autorizadas que coinciden con los elegidos; si no hay coincidencias se toman todas las autorizadas.
3. Responder «Confirme su acción» y confirmar Retirar.

**Postcondición:** Solo se quitan asociaciones; sigue vigente en otros calendarios o sin calendario.

**Regla de permiso:** Puede asociar o desasociar quien administra el calendario O quien puede editar la actividad. Solo se modifica calendarIds, sin conceder edición del contenido.

**Reglas y alcance:** Si hay coincidencias con calendarios elegidos, solo se toman esas asociaciones; en caso contrario se toman todas las removibles. Sin asociación removible no hay retiro; a quien edita se le puede ofrecer Eliminar.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="act-05"></a>
### ACT-05 · Eliminar actividad

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad editable; si es principal no tiene hijas activas.

**Flujo principal:**

1. Elegir Eliminar en las acciones.
2. Leer «Confirme su acción» y que se borra la actividad.
3. Confirmar y comprobar que desaparece de todas las vistas.

**Postcondición:** Eliminación lógica mediante deletedAt, con historial y sin papelera de actividades.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** No hay borrado físico ni recuperación desde Historial. Eliminar una principal con hijas activas se bloquea; primero se eliminan/desvinculan las hijas de la principal.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="act-06"></a>
### ACT-06 · Mover fechas

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad editable sin fechas calculadas por hijas activas.

**Flujo principal:**

1. Abrir edición y cambiar inicio/fin.
2. Resolver avisos y validaciones.
3. Guardar y revisar el recálculo de la principal.

**Postcondición:** Fechas nuevas; principal ajustada automáticamente.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** No hay arrastre de barras. El recálculo de una principal ajena se permite solo si las nuevas fechas son exactamente las calculadas; no autoriza editar otros campos.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="act-07"></a>
### ACT-07 · Asignar actividad principal

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Hija nueva o existente dentro del alcance y principal vigente que no produzca otro nivel.

**Flujo principal:**

1. Buscar Actividad principal en la hija.
2. Elegirla o quitarla sin heredar área/categoría/calendarios/tipo.
3. Guardar y revisar fechas calculadas.

**Postcondición:** Relación de un nivel, sin ciclos y con fechas recalculadas.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** Se exige editar la hija, no la principal para su recálculo. Una hija pública puede verse suelta si su principal administrativa no es consultable.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js), [activityParents.js](../../src/planning/activityParents.js).

<a id="act-08"></a>
### ACT-08 · Vincular predecesoras

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Sucesora editable y predecesoras vigentes consultables.

**Flujo principal:**

1. Abrir el mosaico Predecesoras o marcar actividades propias en Gantt.
2. Agregar/quitar vínculos sin repetidos ni ciclos.
3. Guardar y revisar flechas con avisos.

**Postcondición:** Vínculos e historial registrados, sin decidir por un clic fuera.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** La relación pertenece a la sucesora; se valida todo el lote. No hay celda Pred. Desvincular limpia acceptedOverlapIds del vínculo quitado.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js), [dependencies.js](../../src/planning/dependencies.js).

<a id="act-09"></a>
### ACT-09 · Aceptar cruce

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Cruce pendiente y sucesora editable.

**Flujo principal:**

1. Enfocar o pasar sobre la flecha.
2. Elegir Dejar así.
3. Comprobar punteado e historial.

**Postcondición:** acceptedOverlapIds guardado sin cambiar fechas; aviso resuelto.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** Puede aceptarse una predecesora ajena si se edita la sucesora. La decisión persiste por vínculo y se limpia al desvincular.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js), [dependencies.js](../../src/planning/dependencies.js).

<a id="act-10"></a>
### ACT-10 · Mover sucesoras

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Cruce y permiso sobre toda la cadena que se movería.

**Flujo principal:**

1. Elegir Mover en la flecha o la propuesta explícita.
2. Validar cadena y atender aviso de feriados.
3. Guardar todo y revisar fechas/historial.

**Postcondición:** Sucesora y cadena movidas conservando duración, o rechazo completo.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** Otra área fuera del alcance o un receso bloquea todo. Se respetan cruces aceptados. No es un motor automático de ruta crítica, tipos FI/II/FF/IF o desfases.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js), [dependencies.js](../../src/planning/dependencies.js).

<a id="act-11"></a>
### ACT-11 · Unir idénticas

**Actores:** Administrador general (AD).

**Precondición:** Preparación técnica de la base desde registros con área asignada.

**Flujo principal:**

1. Agrupar nombre normalizado, inicio, fin y área.
2. Verificar compatibilidad de categoría/tipo/colaboradoras/predecesoras.
3. Unir ids/orígenes compatibles y registrar conflictos.

**Postcondición:** Una actividad compartida conserva primer id y todos los orígenes.

**Regla de permiso:** Operación técnica de preparación atribuida al AD como responsable de la entrega. El script no comprueba rol: no es autorización implementada ni una carga de Excel desde la web.

**Reglas y alcance:** Automático en createReferencePlanning, no una fusión manual de datos guardados. No une fechas distintas, áreas distintas ni registros incompatibles; asigna personas demo después.

**Evidencia:** [activityMerge.js](../../src/planning/activityMerge.js), [domain.js](../../src/planning/domain.js), [importar-2027.mjs](../../scripts/importar-2027.mjs), [importar-2026.mjs](../../scripts/importar-2026.mjs).

<a id="act-12"></a>
### ACT-12 · Crear a partir de otra

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Una fuente editable seleccionada y calendario destino elegido.

**Flujo principal:**

1. Elegir Crear a partir de esta en Catálogo.
2. Dar inicio nuevo y revisar duración/datos reutilizados.
3. Guardar con validaciones de actividad nueva.

**Postcondición:** Otro id, solo en destino, sin principal ni dependencias copiadas.

**Regla de permiso:** EA edita el área principal propia; ED las áreas principales de su dirección; AD todas. Colaborar no concede edición. El cambio completo se valida antes de guardar.

**Reglas y alcance:** catalogActivityDraft exige edición de la fuente: poder consultarla no basta. No se vuelve hija de la actividad usada como base.

**Evidencia:** [permissions.js](../../src/planning/permissions.js), [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="an-01"></a>
### AN-01 · Crear nota

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Origen válido; EA tiene calendario elegido.

**Flujo principal:**

1. Abrir Nota e indicar hasta 150 caracteres.
2. EA elige calendario si hay varios; ED usa dirección y AD elige dirección.
3. Aceptar y colocar en un día; Escape cancela sin crear.

**Postcondición:** Nota con autor, de área con calendario o de dirección sin calendario.

**Regla de permiso:** Solo en administración; EA, ED y AD según origen/autoría. CO no ve ni crea anotaciones. Los permisos específicos de la ficha prevalecen sobre el mero rango.

**Reglas y alcance:** EA crea desde su área. ED desde su dirección. AD elige dirección. Sin calendario elegido, EA recibe «Debes elegir un calendario».

**Evidencia:** [annotations.js](../../src/planning/annotations.js), [app.js](../../src/planning/app.js).

<a id="an-02"></a>
### AN-02 · Editar anotación

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Anotación visible de la que el usuario es autor.

**Flujo principal:**

1. Abrir el detalle.
2. Editar texto y, si es nota, fin (también con la manija de Meses).
3. Guardar tras validar contenido y rango.

**Postcondición:** Texto/fin actualizados; inicio, origen y tipo inmutables; historial ED.

**Regla de permiso:** Solo en administración; EA, ED y AD según origen/autoría. CO no ve ni crea anotaciones. Los permisos específicos de la ficha prevalecen sobre el mero rango.

**Reglas y alcance:** Solo autor autorizado; AD/ED no editan la ajena por rango. Una marca sigue siendo de un día y no se alarga como nota.

**Evidencia:** [annotations.js](../../src/planning/annotations.js), [app.js](../../src/planning/app.js).

<a id="an-03"></a>
### AN-03 · Crear marca

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Página administrativa y origen autorizado.

**Flujo principal:**

1. Abrir Marca e indicar nombre de hasta 150 caracteres.
2. AD elige dirección; EA/ED usan su origen.
3. Colocar la banderita en un día disponible de esa dirección.

**Postcondición:** Marca de un día, sin calendario, con autor.

**Regla de permiso:** Solo en administración; EA, ED y AD según origen/autoría. CO no ve ni crea anotaciones. Los permisos específicos de la ficha prevalecen sobre el mero rango.

**Reglas y alcance:** Una por fecha y dirección efectiva, incluso si una viene de área y otra de dirección.

**Evidencia:** [annotations.js](../../src/planning/annotations.js), [app.js](../../src/planning/app.js).

<a id="an-04"></a>
### AN-04 · Mover marca

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Marca visible y usuario autor o ED de esa dirección.

**Flujo principal:**

1. Abrir detalle y elegir Mover.
2. Colocar la banderita en otro día.
3. Guardar si no duplica fecha/dirección.

**Postcondición:** Inicio y fin cambian juntos; historial ED.

**Regla de permiso:** Solo en administración; EA, ED y AD según origen/autoría. CO no ve ni crea anotaciones. Los permisos específicos de la ficha prevalecen sobre el mero rango.

**Reglas y alcance:** Autor o ED de la misma dirección. AD no mueve una marca ajena solo por su rango; sí la suya.

**Evidencia:** [annotations.js](../../src/planning/annotations.js), [app.js](../../src/planning/app.js).

<a id="an-05"></a>
### AN-05 · Eliminar anotación

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Anotación visible y permiso de eliminación.

**Flujo principal:**

1. Abrir detalle y elegir Eliminar.
2. Leer y aceptar la confirmación.
3. Comprobar desaparición y constancia histórica.

**Postcondición:** Anotación eliminada de la colección; historial EL.

**Regla de permiso:** Solo en administración; EA, ED y AD según origen/autoría. CO no ve ni crea anotaciones. Los permisos específicos de la ficha prevalecen sobre el mero rango.

**Reglas y alcance:** Autor, ED de la dirección o AD. Además un EA de su área original puede eliminar si el autor salió de esa dirección o dejó de existir.

**Evidencia:** [annotations.js](../../src/planning/annotations.js), [app.js](../../src/planning/app.js).

<a id="an-06"></a>
### AN-06 · Consultar anotaciones

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Página administrativa y usuario no consultor.

**Flujo principal:**

1. Abrir Meses y aplicar calendarios.
2. Ver las de su dirección; AD ve todas.
3. Consultar detalle o vista previa del día.

**Postcondición:** Consulta según dirección y calendario sin escritura.

**Regla de permiso:** Solo en administración; EA, ED y AD según origen/autoría. CO no ve ni crea anotaciones. Los permisos específicos de la ficha prevalecen sobre el mero rango.

**Reglas y alcance:** CO y páginas Público/Alumno no las reciben. Nota de área: calendario no retirado y elegido, o ningún calendario elegido. Marca/nota de dirección ignora ese filtro. Notas vuelven al recuperar calendario; no se dibujan en Gantt.

**Evidencia:** [annotations.js](../../src/planning/annotations.js), [app.js](../../src/planning/app.js).

<a id="cfg-01"></a>
### CFG-01 · Registrar feriado

**Actores:** Administrador general (AD).

**Precondición:** Tipo Feriado y rango válido de hasta 31 días.

**Flujo principal:**

1. Indicar nombre, fechas y recurrencia.
2. Revisar afectadas y aceptar/cancelar el aviso.
3. Guardar y comprobar el almanaque.

**Postcondición:** Feriado registrado sin mover actividades.

**Regla de permiso:** Solo AD modifica estas referencias; CO/EA/ED pueden tener consulta, pero eso no autoriza escritura.

**Reglas y alcance:** Solo se prohíbe coincidir con otro del mismo tipo. Dictado de clases se exceptúa del aviso; al guardar actividad también avisa por feriados.

**Evidencia:** [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js), [nonWorkingDays.js](../../src/planning/nonWorkingDays.js), [reschedule.js](../../src/planning/reschedule.js).

<a id="cfg-02"></a>
### CFG-02 · Registrar suspensión

**Actores:** Administrador general (AD).

**Precondición:** Rango válido de hasta 366 días.

**Flujo principal:**

1. Indicar nombre, fechas y recurrencia.
2. Elegir Seguir sin cambios o Reprogramar las marcadas.
3. Confirmar pausa y decisiones en conjunto.

**Postcondición:** Solo las elegidas se mueven; historial con causa.

**Regla de permiso:** Solo AD modifica estas referencias; CO/EA/ED pueden tener consulta, pero eso no autoriza escritura.

**Reglas y alcance:** No se listan principales calculadas; se resuelven sus hijas y recalculan. Un año variable nuevo solo afecta a ese año.

**Evidencia:** [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js), [nonWorkingDays.js](../../src/planning/nonWorkingDays.js), [reschedule.js](../../src/planning/reschedule.js).

<a id="cfg-03"></a>
### CFG-03 · Registrar receso

**Actores:** Administrador general (AD).

**Precondición:** Rango válido de hasta 366 días.

**Flujo principal:**

1. Indicar nombre, fechas y recurrencia.
2. En cada afectada elegir Reprogramar o Suspender.
3. Confirmar pausa y todas las decisiones.

**Postcondición:** Pausa guardada y afectadas movidas completas o eliminadas lógicamente.

**Regla de permiso:** Solo AD modifica estas referencias; CO/EA/ED pueden tener consulta, pero eso no autoriza escritura.

**Reglas y alcance:** No existe Seguir sin cambios. Guardar/mover dentro de receso se bloquea; réplica es excepción con aviso final.

**Evidencia:** [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js), [nonWorkingDays.js](../../src/planning/nonWorkingDays.js), [reschedule.js](../../src/planning/reschedule.js).

<a id="cfg-04"></a>
### CFG-04 · Reprogramar afectadas

**Actores:** Administrador general (AD).

**Precondición:** Diálogo de pausa con actividades marcadas para mover.

**Flujo principal:**

1. Revisar las seleccionadas, sin principales calculadas.
2. Aplicar empuje y evitar recesos posteriores.
3. Guardar pausa/movimientos y recalcular principales.

**Postcondición:** Resultado completo o rechazo sin guardar parcialmente.

**Regla de permiso:** Solo AD modifica estas referencias; CO/EA/ED pueden tener consulta, pero eso no autoriza escritura.

**Reglas y alcance:** Suspensión: si empezó antes, alarga fin; si empezó dentro, mueve completa. Receso: siempre completa después de la pausa. Días corridos, sin partir ni empujar sucesoras por dependencias.

**Evidencia:** [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js), [nonWorkingDays.js](../../src/planning/nonWorkingDays.js), [reschedule.js](../../src/planning/reschedule.js).

<a id="cfg-05"></a>
### CFG-05 · Importar Excel

**Actores:** Administrador general (AD).

**Precondición:** Excel fuente y entorno técnico disponibles.

**Flujo principal:**

1. Ejecutar scripts/importar-2027.mjs o importar-2026.mjs según el año, con la ruta y opcionalmente --check.
2. Revisar hojas visibles, registros fechados y omisiones.
3. Preparar base desde JSON y ejecutar ACT-11 automáticamente.

**Postcondición:** Fuente/revisión preparadas, sin reinicio automático de v15.

**Regla de permiso:** Operación técnica de preparación atribuida al AD como responsable de la entrega. El script no comprueba rol: no es autorización implementada ni una carga de Excel desde la web.

**Reglas y alcance:** El script genera JSON; la unión sucede al construir la semilla en domain.js. Importar datos (.json) de prueba es una utilidad distinta; no hay botón para subir Excel.

**Evidencia:** [domain.js](../../src/planning/domain.js), [activityMerge.js](../../src/planning/activityMerge.js), [importar-2027.mjs](../../scripts/importar-2027.mjs), [importar-2026.mjs](../../scripts/importar-2026.mjs).

<a id="cfg-06"></a>
### CFG-06 · Gestionar categorías

**Actores:** Administrador general (AD).

**Precondición:** AD en panel Gestionar categorías.

**Flujo principal:**

1. Crear nombre/color o elegir una categoría existente.
2. Desactivar/reactivar cuando proceda y revisar afectadas.
3. Confirmar y comprobar clasificación.

**Postcondición:** Categoría actualizada; desactivar deja actividades sin clasificar.

**Regla de permiso:** Solo AD modifica estas referencias; CO/EA/ED pueden tener consulta, pero eso no autoriza escritura.

**Reglas y alcance:** Reactivar no restaura antiguas asignaciones. No confundir con Categorías en FILTROS, que consulta sin gestionar.

**Evidencia:** [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cfg-07"></a>
### CFG-07 · Registrar área

**Actores:** Administrador general (AD).

**Precondición:** Dirección existente y AD.

**Flujo principal:**

1. Abrir Agregar área.
2. Indicar nombre no repetido dentro de su dirección.
3. Guardar y comprobar en catálogos/filtros.

**Postcondición:** Nueva área vinculada a dirección, con historial.

**Regla de permiso:** Solo AD modifica estas referencias; CO/EA/ED pueden tener consulta, pero eso no autoriza escritura.

**Reglas y alcance:** No hay CRUD web de direcciones/personas. Son catálogos de referencia/demostración; no se promete una gestión no implementada.

**Evidencia:** [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cfg-08"></a>
### CFG-08 · Consultar historial

**Actores:** Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Panel autorizado en administración.

**Flujo principal:**

1. Abrir historial general o de actividad.
2. Filtrar acción, calendario o texto.
3. Leer autor/fecha/cambios sin restaurar.

**Postcondición:** Planificación intacta.

**Regla de permiso:** EA, ED y AD consultan Historial sin exigir edición de las actividades. CO/Público/Alumno no acceden. Las anotaciones históricas respetan la dirección del lector; el panel es solo consulta.

**Reglas y alcance:** Consulta no exige editar la actividad. CO no accede; las anotaciones se filtran por dirección. Recuperar calendarios solo desde Papelera.

**Evidencia:** [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="cfg-09"></a>
### CFG-09 · Consultar organización

**Actores:** Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Página administrativa y panel Organización.

**Flujo principal:**

1. Desplegar direcciones y áreas.
2. Consultar catálogo y buscar.
3. Contrastar sin asumir permisos por seleccionar un área.

**Postcondición:** Estructura consultada sin cambiar responsables ni dueños.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** Solo rol de página administrativo, incluido CO. Solo AD registra áreas. Dirección agrupa áreas y da alcance a ED; no es dueña directa de calendarios.

**Evidencia:** [service.js](../../src/planning/service.js), [app.js](../../src/planning/app.js).

<a id="con-01"></a>
### CON-01 · Consultar Meses

**Actores:** Público; Alumno; Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Datos cargados y rol de página definido.

**Flujo principal:**

1. Abrir Meses.
2. Revisar días, actividades y almanaque filtrados.
3. Seleccionar actividad o día para detalle.

**Postcondición:** Consulta sin modificar actividades.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** Las actividades principales no ocupan días; se muestran hijas y sueltas según su visibilidad.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-02"></a>
### CON-02 · Consultar Gantt

**Actores:** Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Página administrativa en computadora.

**Flujo principal:**

1. Elegir Gantt y escala Año/Mes/Semana.
2. Desplegar categorías, principales e hijas.
3. Consultar barras, duración/fechas y detalle.

**Postcondición:** Cronograma sobre la misma base de actividades.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** CO consulta sin editar. Público/Alumno no tienen Gantt; en celular se vuelve a Meses. Opciones son preferencias; Días alterna con Inicio/Fin. No hay celda Pred.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-03"></a>
### CON-03 · Filtrar por tiempo

**Actores:** Público; Alumno; Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Consulta cargada.

**Flujo principal:**

1. Elegir año o Desde/Hasta válidos.
2. Aplicar o limpiar fechas y revisar modo de tiempo.
3. Comprobar vistas y conteos.

**Postcondición:** Conjunto temporal actualizado sin modificar datos.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** El filtro no concede edición; elegir calendarios también define su intervalo de consulta.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-04"></a>
### CON-04 · Filtrar por calendarios

**Actores:** Público; Alumno; Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Panel con calendarios consultables.

**Flujo principal:**

1. Buscar y marcar varios calendarios o grupos.
2. Revisar rango y actividades compartidas sin duplicados.
3. Cambiar o limpiar selección.

**Postcondición:** Vistas sincronizadas sin copiar registros.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** Elegir un calendario no concede administrarlo.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-05"></a>
### CON-05 · Filtrar por categorías

**Actores:** Público; Alumno; Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Panel Categorías en FILTROS.

**Flujo principal:**

1. Buscar categorías.
2. Marcar una o varias categorías visibles.
3. Consultar las actividades de esas categorías en las vistas autorizadas.

**Postcondición:** Selección múltiple aplicada, con estado parcial.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** Desde R46.5 el panel muestra solo categorías, sin principales, hijas ni sueltas. El filtro no amplía la visibilidad de actividades. No confundir categoría con actividad principal ni con Gestionar categorías.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-06"></a>
### CON-06 · Filtrar por áreas

**Actores:** Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Organización visible en página administrativa.

**Flujo principal:**

1. Buscar/desplegar direcciones y áreas.
2. Marcar áreas o una dirección con sus áreas.
3. Revisar resultados.

**Postcondición:** Filtro organizativo aplicado, sin reasignación.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** CO/EA/ED/AD pueden consultar otras áreas; no amplía permisos. Público/Alumno no tienen este panel.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-07"></a>
### CON-07 · Consultar detalle

**Actores:** Público; Alumno; Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad consultable en resultados.

**Flujo principal:**

1. Elegir actividad en Meses, listado o Gantt autorizado.
2. Leer los datos permitidos por rol.
3. Navegar a principal/hijas visibles o cerrar.

**Postcondición:** Consulta sin escritura.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** Público/Alumno no ven Tipo/Visibilidad. Alumno ve calendarios. Público oculta bloque simple de uno; si hay varios, solo se nombran los ya visibles para su rol.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-08"></a>
### CON-08 · Gestionar favoritas

**Actores:** Alumno.

**Precondición:** Alumno y actividad consultable.

**Flujo principal:**

1. Marcar o desmarcar estrella.
2. Activar Mi calendario.
3. Cambiar filtros conservando favoritas.

**Postcondición:** Preferencias guardadas localmente.

**Regla de permiso:** Solo Alumno y actividades consultables. Es una preferencia/exportación local; no cambia actividades ni historial institucional.

**Reglas y alcance:** No crea un calendario institucional ni modifica la actividad.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-09"></a>
### CON-09 · Resaltar actividades

**Actores:** Público; Alumno; Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Actividad en consulta actual.

**Flujo principal:**

1. Pulsar resaltador del listado habilitado.
2. Localizarla en Meses o Gantt autorizado.
3. Desmarcar o limpiar selección.

**Postcondición:** Énfasis visual temporal, sin auditoría.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** No es favorita. Alumno puede resaltar, pero también los demás roles en el listado general. No cambia el contenido ni permisos.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-10"></a>
### CON-10 · Consultar página pública

**Actores:** Público; Alumno.

**Precondición:** publico.html o publico.html?rol=alumno.

**Flujo principal:**

1. Abrir la página.
2. Aplicar filtros públicos y elegir resultados.
3. Consultar detalle; Alumno puede usar favoritas.

**Postcondición:** Solo contenido público autorizado.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** Excluye internos, borradores, retirados y anotaciones. Un calendario principal no visible oculta sus hijos; una actividad principal interna no convierte a las hijas públicas en internas.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-11"></a>
### CON-11 · Descargar mi calendario

**Actores:** Alumno.

**Precondición:** Página Alumno cargada.

**Flujo principal:**

1. Elegir Descargar a mi calendario.
2. Elegir Lo que estoy viendo o Solo mis favoritas.
3. Descargar el .ics.

**Postcondición:** Archivo local de consulta sin cambiar la planificación.

**Regla de permiso:** Solo Alumno y actividades consultables. Es una preferencia/exportación local; no cambia actividades ni historial institucional.

**Reglas y alcance:** Mantiene visibilidad y filtros; no es un exportador institucional de base de datos.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

<a id="con-12"></a>
### CON-12 · Consultar listado

**Actores:** Público; Alumno; Consultor / Docente (CO); Trabajador de área (EA); Director (ED); Administrador general (AD).

**Precondición:** Panel Actividades disponible.

**Flujo principal:**

1. Buscar por nombre, fechas u otros textos admitidos.
2. Revisar filas y conteo sin copias por calendario.
3. Abrir detalle o cambiar búsqueda.

**Postcondición:** Listado consultado, sin pestañas antiguas.

**Regla de permiso:** CO/EA/ED/AD en página administrativa consultan también internos y borradores. Público/Alumno: actividad pública vigente asociada a un calendario público publicado y visible por su cadena de principales.

**Reglas y alcance:** Las acciones de editar solo aparecen al tener permiso; la consulta no lo concede.

**Evidencia:** [access.js](../../src/planning/access.js), [domain.js](../../src/planning/domain.js), [app.js](../../src/planning/app.js).

## Verificación de la entrega

Se comprobaron XML bien formado, identificadores de celdas únicos, extremos de relaciones válidos, contención de elipses en paquetes/límite de sistema y correspondencia entre las 61 fichas y los casos de los diagramas. El informe RONDA47_RESULTADO.txt registra las comprobaciones y los límites de la revisión visual. La apertura real en app.diagrams.net quedó pendiente por ERR_NAME_NOT_RESOLVED (DNS); la previsualización local es aproximada y no sustituye ese render. No se ejecutó el importador ni se modificaron por esta entrega src/, tests/, datos o la clave v15. Las rondas 46.5–46.9 se incorporaron externamente durante el trabajo; esta documentación las recoge.
