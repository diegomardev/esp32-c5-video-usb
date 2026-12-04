/* SPDX-License-Identifier: GPL-3.0-only
 * USB decoder adaptation for C5VRX's D32 six-bit composite codes.
 * D32 by Twotoz/C5VRX contributors: -6..9 MHz maps to code 0..63.
 * The two high bits carry state. Bytes remain paired at 40 MB/s.
 * This is not IQ and must never go through a phase discriminator again.
 */
#pragma once
#include <string.h>
static void __attribute__((noinline)) VFP_ATTR vf_disc_cvbs(
        const uint8_t *restrict x, unsigned nb, int16_t *restrict v) {
    for (unsigned b = 0; b < nb; b++, x += 8) {
        // D32 emits paired codes: read one 50 ns value per pair (20 MS/s),
        // rather than summing both copies. Odd-byte centres shift the previous
        // eight-byte boxcar by 12.5 ns; sync and burst are recovered together.
        uint32_t word0, word1;
        memcpy(&word0, x, 4); memcpy(&word1, x + 4, 4);
        const uint32_t lanes = ((word0 >> 8) & 0x003f003fu)
                             + ((word1 >> 8) & 0x003f003fu);
        unsigned sum = (lanes & 255u) + (lanes >> 16);
        // 0.2 us mean, 20 MHz / 1024 frequency units, offset irrelevant to sync.
        // Exact unsigned division over this bounded domain: numerator <= 48415,
        // floor(n/63) == (n*66577)>>22; the product fits uint32_t. The C5
        // compiler emitted a slow DIVU for /63 here (5 million divisions/s).
        const uint32_t numerator = sum * 192u + 31u;
        v[b] = (int16_t)((int32_t)((numerator * 66577u) >> 22) - 307);
    }
}
static void __attribute__((noinline)) VFP_ATTR vc_acc_cvbs(
        const uint8_t *restrict x, unsigned g, int32_t *restrict acc,
        unsigned P, unsigned S) {
    for (unsigned m = 0; m < P; m++) acc[m] = 0;
    for (unsigned j = 0; j < g; j++, x += P * S) {
        for (unsigned m = 0; m < P; m++) acc[m] += x[m * S] & 63u;
    }
    // Same units as the existing colour mixer: phase increments over S bytes.
    // DC is removed by vc_sum, so the frequency offset need not be added.
    for (unsigned m = 0; m < P; m++) acc[m] = (acc[m] * (int32_t)(96 * S) + 31) / 63;
}
