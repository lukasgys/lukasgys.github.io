# Snelle proefbeelden van de modellen.
import bpy, math, os, sys
from mathutils import Vector as V
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, 'uit')
bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, 'modellen.blend'))
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = True
try:
    p = bpy.context.preferences.addons['cycles'].preferences
    for t in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            p.compute_device_type = t; p.get_devices()
            if any(d.type == t for d in p.devices):
                for d in p.devices: d.use = True
                s.cycles.device = 'GPU'; print('GPU', t); break
        except Exception: pass
except Exception as e: print(e)
w = s.world; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.05, 0.07, 0.11, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1
bpy.ops.mesh.primitive_plane_add(size=30); g = bpy.context.object; m = bpy.data.materials.new('g'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.03, 0.032, 0.036, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.5; g.data.materials.append(m)
for loc, e, size, col in (((2.5, -2.5, 3), 260, 1.2, (1, 0.9, 0.75)), ((-3, 1.5, 2.5), 160, 1, (0.6, 0.75, 1)), ((0, 4, 2), 120, 2, (1, 0.6, 0.35))):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (V((0, 0, 0.3)) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
D = bpy.data.objects
for n in ('atleet', 'bovenarm', 'onderarm'): D[n].location = {'atleet': (3, 0, 1.45), 'bovenarm': (3.5, 0, 1), 'onderarm': (3.5, 0, 1.5)}[n]
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera = cam; s.render.resolution_x, s.render.resolution_y = 960, 640; s.view_settings.view_transform = 'AgX'
for i, (a, b, f) in enumerate((((1.7, -2.6, 0.95), (0, -0.05, 0.42), 45), ((-2.5, 1.7, 1.2), (0, 0.1, 0.42), 45), ((2.9, 0.1, 0.6), (0, 0, 0.45), 50), ((0.75, -0.85, 0.95), (0, 0.2, 0.72), 45), ((4.6, -3.0, 1.2), (3.1, 0, 0.85), 45), ((1.8, 2.8, 1.3), (3.1, 0, 0.9), 45))):
    if len(sys.argv) > 1 and sys.argv[-1].isdigit() and str(i) not in sys.argv[-1]: continue
    cam.location = a; cam.rotation_euler = (V(b) - V(a)).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = f; s.render.filepath = os.path.join(OUT, f'proef{i}.png'); bpy.ops.render.render(write_still=True)
