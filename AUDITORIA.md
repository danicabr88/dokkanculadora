# Auditoría de efectos de las rotaciones

1427 cartas y 560 versiones EZA seleccionables. Copia `62dae341c78a`.

[Consultar por personaje](auditoria.html)

La unidad es una fila de efecto de DokkanDB. Una frase puede generar varias filas. La cobertura de código no mide la precisión en el juego.

| Versión | Origen | Interpretadas | Parciales | Omitidas | Total |
|---|---|---:|---:|---:|---:|
| Base | Pasiva | 4778 | 728 | 3899 | 9405 |
| Base | Súper | 901 | 0 | 945 | 1846 |
| EZA | Pasiva | 3019 | 350 | 2171 | 5540 |
| EZA | Súper | 542 | 0 | 446 | 988 |

## Cartas afectadas por motivo

Cada ID cuenta una sola vez por motivo, aunque aparezca también en EZA. Los motivos pueden coincidir en la misma carta. Cada fila se asigna al primer obstáculo encontrado.

| Motivo | Cartas |
|---|---:|
| Tipo de efecto no importado | 960 |
| Otro objetivo | 953 |
| Condición sin resolver | 427 |
| Historial anterior aproximado | 289 |
| Fórmula no importada | 210 |
| Apoyo a aliados | 119 |
| Activación simulada una vez por turno | 49 |
| Otro efecto de súper | 48 |
| Variante de súper no elegida | 41 |
| Activación probabilística | 34 |
| Momento sin resolver | 27 |
| Súper con condición, probabilidad o fórmula no admitida | 11 |

## Cómo leer el informe

- Interpretada significa que el motor reconoce la operación. Su activación depende del combate.
- Parcial indica que se pierde parte del efecto o que solo se muestra como posibilidad.
- Omitida indica que la fila no contribuye al cálculo. Algunas afectan al rival o a otras mecánicas ajenas a la supervivencia.
- Se revisan las filas de pasiva y efectos de súper. Quedan fuera el multiplicador base del súper, líderes, enlaces, potencial, transformaciones, activas y reglas de jefes.

## Comprobación en el juego

Para investigar una diferencia de DEF inicial, busca los tres IDs de la rotación con su versión Base o EZA. Revisa primero el motivo «Apoyo en la rotación» o «Apoyo a aliados» en los compañeros y después «Condición sin resolver» en la carta afectada.

Ejemplo de control: Piccolo #1005581, A True Master’s Dignity, sin EZA. Su pasiva indica +70 % de DEF a todos los aliados. La comparación rápida incluye ese apoyo si Piccolo está en la rotación. El porcentaje de diferencia en la DEF final puede variar al combinarse con otras bonificaciones.

Registra los dos líderes, las siete cartas, potencial y EZA, orden de la rotación, enlaces activos y niveles, turno, HP, esferas, objetos y campo. Compara primero la DEF antes de recoger esferas. Para un golpe anota si fue normal o súper y si llegó antes o después del ataque. Un único golpe no valida una probabilidad.

## Desglose por código de efecto

