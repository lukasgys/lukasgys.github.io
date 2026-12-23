# Maakt de kart, de piloot en de atleet. Draaien: blender -b -P blender/modellen.py
# Maten in meter. Vooruit is -Y, omhoog is Z.
import bpy, bmesh, math, os, sys
from mathutils import Vector as V, Matrix, noise

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'uit')
os.makedirs(OUT, exist_ok=True)
sys.path.insert(0, HERE)
import atleet
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def mat(name, color, rough=0.5, metal=0.0, coat=0.0, image=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.06
    if image:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(HERE, image))
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
        m.node_tree.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
        m.surface_render_method = 'BLENDED'
    return m


M = dict(
    red=mat('rood', '#c8102e', 0.32, 0, 0.8), navy=mat('nachtblauw', '#0d1a3a', 0.38, 0.15, 0.35), yellow=mat('geel', '#f7b500', 0.32, 0, 0.8), white=mat('wit', '#e9e7e2', 0.34, 0, 0.8), black=mat('zwart', '#0c0d0f', 0.42),
    matt=mat('mat', '#17181b', 0.75), rubber=mat('rubber', '#131314', 0.82), wall=mat('zijwand', '#1a1a1b', 0.6), steel=mat('staal', '#b9bcc0', 0.28, 1), frame=mat('frame', '#3a3d42', 0.35, 0.9),
    alu=mat('alu', '#c9cbce', 0.42, 1), gold=mat('velg', '#a67c35', 0.33, 1), chrome=mat('chroom', '#d8d6d2', 0.16, 1), hot=mat('uitlaat', '#8d7a68', 0.3, 1),
    tank=mat('tank', '#cfcbb8', 0.4), seat=mat('stoel', '#101113', 0.28, 0, 0.6), suede=mat('suede', '#1b1b1d', 0.95),
    suit=mat('pak', '#0f1c40', 0.8), suitr=mat('pakrood', '#b80f2a', 0.8), suity=mat('pakgeel', '#eeb004', 0.8), suitb=mat('pakzwart', '#141519', 0.82), glove=mat('handschoen', '#17181c', 0.8), boot=mat('schoen', '#d9d6cf', 0.6),
    helmet=mat('helm', '#101f49', 0.2, 0.1, 1), helmetb=mat('helmzwart', '#101114', 0.25, 0, 1), helmetr=mat('helmrood', '#c8102e', 0.22, 0, 1), helmety=mat('helmgeel', '#f7b500', 0.22, 0, 1), visor=mat('vizier', '#0a0c14', 0.06, 0.55, 1),
    skin=mat('huid', '#a56c4d', 0.52), hair=mat('haar', '#1a120e', 0.8), short=mat('broek', '#101216', 0.85), shoe=mat('sportschoen', '#d8d8d8', 0.6),
    decal=mat('stickers', '#ffffff', 0.35, 0, 0.8, 'stickers.png'),
)
done = {}


def add(name, verts, faces, m, smooth=True, sub=0, group='body', bevel=0, solid=0):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    me.materials.append(M[m] if isinstance(m, str) else m)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if solid:
        k = o.modifiers.new('dik', 'SOLIDIFY'); k.thickness = solid; k.offset = 0
    if bevel:
        k = o.modifiers.new('rand', 'BEVEL'); k.width = bevel; k.segments = 3; k.limit_method = 'ANGLE'; k.angle_limit = math.radians(35)
    if sub:
        k = o.modifiers.new('fijn', 'SUBSURF'); k.levels = k.render_levels = sub
    for p in me.polygons:
        p.use_smooth = smooth
    o['group'] = group
    done.setdefault(group, []).append(o)
    return o


def loft(name, rings, m, caps=True, **k):
    n = len(rings[0]); vs = [p for r in rings for p in r]; fs = []
    for a in range(len(rings) - 1):
        for b in range(n):
            fs.append((a * n + b, a * n + (b + 1) % n, (a + 1) * n + (b + 1) % n, (a + 1) * n + b))
    if caps:
        fs += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    return add(name, vs, fs, m, **k)


def sheet(name, rows, m, **k):
    w = len(rows[0]); vs = [p for r in rows for p in r]
    return add(name, vs, [(a * w + b, a * w + b + 1, (a + 1) * w + b + 1, (a + 1) * w + b) for a in range(len(rows) - 1) for b in range(w - 1)], m, **k)


def lathe(name, prof, m, center=(0, 0, 0), seg=48, **k):
    """Draait een profiel (straal, x) rond de X-as."""
    rings = [[V((center[0] + x, center[1] + r * math.cos(t * 2 * math.pi / seg), center[2] + r * math.sin(t * 2 * math.pi / seg))) for t in range(seg)] for r, x in prof]
    return loft(name, rings, m, **k)


