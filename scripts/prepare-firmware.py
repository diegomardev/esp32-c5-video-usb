#!/usr/bin/env python3
"""Stage the pinned, GPL-licensed receiver plus our small C5 adaptation.

No downloads, SDK mutation, serial access or flashing. Re-run after editing
the overlay; the disposable project lives under the ignored work/ directory.
"""
import difflib
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]
META = json.loads((ROOT / 'firmware/upstream.json').read_text())
SOURCE = ROOT / 'firmware/upstream'
DEST = ROOT / 'work/firmware-project'


def git(*args):
    return subprocess.check_output(['git', '-C', str(SOURCE), *args], text=True).strip()


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError('Pinned source no longer matches the adaptation')
    return text.replace(old, new, 1)


def main():
    if git('rev-parse', 'HEAD') != META['commit']:
        raise RuntimeError('Wrong upstream commit; initialise the pinned submodule')
    if git('status', '--porcelain', '--untracked-files=no'):
        raise RuntimeError('Upstream has local modifications; refusing to discard them')
    if not (SOURCE / 'components/esp-dsp/CMakeLists.txt').is_file():
        raise RuntimeError('Run git submodule update --init --recursive first')
    if DEST.exists():
        shutil.rmtree(DEST)
    shutil.copytree(SOURCE, DEST, ignore=shutil.ignore_patterns('.git', '__pycache__', 'build*'))
    receiver = DEST / 'main/families/c5_c6_c61/receiver.c'
    original = receiver.read_text()
    adapted = replace_once(original, '''    esp_err_t e=nvs_flash_init();
    if(e==ESP_ERR_NVS_NO_FREE_PAGES||e==ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());e=nvs_flash_init();
    }
    ESP_ERROR_CHECK(e);''', '''    /* esp32-c5-video-usb: volatile experiment, preserve Laptimer NVS.
     * PHY calibration storage is disabled in sdkconfig.video as well. */''')
    adapted = replace_once(adapted, '    wifi_init_config_t cfg=WIFI_INIT_CONFIG_DEFAULT();',
                           '    wifi_init_config_t cfg=WIFI_INIT_CONFIG_DEFAULT();\n    cfg.nvs_enable=0;')
    receiver.write_text(adapted)
    (DEST / 'video-adaptation.patch').write_text(''.join(difflib.unified_diff(
        original.splitlines(True), adapted.splitlines(True),
        fromfile='upstream/receiver.c', tofile='video/receiver.c')))
    spec = importlib.util.spec_from_file_location('adapt_cvbs', ROOT / 'scripts/adapt-cvbs.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.adapt(DEST)
    # Explicit order prevents the upstream 2 MB / UART defaults overriding ours.
    defaults = '\n'.join((SOURCE / f).read_text() for f in (
        'sdkconfig.defaults', 'sdkconfig.defaults.esp32c5'))
    defaults += '\n' + (ROOT / 'firmware/sdkconfig.video').read_text()
    # Kconfig defaults must contain a single assignment for each setting.
    entries = {}
    for line in defaults.splitlines():
        if line.startswith('CONFIG_') and '=' in line:
            key = line.split('=', 1)[0]
        elif line.startswith('# CONFIG_') and line.endswith(' is not set'):
            key = line[2:].split(' ', 1)[0]
        else:
            continue
        if key.startswith('CONFIG_ESPTOOLPY_FLASHSIZE_'):
            for old in list(entries):
                if old.startswith('CONFIG_ESPTOOLPY_FLASHSIZE_'):
                    del entries[old]
        entries[key] = line
    (DEST / 'sdkconfig.defaults').write_text('\n'.join(entries.values()) + '\n')
    (DEST / 'sdkconfig.defaults.esp32c5').write_text('# Defaults merged by prepare-firmware.py\n')
    shutil.copyfile(ROOT / 'firmware/partitions-4mb.csv', DEST / 'partitions.csv')
    cmake = DEST / 'CMakeLists.txt'
    cmake.write_text(replace_once(cmake.read_text(), 'project(esp_sdr)',
                                 'set(PROJECT_VER "video-usb-0.3.0")\nproject(esp_sdr)'))
    (DEST / 'video-upstream.json').write_text(json.dumps(META, indent=2) + '\n')
    print(DEST)


if __name__ == '__main__':
    main()
