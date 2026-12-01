# Flujos funcionales — Base de prueba 1.0

**Documento de revisión, no casos de uso UML (Lenguaje Unificado de Modelado) aprobados.** Estos flujos describen lo implementado en el prototipo local para revisarlo antes de elaborar los casos de uso con el senior.

## F1. Consultar año completo

1. Abrir Administración o Vista pública.
2. Seleccionar **Año completo** y navegar a 2026 o 2027 con las flechas.
3. El sistema muestra doce meses consecutivos del año y actividades de **todos los periodos** que coincidan con esas fechas.
4. Filtrar por categorías; seleccionar una actividad o una fecha para consultar detalles.

**Prueba relevante:** una cuota de 2026-III que vence en febrero de 2027 se ve en el año 2027, pero conserva su periodo 2026-III.

## F2. Consultar un periodo

1. Seleccionar **Por periodo**.
2. Elegir 2026-I, 2026-II o 2026-III.
3. Se muestran los meses configurados de ese periodo, aunque crucen años; pueden coexistir con los de otro periodo.
4. Al seleccionar fecha o actividad se muestra su detalle, categoría, visibilidad y áreas asociadas.

**Advertencia:** los meses iniciales de 2026-I y II se dedujeron de fechas de referencia del Excel para la prueba; no son límites administrativos confirmados.

## F3. Registrar actividad

1. Desde **Administración general**, usar **+ Actividad**.
2. Elegir un periodo existente de forma explícita y llenar nombre, fechas, categoría, visibilidad y áreas opcionales.
3. El sistema valida fechas, pertenencia al periodo y existencia de categoría.
4. Si las fechas caen fuera de los meses definidos, se muestra error y se debe ampliar el periodo antes de guardar.
5. Se guarda en el navegador y la actividad aparece inmediatamente en las consultas correspondientes.
6. Se crea una entrada de historial local.

## F4. Modificar, reprogramar y retirar

1. Buscar una actividad y abrir su detalle; pulsar **Editar actividad**.
2. Cambiar sus datos o fechas. Al mover fechas, el `periodId` sigue siendo el mismo salvo que el operador lo cambie explícitamente.
3. Guardar y consultar el **Historial**, que muestra la operación y las diferencias.
4. **Retirar actividad** solicita confirmación; la oculta de las consultas, pero mantiene su registro y su historial local.

## F5. Crear y ampliar periodo

1. Pulsar **+ Periodo**, elegir código, nombre y meses inicial/final.
2. Pueden existir periodos con meses solapados y un mismo periodo puede atravesar años.
3. Para ampliar el final, seleccionar el periodo y pulsar **+ Meses**.
4. El sistema actualiza solo el último mes, sin cambiar las fechas ni asociaciones de sus actividades.

**No hay creación de calendarios como entidad obligatoria**. El calendario anual se construye a partir de las actividades.

## F6. Direcciones y áreas de demostración

1. El prototipo ofrece cinco direcciones sin denominación institucional: Dirección 1 a Dirección 5.
2. El operador puede crear áreas ficticias relacionadas con una dirección.
3. Se pueden asociar varias áreas a una actividad para consulta por filtros.
4. **TODOS** es una vista transversal de solo consulta; la edición continúa disponible en **Administración general**.

**No existen responsables reales, permisos por área ni acceso institucional autenticado**.

## F7. Vista pública y Gantt

- Vista pública: consulta calendario y detalle; no muestra operaciones ni Gantt.
- Administración: puede activar el Gantt visual, modificar su escala y consultar las mismas actividades.
- Los cambios se guardan solo en el navegador. No hay envío de datos al portal ni ejecución de procedimientos almacenados.
- No existen aún cálculos de dependencias, estados, notificaciones ni permisos institucionales.

## Para los futuros casos de uso

Se recomienda contrastar primero: actor operador único de la etapa 1; actor consultante público; distinción entre dirección, área y usuario; asociación de actividades a periodos; operaciones de registro, edición, retiro, ampliación de periodos y consulta. La gestión distribuida corresponde a la etapa 2 y las dependencias a la etapa 3. No dibujar `include`/`extend` hasta acordar qué comportamientos son realmente independientes, obligatorios u opcionales.