def tube(name, pts, r, m, seg=10, steps=8, closed=False, **k):
    """Buis langs een vloeiende lijn; r mag een getal zijn of een straal per punt."""
    P = [V(p) for p in pts]; n = len(P); line, rad = [], []
    R = r if isinstance(r, (list, tuple)) else [r] * n
    span = n if closed else n - 1
    for i in range(span):
        a, b, c, d = (P[(i - 1) % n] if closed or i else P[0], P[i], P[(i + 1) % n], P[(i + 2) % n] if closed or i + 2 < n else P[-1])
        for s in range(steps):
            t = s / steps
            line.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); rad.append(R[i] + (R[(i + 1) % n] - R[i]) * t)
    if not closed:
        line.append(P[-1]); rad.append(R[-1])
    rings, up = [], None; L = len(line)
    for i, p in enumerate(line):
        t = (line[(i + 1) % L] - line[i - 1]) if closed else (line[min(i + 1, L - 1)] - line[max(i - 1, 0)]); t.normalize()
        if up is None:
            up = t.orthogonal().normalized()
        up = (up - t * up.dot(t)).normalized(); side = t.cross(up)
        rings.append([p + (up * math.cos(q * 2 * math.pi / seg) + side * math.sin(q * 2 * math.pi / seg)) * rad[i] for q in range(seg)])
    if closed:
        rings.append(rings[0])
    return loft(name, rings, m, caps=not closed, **k)


def box(name, c, s, m, bevel=0.006, rot=None, **k):
    vs = [V((x * s[0] / 2, y * s[1] / 2, z * s[2] / 2)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    if rot:
        vs = [Matrix.Rotation(rot[1], 3, rot[0]) @ v for v in vs]
    return add(name, [v + V(c) for v in vs], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bevel=bevel, **k)


def cyl(name, a, b, r, m, seg=24, **k):
    a, b = V(a), V(b); d = b - a; q = d.to_track_quat('Z', 'Y'); L = d.length; e = min(r * 0.12, L * 0.2)
    prof = [(r - e, 0), (r, e), (r, L - e), (r - e, L)]
    return loft(name, [[a + q @ V((R * math.cos(t * 2 * math.pi / seg), R * math.sin(t * 2 * math.pi / seg), z)) for t in range(seg)] for R, z in prof], m, **k)


def se(t, a, b, p=0.55):
    """Afgeronde rechthoek: hoek t, halve breedte a, halve hoogte b."""
    c, s = math.cos(t), math.sin(t)
    return math.copysign(abs(c) ** p, c) * a, math.copysign(abs(s) ** p, s) * b


def lerp(a, b, t):
    return a + (b - a) * t


def blob(name, parts, voxel, m, group, relax=4):
    fix = [p if len(p) == 4 else (p[0], p[1], p[2].to_track_quat('Z', 'Y').to_matrix() if len(p) > 2 else Matrix.Identity(3)) for p in parts]
    o = atleet.blob(name, fix, voxel, M[m], relax); o['group'] = group; done.setdefault(group, []).append(o); return o


def paint(o, cuts, pick, mats):
    """Snijdt het oppervlak op de kleurgrens, zodat lak en stof een scherpe rand krijgen."""
    if len(o.data.vertices) > 9000: k = o.modifiers.new('minder', 'DECIMATE'); k.ratio = 0.45
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); bm = bmesh.new(); bm.from_mesh(me)
    for co, no in cuts: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, dist=1e-5)
    bm.to_mesh(me); bm.free(); o.data = me; me.materials.clear()
    for m in mats: me.materials.append(M[m])
    for p in me.polygons: p.material_index = pick(p.center); p.use_smooth = True


# ---------- Onderstel ----------
for s in (-1, 1):
    tube('langsbalk', [(s * 0.17, -0.74, 0.07), (s * 0.19, -0.55, 0.06), (s * 0.30, -0.36, 0.055), (s * 0.33, 0, 0.055), (s * 0.31, 0.32, 0.06), (s * 0.30, 0.64, 0.08)], 0.0155, 'frame')
    tube('zijbeugel', [(s * 0.32, -0.30, 0.065), (s * 0.55, -0.28, 0.075), (s * 0.60, -0.1, 0.075), (s * 0.60, 0.22, 0.075), (s * 0.54, 0.36, 0.075), (s * 0.31, 0.38, 0.065)], 0.011, 'steel')
    tube('fusee', [(s * 0.30, -0.5, 0.075), (s * 0.40, -0.525, 0.12), (s * 0.44, -0.525, 0.13)], [0.016, 0.018, 0.02], 'frame')
    cyl('kingpin', (s * 0.415, -0.525, 0.075), (s * 0.415, -0.525, 0.185), 0.013, 'alu')
    tube('spoorstang', [(s * 0.02, -0.38, 0.13), (s * 0.40, -0.44, 0.12)], 0.007, 'alu', seg=8)
    cyl('lagerhuis', (s * 0.285, 0.525, 0.14), (s * 0.325, 0.525, 0.14), 0.048, 'alu')
    tube('pedaal', [(s * 0.17, -0.60, 0.06), (s * 0.21, -0.63, 0.12), (s * 0.21, -0.645, 0.235), (s * 0.16, -0.645, 0.25)], 0.0075, 'steel', seg=8)
