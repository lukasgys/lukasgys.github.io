# Rendert drie bomen, van opzij en van boven. Draaien: blender -b -P blender/bomen.py
import bpy, math, os, random
import numpy as np
from mathutils import Vector as V, Matrix, noise
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'uit')
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene


def mat(name, color, rough, trans=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Transmission Weight'].default_value = trans; return m


bark = mat('schors', (0.055, 0.042, 0.032), 0.9); leaf = [mat(f'blad{i}', c, 0.55) for i, c in enumerate(((0.045, 0.085, 0.028), (0.060, 0.105, 0.034), (0.032, 0.066, 0.024)))]


def tree(seed, H, shape):
    rnd = random.Random(seed); vs, fs, ends = [], [], []

    def limb(a, d, r, L, depth):
        steps = 5; p = a.copy(); ring = None; n = 7
        for i in range(steps + 1):
            q = d.to_track_quat('Z', 'Y'); rr = r * (1 - 0.45 * i / steps); base = len(vs)
            vs.extend(p + q @ V((math.cos(k / n * 6.283) * rr, math.sin(k / n * 6.283) * rr, 0)) for k in range(n))
            if ring is not None: fs.extend((ring + k, ring + (k + 1) % n, base + (k + 1) % n, base + k) for k in range(n))
            ring = base; d = (d + V((rnd.gauss(0, 0.09), rnd.gauss(0, 0.09), 0.05))).normalized(); p = p + d * L / steps
            if depth and i >= 1 and depth < 4:
                for _ in range(2 if depth < 3 else 1):
                    o = d.orthogonal().normalized(); o.rotate(Matrix.Rotation(rnd.random() * 6.283, 3, d)); limb(p, (d * 0.55 + o * 0.8 + V((0, 0, 0.18))).normalized(), rr * 0.55, L * (0.62 if shape != 'smal' else 0.42), depth + 1)
            if depth >= 2: ends.append((p.copy(), 1))
        if depth == 0:
            for k in range(7):
                a2 = k * 2.4; up = 0.75 if shape != 'smal' else 1.7; limb(a + (p - a) * (0.55 + 0.45 * k / 6), V((math.cos(a2), math.sin(a2), up)).normalized(), r * 0.42, H * (0.34 if shape != 'smal' else 0.26), 1)
    limb(V((0, 0, 0)), V((0, 0, 1)), H * 0.028, H * 0.5, 0)
    me = bpy.data.meshes.new('t'); me.from_pydata(vs, [], fs); me.materials.append(bark); o = bpy.data.objects.new('t', me); s.collection.objects.link(o)
    lv, lf, li = [], [], []; pick = ends if len(ends) < 5200 else rnd.sample(ends, 5200)
    for p, _ in pick:
        for _ in range(9):
            c = p + V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 0.8))) * H * 0.026; z = H * 0.0125 * rnd.uniform(0.7, 1.3); u = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(); w = u.orthogonal().normalized(); k = len(lv)
            lv.extend([c - u * z, c + w * z * 0.55, c + u * z, c - w * z * 0.55]); lf.append((k, k + 1, k + 2, k + 3)); li.append(rnd.randrange(3))
    me = bpy.data.meshes.new('l'); me.from_pydata(lv, [], lf); [me.materials.append(m) for m in leaf]; me.polygons.foreach_set('material_index', li); q = bpy.data.objects.new('l', me); s.collection.objects.link(q)
    return [o, q], max(math.hypot(v.x, v.y) for v in lv), max(v.z for v in lv)


w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.35, 0.45, 0.75, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
l = bpy.data.lights.new('zon', 'SUN'); l.energy = 3.2; l.angle = 0.2; l.color = (1, 0.93, 0.82); o = bpy.data.objects.new('zon', l); s.collection.objects.link(o); o.rotation_euler = (0.75, 0.25, 0.4)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.type = 'ORTHO'
s.render.engine = 'CYCLES'; s.cycles.samples = 48; s.cycles.use_denoising = True; s.render.film_transparent = True; s.render.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Standard'
p = bpy.context.preferences.addons['cycles'].preferences
for t in ('OPTIX', 'CUDA'):
    try: p.compute_device_type = t; p.get_devices(); s.cycles.device = 'GPU'; [setattr(d, 'use', d.type == t) for d in p.devices]; break
    except Exception: pass
for i, (seed, H, shape) in enumerate(((3, 10, 'rond'), (11, 12, 'rond'), (23, 15, 'smal'))):
    obs, R, top = tree(seed, H, shape); S = max(R * 2, top) * 1.03; s.render.resolution_x = s.render.resolution_y = 640; c.data.ortho_scale = S
    c.location = (0, -60, S / 2); c.rotation_euler = (math.pi / 2, 0, 0); s.render.filepath = os.path.join(OUT, f'boom{i}.png'); bpy.ops.render.render(write_still=True)
    c.location = (0, 0, 60); c.rotation_euler = (0, 0, 0); s.render.filepath = os.path.join(OUT, f'boom{i}b.png'); bpy.ops.render.render(write_still=True); print('BOOM', i, round(S, 2), round(R, 2))
    for o in obs: bpy.data.objects.remove(o)
