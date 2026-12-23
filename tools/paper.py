"""The paper of the R: Storm by Hand's own paint sheets, torn with its own tool. Run with that project's Python:
../storm-by-hand/tools/.venv/Scripts/python tools/paper.py"""
import sys, json, pathlib, numpy as np
STORM = pathlib.Path(__file__).resolve().parents[2] / "storm-by-hand"; sys.path.insert(0, str(STORM / "tools"))
from card import *
HERE = pathlib.Path(__file__).resolve().parents[1]; OUT = HERE / "public/paper"
def put(name, rgba, size=None, q=82):
    a = rgba[..., 3]; idx = nd.distance_transform_edt(a < 200, return_distances=False, return_indices=True)
    rgb = np.where((a > 200)[..., None], rgba[..., :3], rgba[..., :3][idx[0], idx[1]])
    im = Image.fromarray(np.dstack([rgb, a]).clip(0, 255).astype(np.uint8))
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(OUT / f"{name}.webp", quality=q, alpha_quality=90, method=6); print(name, im.size, (OUT / f"{name}.webp").stat().st_size // 1024, "KB")
def letter():
    S, pad = 1.6, 40; body, hole = json.loads((HERE / "tools/r.json").read_text()); W, H = int((1000 + 2 * pad) * S), int((1300 + 2 * pad) * S)
    im = Image.new("L", (W, H)); d = ImageDraw.Draw(im); f = lambda p: [((x + pad) * S, (y + pad) * S) for x, y in p]
    d.polygon(f(body), fill=255); d.polygon(f(hole), fill=0); m = np.asarray(im) > 127
    sdf = (nd.distance_transform_edt(m) - nd.distance_transform_edt(~m)).astype(np.float32); rng = np.random.default_rng(82)
    b = tile(paint("p_black"), H, W, 200, 90, 2.1) * np.array([.72, .66, .56]); b = b * (1 + .2 * noise((H, W), 200, rng))[..., None]
    put("r", finish(b, sdf + 14 * S, rng, edge=15 * S, rough=4 * S, fine=1.4 * S, k=2.2 * S, var=.6), (1080, 1380), 80)
def sea(name, seed, tex, peaks, H=900, W=2400, tint=(1, 1, 1)):
    """one strip of torn waves; the left and right ends meet"""
    rng = np.random.default_rng(seed); x = np.arange(W) / W; y = np.zeros(W)
    for px, ph, w0, w1 in peaks:                               # steep on one side, long on the other
        d = (x - px + .5) % 1 - .5; y = np.maximum(y, ph * np.where(d < 0, np.exp(d / w0), np.clip(1 - d / w1, 0, 1) ** 1.6))
    top = 390 - 330 * y; yy = np.arange(H)[:, None]; m = yy > top[None]
    big = np.concatenate([m, m, m], 1); sdf = (nd.distance_transform_edt(big) - nd.distance_transform_edt(~big)).astype(np.float32)[:, W:2 * W]
    t = tile(paint(tex)[60:1440, 90:480], H, W, int(rng.integers(300)), int(rng.integers(200)), 1.5) * np.array(tint)
    f = finish(t, sdf + 10, rng, edge=26, rough=9, fine=2.4, k=1.5, var=.8)
    put(name, f, (1500, int(1500 * H / W)), 78)
def ground():
    im = Image.open(STORM / "art/sprites/sky.webp").convert("RGB").resize((1200, 750), Image.LANCZOS); im.save(OUT / "ground.webp", quality=66, method=6); print("ground", (OUT / "ground.webp").stat().st_size // 1024, "KB")
letter(); ground()
sea("sea1", 5, "p_sea_201", [(.12, .7, .07, .16), (.36, 1, .09, .2), (.62, .6, .06, .15), (.84, .9, .08, .17)])
sea("sea2", 9, "p_sea_202", [(.05, .5, .05, .13), (.25, .8, .07, .18), (.5, .55, .06, .16), (.74, .75, .07, .2)], tint=(.7, .74, .78))
def wheel():
    n = 768; q = n / 320; g = np.arange(n) / q; gx, gy = g[None], g[:, None]; d = np.hypot(gx - 160, gy - 160); th = np.arctan2(gy - 160, gx - 160); rng = np.random.default_rng(4)
    s = np.maximum(np.maximum(np.minimum(134 - d, d - 98), np.minimum(np.abs(np.sin(th * 3)) * -d + 10, np.minimum(120 - d, d - 12))), 34 - d)
    s = (nd.distance_transform_edt(s > 0) - nd.distance_transform_edt(s <= 0)).astype(np.float32)
    b = np.ones((n, n, 3)) * CHALK * (1 + .07 * noise((n, n), 60, rng) + .04 * noise((n, n), 7, rng))[..., None]
    put("wheel", finish(b, s, rng, edge=6, rough=2.2, fine=1.2, k=q / 2), (512, 512))
wheel(); (OUT / "arm.webp").write_bytes((STORM / "art/sprites/crank_arm.webp").read_bytes())