for y, w in ((-0.70, 0.17), (-0.33, 0.29), (0.05, 0.33), (0.36, 0.31), (0.60, 0.30)):
    tube('dwarsbalk', [(-w, y, 0.06), (0, y - 0.01, 0.055), (w, y, 0.06)], 0.014, 'frame')
box('bodemplaat', (0, -0.40, 0.034), (0.5, 0.72, 0.006), 'alu', 0.002)
cyl('achteras', (-0.62, 0.525, 0.14), (0.62, 0.525, 0.14), 0.02, 'steel')
# Remschijf en tandwiel
lathe('remschijf', [(0.045, -0.006), (0.098, -0.006), (0.1, 0), (0.098, 0.006), (0.045, 0.006)], 'steel', (0.17, 0.525, 0.14), group='rear')
box('remklauw', (0.17, 0.43, 0.17), (0.055, 0.06, 0.09), 'red', 0.012)
lathe('tandwiel', [(0.05, -0.003), (0.092, -0.003), (0.098, 0), (0.092, 0.003), (0.05, 0.003)], 'gold', (-0.22, 0.525, 0.14), seg=64, group='rear', smooth=False)


# ---------- Banden en velgen ----------
def wheel(group, r, w, center):
    h = w / 2; rim = 0.066
    t = [(rim, -h * 0.82), (rim + 0.012, -h * 0.9), (lerp(rim, r, 0.5), -h * 1.03), (r - 0.018, -h * 1.0), (r - 0.006, -h * 0.9), (r, -h * 0.7), (r + 0.0015, 0), (r, h * 0.7), (r - 0.006, h * 0.9), (r - 0.018, h * 1.0), (lerp(rim, r, 0.5), h * 1.03), (rim + 0.012, h * 0.9), (rim, h * 0.82)]
    o = lathe('band', t, 'rubber', center, seg=56, group=group, caps=False)
    o.data.materials.append(M['wall'])
    for p in o.data.polygons:
        q = p.center - V(center)
        if math.hypot(q.y, q.z) < r - 0.012:
            p.material_index = 1
    for s in (-1, 1):
        lathe('bandlijn', [(lerp(rim, r, 0.52), s * h * 1.045), (lerp(rim, r, 0.58), s * h * 1.05), (lerp(rim, r, 0.6), s * h * 1.03)], 'red', center, seg=56, group=group, caps=False)
        lathe('velg', [(rim + 0.004, s * h * 0.86), (rim + 0.001, s * h * 0.94), (rim - 0.004, s * h * 0.9), (rim - 0.008, s * h * 0.55), (0.044, s * h * 0.45), (0.036, s * h * 0.5), (0.03, s * h * 0.62), (0.012, s * h * 0.62), (0.011, s * h * 0.8), (0.0, s * h * 0.8)], 'gold', center, seg=40, group=group, caps=False)
        for a in range(3):
            q = a * 2 * math.pi / 3; cx = center[0] + s * h * 0.6; c = V((cx, center[1] + 0.03 * math.cos(q), center[2] + 0.03 * math.sin(q)))
            cyl('bout', c, c + V((s * 0.016, 0, 0)), 0.0065, 'chrome', seg=6, group=group)


for s, side in ((1, 'l'), (-1, 'r')):
    wheel('wiel_v' + side, 0.128, 0.125, (s * 0.535, -0.525, 0.128))
    wheel('wiel_a' + side, 0.139, 0.205, (s * 0.565, 0.525, 0.139))

# ---------- Kuipwerk ----------
N = 28
rings = []
for i in range(25):
    u = i / 24 * 2 - 1; a = abs(u); x = u * 0.575
    y = -0.865 + 0.13 * a ** 2.3; d = lerp(0.105, 0.07, a ** 2); top = 0.205 - 0.03 * a + (0.035 if a < 0.36 else 0.035 * max(0, 1 - (a - 0.36) * 6)); end = 1 - 0.55 * max(0, (a - 0.9) / 0.1) ** 2
    ring = []
    for t in range(N):
        cy, cz = se(t * 2 * math.pi / N, d * end, (top - 0.045) / 2 * end, 0.62); z = (top + 0.045) / 2 + cz; k = (z - 0.045) / (top - 0.045)
        ring.append(V((x, y + cy + (0.07 * k * k - 0.02), z)))
    rings.append(ring)
