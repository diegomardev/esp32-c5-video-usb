# Preparar el firmware de vídeo

La base de investigación es ESPsoup, fijada en `firmware/upstream.json` y en
el submódulo `firmware/upstream`. El visor usa VFM monocromo y PARLIO; no usa
la salida AV ni necesita el DAC de resistencias de C5VRX.

## Adaptación de este proyecto

La versión `video-usb-0.1.1` se construye a partir del submódulo fijado, sin
modificarlo. `scripts/prepare-firmware.py` genera el proyecto temporal en
`work/firmware-project`, aplica el cambio de arranque y deja un diff junto
al código generado.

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
ver `docs/VALIDATION.md`. Aún no se ofrece un instalador web.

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
