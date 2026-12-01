# Revisión de interfaz 1.2 — Calendario Institucional ISUR

**Fecha:** 20 de noviembre de 2026. **Estado:** prototipo local para revisión; no apto aún para producción.

## Diagnóstico de registros repetidos

Las ocho fuentes originales aportan **419 registros**, sin duplicación técnica de sus identificadores. No obstante, varios de esos registros coinciden en título, periodo, fechas, categoría, audiencia y áreas porque fueron definidos por hojas de origen distintas.

- En **2026**, hay **410 registros originales visibles**. Tras agrupar coincidencias exactas entre fuentes, se muestran **254 actividades visuales**; los 410 registros permanecen guardados por separado.
- «Matrículas» del **18/03/2026** aparece una vez en el listado del día, con acceso a sus dos fuentes de referencia.
- «Feriados» del **01/01/2026** aparece una vez para cuatro fuentes idénticas. Otros registros «Feriado» (singular) permanecen aparte cuando sus fechas o el título difieren. No se han supuesto equivalencias institucionales que el negocio no validó.
- La agrupación se realiza **después de aplicar filtros**, no antes; no altera las búsquedas de origen ni los registros existentes. Los registros manuales no se agrupan automáticamente. Al editar una fuente, su diferencia puede separar el grupo visual.
- En el detalle de una coincidencia se muestran las fuentes originales; la edición y el historial siguen siendo por registro de origen.

## Cambios de diseño

1. **Calendario clásico:** máximo dos bandas de actividades por semana. Si otra actividad coincide con algún día, se marca `+N` junto a su fecha. Pulsar la fecha permite consultar la lista de todas las actividades filtradas, aunque no se dibujen más de dos bandas. Esta limitación visual se aplica solo a la planificación actual; no altera el algoritmo heredado de Gantt ni otros calendarios.
2. **Meses:** ancho mínimo razonable según el espacio disponible (normalmente dos columnas con filtros y actividades abiertos en escritorio). Si hay poco ancho se prioriza una sola columna legible, sin comprimir el texto.
3. **Actividades:** panel de altura limitada, desplazamiento vertical propio y búsqueda conservada; ya no se estira hasta el final del calendario anual.
4. **Filtros y Actividades:** cada panel tiene su flecha dentro del encabezado y una pestaña lateral para reabrirlo. Cerrar uno no cierra el otro.
5. **Pin:** permite desanclar (ocultación automática y previsualización al pasar sobre su pestaña) y anclar otra vez. **↗** convierte el panel en ventana flotante; su encabezado se puede arrastrar y **↙** lo devuelve a la columna. En pantallas pequeñas conservan comportamiento simplificado.
6. **Historial:** acceso visible únicamente en la página Administración, modo «Administrar actividades». No aparece en Vista pública ni en «Consultar TODOS». Esto **no es seguridad institucional real**: los datos siguen en el navegador, sin identidad ni servidor de permisos.

## Prácticas técnicas conservadas

- Store + reducer para visibilidad, pin, vista temporal y modo flotante; los cambios de panel son cambios de presentación y evitan reconstruir el calendario o el Gantt.
- Servicios y repositorio se mantienen para operaciones reales de la demostración. La agrupación está aislada en `src/planning/displayGroups.js`; no escribe ni fusiona el almacenamiento local.
- Event Bus (bus de eventos) para selección de días y actividades. Componentes de calendario sin cambios de comportamiento en las vistas heredadas.
- Sin modificaciones al Gantt avanzado ni recuperación de reglas de dependencias.
- Misma clave de almacenamiento `isur:planificacion:base-funcional-v1`, sin migración destructiva; identificadores y procedencias originales intactos.

## Verificación

- **122/122 pruebas automatizadas correctas**: 115 de la versión 1.1 y siete nuevas.
- Navegador Chromium de comprobación aislada: renderización de Administración (1440 px, 1024 px y 390 px) y Vista pública (1440 px), sin errores de JavaScript durante la carga.
- Verificado en navegador el recorrido del 18 de marzo: un elemento «Matrículas» → dos fuentes → detalle individual → historial local en Administración.
- Confirmado que Vista pública no muestra ni edición ni historial.
- Confirmadas operaciones iniciales de ocultación/restauración, desanclaje/previsualización y apertura de ventana flotante. **Se recomienda probar manualmente el arrastre y los diferentes tamaños en el equipo del usuario** antes de validar el comportamiento visual definitivo.
- El navegador de pruebas bloquea el acceso HTTP al servidor local; para inspección se ejecutó una versión de diagnóstico en memoria del mismo código y las mismas hojas de estilo. Esto no sustituye una revisión final con `INICIAR.cmd`.

## Para revisar en el navegador del usuario

1. Abrir Administración en escritorio; comprobar dos meses por fila cuando el ancho permita mostrarlos y `+N` donde existan más de dos actividades.
2. Abrir **18 de marzo de 2026**: «Matrículas» debe figurar una sola vez, con dos fuentes en su detalle de coincidencia.
3. Abrir **1 de enero**: distinguir «Feriado» y «Feriados» con diferencias de fecha o denominación; no deben desaparecer registros legítimos.
4. Ocultar Filtros y Actividades con las flechas de sus encabezados; restaurarlos mediante sus pestañas laterales y comprobar conservación de filtros y búsqueda.
5. Desanclar con 📌, previsualizar desde la pestaña, anclar; probar ↗ para flotar y arrastrar, ↙ para devolver.
6. Revisar lista de Actividades: debe tener scroll propio y no extenderse por toda la página.
7. En Vista pública y «Consultar TODOS», confirmar que no existe acceso al historial local ni edición.

**Pendiente de validación institucional:** determinar si coincidencias provenientes de diferentes calendarios son una misma actividad oficial o actividades propias de grupos distintos. La versión 1.2 **solo agrupa visualmente**; no toma esa decisión de negocio.
