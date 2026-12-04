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


## Rastros temporales · visor 0.3.1

El visor anterior conservaba luminancia por fila durante dos segundos y
mezclaba filas recibidas en momentos distintos. El modo «Reducir rastros de
imagen», activo inicialmente, elige luminancia de una ventana de 80 ms según
los timestamps de captura VFL, con manejo del rollover de 32 bits. Completa
los huecos con filas cercanas del mismo intervalo y limita la distancia
vertical de esa reconstrucción. Interpolar sacrifica parte del detalle
vertical; no inventa detalle capturado. Puede desactivarse para comparar.

Ante una pausa, conserva la última composición y mantiene la caducidad
global; la ventana no es un temporizador que ennegrezca la imagen a los 80 ms.
La crominancia mantiene su interpolación anterior: en el replay real, exigir
también 80 ms dejó demasiado pocas muestras de color y empeoró los artefactos.
No se promueve ese cambio. La comparación de la misma captura con/sin color
mostró que las bandas de color requieren además mejorar la separación y
referencia de crominancia; el cambio temporal no elimina todos esos defectos.

Se verificó con una regresión que una fila clara antigua no puede quedar
sobre una imagen nueva oscura, y con replay del NTSC real. Las capturas de
la cámara permanecen privadas.


## Visibilidad y ajustes · visor 0.3.2

Al buscar sincronismo, el visor anterior colocaba un mensaje y una capa
oscura encima de las filas que seguían mostrándose. Durante cualquier captura
activa se oculta ahora ese panel: el estado de sincronismo permanece debajo
del vídeo, sin oscurecerlo. El panel central solo se usa con el visor detenido.

Los valores iniciales pasan a 256 píxeles y sintonía fina 0, coherentes con las
últimas pruebas. Canal, ganancia, resolución, estándar, color, sintonía y modo
de captura se conservan localmente tras validar sus rangos. La captura D32
sigue siendo una elección explícita y requiere un firmware que anuncie esa
capacidad; la calidad de la señal y las bandas de color siguen en desarrollo.


## Perfil recomendado y actualizaciones · visor 0.3.3

El perfil inicial del visor usa 256 píxeles, sintonía 0, ganancia 34, color,
estándar automático, reducción de rastros y suavizado de entrelazado. Prefiere
D32; al identificar firmware sin `VBSD32`, selecciona IQ compatible. El botón
«Usar ajustes recomendados» recupera este perfil sin iniciar ni guardar nada
en la placa. Los cambios explícitos de captura se conservan localmente.

La verificación en Chrome detectó HTML actualizado junto con JavaScript
anterior, que seguía dibujando el aviso central. La publicación genera ahora
URLs con hash de contenido para CSS y para todo el grafo ESM: un cambio en
un módulo también cambia las URLs de los módulos que lo importan. Esto evita
que la caché mezcle control USB, reconstrucción y pantalla de versiones distintas.
El árbol fuente sigue disponible sin transformar para desarrollo y pruebas.


## Recuperación de señal · visor 0.3.4

Una captura del visor arrancada antes de encender el VTX eligió `lsb 2`,
con pico 4: casi solo ruido. El arranque del VTX produjo unas pocas líneas
válidas y después se perdió el sincronismo, mientras la captura conservaba
esa ventana de bits demasiado pequeña. El diagnóstico comunicó cero errores
CRC; no se atribuye esa pérdida a corrupción del transporte USB.

Si pasan 1,5 segundos sin filas de imagen válidas, el controlador detiene
VFM, vuelve a configurar la misma frecuencia/ganancia, selecciona `PLSB AUTO`
y reinicia VFM para medir de nuevo el nivel. Todo ocurre en el mismo puerto
y con la misma reserva de radio, sin escribir flash. Un flujo sano no se
reinicia por tiempo. Los heartbeats disparan la comprobación incluso con la
pestaña en segundo plano. Los paquetes reiniciados comienzan una secuencia
nueva, por lo que también se limpia el estado del ensamblador.

La interfaz informa del reajuste debajo del vídeo, mantiene libre la imagen
y permite detenerlo durante la operación. Desconectar o detener cancela el
reinicio pendiente; los fallos de comando se muestran y no generan otra
captura oculta. «Diagnóstico de recepción» incluye el número de reajustes.
Las pruebas cubren ausencia de VTX, filas válidas, cancelación, desconexión,
fallo de resintonía y el ACK de un nuevo VFM que coincide con una parada.

## Fotogramas coherentes · visor 0.4.0 / firmware 0.3.0

`VFRAMES` negocia `PVFRAME 1` antes de VFM. El ESP32 ensambla una imagen
progresiva reducida a partir de **un solo campo** PAL/NTSC: 128×120 en NTSC,
128×144 en PAL con el perfil recomendado. También se puede elegir 256 píxeles. Se conserva una de cada dos líneas del
campo; no equivale a digitalizar las 480/576 líneas activas de un fotograma
entrelazado. La reducción limita RAM, tiempo de DSP y ancho de banda USB.