nose = loft('neus', rings, 'navy', sub=1)
paint(nose, [((0, 0, 0.075), (0, 0, 1))] + [((s * x, 0, 0), (1, 0, 0)) for s in (-1, 1) for x in (0.255, 0.275, 0.40)], lambda c: 1 if c.z < 0.075 else 3 if abs(c.x) < 0.255 else 0 if abs(c.x) < 0.275 else 2 if abs(c.x) < 0.40 else 0, ('navy', 'black', 'red', 'yellow'))
tube('voorbumper', [(-0.36, -0.80, 0.23), (-0.30, -0.86, 0.255), (0, -0.87, 0.265), (0.30, -0.86, 0.255), (0.36, -0.80, 0.23)], 0.009, 'steel')

for s in (-1, 1):
    rings = []
    for i in range(21):
        t = i / 20; y = lerp(-0.37, 0.385, t); e = math.sin(math.pi * min(1, max(0, t * 5.5)) / 2) * math.sin(math.pi * min(1, (1 - t) * 7) / 2); e = 0.45 + 0.55 * e
        out = lerp(0.64, 0.685, min(1, t * 1.6)) - 0.05 * max(0, t - 0.86) / 0.14; inn = lerp(0.50, 0.42, min(1, t * 1.5)); hi = lerp(0.18, 0.255, min(1, t * 1.7)); lo = 0.045
        cx, cz = (out + inn) / 2, (hi + lo) / 2; ring = []
        for q in range(N):
            a, b = se(q * 2 * math.pi / N, (out - inn) / 2 * e, (hi - lo) / 2 * e, 0.6); z = cz + b; k = (z - lo) / (hi - lo)
            ring.append(V((s * (cx + a - 0.035 * k * k + 0.012 * math.sin(k * math.pi) * (1 if a > 0 else 0)), y, z)))
        rings.append(ring)
    pod = loft('zijpod', rings, 'navy', sub=1)
    slope = lambda c: c.y + (c.z - 0.045) * 0.9
    paint(pod, [((0, 0, 0.068), (0, 0, 1))] + [((0, k, 0.045), (0, 1, 0.9)) for k in (0.21, 0.31, 0.335)], lambda c: 1 if c.z < 0.068 else 0 if slope(c) < 0.21 else 2 if slope(c) < 0.31 else 0 if slope(c) < 0.335 else 3, ('navy', 'black', 'red', 'yellow'))
    # Sticker die het kuipwerk volgt
    rows = []
    for i in range(13):
        row = []
        for j in range(5):
            y = lerp(-0.25, 0.15, i / 12); z = lerp(0.085, 0.215, j / 4); row.append(V((s * 0.9, y, z)))
        rows.append(row)
    d = sheet('naam', rows, 'decal'); w = d.modifiers.new('plak', 'SHRINKWRAP'); w.target = pod; w.wrap_method = 'PROJECT'; w.use_project_x = True; w.use_negative_direction = True; w.use_positive_direction = True; w.offset = 0.003
    uv = d.data.uv_layers.new()
    for l in d.data.loops:
        c = d.data.vertices[l.vertex_index].co; u = (c.y + 0.25) / 0.4; uv.data[l.index].uv = ((u if s > 0 else 1 - u), 0.5 + (c.z - 0.085) / 0.13 * 0.5)

rows = []
for i in range(13):
    t = i / 12; z = lerp(0.225, 0.565, t); y = lerp(-0.80, -0.44, t ** 0.92); w = lerp(0.125, 0.155, min(1, t * 1.6)) * (1 - 0.32 * max(0, (t - 0.8) / 0.2) ** 2)
    rows.append([V((w * (j / 6 - 1), y + 0.045 * abs(j / 6 - 1) ** 2.4, z)) for j in range(13)])
nassau = sheet('frontpaneel', rows, 'navy', sub=1, solid=0.006)
rows = [[p + V((0, -0.005, 0.0045)) for p in r[1:-1]] for r in rows[2:-1]]
d = sheet('nummer', rows, 'decal'); uv = d.data.uv_layers.new(); R, C = len(rows), len(rows[0])
for l in d.data.loops:
    a, b = divmod(l.vertex_index, C); uv.data[l.index].uv = (b / (C - 1) * 0.5, a / (R - 1) * 0.5)
rings = []
for i in range(25):
    u = i / 24 * 2 - 1; a = abs(u); x = u * 0.665; e = 1 - 0.4 * max(0, (a - 0.92) / 0.08) ** 2
    mid = 0.155 + (0.035 if a < 0.5 else 0.035 * max(0, 1 - (a - 0.5) * 5)); rings.append([V((x, 0.755 - 0.03 * a ** 3 + A * e, mid + B * e)) for A, B in (se(q * 2 * math.pi / N, 0.045, lerp(0.055, 0.075, min(1, a * 1.6))) for q in range(N))])
