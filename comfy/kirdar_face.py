"""Puts the guest's own face into the finished picture, so it is really them and not an AI copy.

The picture model redraws the face from a small copy of the photo, which changes it a little every time. This step
finds the face in both pictures, moves, turns and scales the real one onto the drawn one, gives it the light of the
new scene and blends the edge. KirdarClose cuts out a large close-up first, so the AI can change only the expression
on it and lose very little of the person. scripts/start.mjs copies this file to ComfyUI/custom_nodes.

The placed face is normally only the guide. KirdarHead cuts out the head, FLUX.2 generates it again in the light of the
scene, and KirdarBlend puts it back, so no pasted face is left in the picture.
"""
import logging

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image, ImageDraw

from comfy_extras.nodes_mediapipe import _image_to_uint8, _ordered_rings

# Points that move little with the expression: eye corners, pupils, bridge and base of the nose, mouth corners.
FIT = [33, 133, 362, 263, 468, 473, 168, 6, 1, 2, 61, 291]
# Points that an expression does not move: eye corners and nose, then the pupils.
STIFF = [33, 133, 362, 263, 168, 6, 1, 2, 468, 473]
BROWS = [70, 63, 105, 66, 107, 336, 296, 334, 293, 300]
CHIN = 152
LIMIT = 0.16  # Above this the two faces look in different directions, in eye distances.


def _fit(src, dst):
    """The move, turn and scale that brings src closest to dst, and how far off it still is."""
    ms, md = src.mean(0), dst.mean(0)
    a, b = src - ms, dst - md
    u, s, vt = np.linalg.svd(b.T @ a)
    flip = np.diag([1.0, np.sign(np.linalg.det(u @ vt))])
    m = (np.trace(np.diag(s) @ flip) / (a**2).sum()) * (u @ flip @ vt)
    t = md - m @ ms
    return m, t, np.sqrt((((src @ m.T + t) - dst) ** 2).sum(1).mean())


def _blur(a, sigma):
    x = torch.from_numpy(np.array(a, dtype=np.float32))
    x = (x[..., None] if x.ndim == 2 else x).permute(2, 0, 1)[:, None]
    r = max(1, int(sigma * 3))
    k = torch.exp(-torch.arange(-r, r + 1).float() ** 2 / (2 * sigma * sigma))
    k = k / k.sum()
    x = F.conv2d(F.pad(x, (r, r, 0, 0), mode="replicate"), k[None, None, None, :])
    x = F.conv2d(F.pad(x, (0, 0, r, r), mode="replicate"), k[None, None, :, None])
    return x[:, 0].permute(1, 2, 0).numpy()


def _outline(lm, ring, drawn):
    """The face from just above the eyebrows to the chin. The forehead stays as drawn, because a hat may cover it.

    `drawn` is the drawn face in the same place. Its eyebrows can sit higher than the real ones and must be covered too."""
    up = lm[BROWS].mean(0) - lm[CHIN]
    height = np.linalg.norm(up)
    up = up / height
    pts = lm[ring] - lm[CHIN]
    along = pts @ up
    top = (lm[BROWS] - lm[CHIN]) @ up
    above = ((drawn[BROWS] - lm[CHIN]) @ up).max()
    higher = np.clip(above - top.max(), 0, 0.15 * height)
    limit = top.max() + 0.05 * height + higher + min(higher, 0.06 * height)  # The edge fades out, so go a bit further.
    pts = pts - np.maximum(along - limit, 0)[:, None] * up
    pts = pts + lm[CHIN]
    middle = pts.mean(0)
    return middle + (pts - middle) * 0.95


