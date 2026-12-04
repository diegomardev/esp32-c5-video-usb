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
    for name in ['video_cvbs_dsp.h', 'video_bs_rx.h', 'video_bs_probe.h', 'video_frames.h', 'video_frame_usb.h', 'video_slice.h']:
        shutil.copyfile(ROOT / 'firmware/overlay' / name, family / name)
    shutil.copyfile(vendor / 'd32.bsasm', project / 'main/video_d32.bsasm')
    p = family / 'demod_dsp.h'
    s = p.read_text()
    s = once(s, '/* 10*log10(v)', '#include "video_cvbs_dsp.h"\n\n/* 10*log10(v)')
    s = once(s, '(uint32_t)((uint64_t)(g - 1) * P * incs / 2)', 'video_color_group_phase(g, P, incs)')
    s = once(s, '        switch (P * 4 + S) {', '        if (s->src == 2) vc_acc_cvbs(x, g, a, P, S);\n        else switch (P * 4 + S) {')
    s = once(s, '    const unsigned rec = VC_REC + 2 * c->nseg;', '''    // D32 codes represent 50 ns phase differences, also when read every byte.
    if (s->src == 2) c->gc = video_cvbs_gain(s->std, c->step);
    const unsigned rec = VC_REC + 2 * c->nseg;''')
    s = once(s, '    vf_disc_p8(x, nbn, s->tab, &s->pphase, s->bins + keep);', '''    if (s->src == 2) vf_disc_cvbs(x, nbn, s->bins + keep);
    else vf_disc_p8(x, nbn, s->tab, &s->pphase, s->bins + keep);''')
    # Attribute alone allowed GCC to inline the slicer back into flash.
    # Keep the pixel loop in IRAM and keep its continuous block entry point there too.
    slice_start=s.index('static void VFP_ATTR vf_slice(')
    slice_end=s.index('static int32_t vf_mean_z(',slice_start)
    s=once(s,s[slice_start:slice_end],'#include \"video_slice.h\"\n')
    s = once(s, 'static unsigned DM_ATTR vf_block_p8(', 'static unsigned VFP_ATTR vf_block_p8(')
    s = once(s, 'static const int32_t VF_T16[3]', '#include "video_frames.h"\n\nstatic const int32_t VF_T16[3]')
    s = once(s, '    const int col = lc % c->every == 0 && !(flags & VF_F_VBI), pre = (lc + 1) % c->every == 0;', '    int col = lc % c->every == 0 && !(flags & VF_F_VBI), pre = (lc + 1) % c->every == 0;\n    if (video_frame_mode) video_picture_color_select(s,flags,&col,&pre);')
    s = once(s, '        c->n++; c->lines++;', '        video_picture_chroma(s,flags,o);\n        c->n++; c->lines++;')
    s = once(s, '        s->lines++;\n        int64_t a0 = e + act0;', '        s->lines++;\n        video_picture_line(s,flags,(uint32_t)(t0_16 + ((e * 209715) >> 32)));\n        int64_t a0 = e + act0;')
    s = once(s, '        else if (s->rate_Bps && s->bucket < (int32_t)(VF_REC + s->px))', '        else if (video_frame_mode && !video_picture_y(s,flags)) {}\n        else if (s->rate_Bps && s->bucket < (int32_t)(VF_REC + s->px))')
    s = once(s, '            vf_slice(s, nb, a0, actL, o + VF_REC);', '            vf_slice(s, nb, a0, actL, o + VF_REC);\n            video_picture_luma(s,flags,o+VF_REC);')
    s = once(s, '    if (gap_in) { s->prev_n = 0; s->pinit = 1; }', '    if (gap_in) { s->prev_n = 0; s->pinit = 1; if (video_frame_mode) video_picture_abort(); }')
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
    if (!strcmp(line, "PVFRAME?")) {
        char h[128]; snprintf(h,sizeof(h),"PVFRAME %u complete %u dropped %u ny %u nc %u bytes %u\\n",video_frame_mode,video_picture.complete,video_picture.dropped,video_picture.ny,video_picture.nc,video_picture.bytes); reply(h); return true;
    }
    if (!strcmp(line, "PVPROBE")) { video_bs_probe(); return true; }
    if (sscanf(line, "PVFRAME %u %c", &a[0], &x) == 1 && a[0] <= 1) { video_frame_mode = a[0] != 0; reply("OK\\n"); return true; }
    if (!strcmp(line, "PVBS?")) { reply(video_bs_selected ? "PVBS 1 D32-RX-CVBS6\\n" : "PVBS 0 IQ-CPU\\n"); return true; }
    if (sscanf(line, "PVBS %u %c", &a[0], &x) == 1 && a[0] <= 1) { video_bs_selected = a[0]; reply("OK\\n"); return true; }