rear = loft('achterbumper', rings, 'black', sub=1)

# ---------- Stoel, stuur en tank ----------
prof = [(-0.03, 0.115, 0.13, 0.02), (0.02, 0.085, 0.155, 0.05), (0.12, 0.065, 0.17, 0.10), (0.24, 0.07, 0.175, 0.14), (0.33, 0.12, 0.175, 0.17), (0.385, 0.22, 0.175, 0.17), (0.425, 0.34, 0.18, 0.15), (0.46, 0.46, 0.18, 0.11), (0.49, 0.56, 0.15, 0.06), (0.50, 0.60, 0.12, 0.03)]
rows = []
for i, (y, z, w, cup) in enumerate(prof):
    a, b = prof[max(0, i - 1)], prof[min(len(prof) - 1, i + 1)]; t = V((0, b[0] - a[0], b[1] - a[1])).normalized(); n = V((0, -t.z, t.y))
    rows.append([V((w * math.sin(q / 8 * 1.45), y, z)) + n * cup * abs(q / 8) ** 2.6 for q in range(-8, 9)])
sheet('stoel', rows, 'seat', sub=2, solid=0.01)
C0 = V((0, -0.115, 0.485)); ax = V((0, 0.72, 0.69)).normalized(); U = V((1, 0, 0)); W = ax.cross(U).normalized() * -1
if W.z < 0: W = -W
rim = []
for i in range(20):
    a = i / 20 * 2 * math.pi; r = 0.158 if math.sin(a) > -0.75 else 0.135
    rim.append(C0 + U * math.cos(a) * r + W * math.sin(a) * r * 0.92)
tube('stuur', rim, 0.0135, 'suede', closed=True, steps=4, group='stuur')
for a in (0.05, math.pi - 0.05, -math.pi / 2):
    e = C0 + U * math.cos(a) * 0.145 + W * math.sin(a) * 0.125; tube('spaak', [C0 - ax * 0.015, (C0 + e) / 2 - ax * 0.008, e], [0.014, 0.011, 0.009], 'alu', seg=8, group='stuur')
cyl('naaf', C0 - ax * 0.035, C0 + ax * 0.004, 0.032, 'matt', group='stuur')
o = box('dashboard', (0, 0, 0), (0.115, 0.075, 0.02), 'matt', 0.006, group='stuur')
rot = Matrix((U, W, ax)).transposed(); o.data.transform(Matrix.Translation(C0 + ax * 0.018 + W * 0.02) @ rot.to_4x4())
tube('stuurkolom', [C0 - ax * 0.03, V((0, -0.30, 0.27)), V((0, -0.40, 0.10))], 0.0105, 'steel', steps=4)
box('tank', (0, -0.27, 0.135), (0.20, 0.25, 0.15), 'tank', 0.035)
cyl('dop', (0, -0.27, 0.205), (0, -0.27, 0.228), 0.03, 'red')

# ---------- Motor, uitlaat en radiator (rechts van de piloot) ----------
X = -0.40
box('carter', (X, 0.33, 0.15), (0.15, 0.17, 0.12), 'alu', 0.02); cyl('koppeling', (X + 0.07, 0.35, 0.15), (X + 0.125, 0.35, 0.15), 0.052, 'steel'); cyl('ontsteking', (X - 0.075, 0.33, 0.15), (X - 0.11, 0.33, 0.15), 0.052, 'matt')
for i in range(9):
    box('koelrib', (X, 0.31 - i * 0.003, 0.215 + i * 0.0135), (0.135 - 0.004 * (i % 2), 0.125, 0.0055), 'alu', 0.002)
cyl('cilinder', (X, 0.312, 0.20), (X, 0.285, 0.345), 0.045, 'matt'); cyl('bougie', (X, 0.284, 0.345), (X, 0.278, 0.385), 0.011, 'matt', seg=12)
tube('uitlaat', [(X, 0.25, 0.27), (X - 0.02, 0.15, 0.27), (X - 0.05, 0.12, 0.31), (X - 0.05, 0.28, 0.34), (X - 0.04, 0.45, 0.34), (X - 0.03, 0.62, 0.32), (X - 0.02, 0.70, 0.30)], [0.022, 0.024, 0.03, 0.05, 0.056, 0.04, 0.02], 'hot', seg=20)
cyl('demper', (X - 0.02, 0.69, 0.30), (X - 0.02, 0.83, 0.285), 0.034, 'chrome')
box('luchtfilter', (X + 0.02, 0.50, 0.245), (0.14, 0.15, 0.12), 'matt', 0.03); tube('ketting', [(X + 0.18, 0.35, 0.19), (X + 0.18, 0.45, 0.225), (X + 0.18, 0.53, 0.24)], 0.004, 'steel', seg=6)
box('radiator', (0.36, 0.33, 0.28), (0.05, 0.24, 0.29), 'matt', 0.008, rot=('Z', 0.12)); box('radiatorrand', (0.36, 0.33, 0.43), (0.06, 0.25, 0.02), 'alu', 0.006, rot=('Z', 0.12))
tube('slang', [(0.35, 0.25, 0.41), (0.25, 0.44, 0.44), (0, 0.60, 0.42), (-0.25, 0.48, 0.38), (X, 0.31, 0.34)], 0.0115, 'black', seg=10)


