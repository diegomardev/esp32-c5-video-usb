#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-only
# Reference paired-output model adapted from C5VRX / Twotoz and contributors,
# research/sim.py::_pair_codes, commit 8fd2055607b3a7b1f5f7a37f8e2583b0d55a3b7f.
import re
import argparse
import hashlib
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

def vectors():
    source=ROOT/'firmware/vendor/c5vrx/d32.bsasm'
    provenance=json.loads(source.with_name('provenance.json').read_text())
    if hashlib.sha256(source.read_bytes()).hexdigest()!=provenance['sha256']:
        raise RuntimeError('C5VRX program differs from the pinned source')
    text=source.read_text()
    lut=list(map(int,re.search(r'^lut ([0-9 ]+)$',text,re.M).group(1).split()))
    assert len(lut)==1024
    raw=bytearray();rng=0x5c5c71
    for _ in range(8192):
        rng ^= (rng<<13)&0xffffffff;rng ^= rng>>17;rng ^= (rng<<5)&0xffffffff;rng &= 0xffffffff
        raw.append(rng&255)
    expected=bytearray(len(raw));state=0;bits=[4,5,6,7,0,1,2,3,15,11]
    for k in range(len(raw)//2-1):
        word=raw[2*k]|(raw[2*k+1]<<8)
        address=sum(((word>>bit)&1)<<j for j,bit in enumerate(bits))
        token=lut[address]>>11;value=lut[(state<<5)+token];state=(value>>6)&31
        expected[2*k+2]=expected[2*k+3]=value&63
    return raw,expected

def main():
    parser=argparse.ArgumentParser(description='Generate synthetic IQ and the credited C5VRX reference output')
    parser.add_argument('output',type=Path,help='Generated C header (use the disposable build directory)')
    args=parser.parse_args()
    raw,expected=vectors();parts=['// Generated synthetic IQ, no camera or event data.\n#pragma once\n#include <stdint.h>\n']
    for name,data in [('bs_input',raw),('bs_expected',expected)]:
        parts.append('static const uint8_t '+name+'[8192]={\n')
        parts.extend(','.join(map(str,data[i:i+32]))+',\n' for i in range(0,len(data),32));parts.append('};\n')
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(''.join(parts))
if __name__=='__main__':main()
