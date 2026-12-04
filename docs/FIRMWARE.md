# Preparar el firmware de vídeo

La base de investigación es ESPsoup, fijada en `firmware/upstream.json` y en
el submódulo `firmware/upstream`. El visor usa VFM monocromo y PARLIO; no usa
la salida AV ni necesita el DAC de resistencias de C5VRX.

## Adaptación de este proyecto

La versión `video-usb-0.3.0` se construye a partir del submódulo fijado, sin
modificarlo. `scripts/prepare-firmware.py` genera el proyecto temporal en
`work/firmware-project`, aplica el arranque sin persistencia y el overlay de captura/color de
`scripts/adapt-cvbs.py`. El diff de arranque queda junto al código generado;
el overlay y su programa D32 están versionados por separado.

- ESP32-C5 con flash de 4 MB, sin PSRAM; USB Serial/JTAG nativo.
- UART opcional desactivado para dejar libres sus GPIO.
- Misma tabla de particiones del Laptimer: aplicación de 1 MiB, eventos en
  `0x110000` y registro en `0x200000`.
- Sin inicializar ni borrar NVS. Wi-Fi usa `nvs_enable=0` y la calibración PHY
  se realiza en RAM al arrancar, con su persistencia desactivada.
- El visor envía sintonía, ganancia y VFM; esos ajustes son volátiles.

Esto sigue siendo un firmware experimental independiente: mientras se usa
vídeo, la placa no ejecuta el cronometraje del Laptimer.

## Compilar de forma reproducible

En un directorio dedicado al SDK (distinto del del Laptimer):

```sh
git clone https://github.com/espressif/esp-idf.git esp-idf-video
cd esp-idf-video
git checkout 25fe69f946311abdaf9ad56591f25fedbc20ac98
git submodule update --init --recursive
export IDF_TOOLS_PATH="$PWD/../idf-video-tools"
./install.sh esp32c5
. ./export.sh
```

En este repositorio:

```sh
git submodule update --init --recursive
bash scripts/build-firmware.sh
```

El script exige el SDK fijado, compila y comprueba la tabla **binaria**, el
límite de 1 MiB y las opciones de persistencia del `sdkconfig` resultante.
El resumen con tamaño y SHA256 queda en `build/video-build.json` dentro del
proyecto temporal. No descarga dependencias ni flashea automáticamente.

El Laptimer usa otro SDK fijado (5.5.5) con un ABI privado de radio comprobado.
No se actualiza ese entorno para compilar vídeo.

## Prueba física

Antes de escribir en una placa con eventos, guardar sus 4 MB completos con
esptool y comprobar el tamaño y SHA256 de esa copia. El binario de vídeo
ocupa únicamente el slot de aplicación `0x10000..0x10ffff`; no usar
`erase-flash`, imágenes fusionadas ni la tabla original de 4M del upstream.

Comprobar INFO/CAPS, sintonía, VFM, CRC, sincronismos horizontal/vertical e
imagen reconocible. Una respuesta USB o ruido en pantalla no demuestra
recepción de vídeo. Tras una prueba temporal, restaurar la aplicación del
respaldo y comprobar que NVS, eventos y registro conservan sus bytes.

La primera recepción real NTSC y la imagen en Chrome ya están comprobadas;
ver `docs/VALIDATION.md`. La web incluye ahora **Instalar firmware de vídeo**, con estos binarios y verificación de lectura.

Enciende el VTX antes de pulsar **Iniciar vídeo** para que se ajuste la ventana
de nivel del PARLIO con señal presente. Si se encendió después, pulsa
**Detener** y vuelve a iniciar. Falta automatizar esa recuperación de nivel.

## Parámetros de la primera prueba

Portadora 5843 MHz (R6), LO 5841 MHz, ganancia manual 34, 128 píxeles por línea,
PAL/NTSC automático y presupuesto USB de 400 kB/s. La ganancia del experimento
es volátil; el visor no envía comandos de guardado.

La imagen se recibe progresivamente por líneas. Un presupuesto USB inferior a
la tasa de todas las líneas puede rellenar la imagen durante varios campos;
no equivale a recibir cada fotograma completo a 25/30 fps.

## Captura D32 experimental

La capacidad `VBSD32` permite `PVBS 0` (IQ/CPU anterior) y `PVBS 1`
(un solo BitScrambler RX con el programa D32 de C5VRX por Twotoz y sus
colaboradores). `PVBS?` identifica la selección. Los cambios son volátiles
y se efectúan con el vídeo detenido. No hay DAC ni BitScrambler TX.