# ---------- Lichamen: bollen en kegels samengesmolten tot één huid ----------
def dent(o, f):
    """Verschuift elk punt langs zijn normaal."""
    ns = [v.normal.copy() for v in o.data.vertices]
    for v, n in zip(o.data.vertices, ns):
        v.co += n * f(v.co)
    o.data.update()


hip, chest = V((0, 0.235, 0.165)), V((0, 0.36, 0.47))
parts = [(V((-0.075, 0.225, 0.165)), 0.105, V((0.075, 0.225, 0.165)), 0.105), (hip, 0.13, V((0, 0.30, 0.33)), 0.128), (V((-0.07, 0.355, 0.46)), 0.115, V((0.07, 0.355, 0.46)), 0.115), (V((0, 0.30, 0.33)), 0.125, chest, 0.125), (V((-0.16, 0.395, 0.585)), 0.065, V((0.16, 0.395, 0.585)), 0.065), (V((0, 0.39, 0.56)), 0.09, V((0, 0.40, 0.665)), 0.062)]
for s in (-1, 1):
    sh, el, ha = V((s * 0.185, 0.385, 0.575)), V((s * 0.305, 0.185, 0.395)), V((s * 0.162, -0.055, 0.488)); kn, an = V((s * 0.175, -0.20, 0.375)), V((s * 0.205, -0.545, 0.165))
    parts += [(sh, 0.072, el, 0.052), (el, 0.053, ha, 0.036), (V((s * 0.085, 0.19, 0.175)), 0.1, kn, 0.069), (kn, 0.069, V((s * 0.19, -0.36, 0.28)), 0.062), (V((s * 0.19, -0.36, 0.28)), 0.062, an, 0.043)]
suit = blob('racepak', parts, 0.0115, 'suit', 'body', 3)
JOINTS = [(V((s * 0.305, 0.185, 0.395)), 0.11) for s in (-1, 1)] + [(V((s * 0.175, -0.2, 0.375)), 0.12) for s in (-1, 1)] + [(V((0, 0.24, 0.24)), 0.17), (V((-0.17, 0.33, 0.52)), 0.12), (V((0.17, 0.33, 0.52)), 0.12), (V((-0.2, -0.5, 0.19)), 0.09), (V((0.2, -0.5, 0.19)), 0.09)]


def crease(p):
    k = 0.22 + sum(math.exp(-((p - c).length / r) ** 2) for c, r in JOINTS)
    q = V((p.x * 9, p.y * 20 + p.z * 7, p.z * 24 - p.y * 6)); n = noise.noise(q) * 0.7 + noise.noise(q * 2.1) * 0.35
    return min(k, 1.2) * (0.0085 * (abs(n) ** 0.7 * (1 if n > 0 else -1)) - 0.001)


dent(suit, crease)
def suitcolor(c):
    a = abs(c.x)
    if c.z > 0.655: return 3
    if a < 0.13 and c.y > 0.05 and 0.258 < c.z - (c.y - 0.2) * 0.3 < 0.285: return 3
    if c.y > 0.16 and a < 0.215 and c.z > 0.44: return 1 if 0.500 < c.z < 0.545 else 2 if 0.545 < c.z < 0.558 else 0
    if c.y > 0.0 and a >= 0.262 and c.z > 0.3: return 1
    if c.y < -0.02 and a > 0.222: return 1
    return 0