''')
    s = once(s, '    s->fin = 20000000; s->src = 1;', '    s->fin = 20000000; s->src = video_bs_selected ? 2 : 1;')
    s = once(s, '    esp_err_t pe_err = pe_start(&e);', '    esp_err_t pe_err = pe_start_mode(&e, video_bs_selected != 0);')
    s = once(s, '        fnl += vf_block_p8(s, x, PE_BLK, gap, t16, out + fnl * rec, maxl - fnl);\n        pe_done(&e);', """        unsigned before_nl = fnl, before_nc = vc ? vc->n : 0;
        uint32_t before_late = e.late, before_complete = video_picture.complete;
        fnl += vf_block_p8(s, x, PE_BLK, gap, t16, out + fnl * rec, maxl - fnl);
        pe_done(&e);
        if (e.late != before_late) {
            // DMA lapped the CPU during this block: its rows and carried tail
            // are untrustworthy, even though a USB CRC would still be valid.
            if (video_frame_mode) { video_picture_abort(); if (video_picture.complete != before_complete) { video_picture.pending=false; video_picture.complete=before_complete; video_picture.dropped++; } }\n            fnl = before_nl;
            if (vc) { vc->n = before_nc; vc->pb_ok = 0; }
            s->locked = s->vlocked = 0;
            s->prev_n = 0; s->pinit = 1; s->acq_wait = 0;
        }""")
    s = once(s, 'static bool vfm_run_p8(vf_t *s) {', '#include "video_frame_usb.h"\nstatic bool vfm_run_p8(vf_t *s) {')
    s = once(s, '    const unsigned rec = VF_REC + s->px, maxl = PFR * 6, crec = vc ? VC_REC + 2 * vc->nseg : 0;', """    memset(&video_picture,0,sizeof(video_picture));
    video_picture.segments = vc ? vc->nseg : 0;
    if (video_frame_mode) {
        video_picture.data = heap_caps_malloc(144*(s->px+video_picture.segments),MALLOC_CAP_8BIT);
        if (!video_picture.data) { reply("ERR vframe_memory\\n"); return false; }
        // Coherent capture is selected per field, without a line token bucket.
        s->rate_Bps=0;
    }
    const unsigned rec = VF_REC + s->px, maxl = PFR * 6, crec = vc ? VC_REC + 2 * vc->nseg : 0;""")
    s = once(s, '    if (!ring) {\n        free(tab); free(out); free(bins); free(runs); free(cout);', '    if (!ring) {\n        free(video_picture.data); video_picture.data=NULL;\n        free(tab); free(out); free(bins); free(runs); free(cout);')
    s = once(s, '        if (++fb >= PFR || fnl + 6 > maxl) {', '        if (video_frame_mode) video_picture_pump(&seq);\n        if (!video_frame_mode && (++fb >= PFR || fnl + 6 > maxl)) {')
    s = once(s, '        uint32_t wc = esp_cpu_get_cycle_count() - c1;', """        if (video_frame_mode) {
            fnl=0; if (vc) vc->n=0;
            if (!video_picture.pending && !video_picture.active && ++idle>=48) {
                int hl=snprintf(h,sizeof(h),"VFL %" PRIu32 " %" PRId64 " 0 %u 0 00000000 0 0 %u\\n",seq++,t16/16,s->px,vf_state(s));
                (void)ring_frame(h,hl,NULL,0); idle=0;
            }
        }
        uint32_t wc = esp_cpu_get_cycle_count() - c1;""")
    s = once(s, '        if (cauto) {   /* colour line governor', '        if (cauto && !video_frame_mode) {   /* colour line governor')
    s = once(s, '    pe_stop(&e);\n    ring_close();\n    vf_last = *s;', """    pe_stop(&e);
    if (video_frame_mode) {
        int64_t flush_limit=esp_timer_get_time()+1000000;
        while(video_picture.pending && esp_timer_get_time()<flush_limit) video_picture_pump(&seq);
    }
    ring_close();
    free(video_picture.data); video_picture.data=NULL;
    vf_last = *s;""")
    # Ensure all allocated buffers are released on setup failure (also fixes upstream leak).
    s = once(s, 'free(bins); free(runs); reply("ERR vfm_parlio', 'free(bins); free(runs); free(cout); free(video_picture.data); video_picture.data=NULL; reply("ERR vfm_parlio')
    p.write_text(s)
    p = family / 'c5_demod.h'
    s = p.read_text()
    s = once(s, 'static int32_t vf_khz(const vf_t *s, int32_t z16) {', """static int32_t vf_khz(const vf_t *s, int32_t z16) {
    // D32 bins use 2*sum-202 instead of sum*192/63-307. Restore the
    // original frequency scale (32/21) plus its 17/21 origin correction.
    if (s->src == 2) return (int32_t)(-((int64_t)s->pol*z16*32+17*16)*s->fin/(16ll*21*1024*1000));""")
    p.write_text(s)
    p = family / 'c5_opt_caps.h'
    s = once(p.read_text(), ' PARLIO VFMCOLOR"', ' PARLIO VFMCOLOR VBSD32 VFRAMES"')
    p.write_text(s)
    p = project / 'main/CMakeLists.txt'
    s = once(p.read_text(), 'esp_driver_tsens esp_driver_parlio', 'esp_driver_bitscrambler esp_driver_tsens esp_driver_parlio')
    p.write_text(s + '\nif(IDF_TARGET STREQUAL "esp32c5")\n    target_bitscrambler_add_src("video_d32.bsasm")\nendif()\n')
