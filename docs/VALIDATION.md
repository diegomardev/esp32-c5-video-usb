# Protocolo y validación

Referencia: ESPsoup `docs/espsoup-c5.md`, commit de `firmware/upstream.json`.
Se reimplementa el cliente del protocolo; no se incorpora un decodificador
de Panda ni se afirma recepción a partir de una simulación.

VFM inicia con `OK VFM`. Cada paquete de luminancia es:

```
VFL seq t_us nlines px gap crc32 tip_khz blank_khz status\n
```

Le siguen exactamente `nlines × (8 + px)` bytes. CRC32 es el polinomio zlib.
Cada registro contiene número de línea ITU (u16 LE), flags (u8), contador de
campo (u8), instante 1/16 µs (u32 LE) y `px` muestras de luminancia. 64 es
negro/blanking y 213 blanco. El visor solo utiliza líneas con VLOCK y posición
activa válida; descarta VBI y líneas FULL de diagnóstico.

## Validado automáticamente

- Cabeceras y datos divididos byte a byte; varios paquetes en una lectura.
- CRC32 conocido, corrupción y recuperación del siguiente paquete.
- Longitudes imposibles, entrada excesiva y rechazo de flujos de color.
- Posiciones PAL/NTSC de ambos campos, caducidad y cambio de formato.
- Duplicados y secuencias fuera de orden; vuelta del contador u32.
- Identificación del firmware antes de sintonizar; rechazo del Laptimer.
- Guard de cronometraje, reserva/liberación y cancelación del arranque.
- Desconexión USB, EOF, órdenes pendientes y reintentos de arranque.

## Comprobado en la placa · 4 de diciembre de 2026

- Mini C5, 4 MB sin PSRAM: aplicación de 898960 bytes, arranque con el
  bootloader existente y respuesta `C5SDR 6 burst 16380`.
- `DEMODFM` y `PARLIO` disponibles; sintonía a LO 5841 MHz, ganancia 34.
- Cinco segundos con el dron apagado: 509 paquetes, CRC sin errores,
  cero líneas y cero sincronismos; parada por comando confirmada.
- Lectura completa posterior: arranque/tabla, NVS/PHY, eventos y registro
  iguales byte a byte al respaldo previo. Solo se escribió el slot de aplicación.
- Pruebas host del upstream: FFT y demoduladores VFM/GFSK/color correctos
  con señales sintéticas. Eso no demuestra recepción de la cámara.

### Primera señal real · R6 / 5843 MHz

Prueba corta con el usuario encendiendo el VTX un máximo de 20 segundos;
se capturaron 8 segundos. El dron no permanece encendido para analizar datos.

- 3596445 bytes, 9402 paquetes VFL, cero errores CRC/cabeceras.
- 23308 registros de líneas; el ensamblador del visor acepta 22898 líneas
  activas con sincronismo y alcanza cobertura del 100 % de las 480 filas.
- Detección NTSC, 480 eventos de sincronismo vertical, sin readquisiciones.
- 40960 muestras de huecos PARLIO y cero paquetes descartados por cola USB.
- Se omiten líneas por el límite USB de 400 kB/s: 92788 en esta captura.
  La imagen se compone con filas de varios campos, no son fotogramas completos
  a 30 fps. Se observan bandas y distorsión en la imagen reconocible.
- Captura realizada por una herramienta de diagnóstico USB y reconstruida
  mediante los módulos `protocol.mjs` y `frame.mjs` del visor. La conexión
  Web Serial de Chrome se comprobó después en una segunda prueba corta.
- La captura contiene una escena privada: no se incluye en el repositorio.

### Visor publicado en Chrome

Segunda prueba corta con R6: Web Serial conecta e identifica la placa; el
canvas muestra la cámara real NTSC a 128 × 480, sincronismo estable, cobertura
del 100 %, 26182 líneas activas recibidas y CRC sin errores. Parada confirmada
desde la web; la placa queda conectada y lista para otra prueba.

Al iniciar VFM sin señal y encender después el VTX, solo aparecieron 54 líneas
y no recuperó sincronismo estable. Reiniciar VFM con el VTX ya encendido lo
recuperó. La selección de la ventana de bits/nivel del PARLIO se realiza al
arranque: la recuperación automática tras un cambio grande de nivel queda
pendiente. Para esta versión, encender el VTX antes de pulsar Iniciar vídeo.

## Aún pendiente
- Recepción real en PAL; la primera prueba NTSC ya produjo imagen reconocible.
- Mejorar bandas/distorsión, recuperación de sincronismo, retraso y duración sostenida.
- Cambio vídeo/cronometraje en un firmware combinado.

La prueba física de la recepción RF y del cronometraje del otro proyecto no
valida automáticamente este modo de vídeo.
