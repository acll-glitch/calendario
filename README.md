# ISUR · Calendario institucional — Prototipo AppStudio

Este prototipo sirve para **revisar el funcionamiento** del calendario institucional. Corre en el navegador, sin servidor de datos. No es el sistema definitivo: los roles, las áreas y las personas son de demostración, y todo se guarda en el navegador de cada equipo.

## Cómo abrirlo

1. Tener instalado **Node.js 20 o posterior**.
2. Hacer doble clic en `INICIAR.cmd`, o ejecutar `npm start` en PowerShell dentro de la carpeta.
3. Abrir:
   - Administración: <http://127.0.0.1:5173/administracion.html?rol=administrativo>
   - Alumno: <http://127.0.0.1:5173/publico.html?rol=alumno>
   - Vista pública: <http://127.0.0.1:5173/publico.html>
4. Dejar abierta la ventana del servidor mientras se usa. Ctrl+C la cierra.

El rol se elige en la cabecera o con `?rol=`. Solo sirve para probar: no hay inicio de sesión ni permisos reales.

## De dónde salen los datos

Los datos se generan a partir de dos Excel del calendario académico 2026:

- `Calendario Academico 2026 V1 16 semanas - 15ene2026.xlsx` (7 hojas visibles)
- `Calendario Academico 2026 con Octubre v1.1.xlsx` (6 hojas visibles, incluida Ingresantes octubre)

Así se obtienen:

- Se leen **752 registros** y se unen los repetidos (mismo calendario, título, categoría y fechas). Quedan **522 únicos**:
  - **386 actividades** en 8 calendarios: Regulares 117, Ingresantes marzo 57, abril 49, agosto 34 y octubre 27, Titulación demás carreras 49, Titulación Turismo 45 y Admisión 8.
  - **108 feriados**, que pasan al **almanaque** (22 entradas), no a actividades.
  - **28 registros sin área responsable posible**. Se quedan en el Excel y no se importan: Consolidado del periodo académico (15), celdas pintadas sin etiqueta en la leyenda (9), Inicio del periodo (3; ahora se registra con la marca de inicio) y Listas de espera (1). Hay que asignarles un área antes de cargarlos.
- Cuando las dos versiones del Excel dan fechas distintas para lo mismo, **entran ambas**. El informe de la importación las lista. Un caso visible es la matrícula y la cuota 1 de 2026-II: el 22/08 según V1 y el 29/08 según v1.1.
- La tabla de pagos de Regulares de la v1.1 dice «2026-I», pero sus fechas son de 2026-II. Se importa como 2026-II.
- Cada actividad conserva el archivo, la hoja y las celdas de donde salió (`source.origins`).

Para regenerar los datos:

```
node scripts/import-excel.mjs "V1.xlsx" "v1.1.xlsx"            # escribe src/data/calendarios-2026.json
node scripts/import-excel.mjs "V1.xlsx" "v1.1.xlsx" --check    # solo revisa, no escribe
```

## Reglas que ya están alineadas con el modelo consolidado (Oracle)

- **Área y responsable obligatorios.** Cada actividad tiene una sola área principal y una persona responsable, y puede tener áreas y personas colaboradoras. No existe un área «Institucional».
- **Categoría opcional.** «Sin clasificar» equivale a no tener categoría. Al desactivar una categoría, sus actividades quedan sin categoría; reactivarla no las devuelve.
- **El historial es solo de consulta.** Registra Creación, Actualización, Retiro, Desactivación y demás acciones del modelo, y tiene un buscador. No permite deshacer ni restaurar.
- **Marca de inicio de periodo.** Cada calendario admite **una** marca, que corresponde a `TRAMOS.FECHA_INICIO_PERIODO`. Se crea desde **＋ Nuevo → Inicio de periodo**: el cursor cambia a una banderita y se hace clic en un día del calendario elegido. Un clic fuera del calendario cancela. Se mueve o se quita desde el panel Calendarios. La ven solo los administrativos y queda en el historial.
- **Tramos** (cuándo) y **calendarios** (para quién) son cosas distintas. Los tramos son 2026-I (23/03 al 09/08), 2026-II (24/08 al 20/12), 2026-III (24/10/2026 al 12/02/2027) y Admisión 2026.
- **Dependencias.** Una actividad puede tener una predecesora simple, y el Gantt avisa cuando una actividad empieza antes de que termine su predecesora. El modelo Oracle también admite los tipos FI, II, FF e IF con desfase, pero aquí no están implementados.

## Qué puede hacer cada rol

| Rol | Puede |
|---|---|
| Administrativo | Ver todo, incluidas las actividades internas (47: cierre y registro de notas). Crear y editar actividades, calendarios, categorías, áreas, personas y el almanaque. Usar el Gantt y el historial, y poner la marca de inicio. |
| Alumno | Consultar las actividades públicas. Marcar favoritas, usar «Mi calendario» y quitar todas las favoritas de una vez. Descargar `.ics`. |
| Público | Consultar las actividades públicas. |

Consultas disponibles: año completo, por tramo, por calendario y por fechas. Hay filtros por categoría y por actividad. Se puede ver como calendario clásico, vista de meses, Gantt o listado.

## Áreas y personas de demostración

Hay 6 áreas en 5 direcciones: Vida Estudiantil, Coordinación de Docencia, Coordinación de Evaluaciones, Registro Académico, Tesorería y Admisión. Las 18 personas son ficticias, 3 por área. El área de cada actividad importada se asignó según su categoría, solo para la prueba: **no representa el organigrama oficial**.

## Dónde se guarda

- Los datos se guardan en el `localStorage` del navegador, con la clave `isur:planificacion:prueba-v1_3-consultas-v8`. Cada navegador y cada equipo tiene su propia copia.
- Al abrir esta versión se descartan las claves anteriores de datos. La disposición de paneles, el tema y el menú se conservan.
- Para volver a los datos originales, borrar esa clave desde las herramientas del navegador (F12 → Aplicación → Almacenamiento local). «Restablecer distribución» solo reordena los paneles.

## Organización del código

| Carpeta | Contenido |
|---|---|
| `administracion.html`, `publico.html` | Las dos páginas. Comparten código y el rol decide qué se muestra. |
| `src/planning/` | La aplicación: estado (`state.js`), reglas (`domain.js`), operaciones e historial (`service.js`), guardado (`repository.js`), interfaz (`app.js` y módulos por panel) |
| `src/components/` | Vista de meses y Gantt |
| `src/domain/`, `src/core/`, `src/state/`, `src/utils/` | Utilidades compartidas: almacén de estado, categorías, periodos, fechas |
| `src/data/` | `calendarios-2026.json`, generado desde los Excel, y su cargador |
| `assets/` | Estilos, logos y librerías locales: Bootstrap 5.3, Bootstrap Icons, AppStudio y el selector de fechas |
| `scripts/` | `serve.js` (servidor local) e importador de Excel (`import-excel.mjs`, `read-xlsx.mjs`, `union-calendars.mjs`) |
| `tests/` | Pruebas de Node (`npm test`) |

## Fuera de alcance

No incluye base de datos, inicio de sesión institucional ni permisos reales, sincronización entre equipos, el organigrama oficial ni dependencias automáticas. Para la versión definitiva, la referencia es el modelo de datos consolidado (Oracle, 15 tablas) y no este prototipo.
