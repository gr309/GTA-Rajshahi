#!/usr/bin/env python3
"""
Photo-Reference Real-World Building Reconstruction Generator
============================================================
Reconstructs Shaheb Bazar Boro Jame Mosque (OSM way/440309809, Zero Point Rajshahi)
directly into its exact OSM footprint bounds (centered at 16.04, 0, 55.06) based on
verified Wikimedia Commons CC BY-SA 4.0 photographs in docs/references/shaheb-bazar-boro-masjid/:
  - boro-masjid-1.jpg, boro-masjid-2.jpg, boro-masjid-3.jpg
  - central-mosque.jpg, zero-point-mosque-top.jpg

Outputs a self-contained glTF 2.0 binary GLB with embedded PNG albedo, normal,
and roughness PBR textures at public/assets/landmarks/boro-masjid.glb.
"""
import io
import json
import math
import os
import struct
import numpy as np
from PIL import Image, ImageDraw

# Exact OSM outer ring vertices of way/440309809 relative to centroid (16.04, 55.06)
# v0 = NW corner (front-left), v1 = NE corner (front-right), v2 = SE corner, v3 = SW corner
CX, CZ = 16.04, 55.06
V_NW = (3.397 - CX, 48.924 - CZ)
V_NE = (20.149 - CX, 42.212 - CZ)
V_SE = (28.687 - CX, 62.725 - CZ)
V_SW = (5.861 - CX, 67.909 - CZ)

# Compute main facade frame aligned cleanly along the front NNW edge (V_NW -> V_NE)
EDGE_DX = V_NE[0] - V_NW[0]
EDGE_DZ = V_NE[1] - V_NW[1]
FRONT_W = math.hypot(EDGE_DX, EDGE_DZ)  # ~18.05 m
UX, UZ = EDGE_DX / FRONT_W, EDGE_DZ / FRONT_W  # Left -> Right along main facade
# Outward normal from CCW polygon edge (V_NW -> V_NE): points toward Zero Point (-X, -Z)
FNX, FNZ = UZ, -UX  # Wait: for CCW in XZ: V_NW=(3.4,48.9)->V_NE=(20.1,42.2), dx=+16.7, dz=-6.7 -> outward normal is (dz, -dx) = (-6.7, -16.7)
# Check dot with interior center (0, 0): (V_NW to 0,0) has negative dot with (-6.7, -16.7) -> YES, (dz, -dx) points outward!
ONX, ONZ = EDGE_DZ / FRONT_W, -EDGE_DX / FRONT_W
INX, INZ = -ONX, -ONZ  # Front -> Back depth direction into building

FRONT_MID = ((V_NW[0] + V_NE[0]) * 0.5, (V_NW[1] + V_NE[1]) * 0.5)
BACK_MID = ((V_SW[0] + V_SE[0]) * 0.5, (V_SW[1] + V_SE[1]) * 0.5)
DEPTH_LEN = (BACK_MID[0] - FRONT_MID[0]) * INX + (BACK_MID[1] - FRONT_MID[1]) * INZ


def to_world(u, y, d_front):
    """Map facade-aligned (u in [-FRONT_W/2..+FRONT_W/2], y in m, d_front in m from front wall inward) to local (x, y, z)."""
    x = FRONT_MID[0] + UX * u + INX * d_front
    z = FRONT_MID[1] + UZ * u + INZ * d_front
    return (x, y, z)


