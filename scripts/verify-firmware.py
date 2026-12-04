#!/usr/bin/env python3
"""Check build configuration and exact flash boundaries before any experiment."""
import hashlib
import json
from pathlib import Path
import struct
import sys

ROOT = Path(__file__).resolve().parents[1]


def verify(build):
    cfg = json.loads((build / 'config/sdkconfig.json').read_text())
    for key in ('ESP_SDR_UART_ENABLED', 'ESP_WIFI_NVS_ENABLED',
                'ESP_PHY_CALIBRATION_AND_DATA_STORAGE', 'ESP_PHY_INIT_DATA_IN_PARTITION'):
        if cfg.get(key, False):
            raise RuntimeError(f'Unsafe configuration: {key}')
    if cfg.get('IDF_TARGET') != 'esp32c5' or cfg.get('ESPTOOLPY_FLASHSIZE') != '4MB':
        raise RuntimeError('Expected ESP32-C5 with 4 MB flash')
    expected = [('nvs', 1, 2, 0x9000, 0x6000), ('phy_init', 1, 1, 0xf000, 0x1000),
                ('factory', 0, 0, 0x10000, 0x100000),
                ('ltevent', 1, 0x41, 0x110000, 0xf0000),
                ('ltjournal', 1, 0x40, 0x200000, 0x200000)]
    data = (build / 'partition_table/partition-table.bin').read_bytes()
    actual = []
    for offset in range(0, len(data), 32):
        magic, kind, subtype, addr, size, label, flags = struct.unpack('<HBBII16sI', data[offset:offset+32])
        if magic != 0x50aa:
            break
        if flags:
            raise RuntimeError('Unexpected partition flags')
        actual.append((label.rstrip(b'\0').decode(), kind, subtype, addr, size))
    if actual != expected:
        raise RuntimeError(f'Partition mismatch: {actual}')
    app = (build / 'esp_sdr.bin').read_bytes()
    if not app or len(app) > 0x100000:
        raise RuntimeError('Application exceeds the preserved 1 MiB slot')
    report = {'version': 'video-usb-0.1.1', 'upstream': json.loads((ROOT / 'firmware/upstream.json').read_text()),
              'app_bytes': len(app), 'app_sha256': hashlib.sha256(app).hexdigest(),
              'flash_size': 0x400000, 'app_offset': 0x10000,
              'persistent_storage_enabled': False,
              'partitions': actual, 'physical_image_validated': False}
    (build / 'video-build.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({key: report[key] for key in ('version', 'app_bytes', 'app_sha256')}))


if __name__ == '__main__':
    verify(Path(sys.argv[1]).resolve())