def _place(photo, out, src, dst, ring, light):
    m, t, off = _fit(src[FIT], dst[FIT])
    eyes = np.linalg.norm(dst[468] - dst[473])
    logging.info(f"[kirdar] face scale {np.sqrt(abs(np.linalg.det(m))):.2f}, off by {off / eyes:.3f} of the eye distance")
    if off > LIMIT * eyes:
        return out  # The new face looks another way, so the real one would sit wrong.
    outline = _outline(src, ring, (dst - t) @ np.linalg.inv(m).T) @ m.T + t
    width = np.ptp(outline[:, 0])
    pad = int(width * 0.6)
    h, w = out.shape[:2]
    x0, y0 = np.maximum(np.floor(outline.min(0)).astype(int) - pad, 0)
    x1, y1 = np.minimum(np.ceil(outline.max(0)).astype(int) + pad, [w, h])
    size = (int(x1 - x0), int(y1 - y0))
    inv = np.linalg.inv(m)
    o = inv @ (np.array([x0, y0]) - t)
    k = np.sqrt(abs(np.linalg.det(inv)))
    src_img = Image.fromarray(photo)
    if k > 1.3:  # Shrinking a lot: soften first, or fine hair turns into noise.
        src_img = Image.fromarray(np.clip(_blur(photo, 0.35 * k), 0, 255).astype(np.uint8))
    real = np.asarray(src_img.transform(size, Image.Transform.AFFINE, (inv[0, 0], inv[0, 1], o[0], inv[1, 0], inv[1, 1], o[1]), Image.Resampling.BICUBIC), np.float32)
    mask = Image.new("L", size)
    ImageDraw.Draw(mask).polygon([tuple(p) for p in outline - [x0, y0]], fill=255)
    hard = np.asarray(mask, np.float32)[..., None] / 255
    drawn = out[y0:y1, x0:x1].astype(np.float32)
    # Light and colour of the new scene: the broad brightness comes from the drawn face, the details from the real one.
    s = width * 0.15
    weight = np.maximum(_blur(hard, s), 1e-3)
    ratio = (_blur(drawn * hard, s) / weight + 6) / (_blur(real * hard, s) / weight + 6)
    real = real * (1 - light + light * np.clip(ratio, 0.35, 2.5))
    # The same contrast too, or a face from a bright room looks misty in a dark scene.
    inside = hard[..., 0] > 0.5
    grey_r, grey_d = real.mean(2), drawn.mean(2)
    fine_r, fine_d = (g - _blur(g, s)[..., 0] for g in (grey_r, grey_d))
    gain = float(np.clip(fine_d[inside].std() / max(fine_r[inside].std(), 1), 0.9, 1.25))
    real = np.clip(real + (fine_r * (gain - 1) * light)[..., None], 0, 255)
    edge = width * 0.045
    soft = np.clip(_blur(hard, edge) * 2 - 1, 0, 1)  # Fades out inside the outline only.
    soft = soft * soft * (3 - 2 * soft)
    out = out.copy()
    out[y0:y1, x0:x1] = np.clip(drawn * (1 - soft) + real * soft + 0.5, 0, 255).astype(np.uint8)
    return out


def _find(face_model, a):
    """The finder for near faces also takes hands and lamps for faces. Those have a presence below zero, real faces above 4."""
    tries = (face_model.detect_batch([a], num_faces=8, score_thresh=0.5, variant=v)[0] for v in ("short", "full"))
    return max(([f for f in found if f["presence"] > 0] for found in tries), key=len)


def _main(faces):
    """Leaves out the people far behind."""
    size = lambda f: np.ptp(f["landmarks_xy"][:, 1])
    return [f for f in faces if size(f) > 0.4 * max(map(size, faces))]


def _people(real, drawn):
    """The faces in the photo and the drawn faces that belong to them. Only a drawn shape that fits a real one counts.
    One guest is always the largest drawn face, as the others are a crowd in the background. When the picture shows
    one person, it is the one with the largest face in the photo, as the others only stood behind."""
    size = lambda f: np.ptp(f["landmarks_xy"][:, 1])
    drawn = _main([d for d in drawn if any(_off(r, d) < LIMIT for r in real)])
    logging.info(f"[kirdar] face heights in the photo: {[round(float(size(f))) for f in real]}, in the picture: {[round(float(size(f))) for f in drawn]}")
    if len(real) == 1 or len(drawn) == 1:
        real, drawn = ([max(faces, key=size)] if faces else [] for faces in (real, drawn))
    return real, drawn


