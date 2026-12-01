# Contraste y mapa de responsabilidades — Base V13 modular

> Este documento describe **lo implementado en esta copia de trabajo** y separa las hipótesis de las reglas confirmadas. No constituye aprobación de requerimientos.

## 1. Decisión de referencia

- **Interfaz principal:** el calendario V13 (cabecera, barras de navegación, explorador lateral, colores por categoría, anual, mensual, diario y Gantt).
- **Organización del software:** el ZIP del senior (JavaScript puro y Bootstrap 5.3.8; `main.js` como punto de composición; Store con acciones y reducer; Event Bus para sucesos; componentes suscritos; dominio, servicios y repositorios).
- **Funciones consolidadas útiles:** selección de calendarios y periodos, paneles anclables mediante pin, arrastre y redimensionado, calendarios de Tesorería, respaldo/importación y pruebas.
- **Funciones omitidas por ahora:** «Comparar con Excel» y controles de presentación que no aportan al flujo central de consulta. Los metadatos de origen del Excel sí permanecen en las actividades.

## 2. Responsabilidades

| Elemento | Qué hace | Qué no debe hacer |
|---|---|---|
| `WorkspaceV13App` | Compone vistas y controles; conecta eventos | Modificar directamente los datos del calendario |
| `CalendarView`, `DaySummary` | Renderizan información de la fecha seleccionada | Persistir o calcular reglas institucionales |
| `GanttView` | Representa barras, escalas y selección | Inventar dependencias o reprogramar tareas por su cuenta |
| `ActivitiesToolPanel` | Lista y enfoca actividades; abre formularios | Mantener una copia independiente de eventos |
| `ActivityForm` | Recoge datos, muestra validaciones, invoca servicio | Acceder directamente a `localStorage` |
| `CategoryCreator` | Crea categoría propia, elige color | Editar categorías institucionales |
| `createStore`, `actions`, `reducer` | Guardan estado compartido y aplican transiciones | Realizar operaciones de interfaz o peticiones remotas |
| `createEventBus` | Comunica sucesos puntuales de interfaz | Duplicar el Store |
| `calendarService`, `categoryService` | Aplican operaciones y coordinan almacenamiento | Dibujar calendarios o barras |
| `repositories` | Guardan/cargan datos del navegador | Definir roles y reglas académicas |
| `areaContext`, `periodGrouping` | Reglas provisionales de agrupación | Representar decisiones institucionales confirmadas |
| `DockablePanel`, `PanelDrag`, `DockResize` | Pin, autoocultar, mover, ajustar paneles | Editar actividades |

## 3. Flujo de operación

```text
Usuario → componente → Event Bus (aviso de intención)
                    → formulario → servicio → acción → reducer/Store
                                                  ↘ repositorio local
                             Store.subscribe → calendario / Gantt / lista
```

El componente Gantt y el calendario clásico consultan **el mismo conjunto de actividades**. La selección de varios calendarios y periodos filtra la consulta; no crea nuevas copias de eventos.

## 4. Áreas y visibilidad: simulación, no seguridad

Se agregó el concepto de entorno de trabajo: Marketing, Coordinación académica, Admisión y Tesorería. Al elegir un área se seleccionan calendarios relacionados según heurísticas sobre el tipo y el nombre del calendario. Esas heurísticas deben ser sustituidas por asociaciones explícitas aprobadas por el instituto. El área responsable y la visibilidad pública/interna son atributos de demostración en actividades nuevas. **No hay autenticación ni autorización de servidor.**

## 5. Requerimientos que siguen pendientes

1. Definición oficial de periodos académicos y su relación con calendarios, cohortes y Tesorería.
2. Responsables de creación, aprobación, edición y publicación de actividades por área.
3. Qué categorías deben ser institucionales y cuáles pueden personalizarse.
4. Modelo central de persistencia, usuarios y control de acceso.
5. Alcance del **Gantt real**: dependencias, días laborables, cálculos, hitos, holguras, ruta crítica y línea base; distinguir fechas oficiales fijas de tareas administrativas planificables.
6. Compatibilidad con la aplicación institucional y decisiones de publicación pública.

## 6. Pruebas

Pruebas automatizadas de JavaScript (Node.js) y recorridos de navegador de prueba: cambio de área, selección múltiple, navegación año/mes/día/Gantt, pin y pestañas, categoría nueva, actividad interna, ocultación en vista pública, movimiento individual y guardado local. El servidor y la interfaz no han sido probados aquí sobre la red ni infraestructura institucional.
