# Organización funcional propuesta · V6

**Estado: pendiente de validación por el senior y las áreas usuarias.**

## Qué significa cada concepto

- **Nivel o proceso:** clasificación de consulta (Pregrado, Posgrado, Otros procesos).
- **Periodo académico:** identificador del proceso (`2026-I`, `2026-II`, `2026-III`). Puede abarcar fechas del año siguiente.
- **Calendario de origen:** una de las siete pestañas examinadas del Excel o la cohorte provisional de octubre.
- **Actividad:** evento de uno o más días, asociado a su calendario de origen y su categoría. El pago es una actividad, no un segundo calendario.

## Ocho calendarios de referencia

1. Admisión 2026 — Otros procesos.
2. 2026 REG MARZO Y REG AGOSTO — Pregrado; periodos I y II en una fuente compartida.
3. 2026-I ING MARZO — Pregrado; referencia I.
4. 2026-I ING ABRIL — Pregrado; referencia I.
5. 2026-II ING AGOSTO — Pregrado; referencia II.
6. PES 2025 (todos sin GOT) — Posgrado (clasificación propuesta); fechas 2026-I/II.
7. PES 2025 GOT — Posgrado (clasificación propuesta); fechas 2026-I/II.
8. 2026-III Ingresantes de octubre — Pregrado; provisional. Se conocen vencimientos del 24/10/2026, 11/11/2026, 10/12/2026, 13/01/2027 y 03/02/2027.

## Reglas de interfaz

- Los botones de nivel agrupan fuentes; los checkboxes de periodos activan automáticamente los calendarios relacionados. Si se marcan I y II, el calendario de regulares aparece **solo una vez**.
- La lista de calendarios permite quitar fuentes individualmente sin modificar su contenido.
- La leyenda filtra por una o varias categorías. «Sin clasificar» no es una opción de filtro, pero las actividades que carecen de clasificación conservan su presencia en «Todas».
- El Gantt es visible solo desde Administración. La flecha junto al panel de filtros lo oculta y hace más ancha la zona de trabajo; otra flecha lo recupera.
- El Gantt y el calendario clásico consultan el mismo Store. No existe un conjunto paralelo de actividades del Gantt.

## Cuestiones que debemos confirmar

- Si la agrupación Pregrado/Posgrado/Otros y, en particular, PES en Posgrado coincide con la clasificación institucional.
- La asignación de ingresantes a periodos: el Excel de ingresantes marzo/abril contiene algunas fechas fuera de su periodo de referencia, que **no implican otra matrícula académica**.
- Si más adelante debemos extraer subcalendarios por periodo de la hoja compartida de regulares; actualmente se conserva un único calendario.
- Las fechas académicas del tercer periodo de ingresantes octubre, por ahora desconocidas, no deben deducirse de sus cuotas.
- Reglas futuras de publicación, permisos, dependencias y reprogramación Gantt.