def _off(a, b):
    """How differently two faces are shaped or turned, in eye distances."""
    a, b = (f["landmarks_xy"].astype(float) for f in (a, b))
    return _fit(a[FIT], b[FIT])[2] / np.linalg.norm(b[468] - b[473])


class KirdarSize:
    """The size to draw. One guest always gets a tall 2:3 picture, also from a wide photo, so the whole body fits. A group keeps the shape of its photo."""

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"face_model": ("FACE_DETECTION_MODEL",), "photo": ("IMAGE",), "megapixels": ("FLOAT", {"default": 1.0, "min": 0.25, "max": 4.0, "step": 0.1})}}

    RETURN_TYPES = ("INT", "INT")
    FUNCTION = "measure"
    CATEGORY = "kirdar"

    def measure(self, face_model, photo, megapixels):
        ph = _image_to_uint8(photo[:1])[0]
        h, w = ph.shape[:2]
        shape = w / h if len(_main(_find(face_model, ph))) > 1 else 2 / 3
        height = (megapixels * 1024 * 1024 / shape) ** 0.5
        return (round(height * shape / 16) * 16, round(height / 16) * 16)


class KirdarFrame:
    """The photo as the picture model should see it. The model copies the size of the head from it.

    A face that fills the photo would become a large, long head on a small body, so it is put on a grey sheet at the size
    a head has in a full-length picture. From a full-length photo, empty space beside the person is left out, so the body
    is large enough to copy. Every other photo stays as it is."""

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"face_model": ("FACE_DETECTION_MODEL",), "photo": ("IMAGE",), "body": (["face", "half", "full"],)}}

    RETURN_TYPES = ("IMAGE",)
    FUNCTION = "frame"
    CATEGORY = "kirdar"

    def frame(self, face_model, photo, body):
        faces = [] if body == "half" else _main(_find(face_model, _image_to_uint8(photo[:1])[0]))
        if len(faces) != 1:
            return (photo,)
        h, w = photo.shape[1:3]
        lm = faces[0]["landmarks_xy"]
        top, size, x = lm[:, 1].min(), np.ptp(lm[:, 1]), (lm[:, 0].min() + lm[:, 0].max()) / 2
        if body == "face":
            tall = size / 0.076  # The height of a full-length picture with a face this large.
            if tall < h * 1.15:
                return (photo,)
            H, W = round(tall), round(max(tall * 2 / 3, w))
            y0, x0 = round(max(0, tall * 0.085 - top)), round(np.clip(W / 2 - x, 0, W - w))
            sheet = torch.full((1, H, W, 3), 0.5)
            sheet[:, y0 : y0 + h, x0 : x0 + w] = photo[:1, : H - y0, :, :3]
            return (sheet,)
        y0, y1 = int(max(0, top - 1.6 * size)), int(min(h, top + 13 * size))  # A standing person is about 11 such faces tall.
        side = min(w, round((y1 - y0) * 0.72))
        x0 = int(np.clip(x - side / 2, 0, w - side))
        return (photo[:1, y0:y1, x0 : x0 + side, :3],)


class KirdarClose:
    """A square close-up of the largest face."""

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"face_model": ("FACE_DETECTION_MODEL",), "photo": ("IMAGE",), "size": ("INT", {"default": 768, "min": 256, "max": 1536, "step": 16})}}

    RETURN_TYPES = ("IMAGE",)
    FUNCTION = "cut"
    CATEGORY = "kirdar"

    def cut(self, face_model, photo, size):
        ph = _image_to_uint8(photo[:1])[0]
        h, w = ph.shape[:2]
        faces = _main(_find(face_model, ph))
        if faces:
            lm = max((f["landmarks_xy"] for f in faces), key=lambda p: np.ptp(p[:, 1]))
            (x, y), half = (lm.min(0) + lm.max(0)) / 2, np.ptp(lm[:, 1])
        else:
            x, y, half = w / 2, h / 2, min(w, h) / 2
        half = int(max(half, 32))
        x0, y0 = int(x) - half, int(y - half * 0.1) - half
        pad = [max(0, -y0), max(0, y0 + 2 * half - h)], [max(0, -x0), max(0, x0 + 2 * half - w)], [0, 0]
        x0, y0 = x0 + pad[1][0], y0 + pad[0][0]
        cut = np.pad(ph, pad, mode="edge")[y0 : y0 + 2 * half, x0 : x0 + 2 * half]
        out = np.asarray(Image.fromarray(cut).resize((size, size), Image.Resampling.LANCZOS), np.float32)
        return (torch.from_numpy(out / 255)[None],)


