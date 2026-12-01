# Revisión de prueba 1.3 · Calendario Institucional ISUR

**Fecha:** 22 de noviembre de 2026  
**Estado:** prototipo funcional local, sometido a pruebas; pendiente de revisión del usuario y del senior.

## Objetivo y decisión de alcance

Esta versión ensaya un calendario institucional único, con actividades consultables por vistas, periodos y áreas de simulación. **No se diseñan tablas ni una integración con la base de datos existente.** El usuario compartirá posteriormente un modelo del senior para definir la siguiente etapa desde una propuesta nueva y evitar acoplamientos prematuros.

## Cambios ejecutados

1. **Paneles V9 reales:** conexión de `DockablePanel`, `PanelDrag` y `DockResize` a la planificación, con anclaje a izquierda/derecha, pestañas de ocultación automática, desplazamiento, tamaños y estado independiente.
2. **Limpieza:** retirados antiguos puntos de entrada y páginas `legacy` no utilizadas por la nueva interfaz; suprimidos estilos y controles del falso docking de la versión 1.2. Los módulos y tests de V9 útiles se conservan; no se oculta una interfaz paralela.
3. **Área y responsabilidad:** seis áreas marcadas explícitamente como **simulación**; asociación provisional de las actividades importadas con áreas sugeridas. Actividades de carácter institucional/transversal quedan sin área, sin forzar una ficticia Dirección General.
4. **Vistas:** General, Académica y Administrativa son filtros del mismo conjunto de actividades; se preservan los periodos temporales y las fechas sin convertir una vista en un periodo.
5. **Datos:** 419 registros originales conservados; ocho fuentes únicamente como procedencia; agrupación visual de coincidencias, sin borrado ni consolidación automática en persistencia.
6. **Saturación visual:** hasta dos barras por semana; previsualización de fecha al pasar el mouse y detalle completo mediante clic o toque. No hay vista Día independiente.
7. **Aislamiento:** nueva clave de almacenamiento para esta versión y preferencias de paneles. Lectura compatible con versión anterior sin sobrescribirla.
8. **Seguridad y auditoría:** historial local desde administración; se mantienen las diferencias de visibilidad para demostración, sin control de acceso de servidor.

## Reglas de muestra, NO validadas

| Actividad/categoría | Clasificación ficticia |
|---|---|
| Clases | Coordinación de Docencia |
| Matrícula académica / Modificatoria | Registro Académico |
| Pagos / cuotas | Tesorería |
| Evaluaciones | Coordinación de Evaluaciones |
| Admisión | Admisión |
| Bienvenida | Vida Estudiantil |
| Feriados, cierres y procesos generales sin clasificación | Institucional / transversal |

La clasificación puede ser imprecisa; una «matrícula» puede involucrar varias áreas, y dos registros coincidentes no se consideran automáticamente una sola obligación de negocio. No hay asignación certificada de responsabilidades. La vista académica incluye direcciones de simulación 1 a 3, la administrativa 4 a 5; ambas incluyen transversales, como regla provisional de interfaz.

## Comprobaciones

- **130/130 pruebas de Node.js** correctas.
- Pruebas nuevas de conservación de las importaciones, vistas, idempotencia de clasificación, compatibilidad con almacenamiento previo, validación de áreas/transversales y sincronización del dock con Store.
- Chromium aislado: paneles anclados, ocultación/reapertura, Offcanvas, formulario y vista administrativa; sin errores de ejecución capturados. La vista previa del 1 de enero de 2026 mostró tres actividades agrupadas para consulta contextual.
- No se validó una integración de red con servidor real ni se realizó prueba de uso con el senior.

## Próximo punto de discusión, cuando llegue el modelo del senior

La lista completa, sin repeticiones y con espacio para anotar las respuestas, está en [PREGUNTAS_SENIOR.md](./PREGUNTAS_SENIOR.md).

- Definir qué tablas y relaciones representan actividades, periodos, vistas, unidades organizativas, responsabilidades y procedencia.
- Validar si una vista es solo filtro, una configuración guardada por usuario o un objeto institucional con reglas propias.
- Distinguir responsabilidades ejecutoras de decisiones transversales definidas en reunión directiva.
- Determinar cómo se consolidan o conservan fuentes duplicadas con respaldo de negocio.
- Diseñar permisos de acceso efectivos y persistencia compartida con la nueva propuesta del senior.
- Mantener para el final el motor de dependencias, estados y notificaciones del Gantt.

**Esta versión sirve para probar la experiencia y discutir el modelo. No debe considerarse una estructura de datos definitiva.**
