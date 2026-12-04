# Procedencia y licencias

El cliente JavaScript, el visor, sus pruebas y la documentación de integración
son código de este proyecto bajo GPL-3.0-only. Los formatos VFL/VFC y la numeración de líneas se implementan siguiendo la
documentación de ESPsoup. La reconstrucción de color (interpolación U/V,
filtro vertical y conversión a RGB) sigue su referencia `tools/vfm_color_view.py`,
Copyright © 2026 ESPsoup contributors / Peter Holzhauser, GPL-3.0-or-later.

## ESPsoup y ESPARGOS

Fuente fijada: [pit711/espsoup-firmware](https://github.com/pit711/espsoup-firmware)
commit `0a7a405b370b349c056184950aa54db4e6e92c04`, conservado como submódulo.
ESPsoup: Copyright © 2026 ESPsoup contributors / Peter Holzhauser.
Basado en [ESPARGOS ESP-SDR](https://github.com/ESPARGOS/esp-sdr),
Copyright © ESP-SDR contributors (ESPARGOS).

Se conserva su NOTICE en `firmware/UPSTREAM-NOTICE.txt`. El upstream explica
que sus extensiones son GPL-3.0-or-later y las versiones combinadas se distribuyen
bajo GPL-3.0 por las partes de recepción inspiradas en C5VRX. El submódulo y sus
dependencias mantienen sus propios avisos, incluidos ESP-DSP y ESP-IDF.
Este proyecto todavía no distribuye un binario de ese firmware.

## C5VRX

Referencia: **C5VRX por Twotoz y los colaboradores de C5VRX**.
[Repositorio canónico](https://github.com/Twotoz/C5VRX) y
[web oficial, con enlace a su Discord](https://twotoz.github.io/C5VRX/).
Su recepción mediante MODEM_DIAG/PARLIO inspira partes del upstream elegido.
El banco aislado `firmware/experiments/bs-bench` y la captura experimental
`firmware/overlay/video_bs_rx.h` reutilizan su programa
`main/d32.bsasm`, incluida su LUT, sin modificar, de la revisión
`8fd2055607b3a7b1f5f7a37f8e2583b0d55a3b7f`. El generador de vectores adapta
el modelo `research/sim.py::_pair_codes` de esa misma revisión. Se conservan
los comentarios, la licencia GPL-3.0-only y la procedencia en
`firmware/vendor/c5vrx/`. No se ha incorporado su esquema DAC ni su aplicación AV.
Este proyecto no es una versión oficial ni está avalado por sus autores.

## FPV-PitScope

[Pwn3dP4nd4/FPV-PitScope](https://github.com/Pwn3dP4nd4/FPV-PitScope),
antes FPVDesktopWiFiReceiver, se revisó como referencia. Usa RTL8812BU y su
integración de kepyur. No se ha incorporado código GPL-2.0-only de ese proyecto.

La optimización de área `firmware/overlay/video_slice.h` adapta la función
`vf_slice` del mismo `demod_dsp.h` fijado de ESPsoup, conservando su aviso
GPL-3.0-or-later y autoría. `test/fixtures/slice_reference.h` conserva el cuerpo
anterior, con nombre distinto, como oráculo independiente de la optimización.
Las modificaciones añaden una ruta exacta por puntero y fuerzan su ubicación
en IRAM; no se atribuye la función original a este proyecto.