class MeshBuilder:
    def __init__(self, mat_idx):
        self.mat_idx = mat_idx
        self.pos = []
        self.norm = []
        self.uv = []
        self.idx = []

    def add_quad(self, p0, p1, p2, p3, uvs=((0, 0), (1, 0), (1, 1), (0, 1))):
        ax, ay, az = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        bx, by, bz = p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2]
        nx = ay * bz - az * by
        ny = az * bx - ax * bz
        nz = ax * by - ay * bx
        l = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        n = (nx / l, ny / l, nz / l)

        base = len(self.pos)
        for p, uv in zip((p0, p1, p2, p3), uvs):
            self.pos.append(p)
            self.norm.append(n)
            self.uv.append(uv)
        self.idx.extend([base, base + 1, base + 2, base, base + 2, base + 3])

    def add_tri(self, p0, p1, p2, uvs=((0, 0), (1, 0), (0.5, 1))):
        ax, ay, az = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        bx, by, bz = p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]
        nx = ay * bz - az * by
        ny = az * bx - ax * bz
        nz = ax * by - ay * bx
        l = math.sqrt(nx * nx + ny * ny + nz * nz) or 1.0
        n = (nx / l, ny / l, nz / l)

        base = len(self.pos)
        for p, uv in zip((p0, p1, p2), uvs):
            self.pos.append(p)
            self.norm.append(n)
            self.uv.append(uv)
        self.idx.extend([base, base + 1, base + 2])

    def add_box_local(self, u0, u1, y0, y1, d0, d1, uv_scale=0.18):
        """Axis-aligned box in facade-local (u, y, d_front) frame with outward normals."""
        if u1 < u0:
            u0, u1 = u1, u0
        if y1 < y0:
            y0, y1 = y1, y0
        if d1 < d0:
            d0, d1 = d1, d0

        w = max(0.05, (u1 - u0) * uv_scale)
        h = max(0.05, (y1 - y0) * uv_scale)
        dp = max(0.05, (d1 - d0) * uv_scale)

        p000 = to_world(u0, y0, d0)
        p100 = to_world(u1, y0, d0)
        p110 = to_world(u1, y1, d0)
        p010 = to_world(u0, y1, d0)

        p001 = to_world(u0, y0, d1)
        p101 = to_world(u1, y0, d1)
        p111 = to_world(u1, y1, d1)
        p011 = to_world(u0, y1, d1)

        # Notice (UX, UZ) = Left->Right, (INX, INZ) = Front->Back, Y = Up
        # Verify cross: (u1-u0) X (y1-y0) points toward Front (-IN = OUTWARD!)
        self.add_quad(p000, p100, p110, p010, ((0, 0), (w, 0), (w, h), (0, h)))  # Front (facing Zero Point)
        self.add_quad(p101, p001, p011, p111, ((0, 0), (w, 0), (w, h), (0, h)))  # Back
        self.add_quad(p001, p000, p010, p011, ((0, 0), (dp, 0), (dp, h), (0, h)))  # Left
        self.add_quad(p100, p101, p111, p110, ((0, 0), (dp, 0), (dp, h), (0, h)))  # Right
        self.add_quad(p010, p110, p111, p011, ((0, 0), (w, 0), (w, dp), (0, dp)))  # Top
        self.add_quad(p001, p101, p100, p000, ((0, 0), (w, 0), (w, dp), (0, dp)))  # Bottom

    def add_cylinder_local(self, uc, dc, y0, y1, radius, segs=16, angle_start=0.0, angle_end=2 * math.pi, cap_top=True):
        pts_bot = []
        pts_top = []
        for i in range(segs + 1):
            a = angle_start + (angle_end - angle_start) * (i / segs)
            u = uc + math.sin(a) * radius
            d = dc - math.cos(a) * radius  # -cos(a) projects outward (-IN) when a=0
            pts_bot.append(to_world(u, y0, d))
            pts_top.append(to_world(u, y1, d))

        for i in range(segs):
            u0 = i / segs
            u1 = (i + 1) / segs
            # Reverse horizontal winding so outward normal faces radially outward (-IN at a=0)
            self.add_quad(
                pts_bot[i + 1], pts_bot[i], pts_top[i], pts_top[i + 1],
                ((u1, 0), (u0, 0), (u0, 1), (u1, 1))
            )
        if cap_top and abs(angle_end - angle_start - 2 * math.pi) < 0.05:
            ct = to_world(uc, y1, dc)
            for i in range(segs):
                self.add_tri(ct, pts_top[i + 1], pts_top[i])

    def add_dome_local(self, uc, dc, y_base, radius, rings=8, segs=16):
        ring_pts = []
        for r in range(rings + 1):
            phi = (math.pi * 0.5) * (r / rings)
            ry = y_base + math.sin(phi) * radius
            rr = math.cos(phi) * radius
            row = []
            for s in range(segs + 1):
                th = 2 * math.pi * (s / segs)
                u = uc + math.sin(th) * rr
                d = dc - math.cos(th) * rr
                row.append(to_world(u, ry, d))
            ring_pts.append(row)

        for r in range(rings):
            for s in range(segs):
                p0 = ring_pts[r][s]
                p1 = ring_pts[r][s + 1]
                p2 = ring_pts[r + 1][s + 1]
                p3 = ring_pts[r + 1][s]
                if r == rings - 1:
                    self.add_tri(p1, p0, p2)
                else:
                    self.add_quad(p1, p0, p3, p2)


