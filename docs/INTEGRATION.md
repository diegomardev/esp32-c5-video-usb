# Integración futura en Laptimer

## Contrato del receptor

```js
import {VideoReceiver} from './src/receiver.mjs';
const receiver = new VideoReceiver({
  transport,                     // conectado, comando/respuesta y suscripción
  canStart: () => !isBusy(),        // callback del Laptimer: manga/cuenta atrás/flasheo
  acquire: () => radio.acquire('video'), // devuelve función release
  onState: state => updateVideoControls(state),
});
await receiver.identify();        // INFO y CAPS, solo lectura
await receiver.start({frequency:5843, gain:34, pixels:128, standard:0});
await receiver.stop();
```

`radio.acquire` es un contrato que el Laptimer debe implementar, no una API que
ya exista allí. Debe conceder una reserva exclusiva o rechazarla. La reserva
permanece desde la preparación hasta el STOP, fin de flujo o desconexión.
`canStart` es una comprobación temprana; la reserva atómica es la garantía
contra carreras entre acciones.

`transport` proporciona:

- `connected`: booleano.
- `command(text, match, timeoutMs, options)`: promesa de respuesta de texto.
- `subscribe(listener)`: devuelve función para cancelar la suscripción.
- Mensajes `{kind:'text', line}`, `{kind:'lines', header, payload}`, `{kind:'color', header, payload}`,
  `{kind:'error', code}`, `{kind:'fault', error}` y `{kind:'closed'}`.

El adaptador Web Serial de esta versión abre su propio puerto. En el Laptimer
se sustituirá por un adaptador sobre el **único** lector de USB existente.
La identificación y los comandos VFM de ESPsoup son un backend provisional;
un firmware combinado necesitará anunciar sus capacidades y adaptar ese backend.
No se asume compatibilidad binaria con las tramas A5/R del Laptimer.

## Estados

`disconnected → ready → starting → receiving → stopping → ready`.
La desconexión invalida las operaciones pendientes y libera la reserva.
El fin espontáneo de VFM también la libera. Detener durante la preparación
cancela el resto de comandos y evita iniciar el flujo.

## Propiedad de la radio

1. Rechazar vídeo durante cuenta atrás, manga activa, flasheo o transferencia
   que ya reserve el dispositivo.
2. Reservar la radio; guardar el modo y los canales de cronometraje.
3. Pausar barrido y captura de los otros canales; entrar en modo vídeo de un canal.
4. Al detener, confirmar END, restablecer configuración y lectura de los pilotos.
5. Liberar la reserva solo cuando el modo haya quedado coherente.

El firmware debe aplicar también la exclusión mutua. La interfaz por sí sola
no protege frente a otro cliente USB o una reconexión.

## Datos y rendimiento

No se mezclan líneas de vídeo con las vueltas, los perfiles o la copia del evento.
Las filas de imagen caducan a los dos segundos; una imagen sin sincronismo
vertical no se etiqueta como recepción válida. El dibujo está limitado a 25 Hz,
independiente de la frecuencia de los paquetes USB. La demostración siempre
se marca como tal.

La primera integración reutilizará estos módulos como una vista del Laptimer.
No requiere copiar su aplicación completa ni añadir paquetes al cronómetro.

La ruta de color y los límites de calidad se documentan en [COLOR.md](COLOR.md).
