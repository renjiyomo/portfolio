"""Generate the bed's tileable color and OpenGL tangent normal maps with NumPy and Pillow.

The percale tile covers 22 cm square and the quilt repeat is 16.2 cm. Stitches track the modeled
diamond channels. All heights below are in meters.
"""
from pathlib import Path

import numpy as np
from PIL import Image


TEXTURES = Path(__file__).resolve().parent / "textures"
TAU = 2 * np.pi


def correlated_yarn_noise(rng, shape, length_x, length_y):
    """A periodic fiber field, with the correlation lengths specified in pixels."""
    h, w = shape
    fx = np.fft.rfftfreq(w)[None, :]
    fy = np.fft.fftfreq(h)[:, None]
    envelope = np.exp(-2 * np.pi**2 * ((length_x * fx)**2 + (length_y * fy)**2))
    field = np.fft.irfft2(np.fft.rfft2(rng.normal(size=shape)) * envelope, s=shape, axes=(0, 1))
    return field / np.std(field)


def plain_weave(shape, ends, picks, seed):
    """Fine interlaced warp and weft, including small variations in yarn width."""
    h, w = shape
    v, u = np.mgrid[:h, :w]
    u, v = (u + .5) / w, (v + .5) / h
    rng = np.random.default_rng(seed)
    warp_slub = correlated_yarn_noise(rng, shape, 1.8, 37)
    weft_slub = correlated_yarn_noise(rng, shape, 44, 1.6)
    warp_phase = u * ends + .067 * warp_slub
    weft_phase = v * picks + .069 * weft_slub
    warp = (.5 + .5 * np.cos(TAU * warp_phase))**.73
    weft = (.5 + .5 * np.cos(TAU * weft_phase))**.77
    # Even yarn counts preserve the over/under order at the tile boundary.
    over = .5 + .5 * np.cos(np.pi * warp_phase) * np.cos(np.pi * weft_phase)
    yarn = np.maximum(warp * (.62 + .38 * over), weft * (1 - .38 * over))
    fluff = correlated_yarn_noise(rng, shape, .52, .52)
    slub = .52 * warp_slub + .48 * weft_slub
    return u, v, yarn - yarn.mean(), slub, fluff


def write_fabric(name, base, variation, height, tile):
    rgb = np.array(base)[None, None, :] + variation[:, :, None]
    img = Image.fromarray(np.rint(np.clip(rgb, 0, 255)).astype(np.uint8))
    img.save(TEXTURES / f"bed-{name}.jpg", quality=89, subsampling=0, optimize=True)
    h, w = height.shape
    # U grows right on the image. Blender's V grows up, opposite image rows.
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * w / (2 * tile[0])
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * h / (2 * tile[1])
    normal = np.stack((-dx, dy, np.ones_like(height)), axis=-1)
    normal /= np.linalg.norm(normal, axis=-1, keepdims=True)
    # Quantize only unresolved microfibers so the normal PNG stays compact.
    encoded = np.rint((normal * .5 + .5) * 255).astype(np.uint8)
    encoded[:, :, :2] = (encoded[:, :, :2] // 2) * 2
    Image.fromarray(encoded).save(TEXTURES / f"bed-{name}-normal.png", optimize=True)


def generate():
    TEXTURES.mkdir(exist_ok=True)
    u, v, yarn, slub, fluff = plain_weave((384,384), 56, 62, 479)
    # A very shallow dobby figure under the separately modeled diamond stitching.
    twill = (.5+.5*np.cos(TAU*(u*16+v*12)))**5
    var = 6.2*yarn + 1.9*slub + .42*fluff + 1.2*(twill-.25)
    relief = .00019*yarn + .000023*slub + .000038*twill
    # The locking thread sits inside the channel, with one small pick every 3 mm.
    groove = np.minimum(abs(np.sin(np.pi*(u+v))),abs(np.sin(np.pi*(u-v))))
    channel = np.exp(-(groove/.058)**2)
    thread = np.exp(-(groove/.028)**2)*(.5+.5*np.cos(TAU*u*54))**1.2
    var += -15*channel + 21*thread
    relief += -.00031*channel + .00022*thread
    write_fabric("quilt", (102, 99, 65), var, relief, (.162,.162))

    _, _, yarn, slub, fluff = plain_weave((384,384), 88, 84, 631)
    var = 4.2*yarn + 1.1*slub + .32*fluff
    relief = .00013*yarn + .000018*slub
    write_fabric("pillow", (224, 201, 180), var, relief, (.22,.22))


if __name__ == "__main__":
    generate()
