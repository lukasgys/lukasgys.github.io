# Studiobeeld van de kart voor onderaan de pagina. Draaien: blender -b -P blender/studio.py
import bpy, math, os
from mathutils import Vector as V
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'uit'); bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, 'modellen.blend')); s = bpy.context.scene
for n in ('atleet', 'bovenarm', 'onderarm'): bpy.data.objects[n].hide_render = True
for n in ('wiel_vl', 'wiel_vr'): bpy.data.objects[n].rotation_euler.z = 0.28
bpy.data.objects['hoofd'].rotation_euler.z = 0.25
s.world.use_nodes = True; bg = s.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.008, 0.014, 0.035, 1); bg.inputs[1].default_value = 0.6
bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.context.object; m = bpy.data.materials.new('asfalt'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (0.012, 0.014, 0.020, 1)
n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 420; n.inputs['Detail'].default_value = 5; p = t.nodes.new('ShaderNodeTexNoise'); p.inputs['Scale'].default_value = 1.1; p.inputs['Detail'].default_value = 5; r = t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = 0.42; r.inputs[2].default_value = 0.6; r.inputs[3].default_value = 0.10; r.inputs[4].default_value = 0.55
c = t.nodes.new('ShaderNodeTexCoord'); k = t.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value = 0.35; k.inputs['Distance'].default_value = 0.004
for x in (n, p): t.links.new(c.outputs['Object'], x.inputs['Vector'])
t.links.new(p.outputs['Fac'], r.inputs[0]); t.links.new(r.outputs[0], b.inputs['Roughness']); t.links.new(n.outputs['Fac'], k.inputs['Height']); t.links.new(k.outputs['Normal'], b.inputs['Normal']); g.data.materials.append(m)
for loc, at, e, sx, sy, col in (((0.3, 0.2, 2.9), (0, 0, 0.3), 95, 2.6, 0.28, (0.85, 0.92, 1)), ((-2.6, 1.8, 1.1), (0, 0, 0.45), 90, 0.35, 1.6, (0.45, 0.6, 1)), ((2.8, 1.4, 0.8), (0, 0, 0.4), 60, 0.3, 1.4, (1, 0.32, 0.22)), ((1.6, -3.0, 1.9), (0, 0, 0.45), 40, 0.8, 0.8, (1, 0.86, 0.66))):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.energy = e; l.size = sx; l.size_y = sy; l.color = col; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (V(at) - V(loc)).to_track_quat('-Z', 'Y').to_euler()
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); s.collection.objects.link(c); s.camera = c; eye, at = V((2.05, -3.0, 0.62)), V((0.0, 0.0, 0.43)); c.location = eye; c.rotation_euler = (at - eye).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 46; c.data.shift_x = -0.21; c.data.shift_y = 0.03; c.data.dof.use_dof = True; c.data.dof.focus_distance = 3.05; c.data.dof.aperture_fstop = 2.8
s.render.engine = 'CYCLES'; s.cycles.samples = 160; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = 1920, 1080; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = 0.5
q = bpy.context.preferences.addons['cycles'].preferences
for y in ('OPTIX', 'CUDA'):
    try: q.compute_device_type = y; q.get_devices(); s.cycles.device = 'GPU'; [setattr(d, 'use', d.type == y) for d in q.devices]; break
    except Exception: pass
s.render.filepath = os.path.join(OUT, 'studio.png'); bpy.ops.render.render(write_still=True)