La imagen contiene Y de todas sus filas y una rejilla U/V de 16 segmentos, medida cada ocho líneas físicas e
interpolada a media altura dentro de ese mismo campo. No reutiliza luminancia ni
crominancia de otro campo. Una fila ausente, un salto de captura o datos
sobrescritos por DMA invalidan el ensamblado. Un retroceso de fila o un plazo
mayor que un campo también lo abortan aunque falte el pulso de V-sync: otro
barrido no puede rellenar huecos del anterior. Solo un búfer terminado y estable
se encola como `VFR`; mientras se transmite no puede modificarse. USB lo envía
en fragmentos acotados, sin detener la producción de RF. Una cabecera identifica
el fotograma, dimensiones, estándar, segmentos y CRC de la imagen completa.

La web valida longitud y CRC antes de sustituir atómicamente la imagen. Si falta
el siguiente fotograma, conserva el último válido; el indicador de sincronismo
muestra cuánto tiempo lleva retenido. También lo conserva durante el reajuste
automático. Iniciar una sesión nueva sí elimina la imagen de la sesión anterior.
El contador FPS mide llegadas de imágenes completas, no repintados de canvas.
Los firmwares anteriores mantienen la ruta de líneas compatible.

En NTSC/color, cada imagen 256×120 con 16 segmentos ocupa 32.640 bytes antes de
cabecera. A 20 imágenes/s son 652.800 bytes/s; esto no acredita que la placa
sostenga esa cadencia. La cadencia real y las pérdidas se deben medir con VTX.
El búfer PAL máximo del perfil ocupa 39.168 bytes; la placa observada tenía
98.412 bytes libres antes de abrir la captura. La prueba física sigue siendo
necesaria: capacidad de asignación, integridad de fotograma y calidad RF son
comprobaciones distintas.

Además se corrige la fase media del mezclador por grupos: debe usar el residuo
con signo tras plegar las vueltas completas de subportadora. Usar el incremento
sin plegar añadía media vuelta falsa en ciertos grupos pares, invirtiendo el
color (reproducido en PAL, paso 1, 16 segmentos). Una regresión compara la fase
con la suma explícita de fasores. La conversión de unidades del D32 se aplaza
hasta la ganancia de color, evitando divisiones y redondeos por cada cubeta.
Desenrollar el primer bucle de luminancia empeoró el probe de 2,380 a 2,602
ciclos/byte y se descartó. La versión final usa una escala afín exacta de los
códigos D32, suma SWAR sin acarreos y conversión explícita en color/kHz. El
probe físico bajó a 1,652 ciclos/byte. La normalización de Y conserva tip y
porch en la misma escala. Las barras PAL/NTSC se verificaron hasta RGB.
El generador de píxeles mantiene una ruta genérica y añade una ruta exacta
por puntero para 256 píxeles, forzada a IRAM sin inline: 7.089 ciclos/línea
frente a 10.168 en el probe previo. 4.096 casos comparan sus bytes con el
cuerpo anterior fijado de ESPsoup, incluida la ruta genérica.

Validación inicial: pruebas de fragmentación, CRC, sustitución completa,
retención, reinicio, campos incompletos, búfer inmutable durante USB, PAL/NTSC y
fase de grupos pares. El demodulador C produjo imágenes completas de las barras
sintéticas PAL y NTSC, verificadas hasta RGB. Las pruebas estrictas originales
de saturación del D32 siguen teniendo cuatro límites incumplidos tanto antes
como después de esta optimización; no se presentan como una validación total
de fidelidad de color ni como vídeo perfecto con cámara real.

La primera prueba física del ensamblador con color cada cuatro líneas no
completó imágenes: descartó 73/113/119 campos en tres capturas de dos segundos,
con un 3,7–6,1 % de muestras perdidas. Se conserva como resultado negativo.
La segunda prueba, con color cada ocho líneas antes de las optimizaciones,
tampoco completó imágenes. Sus capturas permanecen como resultado negativo.

Después de las optimizaciones se revisaron las imágenes reales de tres
capturas consecutivas de dos segundos en R6, ganancia 34 y PLSB 4:

| Modo | Imágenes completas recibidas | Descartes del ensamblador | Muestras perdidas |
| --- | ---: | ---: | ---: |
| B/N 256×120 | 40 | 0 | 2,41 % |
| Color 256×120 | 14 | 17 | 1,70 % |
| Color 128×120 | 38 | 3 | 0,05 % |

No se presentan como una comparación controlada de fidelidad/rango: el nivel
RF cambió entre capturas. 128 píxeles fue la ruta de color más estable de esta
prueba y pasa a ser el perfil recomendado. La migración de preferencias es
única; una elección explícita posterior de 256 píxeles se conserva. El modo
128 emitió 38 imágenes en los dos segundos completos; su tramo activo tuvo
aproximadamente 29 imágenes/s, sin acreditar una cadencia sostenida de 30 fps.
Las imágenes privadas de la cámara no se publican en el repositorio.

En B/N hubo un overrun por cada imagen completa: la llamada CRC de 30 kB de
golpe introducía un pico de trabajo. Se sustituye por CRC incremental de
máximo 1.024 bytes por bloque RX, seguido de encolado USB de máximo 512 bytes.
La prueba verifica el mismo CRC de imagen completa con un oráculo independiente,
la inmutabilidad del búfer y la ausencia de paquetes parciales visibles.
La retención de un fotograma válido no vuelve a convertir su RGB en cada RAF;
solo se dibuja uno nuevo o un cambio de saturación. El repintado permite hasta
60 Hz en esta ruta; el indicador FPS sigue contando imágenes recibidas.
La comprobación final con este CRC acotado se realizará también desde Chrome.