class KirdarFace:
    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "face_model": ("FACE_DETECTION_MODEL",),
                "photo": ("IMAGE",),
                "picture": ("IMAGE",),
                "enlarge": ("FLOAT", {"default": 1.5, "min": 1.0, "max": 2.0, "step": 0.1}),
                "light": ("FLOAT", {"default": 0.9, "min": 0.0, "max": 1.0, "step": 0.05}),
            },
            "optional": {"close": ("IMAGE",)},  # The close-up with the new expression.
        }

    RETURN_TYPES = ("IMAGE",)
    FUNCTION = "place"
    CATEGORY = "kirdar"

    def place(self, face_model, photo, picture, enlarge, light, close=None):
        ph, pic = _image_to_uint8(photo[:1])[0], _image_to_uint8(picture[:1])[0]
        out = np.asarray(Image.fromarray(pic).resize((round(pic.shape[1] * enlarge), round(pic.shape[0] * enlarge)), Image.Resampling.LANCZOS))
        real, drawn = _people(_main(_find(face_model, ph)), _find(face_model, pic))
        if close is not None and len(real) == 1:  # A group keeps the expressions from the photo.
            cl = _image_to_uint8(close[:1])[0]
            found = _main(_find(face_model, cl))
            if len(found) == 1:
                a, b = (f["landmarks_xy"].astype(float)[STIFF] for f in (real[0], found[0]))
                off = _fit(a, b)[2] / np.linalg.norm(b[-1] - b[-2])
                logging.info(f"[kirdar] the new expression moved the eyes and nose by {off:.3f} of the eye distance")
                if off < 0.07:  # More than this and it is no longer quite the same person.
                    ph, real = cl, found
        ring = _ordered_rings(face_model.connection_sets["face_oval"])[0]
        middle = lambda f, a: f["landmarks_xy"].mean(0) / [a.shape[1], a.shape[0]]
        if len(real) == len(drawn):  # A group keeps its order from left to right.
            for faces in (real, drawn):
                faces.sort(key=lambda f: f["landmarks_xy"][:, 0].mean())
            pairs = [(0, i, i) for i in range(len(real))]
        else:
            pairs = sorted((float(np.linalg.norm(middle(r, ph) - middle(d, pic))), i, j) for i, r in enumerate(real) for j, d in enumerate(drawn))
        used_r, used_d = set(), set()
        for _, i, j in pairs:
            if i in used_r or j in used_d:
                continue
            used_r.add(i)
            used_d.add(j)
            out = _place(ph, out, real[i]["landmarks_xy"].astype(float), drawn[j]["landmarks_xy"].astype(float) * enlarge, ring, light)
        return (torch.from_numpy(out.astype(np.float32) / 255)[None],)