def make_png_bytes(img):
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def generate_textures():
    # 1. Terracotta & weathered stucco texture + normal map (512x512)
    terra_img = Image.new("RGB", (512, 512), (180, 68, 46))
    dr = ImageDraw.Draw(terra_img)
    rng = np.random.default_rng(440309809)
    arr = np.array(terra_img, dtype=np.int16)
    noise = rng.integers(-8, 9, size=(512, 512, 1))
    arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
    terra_img = Image.fromarray(arr)
    dr = ImageDraw.Draw(terra_img)
    for y in range(0, 512, 64):
        dr.line([(0, y), (512, y)], fill=(156, 56, 38), width=2)

    # Matching subtle masonry bump->normal map
    h_arr = 128 + rng.integers(-6, 7, size=(512, 512))
    norm_arr = np.zeros((512, 512, 3), dtype=np.uint8)
    dx = np.gradient(h_arr, axis=1)
    dy = np.gradient(h_arr, axis=0)
    norm_arr[:, :, 0] = np.clip(128 - dx * 3, 0, 255)
    norm_arr[:, :, 1] = np.clip(128 - dy * 3, 0, 255)
    norm_arr[:, :, 2] = 250
    terra_norm = Image.fromarray(norm_arr)

    # 2. Sky-blue reflective arched glass curtain wall with white curtain-wall grid (512x512)
    glass_img = Image.new("RGB", (512, 512), (42, 112, 164))
    g_arr = np.array(glass_img, dtype=np.float32)
    for yy in range(512):
        # Sky-to-horizon subtle gradient baked on glass
        t = yy / 511.0
        g_arr[yy, :, 0] = 62 - t * 28
        g_arr[yy, :, 1] = 148 - t * 44
        g_arr[yy, :, 2] = 198 - t * 38
    glass_img = Image.fromarray(np.clip(g_arr, 0, 255).astype(np.uint8))
    gd = ImageDraw.Draw(glass_img)
    for gx in range(0, 513, 128):
        gd.line([(gx, 0), (gx, 512)], fill=(215, 224, 232), width=6)
    for gy in range(0, 513, 85):
        gd.line([(0, gy), (512, gy)], fill=(205, 216, 226), width=5)

    # 3. Dark Bronze horizontal louver screen texture + normal ribs (512x512)
    louver_img = Image.new("RGB", (512, 512), (45, 35, 29))
    ld = ImageDraw.Draw(louver_img)
    ln_arr = np.zeros((512, 512, 3), dtype=np.uint8)
    ln_arr[:, :, 0] = 128
    ln_arr[:, :, 1] = 128
    ln_arr[:, :, 2] = 255
    for y in range(0, 512, 16):
        ld.rectangle([0, y, 512, y + 7], fill=(68, 54, 46))
        ld.rectangle([0, y + 8, 512, y + 15], fill=(22, 17, 14))
        ln_arr[y : y + 8, :, 1] = 180
        ln_arr[y + 8 : y + 16, :, 1] = 75
    louver_norm = Image.fromarray(ln_arr)

    # 4. Off-white architectural concrete / plaster (512x512)
    white_img = Image.new("RGB", (512, 512), (236, 231, 220))
    w_arr = np.array(white_img, dtype=np.int16) + rng.integers(-6, 7, size=(512, 512, 1))
    white_img = Image.fromarray(np.clip(w_arr, 0, 255).astype(np.uint8))

    return {
        "terra_alb": make_png_bytes(terra_img),
        "terra_norm": make_png_bytes(terra_norm),
        "glass_alb": make_png_bytes(glass_img),
        "louver_alb": make_png_bytes(louver_img),
        "louver_norm": make_png_bytes(louver_norm),
        "white_alb": make_png_bytes(white_img),
    }


