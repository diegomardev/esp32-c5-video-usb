// SPDX-License-Identifier: GPL-3.0-only
// Synthetic BitScrambler bench; reused D32 program/model: C5VRX by Twotoz
// and contributors. No radio, NVS, event storage or DAC GPIO initialisation.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <inttypes.h>
#include "esp_timer.h"
#include "esp_heap_caps.h"
#include "driver/usb_serial_jtag.h"
#include "driver/bitscrambler_loopback.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "vectors.h"

BITSCRAMBLER_PROGRAM(bench_d32, "d32");

static void reply(const char *text) {
    usb_serial_jtag_write_bytes(text, strlen(text), pdMS_TO_TICKS(1000));
}

static void run_bench(void) {
    const size_t n = sizeof(bs_input);
    size_t written = 0;
    uint8_t *input = heap_caps_aligned_alloc(64, n, MALLOC_CAP_DMA);
    uint8_t *output = heap_caps_aligned_alloc(64, n, MALLOC_CAP_DMA);
    if (!input || !output) {
        reply("BSBENCH ERR memory\n");
        free(input);
        free(output);
        return;
    }
    memcpy(input, bs_input, n);
    memset(output, 0xa5, n);
    bitscrambler_handle_t bs = NULL;
    esp_err_t err = bitscrambler_loopback_create(&bs, SOC_BITSCRAMBLER_ATTACH_GPSPI2, n);
    if (err == ESP_OK) err = bitscrambler_load_program(bs, bench_d32);
    int64_t start = esp_timer_get_time();
    if (err == ESP_OK) err = bitscrambler_loopback_run(bs, input, n, output, n, &written);
    const int64_t first_us = esp_timer_get_time() - start;
    const size_t verified_written = written;
    int best_shift = 0;
    size_t best_errors = n, checked = 0;
    if (err == ESP_OK && written > 128 && written <= n) {
        // Report a guarded interior and alignment search, not full-stream
        // equivalence. High two bits carry tracker state, not CVBS amplitude.
        checked = written - 64;
        for (int shift = -16; shift <= 16; shift++) {
            size_t errors = 0;
            for (size_t j = 32; j + 32 < written; j++) {
                if ((output[j] & 63) != bs_expected[(int)j + shift]) errors++;
            }
            if (errors < best_errors) {
                best_errors = errors;
                best_shift = shift;
            }
        }
    } else if (err == ESP_OK) {
        err = ESP_ERR_INVALID_SIZE;
    }
    unsigned count = 0;
    int64_t elapsed = 0, minimum = 0, maximum = 0;
    if (err == ESP_OK) {
        start = esp_timer_get_time();
        for (unsigned j = 0; j < 100; j++) {
            int64_t one = esp_timer_get_time();
            err = bitscrambler_loopback_run(bs, input, n, output, n, &written);
            int64_t dt = esp_timer_get_time() - one;
            if (err != ESP_OK) break;
            if (!count || dt < minimum) minimum = dt;
            if (dt > maximum) maximum = dt;
            count++;
        }
        elapsed = esp_timer_get_time() - start;
    }
    if (bs) bitscrambler_free(bs);
    char result[512];
    snprintf(result, sizeof(result),
             "BSBENCH err %d bytes %u written %u code_mask 63 prefix_guard 32 suffix_guard 32 "
             "checked %u shift %d errors %u first_us %" PRId64 " runs %u total_us %" PRId64
             " min_us %" PRId64 " max_us %" PRId64 "\n",
             (int)err, (unsigned)n, (unsigned)verified_written, (unsigned)checked,
             best_shift, (unsigned)best_errors, first_us, count, elapsed, minimum, maximum);
    reply(result);
    // These are bytes from the final timing run, not the first verified block.
    size_t pos = (size_t)snprintf(result, sizeof(result), "BSBYTES");
    for (unsigned j = 0; j < 32 && j < written && j < n; j++) {
        pos += (size_t)snprintf(result + pos, sizeof(result) - pos, " %02x", output[j]);
    }
    snprintf(result + pos, sizeof(result) - pos, "\n");
    reply(result);
    free(input);
    free(output);
}

void app_main(void) {
    // Use the installed USB driver explicitly; stdio alone did not deliver
    // benchmark responses reliably on the first physical trial.
    usb_serial_jtag_driver_config_t config = {.tx_buffer_size = 2048, .rx_buffer_size = 256};
    ESP_ERROR_CHECK(usb_serial_jtag_driver_install(&config));
    char line[32];
    unsigned used = 0;
    bool overflow = false;
    reply("BSBENCH READY synthetic-only\n");
    for (;;) {
        uint8_t c;
        if (usb_serial_jtag_read_bytes(&c, 1, pdMS_TO_TICKS(20)) != 1) continue;
        if (c == '\n') {
            line[used] = 0;
            if (!overflow && !strcmp(line, "INFO")) reply("BSBENCH READY synthetic-only\n");
            else if (!overflow && !strcmp(line, "RUN")) run_bench();
            else reply("BSBENCH ERR command\n");
            used = 0;
            overflow = false;
        } else if (c != '\r') {
            if (used < sizeof(line) - 1) line[used++] = (char)c;
            else overflow = true;
        }
    }
}
