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

## Aún pendiente

- Compilación y arranque de un firmware de vídeo adaptado a la Mini C5.
- Recepción real de la cámara del dron en PAL y/o NTSC.
- Calidad visual, pérdida de sincronismo, retraso y duración sostenida.
- Cambio vídeo/cronometraje en un firmware combinado.

La prueba física de la recepción RF y del cronometraje del otro proyecto no
valida automáticamente este modo de vídeo.
