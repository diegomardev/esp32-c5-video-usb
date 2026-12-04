# C5VRX by Twotoz and the C5VRX contributors

Canonical source: https://github.com/Twotoz/C5VRX
Official website and Discord invite: https://twotoz.github.io/C5VRX/
Revision: 8fd2055607b3a7b1f5f7a37f8e2583b0d55a3b7f

`d32.bsasm` is copied without modification from `main/d32.bsasm`.
The paired-output reference model in the bench vector generator is adapted
from `research/sim.py::_pair_codes` (same revision), including its pair-bit map.
This bench uses only one BitScrambler engine in memory loopback, not the
C5VRX PARLIO/DAC pipeline. It is not an official C5VRX release.
Original comments are preserved. GPL-3.0-only; see the copied LICENSE.
The source's leading D32-R1 comment is kept unchanged; the upstream README
and `d32_table.h` identify the selected table as D32-R2.