| Origen | Código | Efecto | Interpretadas | Parciales | Omitidas |
|---|---:|---|---:|---:|---:|
| Pasiva | 0 | Efecto 0 | 0 | 0 | 4 |
| Pasiva | 1 | ATK | 927 | 174 | 293 |
| Pasiva | 2 | DEF | 547 | 72 | 125 |
| Pasiva | 3 | ATK y DEF | 3450 | 230 | 457 |
| Pasiva | 4 | Recuperación de HP | 0 | 0 | 187 |
| Pasiva | 5 | Ki | 0 | 0 | 1596 |
| Pasiva | 9 | Efecto 9 | 0 | 0 | 107 |
| Pasiva | 13 | Reducción de daño | 730 | 127 | 96 |
| Pasiva | 16 | Efecto 16 | 0 | 0 | 23 |
| Pasiva | 17 | Efecto 17 | 0 | 0 | 2 |
| Pasiva | 18 | Efecto 18 | 0 | 0 | 47 |
| Pasiva | 20 | Efecto 20 | 0 | 0 | 44 |
| Pasiva | 24 | Efecto 24 | 0 | 0 | 33 |
| Pasiva | 28 | Efecto 28 | 0 | 0 | 24 |
| Pasiva | 48 | Efecto 48 | 0 | 0 | 41 |
| Pasiva | 50 | Efecto 50 | 0 | 0 | 3 |
| Pasiva | 51 | Efecto 51 | 0 | 0 | 134 |
| Pasiva | 52 | Efecto 52 | 0 | 0 | 17 |
| Pasiva | 53 | Efecto 53 | 0 | 0 | 1 |
| Pasiva | 59 | Efecto 59 | 0 | 0 | 23 |
| Pasiva | 60 | Efecto 60 | 0 | 0 | 10 |
| Pasiva | 61 | ATK y DEF por esfera | 135 | 1 | 7 |
| Pasiva | 64 | Efecto 64 | 0 | 0 | 6 |
| Pasiva | 65 | Efecto 65 | 0 | 0 | 2 |
| Pasiva | 66 | Efecto 66 | 0 | 0 | 2 |
| Pasiva | 67 | Efecto 67 | 0 | 0 | 164 |
| Pasiva | 68 | Efecto por esfera | 123 | 0 | 104 |
| Pasiva | 69 | Efecto 69 | 0 | 0 | 12 |
| Pasiva | 71 | Efecto 71 | 0 | 0 | 13 |
| Pasiva | 72 | Efecto 72 | 0 | 0 | 16 |
| Pasiva | 73 | Efecto 73 | 0 | 0 | 22 |
| Pasiva | 76 | Efecto 76 | 0 | 0 | 136 |
| Pasiva | 78 | Guardia | 145 | 71 | 50 |
| Pasiva | 79 | Efecto 79 | 0 | 0 | 52 |
| Pasiva | 81 | Ataque adicional | 626 | 95 | 142 |
| Pasiva | 82 | Apoyo por tipo | 28 | 0 | 0 |
| Pasiva | 83 | Efecto 83 | 0 | 0 | 47 |
| Pasiva | 90 | Crítico | 0 | 0 | 971 |
| Pasiva | 91 | Esquiva | 712 | 78 | 92 |
| Pasiva | 92 | Efecto 92 | 0 | 0 | 17 |
| Pasiva | 96 | Efecto 96 | 0 | 0 | 89 |
| Pasiva | 97 | Efecto 97 | 0 | 0 | 3 |
| Pasiva | 98 | Acumulación | 374 | 230 | 175 |
| Pasiva | 101 | Efecto 101 | 0 | 0 | 54 |
| Pasiva | 103 | Efecto 103 | 0 | 0 | 93 |
| Pasiva | 105 | Efecto 105 | 0 | 0 | 4 |
| Pasiva | 109 | Efecto 109 | 0 | 0 | 17 |
| Pasiva | 110 | Efecto 110 | 0 | 0 | 342 |
| Pasiva | 111 | Efecto 111 | 0 | 0 | 29 |
| Pasiva | 114 | Efecto 114 | 0 | 0 | 4 |
| Pasiva | 119 | Efecto 119 | 0 | 0 | 58 |
| Pasiva | 120 | Efecto 120 | 0 | 0 | 57 |
| Pasiva | 128 | Efecto 128 | 0 | 0 | 1 |
| Pasiva | 129 | Efecto 129 | 0 | 0 | 2 |
| Pasiva | 131 | Efecto 131 | 0 | 0 | 17 |
| Pasiva | 1009 | Efecto 1009 | 0 | 0 | 2 |
| Pasiva | 1011 | Efecto 1011 | 0 | 0 | 1 |
| Súper | 1 | ATK | 422 | 0 | 316 |
| Súper | 2 | DEF | 378 | 0 | 345 |
| Súper | 3 | ATK y DEF | 643 | 0 | 198 |
| Súper | 9 | Efecto 9 | 0 | 0 | 302 |
| Súper | 24 | Efecto 24 | 0 | 0 | 4 |
| Súper | 48 | Efecto 48 | 0 | 0 | 133 |
| Súper | 76 | Efecto 76 | 0 | 0 | 4 |
| Súper | 84 | Efecto 84 | 0 | 0 | 53 |
| Súper | 87 | Efecto 87 | 0 | 0 | 1 |
| Súper | 90 | Efecto 90 | 0 | 0 | 26 |
| Súper | 91 | Efecto 91 | 0 | 0 | 6 |
| Súper | 111 | Efecto 111 | 0 | 0 | 3 |
