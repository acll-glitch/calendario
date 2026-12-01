# ISUR — Hallazgos, reglas provisionales y decisiones pendientes (V4)

**Estado:** base modular de demostración, no versión institucional aprobada.

## Evidencia y clasificación

1. **Pregrado:** las hojas de regulares e ingresantes son las que están etiquetadas como Pregrado o identificadas como REG/ING. Se agrupan en el prototipo bajo ese nivel. Confirmar la regla institucional de asignación.
2. **Posgrado:** el material disponible no identifica un calendario específico de Posgrado. El selector existe, pero se muestra vacío hasta que el área usuaria proporcione datos verificables. **No se asigna PES a Posgrado.**
3. **Otros procesos:** Admisión y PES (Examen de Suficiencia Profesional para Egresado) conservan sus calendarios como procesos diferenciados. GOT = Guía de Turismo.
4. **Periodos I y II:** la asignación temporal enero–julio / agosto–diciembre es una propuesta de consulta, no una regla académica. Algunos calendarios de Excel, como el de regulares marzo y agosto, contienen eventos de ambos periodos **en un mismo origen**.
5. **Periodo III de ingresantes de octubre:** el identificador de consulta `2026-III` se conserva para actividades con fechas en enero y febrero de 2027. El periodo no cambia de nombre al cruzar el 31 de diciembre. Solo se registran fechas comunicadas:
   - Matrícula y cuota 1: hasta el **24/10/2026**.
   - Cuota 2: **11/11/2026**.
   - Cuota 3: **10/12/2026**.
   - Cuota 4: **13/01/2027**.
   - Cuota 5: **03/02/2027**.
   No hay evidencia de la fecha exacta de inicio de clases, número de semanas ni bienvenida de esa cohorte; **no se generan esos eventos**. El campo técnico `start` permite ordenar un calendario y no debe confundirse con el inicio oficial de clases.
6. **Tesorería:** sus calendarios siguen existiendo por la separación de pagos del proyecto del senior. No se muestra una pestaña principal de Tesorería porque no hubo validación de su experiencia como área de trabajo; los pagos se visualizan al seleccionar su periodo y calendario asociado.

## Comportamiento implementado

- Al seleccionar un nivel y uno o varios periodos, el Store selecciona automáticamente los calendarios que contienen actividades asociadas a esa combinación y al área de trabajo.
- La persona puede después activar o desactivar manualmente calendarios individuales.
- La leyenda filtra por **unión de varias categorías**, sin que las opciones desaparezcan durante la selección.
- La vista anual conserva doce meses de altura uniforme en tres columnas; cuando hay demasiados eventos, el mes admite desplazamiento interno.
- Los botones de año se generan solamente a partir de años con actividades: actualmente **2026 y 2027**.
- Gantt y lista de actividades comparten un cálculo de horizonte temporal (`src/domain/ganttTimeline.js`) para evitar fechas divergentes.
- El Gantt continúa siendo **visual e interactivo**; aún no calcula dependencias, holguras ni ruta crítica.
- Las áreas y permisos son simulaciones. La vista pública oculta el selector administrativo y los eventos internos, pero **no proporciona control de acceso real**.
- No se consumen servicios de Internet ni se hacen solicitudes a un servidor de negocio. JavaScript y Bootstrap se sirven desde archivos locales mediante Node.js.

## Pendiente de decisión

1. ¿Cómo se codifican oficialmente **Pregrado, Posgrado y Otros procesos** y sus grupos?
2. ¿Los periodos I, II y III tienen la misma definición para todos los programas y cómo se asignan actividades que comparten hoja Excel?
3. ¿Cuándo comienzan y concluyen oficialmente las clases de ingresantes de octubre? ¿El periodo III incluye estudiantes de otras cohortes?
4. ¿Qué responsabilidades tendrá Tesorería en la interfaz administrativa y qué permisos se necesitarán?
5. ¿Qué actividades Gantt podrán usar dependencias y recalcularse sin cambiar fechas oficiales?
6. ¿Dónde quedarán los calendarios y permisos cuando se integre con los sistemas institucionales?

## Verificaciones técnicas

- Pruebas automatizadas con `npm test`.
- Revisión visual con Chromium: año 2026/2027, 12 tarjetas de altura uniforme, leyenda multiselección, selección automática de 2026-III (dos calendarios), Gantt de octubre 2026 a febrero 2027, vista pública y paneles administrativos anclables.
- Prueba de extremo a extremo: crear una categoría, registrar y mover una actividad interna y comprobar que no se muestra públicamente.

**Importante:** el respaldo JSON reemplaza los calendarios importados; exportar antes de importar. El almacenamiento es local a cada navegador y puerto.
