"""Сборка расширения: иконки PNG (чистый Python) + zip для AMO/Edge/Chrome.
Запуск из корня репо: python3 projects/crypto-portfolio-ext/build.py → projects/crypto-portfolio-ext/dist/crypto-ticker-<ver>.zip"""
import json, os, struct, zlib, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "src")


def png(path, n):
    """Синий круг с белым графиком-«ступенькой» вверх (anti-alias через суперсэмплинг 4x)."""
    ss = 4
    pts = [(0.22, 0.68), (0.42, 0.50), (0.56, 0.60), (0.78, 0.34)]  # ломаная в долях
    def seg_d(px, py, a, b):
        (x1, y1), (x2, y2) = a, b
        dx, dy = x2 - x1, y2 - y1
        t = max(0, min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
        return ((px - x1 - t * dx) ** 2 + (py - y1 - t * dy) ** 2) ** 0.5
    w = 0.075 if n >= 32 else 0.11
    rows = []
    for y in range(n):
        row = bytearray([0])
        for x in range(n):
            acc = [0, 0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    u, v = (x + (sx + .5) / ss) / n, (y + (sy + .5) / ss) / n
                    if (u - .5) ** 2 + (v - .5) ** 2 > .25: continue
                    line = min(seg_d(u, v, pts[i], pts[i + 1]) for i in range(len(pts) - 1)) < w / 2
                    c = (255, 255, 255) if line else (26, 127, 55)
                    acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; acc[3] += 255
            k = ss * ss
            a = acc[3] // k
            row += bytes([acc[0] // max(1, acc[3] // 255), acc[1] // max(1, acc[3] // 255), acc[2] // max(1, acc[3] // 255), a]) if a else bytes(4)
        rows.append(bytes(row))
    raw = zlib.compress(b"".join(rows), 9)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 6, 0, 0, 0)) + chunk(b"IDAT", raw) + chunk(b"IEND", b""))


os.makedirs(os.path.join(SRC, "icons"), exist_ok=True)
for n in (16, 32, 48, 128):
    png(os.path.join(SRC, "icons", f"{n}.png"), n)
ver = json.load(open(os.path.join(SRC, "manifest.json")))["version"]
os.makedirs(os.path.join(HERE, "dist"), exist_ok=True)
out = os.path.join(HERE, "dist", f"crypto-portfolio-{ver}.zip")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk(SRC):
        for f in sorted(files):
            p = os.path.join(root, f)
            z.write(p, os.path.relpath(p, SRC))
print(out, os.path.getsize(out), "bytes")
