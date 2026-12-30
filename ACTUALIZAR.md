# Actualizar la calculadora

Cuando haya una descarga de datos de Dokkan Battle, pídeme lo siguiente.

> Actualiza Dokkan siguiendo ACTUALIZAR.md. Descarga las novedades, revisa las fechas, comprueba la calculadora sin conexión y dime qué ha cambiado y qué falta.

## Qué se actualiza desde DokkanDB GLB

La actualización es incremental. `python -u actualizar.py --actualizar` ejecuta la descarga, completa los datos de combate y llama a `generar.py`. La auditoría y las pruebas se ejecutan después por separado. Usa Python 3.10 o posterior para los scripts de datos y Node.js para las pruebas de rotaciones. No se necesitan paquetes externos.

| Información | Fuente y destino en `datos/` | Cuándo se descarga |
|---|---|---|
| Eventos, fechas, misiones y etapas disponibles | `events-all` → `eventos.json` y `event-details` → `eventos/` | Se renuevan con `--actualizar`. |
| Combates, fases, HP, ATK, DEF, acciones por turno e identificadores de IA, habilidades y campo | `event-stats` → `etapas/` | Solo etapas sin copia local. |
| Catálogo de cartas y variantes | `cards-catalog-with-transformations` → `catalogo/` | Se renueva con `--actualizar`. |
| Líderes, categorías, enlaces, pasivas, apoyos, condiciones y efectos de súper, incluidos los datos EZA | `card` → `fichas/` | Fichas ausentes o con cambio de `open_at_update` respecto a `versiones.json`. |
| HP, ATK y DEF según potencial y EZA | `card-stats-with-hp` → `estadisticas/` | Mismo criterio que las fichas. Para determinados ID alternativos se consulta también `referencias/`. |
| Jefes, nombres y multiplicadores de súper, habilidades del enemigo | `cards-by-ids`, `super-attacks` y `enemy-skills-by-ids` → JSON del mismo nombre | Solo ID ausentes de cada archivo. |
| IA, acciones normales, súper y de área, pesos, límites, intervalos y pasos encadenados | `enemy-ai-conditions-by-ai-types` → `ia.json` | Se vuelve a consultar al completar los combates, incluso al reanudar sin `--actualizar`. Se sigue cada `next_ai_type` sin repetir los ya consultados. |
| Efectos de campo | `domain-effects` → `dominios/` | Solo campos sin copia local. |
| Banners y retratos | Recursos de DokkanDB → `imagenes/eventos/` e `imagenes/personajes/` | Se refrescan los banners con `--actualizar`. Se reutilizan los retratos existentes. |

**Correcciones de contenido antiguo.** Si DokkanDB corrige un jefe, un súper, una habilidad o un campo con el mismo ID, identifica qué archivos y registros están afectados. Conserva una copia, vuelve a consultar esas fuentes concretas y comprueba la respuesta antes de sustituir los registros. Para una etapa revisa también los ID de habilidades, IA y campo vinculados. Regenera los archivos y repite las comprobaciones. No des por aplicada la corrección por haber ejecutado `--actualizar`.

**Datos y reglas de cálculo.** La descarga no modifica las fórmulas de `team.js` ni de `simulation.js`. Si aparecen códigos de efecto, condiciones u objetivos nuevos, revisa `generar.py`, el motor y `auditar.py` antes de considerarlos compatibles. Los niveles individuales de adicional y esquiva, las esferas, los equipos y las mediciones del juego los introduce el usuario.

## Instrucciones para quien haga la actualización

