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
        // DMA blocks are four-byte aligned. Sum eight codes with independent
        // 16-bit lanes (each <= 252), avoiding a 40-million-iteration byte loop.
        uint32_t word0, word1;
        memcpy(&word0, x, 4); memcpy(&word1, x + 4, 4);
        word0 &= 0x3f3f3f3fu; word1 &= 0x3f3f3f3fu;
        const uint32_t lanes = (word0 & 0x00ff00ffu) + ((word0 >> 8) & 0x00ff00ffu)
                             + (word1 & 0x00ff00ffu) + ((word1 >> 8) & 0x00ff00ffu);
        unsigned sum = (lanes & 65535u) + (lanes >> 16);
        // 0.2 us mean, 20 MHz / 1024 frequency units, offset irrelevant to sync.
        v[b] = (int16_t)((int32_t)((sum * 96u + 31u) / 63u) - 307);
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
