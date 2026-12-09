# Gera test/fixtures/qr-vectors.json: matrizes de referência feitas por outra implementação
# (python-qrcode, https://pypi.org/project/qrcode/), para conferir o gerador próprio
# (src/lib/qr.ts), e confere que cada uma é lida por um leitor real (zxing-cpp).
# Só para desenvolvimento; não é dependência do projeto. Uso:
#   python3 -m venv /tmp/qrenv && /tmp/qrenv/bin/pip install qrcode zxing-cpp pillow
#   /tmp/qrenv/bin/python apps/web/test/fixtures/make-qr-vectors.py
import json
import pathlib

import qrcode
import zxingcpp
from PIL import Image
from qrcode import util

LEVELS = {
    'l': qrcode.constants.ERROR_CORRECT_L,
    'm': qrcode.constants.ERROR_CORRECT_M,
    'q': qrcode.constants.ERROR_CORRECT_Q,
    'h': qrcode.constants.ERROR_CORRECT_H,
}

TEXTS = [
    'K7P4QX',
    'https://example.com/#/join/K7P4QX',
    'Olá, ação! Raposa Atenta',
]


def image(matrix, scale=6, border=4):
    size = (len(matrix) + 2 * border) * scale
    img = Image.new('L', (size, size), 255)
    for y, row in enumerate(matrix):
        for x, dark in enumerate(row):
            if dark:
                img.paste(0, ((x + border) * scale, (y + border) * scale,
                              (x + border + 1) * scale, (y + border + 1) * scale))
    return img


def pack(matrix):
    rows = []
    for row in matrix:
        bits = ''.join('1' if b else '0' for b in row)
        bits += '0' * (-len(bits) % 4)
        rows.append(''.join('%x' % int(bits[i:i + 4], 2) for i in range(0, len(bits), 4)))
    return rows


def make(text, level, version=None, mask=None):
    qr = qrcode.QRCode(version=version, error_correction=LEVELS[level], mask_pattern=mask,
                       border=0)
    qr.add_data(util.QRData(text.encode('utf-8'), mode=util.MODE_8BIT_BYTE))
    qr.make(fit=version is None)
    if version is not None and qr.version != version:
        raise ValueError('não cabe')
    matrix = qr.get_matrix()
    read = zxingcpp.read_barcodes(image(matrix))
    assert [r.text for r in read] == [text], (text, level, version, mask)
    return {
        'text': text,
        'level': level.upper(),
        'minVersion': version or 1,
        'mask': mask,
        'version': qr.version,
        'chosenMask': qr.mask_pattern if mask is not None else best_mask(qr),
        'rows': pack(matrix),
    }


def best_mask(qr):
    return qr.best_mask_pattern()


cases = []
for mask in range(8):
    cases.append(make(TEXTS[1], 'm', mask=mask))
for version in range(1, 11):
    for i, level in enumerate('lmqh'):
        text = TEXTS[(version + i) % len(TEXTS)]
        try:
            cases.append(make(text, level, version=version, mask=(version + i) % 8))
        except Exception:
            pass  # o texto não cabe nessa versão e nível
for text in TEXTS:
    for level in 'lmqh':
        cases.append(make(text, level))  # máscara automática

out = pathlib.Path(__file__).with_name('qr-vectors.json')
out.write_text(json.dumps({'generator': 'python-qrcode', 'cases': cases}) + '\n')
print(len(cases), 'casos')
