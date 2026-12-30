# Calculadora de daño de Dokkan Battle

## Publicación en GitHub Pages

El flujo [pages.yml](.github/workflows/pages.yml) comprueba las solicitudes de cambios. Las subidas a `main` y las ejecuciones manuales desde esa rama también publican la web si pasan las pruebas.

1. Sube el proyecto a un repositorio de GitHub con rama `main`. Incluye `.github/workflows/pages.yml`, los datos originales de `datos/` y las imágenes. El flujo regenera el catálogo sin consultar DokkanDB.
2. En **Settings → Pages → Build and deployment → Source** selecciona **GitHub Actions**. Consulta la [guía de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
3. Si la primera subida se hizo antes de activar Pages, abre **Actions → Pruebas y publicación en GitHub Pages → Run workflow** y elige `main`. La ejecución muestra la URL del despliegue.

Para publicar novedades de DokkanDB, sigue [ACTUALIZAR.md](ACTUALIZAR.md) y sube los cambios. El flujo de despliegue no descarga novedades ni necesita credenciales de DokkanDB.

En local, después de generar los datos y la auditoría, `python preparar_pages.py` crea `_site/` en una carpeta de trabajo sin una compilación anterior. Se publican solo la aplicación, la auditoría HTML, los catálogos del navegador y las imágenes. Los archivos del repositorio público sí son visibles en GitHub aunque no se incluyan en la web.

## Auditoría de la comparación rápida

Abre el [buscador por carta](auditoria.html) para revisar las pasivas y efectos del súper de una versión concreta. El [informe de cobertura](AUDITORIA.md) explica los límites y propone una prueba en el juego. Ejecuta `python auditar.py` para regenerar ambos informes desde la copia local. Si cambian las reglas de `quickCondition` o `quickMember` en `team.js`, revisa también los criterios de `auditar.py`.

## Comparación rápida

La aplicación abre **Comparar rotaciones**. Solo necesitas el equipo y el rival. El objeto activo es opcional. El potencial y la EZA se ajustan en cada carta del equipo.

1. Elige líder, líder amigo y cinco aliados. Puedes pulsar **Mismo líder**. Al completar las siete cartas se abre la selección de rival.
2. Busca por nombre, categoría o ID. Puedes filtrar por tipo y rareza o limitar los resultados a cartas con EZA. Los botones del equipo permiten ajustar el potencial de las siete cartas al 55 % o al 100 %.
3. En **Mis equipos** puedes guardar varias plantillas con nombre en el navegador. Conservan posiciones, potencial, EZA y niveles de habilidades de potencial. Las esferas y los golpes previos pertenecen a la prueba actual.
4. Elige evento y jefe. Pulsa dos retratos de la misma rotación para intercambiarlos. Usa **Cambiar cartas o usar la reserva** para mover cartas entre rotaciones.
5. Cada retrato muestra DEF de inicio, tras el súper principal y con todos los súper adicionales posibles. Abre la carta para ver las aportaciones de apoyo, enlaces, efectos pendientes y ajustes de potencial.
6. Si el jefe realiza súper, la supervivencia destacada cuenta solo las simulaciones en las que lo lanza contra el puesto indicado. La general incluye los turnos sin súper. **Golpe a golpe sin esquiva** muestra la secuencia del peor reparto observado sin esquivas ni activaciones aleatorias y con los adicionales garantizados. El registro termina al caer el equipo. La cifra de daño total incluye el resto del reparto para permitir comparaciones.

### Supuestos del cálculo

- Se comparan ambas rotaciones de manera independiente, con los mismos HP iniciales y Ki máximo. Los enlaces se consideran de nivel 10. Los efectos de categoría, clase, posición, HP inicial, enemigos y turno se aplican cuando el motor reconoce las condiciones.
- Se consideran los apoyos reconocidos de las tres cartas activas, incluida la propia si cumple los requisitos. Las bonificaciones por esfera usan el ajuste común o el individual. Puedes indicar cuántas son arcoíris y un color para el resto. Si falta el color, las condiciones que lo necesitan quedan pendientes.
- El historial proyecta la alineación actual hacia atrás cada dos turnos en los puestos 1 y 2 y cada tres en el puesto 3. En **Ajustar súper anteriores** puedes corregir cada aparición, incluidos los adicionales. Cero representa una aparición sin súper. Los golpes anteriores recibidos se pueden introducir por carta para las acumulaciones compatibles. No se reconstruyen todos los estados de turnos anteriores.
- Cada combate actualiza la DEF, la reducción, la guardia y la esquiva según los efectos reconocidos y los ataques realizados, recibidos o esquivados. Se conservan los límites de las acumulaciones identificadas. Los efectos probabilísticos de guardia y otras mejoras compatibles se sortean una vez por turno. Las estadísticas visibles de partida no presuponen esa activación.
- Los niveles de adicional y esquiva no se deducen del porcentaje de potencial. Por defecto valen 0. Se aproxima el adicional de potencial con un 2 % por nivel por ataque, hasta una activación y un 50 % de probabilidad de convertirse en súper. La esquiva de potencial usa un 1 % por nivel como intento independiente cuando el jefe lo permite. Estas hipótesis se pueden contrastar con la [guía comunitaria de potencial](https://www.reddit.com/r/DBZDokkanBattle/comments/13vit5y/). Los críticos del aliado no alteran la supervivencia en este modelo.
- Se muestrean 512 rutas de IA con semilla fija. Se consideran pesos, límites, intervalos y pasos encadenados. Las acciones se distribuyen en cuatro momentos, antes del primer aliado y tras cada aliado. Los súper se agrupan en el puesto elegido, antes del primero o después del segundo o tercero, usando el más potente disponible. Un ataque de área afecta a los tres, con el multiplicador principal en el puesto del momento y el secundario en los demás. La vida del jefe se mantiene constante y las curas y pausas consumen acciones. Se aplican subidas de ATK por turno reconocidas. El peor reparto de una muestra no es un máximo teórico.
- Se omiten condiciones no reconocidas, algunos efectos encadenados, transformaciones, activas, campos y cambios de fase en la comparación rápida. Los HP iniciales se usan para evaluar condiciones al inicio. Una cobertura mayor en la auditoría no demuestra precisión dentro del juego.

### Validación en el juego

Abre **Comparar con el juego** al final de las dos rotaciones. Introduce la DEF observada antes de atacar con las mismas esferas y apoyos. La diferencia es (estimación − juego) / juego × 100. Las mediciones duran hasta recargar la página. **Descargar registro de prueba** guarda un JSON local con el equipo y las seis comparaciones. Para investigar un golpe concreto conserva también la captura y el orden de las acciones.

Las comprobaciones automáticas se ejecutan con `python verificar.py` y `node verificar_rotaciones.cjs`. Después de editar el motor o los datos, ejecuta `python generar.py` y `python auditar.py` para renovar los catálogos, la caché y el informe.

## Combate manual

Abre **Calculadora manual** para probar un personaje aislado, personalizar los golpes o avanzar turno a turno. **Cambio de ATK del jefe (%)** modifica normales y súper en esta vista. Por ejemplo, con +20 % un normal de 500.000 pasa a 600.000. Al volver a **Comparar rotaciones**, se ignoran estos ajustes manuales y la ficha individual. El evento, el jefe y el objeto son comunes a las dos vistas.

1. Abre **Equipo y rotaciones** y busca por nombre o ID. Elige líder, líder amigo y cinco aliados. Puedes repetir el líder como amigo. Ajusta el potencial y EZA de cada uno. El navegador recuerda la plantilla.
2. Revisa las líneas de cada líder. **Con extra** indica que cumple también la condición adicional. **Sin extra** aplica la parte base. **Revisar** señala efectos que requieren comprobación manual. Puedes abrir el texto original de cada habilidad. Los porcentajes de ambos líderes se suman por atributo y se aplican a cada ficha antes de sumar los HP del equipo. Las alternativas de una misma habilidad no se acumulan.
3. Abre **Equipo y rotaciones** y pulsa **Combate manual**. Los dos primeros puestos de cada rotación se mantienen. El tercero alterna entre los dos terceros puestos y la reserva.
4. En **Comparar y montar rotación**, reparte los golpes recibidos y escribe el ATK final del súper de cada aliado. Cero indica un ataque normal. Para modificar la DEF, la guardia, la reducción o el ATK normal, pulsa **Editar**, ajusta los valores y pulsa **Asignar** en la misma posición. Los cambios se mantienen cuando regresa ese personaje. El ATK normal inicial incluye ambos líderes. Los enlaces, pasivas, orbes y efectos de turno se ajustan manualmente.
5. Revisa el resumen de la rotación y pulsa **Resolver y avanzar**. Se descuentan primero los golpes del rival y, si sobrevives, se calcula un ataque de cada aliado. El ATK de súper se vuelve a introducir cada turno. Revisa el objeto activo en cada turno. El simulador conserva los HP restantes y avanza automáticamente al derrotar al jefe si la fase actual y la siguiente tienen un único rival. Para grupos, elige el enemigo manualmente. El historial del combate dura hasta reiniciar o salir. Los favoritos guardan una rotación individual.

## Simular un turno

1. Indica los HP actuales del equipo y el objeto activo. Whis, Icarus y King Yemma añaden un 40 %, 35 % y 50 % de reducción respectivamente durante el turno simulado.
   Las dos Bulma y los locutores permiten estimar el ATK aliado si introduces el valor previo al objeto. El locutor solo se aplica al tipo indicado. La Bulma de 3 turnos multiplica también la DEF por 1,20. **Otro objeto de DEF** admite un porcentaje manual. Shamo reduce el ATK normal y especial del rival si admite esa reducción. La simulación cubre un turno y no calcula el daño infligido.
2. En **Tipo de evento**, elige **Todos los eventos** o una categoría. Por defecto se muestran los **Desafíos**. Selecciona un jefe o introduce el ATK manual. En **Simular turno**, indica cuántos golpes normales y especiales recibirás. Si hay varios especiales, elige uno para todo el turno.
3. Introduce la DEF o busca una ficha por nombre en inglés o ID de DokkanDB. Cambiar el potencial o EZA sustituye la DEF por la de la ficha. Las habilidades se muestran en su idioma original. Introduce solo las bonificaciones activas que aún no estén incluidas en tu DEF.
4. En **Comparar y montar rotación**, asigna cada personaje a una posición y ajusta sus golpes. «Mismos golpes» compara los personajes con el reparto del simulador. La rotación descuenta de los HP los golpes de cada posición en orden. Para modificar una posición, pulsa **Editar**, cambia los datos y vuelve a asignarla.

La DEF estimada multiplica la DEF inicial por los factores de líderes, pasiva y apoyo, acumulaciones y pérdida de DEF. Los dos líderes se suman entre sí, al igual que pasiva y apoyo. Se considera que los efectos ya están activos al empezar el turno. Si la habilidad usa otra fórmula, introduce directamente la DEF final y deja los modificadores a cero.

La supervivencia y los mínimos suponen que todos los ataques impactan. Para el intervalo de daño mínimo se toma 132. La esquiva solo cambia el daño medio. Los mínimos de DEF final y reducción total se calculan por separado y la reducción se expresa en puntos enteros. Son estimaciones del modelo de la calculadora.

## Guardar, compartir e instalar

Abre `index.html` con las carpetas `datos` e `imagenes` en su sitio. Los eventos, jefes, personajes e imágenes se leen del disco. Si subes una imagen propia, tiene prioridad. Los enlaces a las fuentes son opcionales. Consulta [ACTUALIZAR.md](ACTUALIZAR.md) para renovar los datos y revisar lo que falta.

**Ver daño** guarda los últimos 30 cálculos en el navegador. Los favoritos y las imágenes propias también se guardan localmente. **Compartir** incluye los nombres y ajustes en el enlace, sin las imágenes. Para compartir entre dispositivos, la página debe estar alojada en una dirección accesible para ambos.

También puedes instalarla por HTTPS o en localhost. La instalación guarda los datos de cálculo y las imágenes que se van viendo. Para disponer de todas las imágenes descargadas sin conexión, conserva la carpeta completa y abre `index.html`.

La [calculadora local](./index.html) estima cuánto daño recibe un personaje según su tipo, clase, DEF y reducción de daño. Los valores base de los jefes de este ejemplo proceden de [Meteor Survival en DokkanDB (GLB)](https://www.dokkandb.com/events/challenge/1778/17780015).

El selector de idioma permite cambiar entre español e inglés sin perder los ajustes. El navegador recuerda la elección. Los nombres sin traducción local se muestran como los devuelve DokkanDB.

## Daño infligido

En **Daño infligido**, introduce el ATK final del súper antes del objeto y deja el multiplicador en 100 %. Para un ATK previo al multiplicador, indica el porcentaje total (por ejemplo, 500 % equivale a ×5). El turno suma primero los normales y después los súper del personaje seleccionado. El crítico aliado se marca por separado del crítico enemigo.

La estimación multiplica el ATK por el objeto, el ajuste de campo, la afinidad y la fracción de daño que pasa la reducción. Después resta la DEF y aplica la guardia por tipo y el ajuste de daño. El crítico usa ×1,9 e ignora la DEF. Se comprueba el umbral por golpe, sin variación aleatoria ni esquivas. El mínimo para KO se expresa como ATK del súper antes del objeto.

Los datos proceden de DokkanDB GLB (event-stats, enemy-skills-by-ids y domain-effects). El turno de fase empieza en 1. Se aplican reducciones permanentes reconocidas, umbrales, inmunidades a bajadas y determinadas subidas de DEF por turno. Las demás habilidades aparecen para revisión. El campo registrado puede depender de condiciones de combate. En **Campo y ajustes del jefe**, marca **Aplicar modificadores de campo** e indica los cambios de ATK aliado, DEF rival y daño infligido. La reducción extra se suma en puntos independientemente del campo. Si faltan estadísticas, revisa los valores manuales. Los efectos de regeneración, acciones del enemigo y cambios entre golpes no se simulan.

Para Raditz, PHY EXTREME contra PHY EXTREME, sin objetos, un súper de 10.000.000 hace 3.000.000 de daño estimado y deja 97.000.000 HP. Con crítico hace 7.600.000.

## Ejemplo con Raditz

Abre `index.html`, selecciona **Supervivencia meteórica → F1 · Raditz** y elige **PHY** y **EXTREME** para tu personaje. Configura **300.000 de DEF** y **0 % de reducción de daño**. Deja los demás ajustes a cero y las opciones especiales desactivadas. Consulta el apartado **Daño recibido por golpe**.

| Ataque de Raditz | ATK base | Daño estimado |
| --- | ---: | ---: |
| Normal | 500.000 | 207.499 |
| Especial (Weekend) | 1.250.000 | 968.749 |

En este ejemplo, Raditz y el defensor comparten tipo y clase. La calculadora multiplica el ATK por 1,015, resta la DEF y redondea hacia abajo. La precisión decimal de JavaScript hace que ambos resultados queden un punto por debajo del cálculo exacto.
