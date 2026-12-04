# SPDX-License-Identifier: GPL-3.0-only
"""Apply the explicit, reversible D32 experiment to a disposable upstream copy."""
from pathlib import Path
import hashlib
import json
import shutil
ROOT = Path(__file__).resolve().parents[1]

def once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError('Pinned source no longer matches CVBS adaptation: ' + old[:80])
    return text.replace(old, new, 1)

def adapt(project):
    vendor = ROOT / 'firmware/vendor/c5vrx'
    meta = json.loads((vendor / 'provenance.json').read_text())
    if hashlib.sha256((vendor / 'd32.bsasm').read_bytes()).hexdigest() != meta['sha256']:
        raise RuntimeError('D32 source differs from pinned C5VRX program')
    family = project / 'main/families/c5_c6_c61'
    for name in ['video_cvbs_dsp.h', 'video_bs_rx.h', 'video_bs_probe.h']:
        shutil.copyfile(ROOT / 'firmware/overlay' / name, family / name)
    shutil.copyfile(vendor / 'd32.bsasm', project / 'main/video_d32.bsasm')
    p = family / 'demod_dsp.h'
    s = p.read_text()
    s = once(s, '/* 10*log10(v)', '#include "video_cvbs_dsp.h"\n\n/* 10*log10(v)')
    s = once(s, '        switch (P * 4 + S) {', '        if (s->src == 2) vc_acc_cvbs(x, g, a, P, S);\n        else switch (P * 4 + S) {')
    s = once(s, '    const unsigned rec = VC_REC + 2 * c->nseg;', '''    // D32 codes represent 50 ns phase differences, also when read every byte.
    if (s->src == 2) c->gc = s->std == 2 ? 4320 : 4447;
    const unsigned rec = VC_REC + 2 * c->nseg;''')
    s = once(s, '    vf_disc_p8(x, nbn, s->tab, &s->pphase, s->bins + keep);', '''    if (s->src == 2) vf_disc_cvbs(x, nbn, s->bins + keep);
    else vf_disc_p8(x, nbn, s->tab, &s->pphase, s->bins + keep);''')
    p.write_text(s)
    p = family / 'parlio_cap.h'
    s = p.read_text()
    s = once(s, '#include "driver/parlio_rx.h"', '#include "driver/parlio_rx.h"\n#include "video_bs_rx.h"')
    s = once(s, 'static esp_err_t pc_open(uint32_t clk, unsigned size) {', 'static esp_err_t pc_open_mode(uint32_t clk, unsigned size, bool cvbs) {')
    s = once(s, '    if ((e = parlio_rx_unit_enable(r->unit, true)))', '''    if (cvbs && (e = video_bs_open())) { parlio_del_rx_delimiter(r->delim); parlio_del_rx_unit(r->unit); r->unit = NULL; return e; }
    if ((e = parlio_rx_unit_enable(r->unit, true)))''')
    s = once(s, 'if ((e = parlio_rx_unit_enable(r->unit, true))) { parlio_del_rx_delimiter', 'if ((e = parlio_rx_unit_enable(r->unit, true))) { video_bs_close(); parlio_del_rx_delimiter')
    s = once(s, 'static esp_err_t pc_receive(uint8_t *buf, unsigned size, bool endless) {', '''static esp_err_t pc_open(uint32_t clk, unsigned size) { return pc_open_mode(clk, size, false); }
static esp_err_t pc_receive(uint8_t *buf, unsigned size, bool endless) {''')
    s = once(s, '    if (!r->unit) return;\n    parlio_rx_soft_delimiter_start_stop', '    if (!r->unit) { video_bs_close(); return; }\n    parlio_rx_soft_delimiter_start_stop')
    s = once(s, '    r->unit = NULL;\n}', '    r->unit = NULL;\n    video_bs_close();\n}')
    s = once(s, 'static esp_err_t pe_start(pe_t *e) {', 'static esp_err_t pe_start_mode(pe_t *e, bool cvbs) {')
    s = once(s, '    uint8_t m[8]; pc_map_window(m, e->lsb);', '''    uint8_t m[8]; pc_map_window(m, e->lsb);
    if (cvbs) for (unsigned k = 0; k < 4; k++) { uint8_t t = m[k]; m[k] = m[k+4]; m[k+4] = t; }''')
    s = once(s, '    esp_err_t r = pc_open(40000000, PE_RING);', '    esp_err_t r = pc_open_mode(40000000, PE_RING, cvbs);')
    s = once(s, '/* Next block or NULL (timeout).', 'static esp_err_t pe_start(pe_t *e) { return pe_start_mode(e, false); }\n/* Next block or NULL (timeout).')
    s = once(s, '/* Any line from the host stops a run (STOP). */', '#include "video_bs_probe.h"\n/* Any line from the host stops a run (STOP). */')
    s = once(s, '    unsigned a[8]; char x;\n', '''    unsigned a[8]; char x;
    if (!strcmp(line, "PVPROBE")) { video_bs_probe(); return true; }
    if (!strcmp(line, "PVBS?")) { reply(video_bs_selected ? "PVBS 1 D32-RX-CVBS6\\n" : "PVBS 0 IQ-CPU\\n"); return true; }
    if (sscanf(line, "PVBS %u %c", &a[0], &x) == 1 && a[0] <= 1) { video_bs_selected = a[0]; reply("OK\\n"); return true; }
''')
    s = once(s, '    s->fin = 20000000; s->src = 1;', '    s->fin = 20000000; s->src = video_bs_selected ? 2 : 1;')
    s = once(s, '    esp_err_t pe_err = pe_start(&e);', '    esp_err_t pe_err = pe_start_mode(&e, video_bs_selected != 0);')
    # Ensure all allocated buffers are released on setup failure (also fixes upstream leak).
    s = once(s, 'free(bins); free(runs); reply("ERR vfm_parlio', 'free(bins); free(runs); free(cout); reply("ERR vfm_parlio')
    p.write_text(s)
    p = family / 'c5_opt_caps.h'
    s = once(p.read_text(), ' PARLIO VFMCOLOR"', ' PARLIO VFMCOLOR VBSD32"')
    p.write_text(s)
    p = project / 'main/CMakeLists.txt'
    s = once(p.read_text(), 'esp_driver_tsens esp_driver_parlio', 'esp_driver_bitscrambler esp_driver_tsens esp_driver_parlio')
    p.write_text(s + '\nif(IDF_TARGET STREQUAL "esp32c5")\n    target_bitscrambler_add_src("video_d32.bsasm")\nendif()\n')
