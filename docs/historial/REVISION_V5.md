# Revisión funcional V5 — calendario académico ISUR

**Estado:** propuesta para evaluar con el senior. No equivale a requisitos aprobados.

## Cambios comprobados

1. **Gantt administrativo:** el selector se oculta en vista pública; la acción de navegación también se rechaza a nivel del Store. Esto es una separación de interfaz de demostración, no autenticación de servidor.
2. **Año:** siempre doce meses consecutivos. Con solo 2026-III, octubre 2026 – septiembre 2027. Con varios periodos, el año de navegación determina enero – diciembre. A diferencia de «Meses», «Año» puede mostrar meses sin actividad para conservar la perspectiva anual.
3. **Meses:** horizonte adaptado al mínimo inicio y máximo fin de actividades visibles. Con 2026-III, octubre 2026 – febrero 2027.
4. **Mes y Semanas:** anchos de columna ajustados al espacio real de la vista, conservando correspondencia exacta entre barras y días. Existe desplazamiento horizontal en ventanas estrechas.
5. **Filtros:** leyenda horizontal en Gantt; leyenda clásica en la barra izquierda. Ambos componentes comparten estado de categorías y admiten multiselección.
6. **Espacio:** meses del calendario clásico separados por más espacio; encabezados de meses Gantt con separación visual leve.
7. **Panel izquierdo:** puede ocultarse y mostrarse en modo Gantt sin alterar la selección actual. Los paneles administrativos con chincheta siguen operativos.
8. **PES:** se consulta bajo Posgrado por indicación expresa del usuario durante esta revisión. El Excel de referencia no demuestra por sí mismo esta clasificación; requiere validación institucional.

## Limitaciones conocidas

- Las fechas del tercer periodo de ingresantes de octubre se limitan a la matrícula y los cinco vencimientos aportados. No se inventan días de clases ni el calendario completo del periodo.
- El Gantt todavía representa intervalos, pero no implementa motor de dependencias, holguras ni ruta crítica.
- La administración/público son modos de demostración, sin autenticación de servidor.
- El periodo 2026-III y la asignación de calendarios a periodos siguen pendientes de validación formal.
- El almacenamiento es local en el navegador de cada computadora.

## Pruebas

- Pruebas automatizadas de dominio y Store: ejecutar `npm test` en **PowerShell de Windows**, ubicado dentro de la carpeta del proyecto.
- Verificación en Chromium de escalas, doce meses móviles, selección múltiple de categorías, ocultación de filtros y bloqueo de Gantt público.
