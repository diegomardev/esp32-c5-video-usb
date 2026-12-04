"""Check source provenance and generated bench inputs, without radio access."""
import importlib.util
import subprocess
import sys
import tempfile
from pathlib import Path
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('bs_vectors', ROOT / 'scripts/generate-bs-vectors.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class BenchVectors(unittest.TestCase):
    def test_pinned_input_and_output_shape(self):
        raw, expected = module.vectors()
        self.assertEqual(len(raw), 8192)
        self.assertEqual(len(expected), len(raw))
        self.assertEqual(len(set(raw)), 256)
        self.assertLessEqual(max(expected), 63)
        self.assertEqual(expected[::2], expected[1::2])

    def test_modified_vendor_program_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            fake_root = Path(tmp)
            vendor = fake_root / 'firmware/vendor/c5vrx'
            vendor.mkdir(parents=True)
            source = ROOT / 'firmware/vendor/c5vrx'
            (vendor / 'provenance.json').write_bytes((source / 'provenance.json').read_bytes())
            (vendor / 'd32.bsasm').write_bytes((source / 'd32.bsasm').read_bytes() + b'\n# mutation\n')
            with patch.object(module, 'ROOT', fake_root):
                with self.assertRaisesRegex(RuntimeError, 'differs from the pinned source'):
                    module.vectors()

    def test_generator_writes_only_requested_build_header(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / 'generated/vectors.h'
            subprocess.run([sys.executable, str(ROOT / 'scripts/generate-bs-vectors.py'), str(output)], check=True)
            self.assertIn('bs_input[8192]', output.read_text())
            self.assertIn('bs_expected[8192]', output.read_text())


if __name__ == '__main__':
    unittest.main()
