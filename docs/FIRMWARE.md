# Preparar el firmware de vídeo

La base de investigación es ESPsoup, fijada en `firmware/upstream.json` y en
el submódulo `firmware/upstream`. El visor usa VFM monocromo y PARLIO; no usa
la salida AV ni necesita el DAC de resistencias de C5VRX.

## Estado

Aún no se incluye un firmware propio probado ni un botón de flasheo. La prueba
real con nuestra Mini C5 (4 MB, sin PSRAM) sigue pendiente. Los binarios del
Laptimer no generan el flujo VFL y el visor rechaza su identificación.

Para leer todo el código fijado:

```sh
git submodule update --init --recursive
```

ESPsoup fija ESP-IDF `25fe69f946311abdaf9ad56591f25fedbc20ac98` para el C5.
El Laptimer usa otro SDK fijado (5.5.5) con un ABI privado de radio comprobado.
No debe actualizarse ese SDK como parte de preparar este proyecto.

## Prueba física prevista

1. Mantener el proyecto y entorno de compilación de vídeo separados.
2. Guardar una copia completa de los 4 MB de la placa y verificar su lectura.
3. Adaptar y comprobar el mapa de flash antes de producir un binario.
   La partición `factory` de 4M del upstream **no cabe** en nuestra placa de
   4 MB además de las otras particiones y solaparía datos del Laptimer.
4. Para la prueba temporal, usar `firmware/partitions-4mb-reference.csv` como
   referencia de las zonas que se conservan. Es necesario verificar que la
   aplicación de vídeo cabe en su partición de 1 MiB. No es un binario validado.
5. Revisar también el arranque NVS: el upstream puede borrar NVS al encontrar
   versiones incompatibles o falta de páginas. Esa ruta debe eliminarse o
   quedar cubierta por una restauración íntegra antes de usar datos reales.
6. Probar INFO/CAPS, sintonía y VFM; comprobar sincronismo, imagen, pérdidas
   de USB y estabilidad antes de considerar la integración.
7. Restaurar el Laptimer y comprobar eventos, calibración y registro.

No se publica una instrucción de flasheo directo sobre una placa con eventos
mientras estos pasos no estén verificados. El visor no escribe en flash.

## Parámetros de la primera prueba

Portadora 5843 MHz (R6), LO 5841 MHz, ganancia manual 34, 128 píxeles por línea,
PAL/NTSC automático y presupuesto USB de 400 kB/s. La ganancia del experimento
es volátil; el visor no envía comandos de guardado.

La imagen se recibe progresivamente por líneas. Un presupuesto USB inferior a
la tasa de todas las líneas puede rellenar la imagen durante varios campos;
no equivale a recibir cada fotograma completo a 25/30 fps.
