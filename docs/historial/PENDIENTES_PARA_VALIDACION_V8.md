# Acuerdos y puntos a validar — V8 (propuesta)

Este texto es un registro de diseño del prototipo para revisar con el senior. **No sustituye el Word de requerimientos ni establece reglas institucionales definitivas.**

## Decisiones reflejadas en la interfaz

- «TODOS»: ámbito transversal de **solo consulta**, sin escritura; las áreas administrativas sí pueden administrar actividades relacionadas con ellas.
- Las áreas son ampliables y una actividad puede estar asociada a varias áreas.
- Un periodo tiene **mes inicial/final**, puede cruzar años y ampliarse posteriormente; la actividad pertenece al periodo por un identificador explícito, no por su fecha.
- «Crear periodo» y «Crear calendario» son acciones distintas. Un calendario ofrece año natural o 12 meses consecutivos desde un mes personalizado.
- Para administración: botones separados encima de un buscador discreto y listado de altura adaptable; una sola barra de visualización Clásico/Gantt; reducción de títulos redundantes.
- Para el público: un calendario de consulta sin selector de áreas ni herramientas administrativas.
- Solo Año/Mes con detalle contextual al elegir una fecha; la vista Día independiente ya fue retirada.

## Preguntas al senior

1. ¿Los periodos institucionales son compartidos entre todas las áreas? ¿Puede un área utilizar más de un periodo simultáneamente?
2. ¿Las actividades deben asociarse con múltiples áreas con una responsabilidad principal o sin ella? ¿Quién podrá modificar una actividad compartida?
3. ¿Cómo se mapean las carreras y los grupos académicos a las actividades? ¿Qué catálogos institucionales están disponibles?
4. Si una actividad asignada al periodo cae fuera de sus meses configurados, ¿se exige ampliar primero el periodo o se advierte sin bloquear?
5. ¿El calendario de 12 meses es un contenedor administrativo, una vista temporal o ambos? ¿Puede abarcar más periodos?
6. ¿Quién revisa, aprueba y publica actividades? ¿Existe un flujo obligatorio?
7. ¿Qué datos, permisos y endpoints puede proporcionar la aplicación institucional para integración?
8. ¿Qué parte del Gantt es indispensable en la primera entrega y qué se pospone? El recálculo de sucesoras requiere diseñar dependencias, calendarios laborables, restricciones y tratamiento de fechas oficiales.

## Limites de la V8

La persistencia es local y los permisos son simulados. La asignación por áreas de actividades preexistentes del Excel es **provisional**, no proviene de una regla institucional aprobada. El Gantt es visual y no recalcula automáticamente actividades dependientes. Ninguno de estos puntos debe presentarse como listo para producción.