class KirdarHead:
    """A large square cut-out of the head, and where it came from. A group has no single head, so its spot is None."""

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"face_model": ("FACE_DETECTION_MODEL",), "photo": ("IMAGE",), "picture": ("IMAGE",), "size": ("INT", {"default": 1024, "min": 512, "max": 1536, "step": 16})}}

    RETURN_TYPES = ("IMAGE", "KIRDAR_SPOT")
    FUNCTION = "cut"
    CATEGORY = "kirdar"

    def cut(self, face_model, photo, picture, size):
        ph, pic = _image_to_uint8(photo[:1])[0], _image_to_uint8(picture[:1])[0]
        h, w = pic.shape[:2]
        real, drawn = _people(_main(_find(face_model, ph)), _find(face_model, pic))
        if len(real) != 1 or len(drawn) != 1:
            logging.info(f"[kirdar] no new head: faces in the photo {len(real)}, in the picture {len(drawn)}")
            return (torch.zeros(1, size, size, 3), None)
        lm = drawn[0]["landmarks_xy"]
        top, height = lm[:, 1].min(), np.ptp(lm[:, 1])
        side = int(min(height * 2.3, w, h))
        x0 = int(np.clip((lm[:, 0].min() + lm[:, 0].max() - side) / 2, 0, w - side))
        y0 = int(np.clip(top + height * 0.42 - side / 2, 0, h - side))
        cut = Image.fromarray(pic[y0 : y0 + side, x0 : x0 + side]).resize((size, size), Image.Resampling.LANCZOS)
        return (torch.from_numpy(np.asarray(cut, np.float32) / 255)[None], (x0, y0, side, real[0]))


class KirdarBlend:
    """Puts the generated head back with a soft edge. If it is no longer the same person, the placed face stays."""

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"face_model": ("FACE_DETECTION_MODEL",), "picture": ("IMAGE",), "spot": ("KIRDAR_SPOT",), "head": ("IMAGE", {"lazy": True})}}

    RETURN_TYPES = ("IMAGE",)
    FUNCTION = "blend"
    CATEGORY = "kirdar"

    def check_lazy_status(self, face_model, picture, spot, head=None):
        return ["head"] if spot is not None and head is None else []  # A group skips the extra work.

    def blend(self, face_model, picture, spot, head=None):
        if spot is None or head is None:
            return (picture,)
        x0, y0, side, real = spot
        new = _image_to_uint8(head[:1])[0]
        found = _main(_find(face_model, new))
        if len(found) != 1:
            logging.info("[kirdar] no face in the new head, so the placed one stays")
            return (picture,)
        a, b = (f["landmarks_xy"].astype(float)[STIFF] for f in (real, found[0]))
        off = _fit(a, b)[2] / np.linalg.norm(b[-1] - b[-2])
        wide = [np.ptp(f["landmarks_xy"][:, 0]) / np.ptp(f["landmarks_xy"][:, 1]) for f in (real, found[0])]
        logging.info(f"[kirdar] the new head is off by {off:.3f} of the eye distance, width of the face {wide[0]:.2f} in the photo and {wide[1]:.2f} now")
        if off > LIMIT:
            return (picture,)
        new = np.asarray(Image.fromarray(new).resize((side, side), Image.Resampling.LANCZOS), np.float32) / 255
        edge = max(2, round(side * 0.09))
        mask = np.zeros((side, side), np.float32)
        mask[edge:-edge, edge:-edge] = 1
        mask = _blur(mask, edge / 2.5)
        out = picture[:1, ..., :3].clone()
        old = out[0, y0 : y0 + side, x0 : x0 + side].cpu().numpy()
        # The new head can be a little lighter or darker than the picture, which shows as a box in a plain sky.
        # The edge of the cut-out is the same in both, so the difference there is taken off everywhere.
        ring = np.ones((side, side, 1), np.float32)
        ring[2 * edge : -2 * edge, 2 * edge : -2 * edge] = 0
        wide = side * 0.14
        shift = _blur((old - new) * ring, wide) / np.maximum(_blur(ring, wide), 1e-3)
        new = np.clip(new + np.clip(shift, -0.15, 0.15), 0, 1)
        out[0, y0 : y0 + side, x0 : x0 + side] = torch.from_numpy(old * (1 - mask) + new * mask)
        return (out,)


NODE_CLASS_MAPPINGS = {"KirdarSize": KirdarSize, "KirdarFrame": KirdarFrame, "KirdarFace": KirdarFace, "KirdarClose": KirdarClose, "KirdarHead": KirdarHead, "KirdarBlend": KirdarBlend}