paint(suit, [((0, 0, z), (0, 0, 1)) for z in (0.5, 0.545, 0.558, 0.655)] + [((s * x, 0, 0), (1, 0, 0)) for s in (-1, 1) for x in (0.215, 0.222, 0.262)] + [((0, 0.2, z), (0, -0.3, 1)) for z in (0.258, 0.285)], suitcolor, ('suit', 'suitr', 'suity', 'suitb'))
for s in (-1, 1):
    h = V((s * 0.150, -0.105, 0.488)); fp = [(V((s * 0.168, -0.045, 0.487)), 0.04, V((s * 0.160, -0.085, 0.487)), 0.036), (h + V((0, -0.005, -0.005)), (0.034, 0.042, 0.045))]
    for i in range(4):
        z = 0.515 - i * 0.02; fp.append((V((s * 0.176, -0.105 - i * 0.004, z)), 0.0115, V((s * 0.150, -0.143 - i * 0.004, z - 0.004)), 0.0115)); fp.append((V((s * 0.150, -0.143 - i * 0.004, z - 0.004)), 0.0115, V((s * 0.128, -0.118 - i * 0.004, z - 0.003)), 0.0105))
    fp.append((V((s * 0.150, -0.075, 0.515)), 0.013, V((s * 0.122, -0.092, 0.522)), 0.0115)); blob('handschoen', fp, 0.006, 'glove', 'body', 2)
    f = blob('schoen', [(V((s * 0.205, -0.545, 0.165)), 0.05, V((s * 0.208, -0.555, 0.09)), 0.046), (V((s * 0.208, -0.555, 0.088)), 0.042, V((s * 0.205, -0.63, 0.15)), 0.04), (V((s * 0.205, -0.63, 0.15)), 0.041, V((s * 0.203, -0.675, 0.215)), 0.034)], 0.008, 'boot', 'body', 3)
    f.data.materials.append(M['suitb'])
    for p in f.data.polygons:
        if p.center.y * 0.8 + p.center.z * -0.45 < -0.555 - 0.0 or p.center.z > 0.185 and p.center.y > -0.6: p.material_index = 1
tube('kraag', [V((0.105 * math.cos(a), 0.385 + 0.10 * math.sin(a), 0.675 + 0.012 * math.sin(a))) for a in (i / 14 * 2 * math.pi for i in range(14))], 0.032, 'matt', seg=14, steps=3, closed=True)


# Helm
def helm(theta, phi, off=0.0):
    """theta rondom (0 = vooruit), phi omhoog."""
    c, s = math.cos(phi), math.sin(phi); fr = max(0, math.cos(theta)); x = math.sin(theta) * c * 0.124; y = -math.cos(theta) * c * (0.158 if fr > 0 else 0.150); z = s * (0.138 if s > 0 else 0.142)
    if s < 0 and fr > 0: y -= 0.028 * fr ** 2 * min(1, -s * 2.2)
    if s < 0: x *= 1 - 0.13 * min(1, -s * 1.4); y *= 1 - 0.07 * min(1, -s)
    if fr > 0.2 and 0 < s < 0.45: y += 0.006 * fr
    v = V((x, y, z)); return v + v.normalized() * off


HC = V((0, 0.355, 0.835)); T, F = 72, 40; lo = -1.02
rows = [[HC + helm(j / T * 2 * math.pi, lerp(lo, math.pi / 2, i / F)) for j in range(T)] for i in range(F + 1)]
h = loft('helm', rows, 'helmet', group='hoofd', caps=False)


def helmcolor(c):
    c = c - HC; a = abs(c.x)
    if c.y < -0.03 and -0.052 < c.z < 0.056: return 1
    if c.z > 0.03 and a < 0.018: return 3
    if c.z > 0.03 and 0.024 < a < 0.050: return 2
    k = c.z - c.y * 0.35
    return 2 if k < -0.075 else 3 if k < -0.062 else 0


paint(h, [(HC + V((s * x, 0, 0)), (1, 0, 0)) for s in (-1, 1) for x in (0.018, 0.024, 0.050)] + [(HC + V((0, 0, z)), (0, -0.35, 1)) for z in (-0.075, -0.062)] + [(HC + V((0, 0, z)), (0, 0, 1)) for z in (-0.052, 0.03, 0.056)] + [(HC + V((0, -0.03, 0)), (0, 1, 0))], helmcolor, ('helmet', 'helmetb', 'helmetr', 'helmety'))
rows = [[HC + helm(lerp(-1.36, 1.36, j / 30), lerp(-0.31, 0.43, i / 10), 0.0055) for j in range(31)] for i in range(11)]
sheet('vizier', rows, 'visor', group='hoofd', solid=0.003)
rows = [[HC + helm(lerp(-1.42, 1.42, j / 30), lerp(0.40, 0.52, i / 3), 0.0085) for j in range(31)] for i in range(4)]
sheet('zonneband', rows, 'helmetr', group='hoofd', solid=0.002)
for s in (-1, 1):
    c = HC + helm(s * 1.36, 0.06, 0.004); cyl('scharnier', c, c + V((s * 0.009, 0, 0)), 0.02, 'matt', group='hoofd')
tube('helmrand', [HC + helm(i / 24 * 2 * math.pi, lo + 0.01) for i in range(24)], 0.007, 'black', seg=8, steps=2, closed=True, group='hoofd')
rows = [[HC + helm(math.pi + lerp(-0.75, 0.75, j / 12), lerp(0.42, 0.18, i / 4), 0.003 + 0.022 * (i / 4) ** 2) for j in range(13)] for i in range(5)]
sheet('spoiler', rows, 'helmety', group='hoofd', solid=0.004)
for x in (-0.03, 0.03):
    c = HC + helm(x * 8, -0.62, 0.001); box('rooster', c, (0.035, 0.012, 0.018), 'black', 0.004, group='hoofd')

