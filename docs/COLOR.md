# Recepción en color y calidad · v0.2.0

El firmware experimental 0.1.1 ya anuncia `VFMCOLOR`. Esta versión del visor
lo activa mediante `VFM 2 2 128 0 0 1 800 16 0 2`: luminancia de 128 píxeles,
16 pares U/V por línea de color, selección automática de líneas y paso 2.
No hace falta modificar ni volver a flashear ese firmware para habilitarlo.

## Reconstrucción

El parser distingue VFL y VFC, verifica CRC32 en ambos y respeta su contador
de secuencia compartido. Se admiten paquetes fragmentados y alternados.
Los registros de color incluyen línea ITU, sincronismo, intensidad de burst,
instante `t16` y pares U/V con signo. El firmware ya aplica la inversión V de PAL.

El visor descarta registros sin sincronismo o con burst débil. Conserva los U/V
recientes de cada fila, interpola filas vecinas y suaviza seis filas de color,
siguiendo `tools/vfm_color_view.py` de ESPsoup. Convierte a RGB después de
interpolar horizontalmente; la luminancia mantiene margen hasta esa conversión.
El color caduca a los 1,5 segundos; no se reutiliza el de otra sesión o estándar.
El porcentaje de color cuenta filas recibidas, no filas interpoladas.

## Mejoras de presentación y flujo

- Presupuesto USB de 800 kB/s frente a los 400 anteriores. El firmware reserva
  un octavo al color; pueden seguir faltando líneas por presupuesto o carga.
- Dibujo hasta 25 veces por segundo, independiente de la llegada de paquetes.
  No significa recibir 25 fotogramas completos por segundo.
- Escalado bilineal del navegador y desentrelazado opcional mediante la fila
  más reciente de cada pareja; reduce el efecto peine y pierde detalle vertical.
- CRC32 por tabla para reducir trabajo del navegador al aumentar el flujo.
- Saturación ajustable en pantalla sin cambiar la radio.
- Sintonía fina de −3 a +3 MHz respecto al canal. Se aplica al iniciar; permite
  comparar márgenes del demodulador con una señal real, no cambia el canal del VTX.

## Validación

Las pruebas automáticas cubren RGB primarios conocidos, PAL/NTSC, paquetes
mixtos/fragmentados, CRC, burst débil, caducidad y cambios de estándar.
La demostración usa barras sintéticas y se identifica siempre como tal.
También se ha contrastado la cadena demodulador C → VFL/VFC → parser → RGB
con las barras PAL/NTSC del upstream: cobertura completa, sin errores CRC y
colores correspondientes a los primarios transmitidos. La calidad del color
con la cámara real debe comprobarse por separado.

El color es una capa de baja resolución, recibida en menos líneas que la
luminancia. La interpolación mejora su presentación; no recupera detalles
que la placa no ha capturado. Las capturas privadas no se publican en GitHub.

La prueba visual con la cámara ya mostró color recibido y defectos intensos.
La revisión y las mediciones pendientes están en [RECEIVER-REVIEW.md](RECEIVER-REVIEW.md).
