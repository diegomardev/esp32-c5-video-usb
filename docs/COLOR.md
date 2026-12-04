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
