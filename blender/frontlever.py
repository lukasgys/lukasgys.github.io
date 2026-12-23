# Rendert de front lever. Draaien: blender -b -P blender/frontlever.py -- <van> <tot> <totaal> [breedte] [samples]
import bpy, math, os, sys
from mathutils import Vector as V, noise
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from atleet import blob, parts, pose_at
a = sys.argv[sys.argv.index('--') + 1:]; start, stop, total = map(int, a[:3]); W = int(a[3]) if len(a) > 3 else 960; S = int(a[4]) if len(a) > 4 else 64
OUT = os.path.join(HERE, 'uit', 'lever'); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene


def lin(h): return tuple(((int(h[i:i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (1, 3, 5)) + (1,)


def mat(name, color, rough, metal=0, sss=0, bump=0, scale=60, spec=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Specular IOR Level'].default_value = spec
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (0.012, 0.004, 0.002); b.inputs['Subsurface Scale'].default_value = 1
    if bump:
        t = n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6; k = n.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; k.inputs['Distance'].default_value = 0.004
        c = n.nodes.new('ShaderNodeTexCoord'); n.links.new(c.outputs['Object'], t.inputs['Vector']); n.links.new(t.outputs['Fac'], k.inputs['Height']); n.links.new(k.outputs['Normal'], b.inputs['Normal'])
    return m


M = dict(skin=mat('huid', '#8f6550', 0.50, sss=0.2, bump=0.35, scale=120, spec=0.4), short=mat('broek', '#101c3c', 0.85, bump=0.5, scale=26), shoe=mat('schoen', '#d5d8de', 0.55, bump=0.1), hair=mat('haar', '#17100c', 0.6, bump=0.8, scale=150), bar=mat('stang', '#8c929c', 0.28, metal=1, bump=0.05, scale=300))
bpy.ops.mesh.primitive_cylinder_add(radius=0.016, depth=2.6, vertices=48, rotation=(0, math.pi / 2, 0)); bar = bpy.context.object; bar.data.materials.append(M['bar']); bpy.ops.object.shade_smooth()
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = lin('#16234a'); w.node_tree.nodes['Background'].inputs[1].default_value = 0.10
for loc, at, e, size, col in (((3.0, 0.8, 1.6), (0, 0, -0.6), 34, 0.9, '#fff1e2'), ((-1.6, 0.9, 1.7), (0, 0, -0.6), 300, 0.45, '#c3d5ff'), ((-1.3, -2.4, 0.6), (0, -0.2, -0.6), 150, 0.5, '#ffb84a'), ((0.35, -0.2, 1.7), (0, -0.2, -0.6), 70, 0.35, '#ffffff'), ((-0.8, 0.3, -2.6), (0, -0.2, -0.6), 40, 0.9, '#e0283c')):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = lin(col)[:3]; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (V(at) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; c.data.lens = 85; c.data.sensor_width = 36
s.render.engine = 'CYCLES'; s.cycles.samples = S; s.cycles.use_denoising = True; s.cycles.max_bounces = 5; s.render.use_persistent_data = True; s.render.film_transparent = True; s.render.resolution_x = W; s.render.resolution_y = int(W * 0.9); s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = 0.35
p = bpy.context.preferences.addons['cycles'].preferences
for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
    try:
        p.compute_device_type = t; p.get_devices()
        if any(d.type == t for d in p.devices):
            for d in p.devices: d.use = d.type == t
            s.cycles.device = 'GPU'; break
    except Exception: pass
for f in range(start, stop):
    v = 3 * f / (total - 1); k = min(1, v / 1.0); k = k * k * (3 - 2 * k); at = V((0, -0.05 - 0.17 * min(1, max(0, v - 1)) - 0.05 * k, -1.06 + 0.66 * k)); eye = at + V((5.6, -1.25, 0.40)) * (1.27 - 0.30 * k); c.location = eye; c.rotation_euler = (at - eye).to_track_quat('-Z', 'Y').to_euler(); P = parts(pose_at(v)); I = P['info']; print('BEELD', f, 'zwaartepunt', round(I['com'].y, 4), 'arm', round(math.degrees(I['arm']), 1))
    objs = [blob('huid', P['skin'], 0.0056, M['skin'], 8), blob('broek', P['short'], 0.008, M['short'], 6), blob('schoen', P['shoe'], 0.006, M['shoe'], 4), blob('haar', P['hair'], 0.006, M['hair'], 3)]
    tex = noise.noise
    for v_, n_ in [(v, v.normal.copy()) for v in objs[1].data.vertices]: q = v_.co; v_.co += n_ * (0.0075 * tex(V((q.x * 17, q.y * 13, q.z * 13))) + 0.0035 * tex(q * 38))
    s.render.filepath = os.path.join(OUT, f'{f:03d}.png'); bpy.ops.render.render(write_still=True)
    for o in objs: d = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(d)
