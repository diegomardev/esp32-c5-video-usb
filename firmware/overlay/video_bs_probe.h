/* SPDX-License-Identifier: GPL-3.0-only
 * Bounded no-VTX-required rate/format probe; no full frames retained.
 * Sample only 256 bytes per block: observing every byte overloaded the CPU
 * and caused the diagnostic itself to read overwritten data.
 */
static void video_bs_probe(void) {
    int16_t *bins = heap_caps_malloc((PE_BLK / 8) * sizeof(int16_t), MALLOC_CAP_DMA | MALLOC_CAP_8BIT);
    if (!bins) { reply("ERR pvprobe_memory\n"); return; }
    uint64_t disc_cycles = 0;
    static pe_t probe;
    esp_err_t err = pe_start_mode(&probe, true);
    if (err) { free(bins); reply("ERR pvprobe_start\n"); return; }
    uint32_t equal[2] = {0, 0}, pairs[2] = {0, 0}, hist[64] = {0};
    unsigned blocks = 0;
    const int64_t deadline = esp_timer_get_time() + 200000;
    while (esp_timer_get_time() < deadline) {
        uint32_t gap; int64_t t16;
        const uint8_t *x = pe_next(&probe, &gap, &t16);
        if (!x) break;
        for (unsigned j = 32; j < 288; j++) {
            hist[x[j] & 63u]++;
            pairs[j & 1]++;
            equal[j & 1] += (x[j] & 63u) == (x[j+1] & 63u);
        }
        uint32_t before = esp_cpu_get_cycle_count();
        vf_disc_cvbs(x, PE_BLK / 8, bins);
        disc_cycles += (uint32_t)(esp_cpu_get_cycle_count() - before);
        pe_done(&probe);
        blocks++;
    }
    const int64_t dt = pc_rx.t_last - pc_rx.t_first;
    const uint32_t produced = pc_rx.prod_last - pc_rx.prod_first;
    pe_stop(&probe);
    free(bins);
    unsigned nonzero = 0;
    for (unsigned j = 0; j < 64; j++) nonzero += hist[j] != 0;
    char h[256];
    snprintf(h, sizeof(h), "PVPROBE blocks %u produced %" PRIu32 " dt_us %" PRId64
             " codes %u pair_even %" PRIu32 "/%" PRIu32 " pair_odd %" PRIu32 "/%" PRIu32
             " lost %" PRIu64 " late %" PRIu32 " disc_cpb %.3f\n", blocks, produced, dt, nonzero,
             equal[0], pairs[0], equal[1], pairs[1], probe.lost, probe.late, blocks ? disc_cycles / ((double)blocks * PE_BLK) : 0.0);
    reply(h);
}