def build_glb(out_path):
    tex = generate_textures()

    # Material indices:
    # 0: Terracotta plaster (albedo + normal)
    # 1: Reflective sky-blue curtain glass (albedo, metallic 0.18, roughness 0.16)
    # 2: Dark bronze louvered screen (albedo + normal, metallic 0.3, roughness 0.55)
    # 3: Crisp off-white concrete/domes/minaret (albedo, roughness 0.8)
    # 4: Dark recessed colonnade/opening shade (roughness 0.92)
    builders = [MeshBuilder(i) for i in range(5)]
    terra, glass, louver, white, dark = builders

    hw = FRONT_W * 0.5  # ~9.02 m
    depth = max(16.0, DEPTH_LEN)  # ~19.5 m

    # --- 1. MAIN FOOTPRINT MASSING (conforming directly inside way-440309809 bounds) ---
    # Polygon walls using actual V_NW, V_NE, V_SE, V_SW so plan footprint is exact
    corners_b = [V_NW, V_NE, V_SE, V_SW]
    # Ground & upper massing shell (set 0.45 m behind front pilasters for facade depth)
    # Main body white concrete core spanning ground floor + structural massing (y = 0..17.2 m)
    # Use inset front along main facade so front architectural bays project forward naturally
    for i in range(4):
        ax, az = corners_b[i]
        bx, bz = corners_b[(i + 1) % 4]
        if i == 0:
            # Main NNW facade wall recessed behind projecting terracotta wings & central drum
            p0 = (ax + INX * 0.45, 4.2, az + INZ * 0.45)
            p1 = (bx + INX * 0.45, 4.2, bz + INZ * 0.45)
            p2 = (bx + INX * 0.45, 17.2, bz + INZ * 0.45)
            p3 = (ax + INX * 0.45, 17.2, az + INZ * 0.45)
            white.add_quad(p0, p1, p2, p3, ((0, 0), (3, 0), (3, 3), (0, 3)))
            # Ground-floor dark shaded colonnade backing recess (left bay arcade + right entrance)
            g0 = (ax + INX * 1.4, 0.0, az + INZ * 1.4)
            g1 = (bx + INX * 1.4, 0.0, bz + INZ * 1.4)
            g2 = (bx + INX * 1.4, 4.2, bz + INZ * 1.4)
            g3 = (ax + INX * 1.4, 4.2, az + INZ * 1.4)
            dark.add_quad(g0, g1, g2, g3, ((0, 0), (2, 0), (2, 1), (0, 1)))
        else:
            # Side and rear walls alternating terracotta wings near front & white concrete body
            mat_side = terra if i in (1, 3) else white
            p0 = (ax, 0.0, az)
            p1 = (bx, 0.0, bz)
            p2 = (bx, 17.2, bz)
            p3 = (ax, 17.2, az)
            mat_side.add_quad(p0, p1, p2, p3, ((0, 0), (3, 0), (3, 3), (0, 3)))

    # Roof slab spanning exact OSM polygon
    white.add_quad(
        (V_NW[0], 17.2, V_NW[1]),
        (V_NE[0], 17.2, V_NE[1]),
        (V_SE[0], 17.2, V_SE[1]),
        (V_SW[0], 17.2, V_SW[1]),
        ((0, 0), (3, 0), (3, 3), (0, 3)),
    )

    # --- 2. GROUND FLOOR COLONNADE & CENTRAL WHITE DRUM (from boro-masjid-1.jpg) ---
    # Deep horizontal canopy slab at y = 3.8..4.35m projecting out
    white.add_box_local(-hw, hw, 3.75, 4.35, 0.05, 1.45)
    # Colonnade columns supporting arcade on left and right
    for col_u in (-hw + 0.55, -5.2, 4.2, hw - 0.55):
        white.add_box_local(col_u - 0.35, col_u + 0.35, 0.0, 3.8, 0.1, 0.85)
    # Central projecting semi-cylindrical drum base (u=0, radius=2.1m, ground to 4.1m)
    white.add_cylinder_local(0.0, 0.75, 0.0, 4.15, 2.05, segs=18, angle_start=-math.pi * 0.5, angle_end=math.pi * 0.5)

    # --- 3. MONUMENTAL TERRACOTTA WINGS + ARCHED BLUE CURTAIN GLASS ---
    # Left Wing (u in [-hw .. -3.3]): Terracotta panel with framed blue arch window + upper bronze louver
    terra.add_box_local(-hw, -3.3, 4.35, 17.3, 0.05, 0.55)
    # Right Wing (u in [3.3 .. +hw]): Tall terracotta panel with taller framed blue arch window
    terra.add_box_local(3.3, hw, 4.35, 17.3, 0.05, 0.55)

    # White concrete vertical framing pilasters along wings & edges
    for pu0, pu1 in [(-hw, -hw + 0.65), (-3.85, -3.25), (3.25, 3.85), (hw - 0.65, hw)]:
        white.add_box_local(pu0, pu1, 4.2, 17.6, 0.0, 0.6)

    # Twin Arched Reflective Sky-Blue Curtain Glass Windows + White Concrete Arch Hoods
    # Facing mosque from Zero Point (North -> South): +u is viewer LEFT (East), -u is viewer RIGHT (West)
    # Photo boro-masjid-1.jpg: LEFT (+u) has shorter arch + upper horizontal louver grid; RIGHT (-u) has tall arch
    for uc, w_span, y_bot, y_rect_top in [(6.1, 3.5, 4.6, 11.0), (-6.1, 3.6, 4.6, 13.4)]:
        r_arch = w_span * 0.5
        glass.add_box_local(uc - r_arch, uc + r_arch, y_bot, y_rect_top, -0.02, 0.06)
        # Semicircular arched glass top + projecting white arch trim
        segs = 12
        for s in range(segs):
            a0 = math.pi * (s / segs)
            a1 = math.pi * ((s + 1) / segs)
            # Glass fan
            pc = to_world(uc, y_rect_top, -0.02)
            pa = to_world(uc - math.cos(a0) * r_arch, y_rect_top + math.sin(a0) * r_arch, -0.02)
            pb = to_world(uc - math.cos(a1) * r_arch, y_rect_top + math.sin(a1) * r_arch, -0.02)
            glass.add_tri(pc, pa, pb, ((0.5, 0.5), (0, 1), (1, 1)))
            # White arch rim band
            ra_out = r_arch + 0.28
            q0 = to_world(uc - math.cos(a0) * r_arch, y_rect_top + math.sin(a0) * r_arch, -0.08)
            q1 = to_world(uc - math.cos(a1) * r_arch, y_rect_top + math.sin(a1) * r_arch, -0.08)
            q2 = to_world(uc - math.cos(a1) * ra_out, y_rect_top + math.sin(a1) * ra_out, -0.08)
            q3 = to_world(uc - math.cos(a0) * ra_out, y_rect_top + math.sin(a0) * ra_out, -0.08)
            white.add_quad(q0, q1, q2, q3)

    # Horizontal Bronze Louver Panel above Viewer-Left (+u) Arched Window (boro-masjid-1.jpg top-left)
    louver.add_box_local(3.9, 7.8, 13.5, 17.5, -0.02, 0.45)

    # Center Flank Dark Bronze Vertical Louver Screens (u in [-3.25..-1.4] and [+1.4..+3.25])
    louver.add_box_local(-3.25, -1.35, 4.35, 17.2, 0.02, 0.45)
    louver.add_box_local(1.35, 3.25, 4.35, 17.2, 0.02, 0.45)

    # --- 4. CENTRAL WHITE SEMI-CYLINDRICAL CORE TOWER & VERTICAL SLITS ---
    white.add_cylinder_local(0.0, 0.5, 4.15, 17.5, 1.45, segs=18, angle_start=-math.pi * 0.5, angle_end=math.pi * 0.5)
    # Vertical recessed slit openings along center tower (3 stacked pairs)
    for y0, y1 in [(5.0, 8.2), (9.2, 12.4), (13.4, 16.6)]:
        dark.add_box_local(-0.22, 0.22, y0, y1, -0.98, -0.82)

    # --- 5. ICONIC CONCRETE CAGE MINARET (y = 17.5..26.0 m) ---
    # Four slender corner piers rising cleanly to minaret octagonal collar balconies
    for mu in (-0.85, 0.85):
        for md in (-0.35, 1.15):
            white.add_box_local(mu - 0.16, mu + 0.16, 17.4, 24.4, md - 0.16, md + 0.16)
    # Two stepped concrete collar platforms & intermediate ring brace
    white.add_box_local(-1.1, 1.1, 20.4, 20.7, -0.55, 1.35)
    white.add_box_local(-1.35, 1.35, 22.8, 23.25, -0.75, 1.55)
    white.add_box_local(-1.45, 1.45, 24.1, 24.55, -0.85, 1.65)
    # Concrete minaret top dome + spire finial
    white.add_dome_local(0.0, 0.4, 24.5, 1.28, rings=7, segs=14)
    white.add_box_local(-0.04, 0.04, 25.75, 26.8, 0.36, 0.44)

    # --- 6. FOUR SPHERICAL WHITE ROOFTOP DOMES (from zero-point-mosque-top.jpg) ---
    for duc, ddc in [(-6.1, 3.2), (6.1, 3.2), (-6.1, 14.2), (6.1, 14.2)]:
        white.add_cylinder_local(duc, ddc, 17.2, 18.0, 2.05, segs=16)
        white.add_dome_local(duc, ddc, 18.0, 2.0, rings=7, segs=16)
        white.add_box_local(duc - 0.04, duc + 0.04, 19.95, 20.6, ddc - 0.04, ddc + 0.04)

    # --- 7. PACKAGE SELF-CONTAINED GLTF 2.0 BINARY (.glb) ---
    bin_buf = bytearray()
    buffer_views = []
    accessors = []
    images = []
    textures = []

    def add_bytes(raw_bytes, target=None):
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        off = len(bin_buf)
        bin_buf.extend(raw_bytes)
        bv_idx = len(buffer_views)
        bv = {"buffer": 0, "byteOffset": off, "byteLength": len(raw_bytes)}
        if target:
            bv["target"] = target
        buffer_views.append(bv)
        return bv_idx

    def add_image_tex(png_bytes):
        bv = add_bytes(png_bytes)
        img_idx = len(images)
        images.append({"bufferView": bv, "mimeType": "image/png"})
        tex_idx = len(textures)
        textures.append({"source": img_idx, "sampler": 0})
        return tex_idx

    t_terra = add_image_tex(tex["terra_alb"])
    t_terra_n = add_image_tex(tex["terra_norm"])
    t_glass = add_image_tex(tex["glass_alb"])
    t_louver = add_image_tex(tex["louver_alb"])
    t_louver_n = add_image_tex(tex["louver_norm"])
    t_white = add_image_tex(tex["white_alb"])

    materials = [
        {
            "name": "TerracottaPlaster",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": t_terra}, "metallicFactor": 0.02, "roughnessFactor": 0.86},
            "normalTexture": {"index": t_terra_n, "scale": 0.6},
        },
        {
            "name": "ReflectiveBlueCurtainGlass",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": t_glass}, "metallicFactor": 0.22, "roughnessFactor": 0.16},
        },
        {
            "name": "DarkBronzeLouvers",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": t_louver}, "metallicFactor": 0.35, "roughnessFactor": 0.55},
            "normalTexture": {"index": t_louver_n, "scale": 0.9},
        },
        {
            "name": "WhiteArchitecturalConcrete",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": t_white}, "metallicFactor": 0.03, "roughnessFactor": 0.78},
        },
        {
            "name": "ColonnadeShadowRecess",
            "pbrMetallicRoughness": {"baseColorFactor": [0.10, 0.10, 0.11, 1.0], "metallicFactor": 0.0, "roughnessFactor": 0.95},
        },
    ]

    primitives = []
    for mb in builders:
        if not mb.idx:
            continue
        pos_arr = np.array(mb.pos, dtype=np.float32)
        norm_arr = np.array(mb.norm, dtype=np.float32)
        uv_arr = np.array(mb.uv, dtype=np.float32)
        idx_arr = np.array(mb.idx, dtype=np.uint32)

        bv_p = add_bytes(pos_arr.tobytes(), 34962)
        bv_n = add_bytes(norm_arr.tobytes(), 34962)
        bv_u = add_bytes(uv_arr.tobytes(), 34962)
        bv_i = add_bytes(idx_arr.tobytes(), 34963)

        a_p = len(accessors)
        accessors.append({
            "bufferView": bv_p, "componentType": 5126, "count": len(mb.pos), "type": "VEC3",
            "min": [float(x) for x in np.min(pos_arr, axis=0)],
            "max": [float(x) for x in np.max(pos_arr, axis=0)],
        })
        a_n = len(accessors)
        accessors.append({"bufferView": bv_n, "componentType": 5126, "count": len(mb.norm), "type": "VEC3"})
        a_u = len(accessors)
        accessors.append({"bufferView": bv_u, "componentType": 5126, "count": len(mb.uv), "type": "VEC2"})
        a_i = len(accessors)
        accessors.append({"bufferView": bv_i, "componentType": 5125, "count": len(mb.idx), "type": "SCALAR"})

        primitives.append({
            "attributes": {"POSITION": a_p, "NORMAL": a_n, "TEXCOORD_0": a_u},
            "indices": a_i,
            "material": mb.mat_idx,
        })

    while len(bin_buf) % 4 != 0:
        bin_buf.append(0)

    gltf = {
        "asset": {"version": "2.0", "generator": "Project Padma Boro Masjid Photo Reconstruction"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "ShahebBazarBoroMasjid", "mesh": 0}],
        "meshes": [{"name": "BoroMasjidMesh", "primitives": primitives}],
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}],
        "images": images,
        "textures": textures,
        "materials": materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_buf)}],
    }

    j_bytes = bytearray(json.dumps(gltf, separators=(",", ":")).encode("utf-8"))
    while len(j_bytes) % 4 != 0:
        j_bytes.append(0x20)

    total = 12 + 8 + len(j_bytes) + 8 + len(bin_buf)
    out = bytearray()
    out.extend(struct.pack("<III", 0x46546C67, 2, total))
    out.extend(struct.pack("<II", len(j_bytes), 0x4E4F534A))
    out.extend(j_bytes)
    out.extend(struct.pack("<II", len(bin_buf), 0x004E4942))
    out.extend(bin_buf)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    open(out_path, "wb").write(out)
    print(f"Built {out_path} ({len(out)//1024} KB, {len(primitives)} textured PBR submeshes)")


if __name__ == "__main__":
    build_glb("public/assets/landmarks/boro-masjid.glb")