1. Trabaja en la carpeta de `index.html`. Usa Python 3.10 o posterior, sin dependencias externas. Conserva una copia de la versión anterior antes de actualizar. Anota los ID de eventos y personajes, las fechas de inicio y fin de `datos/eventos.json` y los recuentos de `datos/faltantes.json` para compararlos al terminar.
2. Con internet, ejecuta `python -u actualizar.py --actualizar` una sola vez. Espera al final. Consulta DokkanDB GLB, renueva los catálogos y los detalles de eventos, busca nuevas etapas, personajes y recursos, y actualiza las fichas cuya fecha de actualización haya cambiado. Los ID existentes conservan su posición en `datos/orden.json`. Meteor Survival ocupa siempre la primera posición en la aplicación.
3. Si se interrumpe la descarga, ejecuta `python -u actualizar.py` para completar lo pendiente con los catálogos guardados. Si falló el catálogo, repite el paso 2. Ante un error 429 de fichas, el script hace hasta cuatro pausas de al menos un minuto. Si persiste el límite, reanuda más tarde. Evita lanzar procesos simultáneos. Un error 504 indica que el servidor tardó demasiado. El script conserva la última respuesta válida al fallar una descarga.
4. Revisa `datos/pendientes.json` para ver errores por URL. Puede fallar un banner y funcionar otra imagen del mismo evento. En `datos/faltantes.json` están los ID que siguen sin imagen, ficha detallada o estadísticas y las etapas sin enemigos utilizables. Una ficha sin descripción puede seguir teniendo valores de HP, ATK y DEF. No inventes valores para cubrir huecos.
5. Compara los ID y fechas con la versión anterior. Comprueba las fechas de inicio en `datos/fechas.json`. Si la fuente deja una fecha en blanco, se conserva la última conocida. Si se anuncia una corrección de un combate ya guardado, revisa su JSON en `datos/etapas` y vuelve a consultar esa etapa expresamente. La actualización incremental reutiliza los combates y habilidades ya descargados.
6. Ejecuta `python verificar.py` para comprobar los enlaces entre eventos, jefes, habilidades, personajes, estadísticas e imágenes. Abre `index.html` sin internet. Comprueba Raditz en Meteor Survival (500.000 de ATK normal y 1.250.000 en Weekend), otro evento, la búsqueda por nombre e ID, una ficha con potencial y los nuevos registros. Revisa que los recursos se carguen del disco. Informa de las altas, cambios de fecha, datos incompletos y errores.

7. Regenera la auditoría con `python auditar.py` y ejecuta `node verificar_rotaciones.cjs`. Revisa los cambios de cobertura en `AUDITORIA.md` y busca las cartas nuevas en `auditoria.html`, tanto en versión base como EZA cuando corresponda. Comprueba los apoyos, la DEF por golpe, los ataques de área y las probabilidades con y sin súper. El ensayo automático comprueba resultados finitos y casos de referencia, pero no sustituye la comparación con el juego.

## Archivos locales

- `datos/` guarda los JSON originales o reducidos a los campos de combate. `python generar.py` reconstruye los archivos de lectura del navegador sin acceder a internet. Ejecútalo también si corriges JSON manualmente.
- En `datos/faltantes.json`, `etapas_con_valores_manuales` indica que la fuente omite el ATK o la DEF de algún enemigo. Para las cartas sin estadísticas directas se comprueba el `real_id` de la ficha y solo se usa si coinciden nombre, subtítulo, rareza y tipo.
- `events.js`, `datos/combates.js` y `datos/personajes.js` son archivos generados. Permiten abrir la aplicación directamente desde el disco. El generador actualiza la versión de caché en `sw.js`.
- `imagenes/eventos/ID-nombre/` contiene las imágenes de eventos. `imagenes/personajes/ID-nombre.png` guarda cada retrato compartido por fichas y jefes. El ID identifica el recurso gráfico y puede diferir del ID de la carta.
- Para trasladar la copia a otro equipo, copia la carpeta completa. Los favoritos, turnos e imágenes personales se guardan aparte en el navegador.
- `simulation.js` contiene la simulación cronológica. Debe acompañar a `team.js`. Los equipos guardados y niveles de potencial son locales al navegador. Los registros de «Comparar con el juego» se descargan en JSON.
