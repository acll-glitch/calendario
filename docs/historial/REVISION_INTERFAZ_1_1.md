# Revisión de interfaz 1.1 — Calendario Institucional ISUR

**Fecha de revisión:** 20/11/2026. **Estado:** prototipo local para revisión con el usuario y el senior. No es versión de producción.

## Alcance autorizado

- **Legibilidad:** mejorar el tamaño de los encabezados, «Forma de visualizar», filtros, botones, actividades y contenido del calendario. Reducir textos redundantes; conservar avisos de límites funcionales cuando son necesarios.
- **Paneles independientes:** «Ocultar filtros» y «Ocultar actividades» tienen controles separados. Cerrar uno no cierra el otro. El calendario ocupa el ancho liberado. Se conserva el estado de búsqueda y los filtros al restaurar los paneles. Las transiciones se desactivan si el sistema solicita menos movimiento.
- **Modo de uso separado:** «Administrar actividades» o «Consultar TODOS · solo lectura» se elige fuera del panel Filtros. Dirección/área permanecen como criterios de consulta. El bloqueo de escritura se mantiene en el servicio, no depende de ocultar botones.
- **F3:** los periodos `2026-I` y nombre `Periodo 2026-I` se muestran como `2026-I` sin duplicación. Se conserva el nombre original del modelo. Al crear un periodo, se solicita un nombre descriptivo en lugar de proponer automáticamente otro nombre genérico. Se puede crear una categoría *dentro* del registro de actividad sin perder lo escrito: al guardarla, queda seleccionada. Las categorías repetidas por nombre (sin distinguir mayúsculas) se rechazan.
- **F6:** cinco nombres referenciales de direcciones, conservando `direccion-1` a `direccion-5`. Los datos anteriores con nombres «Dirección 1–5» se muestran con nombres nuevos sin reescribir el almacenamiento existente. Las asociaciones reales y el catálogo institucional continúan pendientes de confirmación.
- **Historial:** en el detalle de una actividad se señala «Ver historial local». No se inventa un historial de usuarios institucionales ni se añade un historial general sin validar su alcance.

## Decisiones técnicas conservadas

- **Store y reducer:** el estado visible/oculto de cada panel pertenece a `planningInitialState.ui` y se cambia mediante `planningActions.ui`.
- **Servicio + repositorio:** operaciones de categorías y actividades conservan su validación y persistencia. La categoría se guarda por `createPlanningService`, no por manipulación directa del almacenamiento.
- **Dominio/presentación:** `src/planning/presentation.js` mantiene etiquetas sin alterar datos y `src/planning/layout.js` identifica los cambios meramente visuales.
- **Gantt reutilizado:** las acciones de mostrar u ocultar paneles no recalculan la proyección del Gantt. No se modificó el motor de Gantt ni se restauraron paneles de arrastre o anclaje.
- **Datos:** se conserva la misma clave local `isur:planificacion:base-funcional-v1` y la misma versión del esquema. El paquete original no se modifica.

## Comprobaciones efectuadas

- 115 pruebas automatizadas correctas: 106 originales + 9 nuevas.
- Validación estática de JavaScript con Node, estructura de interfaz y análisis sintáctico de CSS sin errores.
- **Pendiente de comprobar en un navegador real:** apariencia, transiciones y accesibilidad visual en tamaños de escritorio y móvil. El navegador automatizado del entorno de creación bloqueó la navegación y por ello no sería correcto afirmar una verificación visual completa.

## Fuera de alcance

- Restauración de paneles flotantes, arrastre, anclaje o pin tipo Visual Studio.
- Nuevas funciones de Gantt, dependencias y ruta crítica.
- Permisos por dirección/área, validación de identidad, conexión a Oracle/WebMethods.
- Confirmación institucional del catálogo de direcciones, áreas, periodos o reglas de visibilidad.

## Guía de revisión manual

1. Abrir `administracion.html` desde un servidor local (véase README). Probar **Ocultar filtros**, **Ocultar actividades**, ocultarlos ambos y reabrirlos en orden inverso. Comprobar que se conservan la búsqueda y la dirección elegida.
2. Elegir **Consultar TODOS · solo lectura**. Confirmar que no se muestran acciones de mantenimiento; regresar a **Administrar actividades**.
3. Iniciar **+ Actividad**: comprobar que no aparece `2026-I · Periodo 2026-I`, escribir parte del formulario, pulsar **+ Nueva**, guardar la categoría y confirmar que se conserva la actividad parcialmente registrada.
4. Consultar el historial desde el detalle de una actividad que haya sido creada o modificada localmente. Recordar que es historial por actividad, no institucional.
5. Probar a 1440 px, 1024 px y 390 px de ancho; confirmar legibilidad, ausencia de contenido cortado y paneles independientes. Contrastar con el senior antes de aprobar nuevos cambios funcionales.
