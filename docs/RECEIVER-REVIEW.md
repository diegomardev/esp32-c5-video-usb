# Comparación de recepción · 4 de diciembre de 2026

## Lo que se observó en la Mini C5

En Chrome, v0.2.0, R6 / 5843 MHz, ganancia 34 y sintonía fina −2 MHz:
NTSC 128 × 480, color recibido alrededor del 84–90 %, cobertura de luminancia
hasta el 100 % y cero errores CRC. Hubo bandas horizontales intensas y cambios
entre sincronismo buscándose y estable. No es una imagen de calidad aceptable.
El porcentaje de filas recibidas no mide la calidad visual de esas filas.

La herramienta externa no pudo abrir `/dev/ttyACM0` porque la web ya lo tenía
abierto. Por tanto **no se realizó** la comparación nativa de tres sintonías,
ni se obtuvo IQ crudo en esta prueba. Después se recuperaron los contadores
acumulados mediante el nuevo diagnóstico Web Serial, sin abrir otro puerto. Los archivos de preflight de esa
herramienta solo contienen ruido sin VTX y no sirven como captura de la cámara.
No se identifica todavía la causa física de las bandas. CRC cero solo descarta
corrupción detectada en los paquetes recibidos; no demuestra que la captura,
la demodulación o el ensamblado sean correctos.

## Fuentes verificadas

