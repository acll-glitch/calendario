# Preguntas para el senior — Calendario Institucional ISUR

**Actualizado:** 23/11/2026 · **Base:** prueba funcional 1.3

Este documento reúne, sin repeticiones, las preguntas que estaban repartidas en las bitácoras de V4 a 1.3 (ahora en `docs/historial/`). **Ninguna tiene respuesta registrada del senior.**

- **Hoy en la 1.3** describe lo que hace el prototipo, no una decisión aprobada.
- **Origen** indica en qué bitácora apareció la pregunta, para consultar su contexto.
- Al recibir una respuesta, anotarla en **Respuesta** y ajustar después el código y el README.

Claves de origen: V4 = `HALLAZGOS_Y_DECISIONES_V4.md` · V5 = `REVISION_V5.md` · V6 = `ORGANIZACION_FUNCIONAL_V6.md` · V8 = `PENDIENTES_PARA_VALIDACION_V8.md` · V13 = `MAPA_Y_DECISIONES_V13_MODULAR.md` · 1.0 = `FLUJOS_FUNCIONALES_PARA_REVISION.md` · 1.1 / 1.2 = `REVISION_INTERFAZ_1_x.md` · 1.3 = `REVISION_FUNCIONAL_1_3.md`.

---

## A. Clasificación académica y periodos

### 1. ¿Cuál es la clasificación oficial por nivel o proceso (Pregrado, Posgrado, Otros procesos) y en cuál va PES?
- **Hoy en la 1.3:** no se usa esa clasificación. En V5 se colocó PES en Posgrado por indicación del usuario, sin respaldo en el Excel. No hay datos propios de Posgrado.
- **Origen:** V4, V5, V6.
- **Respuesta:** _pendiente_

### 2. ¿Cuál es la definición oficial de los periodos 2026-I, 2026-II y 2026-III (mes de inicio y de fin)? ¿Es la misma para todos los programas?
- **Hoy en la 1.3:** los meses de cada periodo se deducen de las fechas del Excel y quedan marcados como pendientes de confirmación.
- **Origen:** V4, V13, 1.0.
- **Respuesta:** _pendiente_

### 3. ¿Los periodos se comparten entre todas las áreas? ¿Un área puede trabajar con varios periodos a la vez?
- **Hoy en la 1.3:** los periodos son comunes a todo el calendario y pueden solaparse.
- **Origen:** V8.
- **Respuesta:** _pendiente_

### 4. ¿Cómo se asigna el periodo a las actividades de una hoja que mezcla periodos (REG marzo y agosto) o que tiene fechas fuera de su periodo de referencia (ING marzo y abril)?
- **Hoy en la 1.3:** el periodo se infiere al importar y queda marcado como provisional. No se recalcula si se mueve la fecha.
- **Origen:** V4, V6.
- **Respuesta:** _pendiente_

### 5. Ingresantes de octubre (2026-III): ¿cuáles son las fechas oficiales de inicio y fin de clases, el número de semanas y la bienvenida? ¿El periodo incluye otras cohortes?
- **Hoy en la 1.3:** solo se registran las fechas comunicadas: matrícula y cuota 1 hasta el 24/10/2026; cuotas el 11/11/2026, 10/12/2026, 13/01/2027 y 03/02/2027. No se inventan días de clases.
- **Origen:** V4, V5, V6.
- **Respuesta:** _pendiente_

### 6. Si una actividad cae fuera de los meses de su periodo, ¿se bloquea hasta ampliar el periodo o solo se advierte?
- **Hoy en la 1.3:** se bloquea; hay que ampliar el periodo antes de guardar.
- **Origen:** V8, 1.0.
- **Respuesta:** _pendiente_

### 7. ¿Cómo se relacionan los periodos con las cohortes y con los pagos de Tesorería?
- **Hoy en la 1.3:** los pagos son actividades del calendario único, asignadas de forma provisional al área simulada de Tesorería.
- **Origen:** V4, V13.
- **Respuesta:** _pendiente_

## B. Modelo del calendario y de los datos

### 8. ¿Debe existir un único calendario institucional o calendarios separados (por hoja del Excel, por área o de 12 meses)?
- **Hoy en la 1.3:** un solo calendario. Las ocho fuentes originales se conservan solo como procedencia.
- **Origen:** V6, V8, 1.3.
- **Respuesta:** _pendiente_

### 9. ¿Qué es una «vista» (General, Académica, Administrativa)? ¿Un filtro, una configuración guardada por usuario o un objeto institucional con reglas propias?
- **Hoy en la 1.3:** es un filtro. Académica = direcciones 1 a 3; Administrativa = direcciones 4 y 5; ambas incluyen las actividades transversales.
- **Origen:** 1.3.
- **Respuesta:** _pendiente_

### 10. Cuando dos hojas registran la misma actividad (por ejemplo, «Matrículas» del 18/03/2026 o «Feriados» del 01/01/2026), ¿es una sola actividad oficial o una por grupo? ¿Cómo se consolidan?
- **Hoy en la 1.3:** las coincidencias se agrupan solo al mostrarlas; los 419 registros de origen se guardan por separado.
- **Origen:** 1.2, 1.3.
- **Respuesta:** _pendiente_

