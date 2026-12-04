"""Reject flash layouts or build options that would endanger saved events."""
import importlib.util
import json
from pathlib import Path
import struct
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('image_check', Path(__file__).resolve().parents[1] / 'scripts/verify-firmware.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class ImageChecks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.build = Path(self.tmp.name)
        (self.build / 'config').mkdir()
        (self.build / 'partition_table').mkdir()
        self.config = {'IDF_TARGET': 'esp32c5', 'ESPTOOLPY_FLASHSIZE': '4MB'}
        self.write_config()
        self.partitions = [('nvs', 1, 2, 0x9000, 0x6000), ('phy_init', 1, 1, 0xf000, 0x1000),
                           ('factory', 0, 0, 0x10000, 0x100000),
                           ('ltevent', 1, 0x41, 0x110000, 0xf0000),
                           ('ltjournal', 1, 0x40, 0x200000, 0x200000)]
        self.write_table()
        (self.build / 'esp_sdr.bin').write_bytes(b'fixture')

    def write_config(self):
        (self.build / 'config/sdkconfig.json').write_text(json.dumps(self.config))

    def write_table(self):
        data = b''.join(struct.pack('<HBBII16sI', 0x50aa, kind, subtype, offset, size, name.encode(), 0)
                        for name, kind, subtype, offset, size in self.partitions)
        (self.build / 'partition_table/partition-table.bin').write_bytes(data + b'\xff' * 32)

    def test_preserved_layout(self):
        module.verify(self.build)
        report = json.loads((self.build / 'video-build.json').read_text())
        self.assertEqual(report['app_offset'], 0x10000)
        self.assertFalse(report['physical_image_validated'])

    def test_reject_event_overlap(self):
        self.partitions[2] = ('factory', 0, 0, 0x10000, 0x200000)
        self.write_table()
        with self.assertRaisesRegex(RuntimeError, 'Partition mismatch'):
            module.verify(self.build)

    def test_reject_oversized_app(self):
        (self.build / 'esp_sdr.bin').write_bytes(b'\0' * (0x100000 + 1))
        with self.assertRaisesRegex(RuntimeError, 'exceeds'):
            module.verify(self.build)

    def test_reject_persistent_radio_calibration(self):
        self.config['ESP_PHY_CALIBRATION_AND_DATA_STORAGE'] = True
        self.write_config()
        with self.assertRaisesRegex(RuntimeError, 'Unsafe'):
            module.verify(self.build)

    def test_reject_wrong_board(self):
        self.config['IDF_TARGET'] = 'esp32s3'
        self.write_config()
        with self.assertRaisesRegex(RuntimeError, 'Expected ESP32-C5'):
            module.verify(self.build)


if __name__ == '__main__':
    unittest.main()