La entrada es Q4/I4, I en nibble alto, 40 MS/s. La salida de D32 mantiene
el tamaño de bytes con códigos CVBS de seis bits duplicados; los dos bits
superiores son estado. La CPU enmascara esos bits, produce bins de
luminancia a 5 MS/s y mezcla la crominancia con el burst de cada línea.
Se conservan los formatos VFL/VFC y los consumidores de IQ siguen usando
la ruta cruda. El color D32 se solicita con 32 segmentos y paso 1.

`PVPROBE` mide 200 ms sin necesitar VTX y solo examina 256 bytes por bloque.
Examinar todos los bytes sobrecargaba al propio observador. En la Mini se
comunicaron unos 40 MB/s y cero overruns/late de DMA con la sonda ligera.
La igualdad de pares fue aproximadamente del 99,4 % en la alineación mejor;
**no valida equivalencia ni continuidad exacta**, ni descarta pérdidas internas.
La calidad RF y la estabilidad con movimiento siguen pendientes de comparar.

El nuevo decodificador pasa la prueba C de representación y unidades. El
modelo de D32 con IQ sintético PAL/NTSC conserva sync y tono; la prueba
estricta original de ESPsoup detecta menor saturación en cuatro casos. No se
ha modificado ese test para ocultarlo. El visor añade control automático de
color con burst de confianza, mediana y ganancia limitada a 0,8–1,25.
Las pruebas RGB verifican que esa compensación mantiene el tono.

### Rendimiento de la conversión CVBS

La primera comparación real IQ → D32 → IQ recibió NTSC en los tres tramos.
D32 perdió el 25 % de las muestras del anillo: el discriminador consumía
4,70 ciclos/byte y el trabajo completo 7,87, por encima de los seis ciclos
por byte disponibles a 240 MHz / 40 MB/s. IQ perdió 0,16 % y 0,32 % en los
tramos anterior/posterior. La diferencia de ventana AUTO entre tramos limita
la comparación visual; estos porcentajes describen esa captura, no el alcance RF.

La 0.2.1 usa una muestra por par (20 MS/s únicos) y sustituye la división por
63 por un producto/desplazamiento exacto en el dominio acotado. El test C
comprueba todas las sumas posibles de cuatro códigos de seis bits. El nuevo
centro del promedio se desplaza 12,5 ns respecto al promedio de ocho bytes.
La sonda de la Mini midió 2,379–2,380 ciclos/byte, unos 40 MB/s y cero
overruns/late comunicados por DMA en tres tramos sin VTX. Eso todavía no
prueba la carga del decodificador completo con vídeo ni continuidad interna.

En la siguiente captura real de dos segundos, con la misma ventana `PLSB 5`
en IQ → D32 → IQ, D32 comunicó 163840 bytes perdidos de 80052224 (0,20 %),
cuatro overruns, dos late y ninguna readquisición. Su discriminador consumió
2,91 ciclos/byte y el trabajo completo 5,74: el 0,20 % es pérdida de muestras,
no porcentaje de CPU libre. Los tramos IQ perdieron 0,43 % y 0,60 %; el nivel
previo cayó de 98 a 54 en el último, por lo que no se infiere una ganancia de
alcance ni una comparación visual controlada de esos tres tramos. La captura
NTSC D32 en color es real; conserva bandas y no alcanza la calidad de C5VRX AV.


La 0.3.0 añade la capacidad `VFRAMES` y la selección volátil `PVFRAME 1` para
ensamblar imágenes completas reducidas en el ESP32. `PVFRAME 0` conserva VFL/VFC.
`PVFRAME?` muestra completos/descartados y el progreso del último ensamblado.
La copia principal del evento y el resto de particiones siguen fuera del slot
de aplicación; no se inicializa ni borra NVS. Ver [COLOR.md](COLOR.md).

## Instalador web (visor 0.5.0)

Sirve el firmware independiente 0.3.0 desde `web/firmware/`. Solo escribe
bootloader (0x2000), tabla compatible (0x8000) y aplicación (0x10000), con
`eraseAll: false`. Rechaza chips distintos, flash distinta de 4 MB, dispositivos
con seguridad activa y regiones persistentes ocupadas por mapas desconocidos.
El proyecto incluye el código del instalador, sus pruebas, esptool-js y licencias.
La tabla binaria coincide con la del laptimer; nunca se usa una imagen fusionada.
El firmware no modifica NVS ni eventos. Para recuperar el cronometraje, instala
el firmware unificado desde la web de Laptimer; ambas webs requieren uso exclusivo
del puerto. Se ofrece descarga de un respaldo completo antes de grabar.
