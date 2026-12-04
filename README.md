# ESP32-C5 Video USB

**[Abrir la web experimental](https://diegomardev.github.io/esp32-c5-video-usb/)**

Visor experimental de vídeo analógico PAL/NTSC por USB con un ESP32-C5.
Proyecto independiente de [Laptimer ESP32](https://github.com/diegomardev/laptimer-esp32),
con módulos integrados en la pestaña **VRX** del laptimer.

## Integración disponible en Laptimer

Para usar cronometraje y vídeo en la misma placa, utiliza la pestaña
[VRX de Laptimer](https://diegomardev.github.io/laptimer-esp32/#vrx) y su
**firmware único 0.3.7**. Se instala desde **Flashear ESP32** y permite cambiar
entre Laptimer y VRX sin reflashear. El vídeo y el cronometraje son excluyentes.
La integración se publica compilada y con pruebas automáticas; la comprobación
física del firmware combinado queda pendiente con la placa desconectada.

Este repositorio conserva el banco de pruebas independiente. Su firmware 0.3.0
es solo de vídeo; para uso conjunto se recomienda el firmware de Laptimer.

## Estado real · visor 0.5.1 / firmware 0.3.0

El firmware nuevo puede ensamblar imágenes reducidas de un solo campo en la
placa y enviarlas completas por USB. El visor valida cada imagen antes de
mostrarla y conserva la última buena cuando falla la siguiente. La calidad
con señal real continúa en pruebas; no se promete una imagen perfecta ni la
resolución/cadencia completas de PAL/NTSC. Ver [reconstrucción y límites](docs/COLOR.md).


- Web funcional en español/inglés y tema claro/oscuro.
- Fotogramas VFR completos montados en el ESP32; VFL/VFC compatibles con firmware anterior.
- CRC de imagen completa, retención de la última válida e indicador de FPS reales.
- Reconstrucción de luminancia y color PAL/NTSC (VFL/VFC), suavizado y caducidad.
- Color por defecto, saturación, desentrelazado opcional y sintonía fina.
- Perfil de color 128×120 NTSC / 128×144 PAL; resolución horizontal 256 disponible.
- Imágenes reducidas de un campo, sin mezclar líneas de campos anteriores.
- Transporte Web Serial, detección de capacidades y controles de un solo canal.
- Demostración explícita con patrón sintético, sin usar la placa.
- Pruebas automáticas de datos fragmentados, corrupción, sincronismo,
  desconexión USB, cancelación y bloqueo del vídeo mientras hay cronometraje.

**Primera recepción real conseguida:** firmware `video-usb-0.1.1` compilado e
instalado en la Mini C5 (4 MB, sin PSRAM). Prueba de 8 segundos en R6: señal
NTSC, 9402 paquetes sin errores CRC e imagen reconocible en blanco y negro.
También se ha comprobado la imagen en directo en Chrome por Web Serial.
Todavía hay bandas/distorsión y falta validar el uso sostenido.
En aquella primera versión había que encender el VTX antes de iniciar la captura.
El visor actual reajusta automáticamente la captura si deja de recibir imágenes válidas.
La demostración y las pruebas sintéticas **no demuestran recepción física**.
El código de firmware y su compilación están en `firmware/` y `scripts/`.
La web incluye **Instalar firmware de vídeo**, con el firmware independiente 0.3.0 y esptool-js 0.7.1.
La prueba de vídeo usa una aplicación independiente que sustituye temporalmente
al Laptimer; los datos se conservan y se guarda un respaldo antes de probar.

La nueva ruta de color ha pasado pruebas RGB y con la salida real del
demodulador C usando patrones PAL/NTSC. La prueba de color con la cámara
real mostró color recibido, pero bandas fuertes y sincronismo inestable.
Todavía no se da por válida su calidad. Ver [revisión de recepción](docs/RECEIVER-REVIEW.md).

## Probar la web

Abre la web y pulsa **Ver demostración**. El patrón se etiqueta como simulación
en todo momento. Con un firmware compatible con `DEMODFM` y `PARLIO`, el botón
**Conectar ESP32-C5** comprueba sus capacidades antes de permitir **Iniciar vídeo**.
El firmware Laptimer se rechaza sin enviar comandos de sintonización o ganancia.

El puerto solo puede estar abierto en una aplicación a la vez. El proyecto
no graba imágenes, no sube vídeo a servidores y no guarda datos del evento.

Para desarrollar localmente, con Node.js 24:

```sh
npm test
npm run check
npm run build
npm run dev
```

La web está en `http://127.0.0.1:5180`. Chrome/Edge permiten Web Serial en HTTPS
o localhost. El instalador incluye una copia local de esptool-js 0.7.1 y sus licencias. `npm run build`
genera `work/site` con módulos y CSS identificados por su contenido; GitHub
Pages publica ese resultado para evitar mezclar versiones desde la caché.

## Preparado para integrar en Laptimer

| Módulo | Responsabilidad |
| --- | --- |
| `web/src/protocol.mjs` | Leer líneas VFL y verificar CRC32; sin DOM ni USB |
| `web/src/frame.mjs` | Reconstruir una imagen desde líneas; sin DOM ni USB |
| `web/src/receiver.mjs` | Controlar el vídeo mediante un transporte inyectado y reserva de radio |
| `web/src/transport.mjs` | Adaptador Web Serial sustituible |
| `web/src/renderer.mjs` | Dibujar en un canvas que entrega la aplicación |
| `web/src/app.mjs` | Pantalla de pruebas; se sustituye al integrar |

La futura pantalla del Laptimer podrá reutilizar el núcleo y proporcionar
`canStart` y `acquire` para reservar la radio y bloquear una manga mientras
el vídeo ocupa el receptor. El navegador no debe abrir un segundo lector
sobre el puerto que ya controla el Laptimer. El firmware integrado también
necesitará un cambio de modo explícito y exclusión mutua.

Con un solo C5, la primera integración alternará vídeo de un canal y
cronometraje de varios pilotos. No se da por hecho que funcionen simultáneamente.

[Contrato de integración](docs/INTEGRATION.md) · [Firmware y prueba física](docs/FIRMWARE.md) ·
[Protocolo y validación](docs/VALIDATION.md) · [Color y calidad](docs/COLOR.md).

## Fuentes y créditos

- **ESPsoup firmware / Peter Holzhauser y colaboradores**, basado en
  **ESPARGOS ESP-SDR**: referencia del protocolo y demodulador VFM. Se fija
  su fuente como submódulo para estudiar y preparar la prueba física.
  [ESPsoup](https://github.com/pit711/espsoup-firmware),
  [ESPARGOS ESP-SDR](https://github.com/ESPARGOS/esp-sdr).
- **C5VRX por Twotoz y los colaboradores de C5VRX**: referencia de la recepción
  analógica con el propio C5 y su salida CVBS. El firmware elegido de ESPsoup
  declara partes inspiradas en su ruta PARLIO; se conserva su NOTICE.
  La [revisión de recepción](docs/RECEIVER-REVIEW.md) también contrasta sus
  hallazgos de saturación, DC, fase de muestreo y demodulación D32-R2.
  La prueba aislada `firmware/experiments/bs-bench` reutiliza su programa
  `main/d32.bsasm` y su modelo de referencia para medir BitScrambler;
  el overlay `firmware/overlay` añade una ruta RX continua experimental y
  su decodificación CVBS/color, todavía pendiente de validar con RF real.
  No es una versión oficial de C5VRX.
  [Código canónico](https://github.com/Twotoz/C5VRX),
  [web oficial y enlace a su Discord](https://twotoz.github.io/C5VRX/).
- **FPV-PitScope / Pwn3dP4nd4**, antes FPVDesktopWiFiReceiver: referencia de uso
  como receptor de vídeo y analizador. Utiliza RTL8812BU; no se ha copiado
  su decodificador GPL-2.0-only en este proyecto GPL-3.0.
  [Repositorio](https://github.com/Pwn3dP4nd4/FPV-PitScope).

Este proyecto es independiente y no es una versión oficial de esas iniciativas.
Licencia GPL-3.0-only; las dependencias conservan sus propios avisos.
[Procedencia y licencias](THIRD_PARTY_NOTICES.md).

## Instalar el firmware independiente desde la web

1. Cierra la pestaña del laptimer u otros programas que usen el USB y detén el vídeo.
2. Abre [el visor](https://diegomardev.github.io/esp32-c5-video-usb/) y pulsa **Instalar firmware de vídeo**.
3. Pulsa **Seleccionar y preparar placa**. Puedes descargar una copia completa de la flash.
4. Pulsa **Instalar firmware**. Se verifican los hashes descargados y las huellas calculadas por la placa tras grabar.
5. Pulsa **Conectar al visor**, comprueba el canal y usa **Iniciar vídeo**.

Es el firmware **solo de vídeo 0.3.0**, aplicación de 909.200 bytes, SHA-256
`8b5c1c68eb91307b5740448ae64e0a06d86d0b0fa7b086feb03a3217311a72ac`.
La instalación no borra el chip completo. NVS, PHY, eventos y registro mantienen
sus regiones; el firmware independiente no inicializa NVS ni guarda calibración
PHY. El laptimer queda sustituido temporalmente. Para volver, instala el firmware
unificado desde [Laptimer](https://diegomardev.github.io/laptimer-esp32/).

El [fuente exacto de la aplicación distribuida](web/firmware/video-source-0.3.0.zip)
incluye el proyecto adaptado, configuración y componentes. SDK fijado:
ESP-IDF `25fe69f946311abdaf9ad56591f25fedbc20ac98`. Consulta
[el informe del binario](web/firmware/video-build.json), [licencias del instalador](web/firmware/FLASHER-LICENSES.txt)
y [procedencia](THIRD_PARTY_NOTICES.md). Las pruebas de instalación son simuladas;
la calidad RF necesita comparación en placa. No se garantiza imagen perfecta.

El diagnóstico del visor añade `FIRMWARE` y el último `USB END VFM` para distinguir
un fin de captura de un último intento corto durante la recuperación automática.

## Verificación compartida con Laptimer · visor 0.5.1

Las dos webs usan el mismo adaptador de esptool-js: SHA-256 para descargar,
MD5 calculado por el ESP32 frente a los bytes descargados para comprobar la
escritura. Las lecturas de preparación y respaldo consumen y validan también
el digest final del protocolo READ_FLASH. El firmware independiente no cambia.
Un error de comunicación o hash impide declarar la instalación verificada;
se cierra el puerto sin ordenar arrancar una aplicación sin verificar.


### Visor 0.5.2

Corrige el estado del receptor cuando `OK VFM` y `END VFM` llegan juntos por
USB: una captura que ya terminó no se presenta de nuevo como Recibiendo al
resolver la promesa de inicio. Se prueba en inicio y readquisición. El firmware
independiente se mantiene en `video-usb-0.3.0`, sin cambios RF ni binarios.


La interfaz se exporta como `mountVideoViewer` (`web/src/viewer.mjs`) y plantilla
`viewer-template.mjs`. La web independiente y VRX usan ese componente; la sesión
USB/radio se puede inyectar sin reescribir los controles ni el renderizado.
Tras editar el workspace de `web/index.html` o `web/style.css`, ejecutar
`npm run sync-viewer`; la prueba de equivalencia comprueba el HTML y CSS.


### Visor 0.5.3

La conexión USB conserva su indicador y botón durante la readquisición de
sincronismo. El estado de captura se muestra por separado; reajustar vídeo
no cierra ni abre de nuevo el puerto. Se mantiene disponible Desconectar
durante la recuperación. El firmware independiente no cambia.

Con firmware que anuncia `LIVEVFS`, el visor muestra también el progreso de
captura del ESP32 antes de recibir la primera imagen válida. Las líneas
detectadas se distinguen de los fotogramas recibidos; no se rellenan imágenes
ni se oculta la ausencia de vídeo. El firmware independiente 0.3.0 conserva
sus binarios actuales; estos contadores nuevos corresponden al unificado 0.3.11.
