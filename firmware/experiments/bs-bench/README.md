# Banco aislado D32 · sin recepción de vídeo

Reutiliza el programa D32 de **C5VRX por Twotoz y sus colaboradores**, fijado
con sus avisos y licencia en [vendor/c5vrx](../../vendor/c5vrx/README.md).
No es una versión oficial de C5VRX ni un firmware de cámara.

## Qué comprueba

Envía 8192 bytes de IQ sintético por un único BitScrambler en loopback de
memoria, compara los códigos CVBS de seis bits contra el modelo atribuido y
mide otros 100 bloques. No inicializa Wi-Fi, NVS, almacenamiento del evento ni
GPIO/DAC. El periférico de acoplamiento del loopback es GPSPI2, sin iniciar SPI.

- Orden de las muestras: I en nibble alto y Q en bajo, como C5VRX. La captura
  PARLIO de ESPsoup utiliza el orden contrario; habría que convertirlo al adaptar.
- Se excluyen 32 bytes de cada extremo y se busca desplazamiento ±16. Se informa
  el desplazamiento y el número de bytes comprobados; no se declara equivalencia
  de los extremos ni continuidad entre bloques.
- Los dos bits superiores de cada byte no son amplitud CVBS: se enmascaran.
- Cada llamada finita reinicia el estado del periférico. Este banco no equivale
  al flujo continuo PARLIO → BitScrambler → DAC de C5VRX.

## Compilar

Usar la revisión de ESP-IDF indicada en `firmware/upstream.json`, en un SDK
separado del Laptimer. La compilación genera el vector sintético dentro de su
propio directorio y verifica el hash del programa reutilizado.

Desde la raíz del repositorio, después de exportar ese SDK:

```sh
idf.py -C firmware/experiments/bs-bench -B work/bs-bench-build -DIDF_TARGET=esp32c5 build
```

La aplicación responde a `INFO` y ejecuta el banco al recibir `RUN`, terminados
en salto de línea. La tabla de particiones corresponde a la Mini de 4 MB usada
en la prueba; no debe asumirse para cualquier placa. Compilar no instala nada.

## Medición física · 4 de diciembre de 2026

Mini ESP32-C5HF4, revisión 1.2, CPU 240 MHz, flash 4 MB, sin PSRAM:

| Campo | Resultado |
| --- | ---: |
| Entrada sintética | 8192 bytes |
| Salida comunicada por DMA | 8183 bytes |
| Interior comprobado | 8119 bytes |
| Desplazamiento elegido | 0 |
| Códigos distintos al modelo | 0 |
| Primera ejecución | 431 µs |
| Otras 100 ejecuciones, total | 32377 µs |
| Mínimo / máximo por ejecución | 322 / 327 µs |
| Entrada procesada, incluidas llamadas del banco | 25,3 MB/s |

Una segunda ejecución con la versión final del banco volvió a dar cero
diferencias en 8119 bytes: 429 µs iniciales y 32384 µs para otros 100 bloques
(mínimo 322, máximo 334 µs).

La diferencia de longitud queda registrada: no se considera resuelta para un
flujo continuo. Esta ruta finita de memoria queda por debajo de los 40 MB/s de
la captura actual; copiarla sin más al bucle de vídeo no basta. La medición no
pone un límite al flujo directo de C5VRX, que usa otra topología DMA.

En los primeros ensayos la consola no entregó el resultado; la salida explícita
por el driver USB permitió medirlo. Se restauró la aplicación de vídeo previa
tras cada instalación y se verificó contra el respaldo por lectura de flash.
No se necesitó encender el VTX. No se ha medido todavía mejora de imagen con D32
por USB: faltan la captura continua y su decodificación de luminancia y color.