### 11. ¿Qué categorías son institucionales (fijas) y cuáles puede crear cada área?
- **Hoy en la 1.3:** se pueden crear categorías desde el formulario de actividad; se rechazan los nombres repetidos.
- **Origen:** V13.
- **Respuesta:** _pendiente_

### 12. ¿Cómo se vinculan las carreras y los grupos académicos con las actividades? ¿Qué catálogos institucionales existen?
- **Hoy en la 1.3:** no se vinculan.
- **Origen:** V8.
- **Respuesta:** _pendiente_

### 13. ¿Qué tablas y relaciones representarán actividades, periodos, vistas, unidades organizativas, responsabilidades y procedencia?
- **Hoy en la 1.3:** no hay modelo de datos definitivo; se espera la propuesta del senior.
- **Origen:** 1.3.
- **Respuesta:** _pendiente_

## C. Organización y responsabilidades

### 14. ¿Cuál es el catálogo oficial de direcciones y áreas?
- **Hoy en la 1.3:** cinco direcciones con nombres referenciales y seis áreas marcadas como «(simulación)».
- **Origen:** 1.0, 1.1, 1.3.
- **Respuesta:** _pendiente_

### 15. ¿Son correctas las reglas que sugieren el área según la categoría?
Clases → Coordinación de Docencia · Matrícula / Modificatoria → Registro Académico · Pagos / cuotas → Tesorería · Evaluaciones → Coordinación de Evaluaciones · Admisión → Admisión · Bienvenida → Vida Estudiantil · Feriados, cierres y sin clasificar → Institucional / transversal.
- **Hoy en la 1.3:** se aplican como sugerencia provisional y reversible solo a las actividades importadas.
- **Origen:** 1.3.
- **Respuesta:** _pendiente_

### 16. Si una actividad tiene varias áreas, ¿hay un responsable principal? ¿Quién puede modificarla?
- **Hoy en la 1.3:** puede tener varias áreas, sin responsable principal ni restricción de edición.
- **Origen:** V8.
- **Respuesta:** _pendiente_

### 17. ¿Cómo se distingue el área que ejecuta una actividad de una decisión transversal (por ejemplo, tomada en reunión directiva)?
- **Hoy en la 1.3:** una actividad nueva tiene al menos un área o se declara «Institucional / transversal» sin área.
- **Origen:** 1.3.
- **Respuesta:** _pendiente_

### 18. ¿Quién crea, revisa, aprueba y publica las actividades? ¿Hay un flujo obligatorio?
- **Hoy en la 1.3:** no hay flujo de aprobación; al guardar, la actividad aparece de inmediato.
- **Origen:** V6, V8, V13.
- **Respuesta:** _pendiente_

### 19. ¿Qué responsabilidades y permisos tendrá Tesorería en la administración?
- **Hoy en la 1.3:** es un área simulada, sin permisos propios.
- **Origen:** V4.
- **Respuesta:** _pendiente_

### 20. Para los casos de uso de la etapa 1, ¿hay un solo operador y un consultante público? ¿La gestión distribuida por áreas queda para la etapa 2?
- **Hoy en la 1.3:** así se planteó en la base 1.0; las dependencias del Gantt quedarían para la etapa 3.
- **Origen:** 1.0.
- **Respuesta:** _pendiente_

## D. Acceso, persistencia e integración

### 21. ¿Dónde se guardarán los datos y cómo serán los usuarios y el control de acceso?
- **Hoy en la 1.3:** todo se guarda en el navegador; los permisos son simulados en la interfaz.
- **Origen:** V4, V13, 1.3.
- **Respuesta:** _pendiente_

### 22. ¿Qué datos, permisos y servicios (endpoints) ofrece la aplicación institucional para integrarse?
- **Hoy en la 1.3:** no hay integración.
- **Origen:** V4, V8, V13.
- **Respuesta:** _pendiente_

### 23. ¿Qué puede ver el público y con qué reglas se publica?
- **Hoy en la 1.3:** la Vista pública muestra solo actividades marcadas como públicas, sin Gantt, edición ni historial.
- **Origen:** V6, V13.
- **Respuesta:** _pendiente_

### 24. ¿Qué historial o auditoría se necesita: por actividad o general, y con usuarios reales?
- **Hoy en la 1.3:** historial local por actividad, visible solo en Administración y sin identidad verificada.
- **Origen:** 1.1, 1.3.
- **Respuesta:** _pendiente_

## E. Gantt

### 25. ¿Qué parte del Gantt es indispensable en la primera entrega?
Dependencias, días laborables, hitos, holguras, ruta crítica, línea base; y qué actividades pueden recalcularse sin cambiar fechas oficiales.
- **Hoy en la 1.3:** el Gantt es solo visual y está disponible en Administración; no calcula dependencias. La propuesta es dejarlo para el final.
- **Origen:** V4, V6, V8, V13, 1.3.
- **Respuesta:** _pendiente_