- **C5VRX por Twotoz y los colaboradores de C5VRX**, revisión
  `8fd2055607b3a7b1f5f7a37f8e2583b0d55a3b7f`:
  [repositorio](https://github.com/Twotoz/C5VRX),
  [web oficial y su invitación a Discord](https://twotoz.github.io/C5VRX/).
  Se revisaron `README.md`, `AGENTS.md`, `docs/FINDINGS.md`, `main/dsp.h`,
  `main/calibration_sphase.c`, `main/d32.bsasm`, `research/nl_tracker.py` y
  la documentación histórica de AGC. Se usa su investigación como referencia;
  el banco aislado añadido después reutiliza su programa y LUT D32 con
  atribución. No se ha incorporado su ruta DAC al receptor USB.
- **FPV-PitScope / Pwn3dP4nd4**, revisión actual `369da2792251b2b79e5d482f61233c4c9b5cf89b`:
  [repositorio](https://github.com/Pwn3dP4nd4/FPVDesktopWiFiReceiver).
  Su `src/radio_backend.cpp` activa el filtro peine de su núcleo.
- **kepyur / gilankpam**, revisión fijada por ese Panda
  `2c27910eccd05cb4cbffaebf8817924d3a919eae`,
  [native/dsp/video.cpp](https://github.com/gilankpam/kepyur/blob/2c27910eccd05cb4cbffaebf8817924d3a919eae/native/dsp/video.cpp).
  Se estudió el diseño, sin copiar su código GPL-2.0 en este visor GPL-3.0.

## Diferencias que importan

| Ruta | Captura / procesamiento | Qué aporta a esta investigación |
| --- | --- | --- |
| C5VRX | C5, MODEM_DIAG, PARLIO y demodulación BitScrambler; salida CVBS por DAC | Medir saturación/folding, DC, fase de muestreo y nivel; no atribuir todo a ganancia |
| Panda / kepyur | RTL8812BU con IQ por USB; demodulación y vídeo en el ordenador | Filtrar por separado sincronismo, luminancia y crominancia; validar burst y coherencia entre líneas |
| Este proyecto / ESPsoup | C5, 40 MS/s Q4/I4, demodulación en CPU, bins de 0,2 µs y filas VFL/VFC por USB | Hay que medir margen de CPU, pérdida de muestras, ventana de bits y sincronismo antes de retocar colores |

C5VRX documenta capturas con bits mezclados por una mala fase de muestreo y
correcciones DC/nivel que cambian la calidad. Es evidencia de **su placa y su
configuración**, no un diagnóstico de la nuestra. Su demodulador D32-R2 usa
32 sectores y supresión de saltos de fase anómalos; no es una LUT que se pueda
sustituir directamente en el discriminador CPU de ESPsoup.

El núcleo de Panda/kepyur tiene una ruta de sincronismo de 1 MHz con mediana
de tres puntos, luminancia filtrada a 3 MHz con notch, y crominancia filtrada
por separado, referenciada al burst. Su peine NTSC mezcla líneas vecinas solo
si el sincronismo y la referencia de color son coherentes. Dispone del IQ y
de muestras de vídeo que nuestra web ya no recibe: 16 pares U/V por línea
seleccionada no equivalen a una señal compuesta completa. Un filtro sobre el
RGB final no reproduce ese peine ni recupera información perdida.

## Cambios hechos y siguiente comprobación

Se añade lectura de diagnóstico **después de parar**, por el mismo transporte
Web Serial: `DSTAT?`, `PSTAT?`, `DCCAL?`, `GAIN?` y `PCFG?`. No retunea, no
recalibra, no guarda NVS y no abre un segundo lector USB. La lectura se reserva
el receptor y se rechaza mientras el vídeo está activo.

La próxima prueba corta debe conservar esos datos antes de desconectar:

1. Separar pérdidas por límite USB de muestras perdidas por captura/CPU.
2. Comprobar ventana Q4/I4 (`lsb`, `peak`), DC residual, ganancia forzada y borde
   de muestreo. No deducir clipping ni cambiar ganancia por pérdida de sync sola.
3. Comparar primero una variable: arranque con VTX ya presente, sintonía o borde
   `PEDGE` (el firmware ya lo permite). Conservar el ajuste anterior y comparar
   las mismas condiciones antes de promover otro valor por defecto.
4. Solo con captura coherente, evaluar mejores filtros de sincronismo y color
   dentro del presupuesto de CPU. No aumentar el suavizado RGB para ocultar el fallo.

No se ha cambiado el firmware ni se ha probado una nueva calibración física
como resultado de esta revisión. Las imágenes de la cámara permanecen privadas.

## Contadores recuperados por la web tras la revisión

La v0.2.1 leyó los contadores de la última ejecución que seguían en RAM.
La duración del modo VFM fue 69,20 s; **no mide el tiempo que estuvo encendido
el VTX** y puede incluir ausencia de señal. Son promedios/acumulados, no una
comparación controlada de sintonías.

| Medida | Valor |
| --- | ---: |
| Bytes de captura contabilizados | 2767831040 |
| Bytes perdidos en PARLIO | 655360 (~0,0237 %) |
| Overruns / late | 16 / 10 |
| Duty comunicado | 0,9998 |
| Trabajo medio | 4,18 ciclos/byte |
| Ventana elegida / pico inicial | lsb 6 / peak 250 |
| Líneas contabilizadas / emitidas | 628527 / 205286 |
| Líneas omitidas por presupuesto | 373726 |
| Readquisiciones / pérdidas de lock | acq 6 / relocks 5 |
| Líneas de color / burst débil | 23188 / 3 |
| Ganancia | MANUAL 34, force 1 |
| DC antes y después | I −0,03 / Q −0,39 cuentas ADC8 |
| Sincronismo tip / blank | −1225 / +449 kHz |
| Borde de captura | PEDGE 0 |

Esto confirma ganancia forzada y DC residual pequeño en la medición; no
sustenta copiar otro AGC ni recalibrar DC a ciegas. El pico es el medido al
arrancar la ventana, no una medida continua que descarte clipping posterior.
Las pérdidas de captura son pequeñas en el promedio, pero hubo overruns;
no se descartan sobrecargas transitorias. Las muchas líneas omitidas por
presupuesto explican parte de la mezcla de edades de imagen, no demuestran
la causa de las bandas estáticas.

El discriminador PARLIO de ESPsoup toma diferencias separadas 0,1 µs y su
intervalo sin ambigüedad es ±5 MHz. Con esos niveles, la estimación de blanco
nominal cae aproximadamente en +4,3…4,6 MHz (depende del nivel compuesto de la
cámara). Queda poco margen positivo para ruido y excursiones. **Es una
hipótesis de aliasing**, no una medición de la frecuencia instantánea de
cada píxel. Justifica comparar LO 5841 y 5843 MHz (sintonía fina −2 y 0)
antes de modificar LUTs o filtros. El valor por defecto sigue en −2 hasta
obtener una comparación real. Después, si persisten las bandas, contrastar
el borde de muestreo manteniendo el resto fijo.

## Comparaciones posteriores y referencia C5VRX

Se capturaron tres segundos con LO −2 y tres con LO 0, R6 / ganancia 34,
128 píxeles y color. LO 0 mostró una imagen más completa y mejores zonas claras,
pero hubo seis readquisiciones frente a cero en −2. Ninguna tuvo errores CRC.
Esto permite considerar LO 0 como prueba útil, no como solución de estabilidad.

La comparación posterior de 128 y 256 píxeles quedó confundida por un cambio
real de señal: el pico inicial comunicado pasó de 110 a 13 y AUTO eligió lsb 5
frente a 2. El dron o la antena se movieron. **El receptor debe funcionar con
movimiento**; esos resultados no demuestran que 256 sea inviable por CPU y no
se usan para afirmar una comparación limpia de nitidez. La ventana se elige al
arrancar, de modo que sigue pendiente validar su comportamiento cuando cambia
el nivel durante la recepción. No se ha implementado recuperación automática.

La imagen aportada por el usuario de C5VRX tiene claramente mejor definición y
color. Su ruta continua por hardware entrega CVBS a un monitor que hace la
decodificación de vídeo. El visor USB actual usa otra demodulación y envía
luminancia reducida a bins de 0,2 µs y crominancia segmentada; retocar el RGB en
el navegador no recupera lo perdido antes. La nitidez de esa foto tampoco mide
por sí sola nuestra futura velocidad de cuadros o latencia por USB.

Se compiló y ejecutó en la Mini un [banco D32 aislado](../firmware/experiments/bs-bench/README.md).
Coincidieron los 8119 códigos de seis bits del interior comprobado, con
alineación cero. Los 100 bloques siguientes de 8192 bytes tardaron 32377 µs:
unos 25,3 MB/s de entrada en loopback finito, insuficientes para insertar esa
misma topología en una captura de 40 MB/s. El banco reinicia el estado entre
bloques y no valida recepción RF, bordes ni continuidad. Es una prueba del
programa y de su modelo en esta placa, **no una mejora de imagen ya instalada**.

La adaptación exige una ruta continua que conserve estado y una decodificación
de luminancia/color acorde con esos nuevos datos. Hay que medir la continuidad,
pérdidas y carga antes de compararla con el dron en movimiento. No deben
reutilizarse los dos bits superiores de cada byte como nivel de vídeo ni pasar
códigos CVBS a los consumidores que esperan IQ. Tampoco se presupone que dos
BitScrambler simultáneos funcionen: el historial de C5VRX documenta conflictos
en montajes RX/TX. Este ensayo utiliza uno solo.

El banco se instaló únicamente en el slot de aplicación. Se restauró el
firmware de vídeo anterior y se verificó contra el respaldo. Las capturas de
cámara y las copias completas de flash permanecen fuera del repositorio.


## Adaptación continua D32 · en prueba

Se implementó un único BitScrambler RX, con orden Q/I y decodificación CVBS
explícitos, conservando el receptor IQ como comparación. No se insertó el
loopback finito de 25 MB/s en el bucle de vídeo. El control de color de la web
usa la amplitud del burst con mediana y límites, siguiendo la opción ACC del
visor de ESPsoup. [Contrato y límites de la prueba](FIRMWARE.md#captura-d32-experimental).
Todavía no se afirma mejora de la imagen física ni continuidad exacta.


La repetición con arranque limpio recuperó NTSC en la ruta IQ. Una comparación
posterior recibió imagen en IQ, D32 e IQ de nuevo. La primera falta de señal
no se atribuye de forma demostrada al firmware ni al VTX. Desde entonces las
capturas nativas reservan el USB con exclusión para impedir otro lector de
Chrome. La 0.2.1 elimina el cuello de botella de conversión CVBS; consultar
las cifras y límites en [Firmware](FIRMWARE.md#rendimiento-de-la-conversión-cvbs).
El visor 0.3.1 aborda la mezcla de filas antiguas por separado de la separación
de color, que sigue necesitando mejora.