# ---------- Atleet: schouderlijn op nul, lichaam naar beneden, gezicht naar -Y ----------
P = atleet.parts(dict(lean=0, legs=[(2, 4), (2, 4)], set=0), arms=False); drop = -P['info']['shoulder'].z
for name, vx, m, k in (('skin', 0.0095, 'skin', 5), ('short', 0.011, 'short', 4), ('shoe', 0.008, 'shoe', 3), ('hair', 0.009, 'hair', 2)):
    o = atleet.blob(name, P[name], vx, M[m], k); o.data.transform(Matrix.Translation((0, 0, drop))); o['group'] = 'atleet'; done.setdefault('atleet', []).append(o)
E, A = atleet.Bone((0, 0, -atleet.ARM / 2), (0, 0, atleet.ARM / 2), (0, -1, 0)), atleet.Bone((0, 0, -atleet.FORE / 2), (0, 0, atleet.FORE / 2), (0, -1, 0))
up = [(E.at(0, 0, 0), 0.056, E.at(0, 0, 0.98), 0.040), E.ball(0, 0, 0.06, (0.060, 0.060, 0.075)), E.ball(0, 0.020, 0.52, (0.034, 0.032, 0.085)), E.ball(0, -0.024, 0.46, (0.037, 0.034, 0.105))]
fo = [(A.at(0, 0, 0), 0.041, A.at(0, 0, 0.28), 0.043), (A.at(0, 0, 0.28), 0.043, A.at(0, 0, 0.97), 0.026), A.ball(0.014, 0.008, 0.22, (0.027, 0.030, 0.070))] + atleet.grip(V((0, 0, atleet.FORE / 2 + atleet.HAND)), V((0, 0, -1)), V((0, 1, 0)), 1)
for name, p in (('bovenarm', up), ('onderarm', fo)):
    o = atleet.blob(name, p, 0.007, M['skin'], 5); o['group'] = name; done.setdefault(name, []).append(o)

# ---------- Samenvoegen, schaduw in de hoeken bakken en bewaren ----------
dg = bpy.context.evaluated_depsgraph_get()
final = {}
for g, obs in done.items():
    for o in obs:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
        if not me.uv_layers: me.uv_layers.new(name='UVMap'); me.uv_layers[0].data.foreach_set('uv', [0.0] * (len(me.loops) * 2))
        me.uv_layers[0].name = 'UVMap'
        for p in me.polygons: p.use_smooth = True
        if o.name.startswith(('dashboard', 'tandwiel', 'bout')):
            for p in me.polygons: p.use_smooth = False
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = g; o.data.name = g; final[g] = o
    print('DEEL', g, len(o.data.vertices), 'punten', len(o.data.polygons), 'vlakken')

scene.render.engine = 'CYCLES'; scene.cycles.samples = 24; scene.world = bpy.data.worlds.new('w'); scene.world.light_settings.distance = 0.35
ground = None
for g, o in final.items():
    o.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); o.data.color_attributes.active_color_index = 0
kartparts = [g for g in final if g not in ('atleet', 'bovenarm', 'onderarm')]
for names in (kartparts, ['atleet'], ['bovenarm'], ['onderarm']):
    for g, o in final.items(): o.hide_render = g not in names
    for g in names:
        bpy.ops.object.select_all(action='DESELECT'); final[g].select_set(True); bpy.context.view_layer.objects.active = final[g]
        scene.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
for o in final.values(): o.hide_render = False
for g, r in (('atleet', 0.4), ('bovenarm', 0.5), ('onderarm', 0.6)):
    k = final[g].modifiers.new('minder', 'DECIMATE'); k.ratio = r; k.delimit = {'MATERIAL'}
# Draaipunten: wielen om hun as, stuur om zijn naaf, hoofd om de nek
piv = {'stuur': C0, 'hoofd': V((0, 0.385, 0.70)), 'rear': V((0, 0.525, 0.14))}
for s, side in ((1, 'l'), (-1, 'r')):
    piv['wiel_v' + side] = V((s * 0.535, -0.525, 0.128)); piv['wiel_a' + side] = V((s * 0.565, 0.525, 0.139))
for g, c in piv.items():
    final[g].data.transform(Matrix.Translation(-c)); final[g].location = c
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'modellen.blend'))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'modellen.glb'), export_format='GLB', use_selection=True, export_apply=True, export_vertex_color='ACTIVE', export_image_format='WEBP', export_yup=True)
print('KLAAR', os.path.getsize(os.path.join(OUT, 'modellen.glb')))
