# Het lichaam van de atleet. Elke houding wordt opnieuw opgebouwd uit spiergroepen.
# Vlak van de beweging: y (vooruit is -Y) en z (omhoog). De stang ligt op de oorsprong.
import bpy, math
import numpy as np
from mathutils import Vector as V, Matrix

ARM, FORE, HAND, TRUNK, THIGH, SHIN = 0.285, 0.255, 0.075, 0.50, 0.43, 0.42


def lerp(a, b, t): return a + (b - a) * t


def _ball(seg=24, rng=15):
    v = [(0, 0, -1)] + [(math.sin(math.pi * r / rng) * math.cos(2 * math.pi * k / seg), math.sin(math.pi * r / rng) * math.sin(2 * math.pi * k / seg), -math.cos(math.pi * r / rng)) for r in range(1, rng) for k in range(seg)] + [(0, 0, 1)]
    q = [(0, 1 + (k + 1) % seg, 1 + k) for k in range(seg)] + [(1 + r * seg + k, 1 + r * seg + (k + 1) % seg, 1 + (r + 1) * seg + (k + 1) % seg, 1 + (r + 1) * seg + k) for r in range(rng - 2) for k in range(seg)]
    e = 1 + (rng - 2) * seg; return np.array(v), q + [(e + k, e + (k + 1) % seg, len(v) - 1) for k in range(seg)]


BALL, BALLF = _ball()


def blob(name, parts, voxel, mat, relax=4):
    """Smelt bollen en kegels samen tot één huid en strijkt die glad."""
    vs, fs, n = [], [], 0
    for p in parts:
        if len(p) == 4:  # kegel met bolle uiteinden: de halve bollen schuiven naar elk uiteinde
            a, ra, b, rb = V(p[0]), p[1], V(p[2]), p[3]; q = np.array((b - a).to_track_quat('Z', 'Y').to_matrix()); low = BALL[:, 2:3] < 0
            v = np.where(low, BALL * ra, BALL * rb) @ q.T + np.where(low, np.array(a), np.array(b))
        else:
            v = (BALL * np.array(p[1])) @ np.array(p[2]).T + np.array(p[0])
        vs.append(v); fs += [tuple(i + n for i in q) for q in BALLF]; n += len(BALL)
    me = bpy.data.meshes.new(name); me.from_pydata(np.concatenate(vs).tolist(), [], fs)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    r = o.modifiers.new('huid', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True
    s = o.modifiers.new('glad', 'SMOOTH'); s.factor = 0.5; s.iterations = relax
    dg = bpy.context.evaluated_depsgraph_get(); new = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = new; bpy.data.meshes.remove(me)
    new.materials.clear(); new.materials.append(mat)
    for p in new.polygons: p.use_smooth = True
    return o


class Bone:
    """Een botstuk: `at(x, voor, langs)` geeft een punt, met langs = 0..1 van a naar b."""
    def __init__(self, a, b, front):
        self.a, self.b = V(a), V(b); self.d = (self.b - self.a); self.len = self.d.length; self.d.normalize()
        f = V(front); self.f = (f - self.d * f.dot(self.d)).normalized(); self.s = self.f.cross(self.d)
        if self.s.x < 0: self.s = -self.s
        self.m = Matrix((self.s, self.f, self.d)).transposed()

    def at(self, x, f, t): return self.a + self.s * x + self.f * f + self.d * (t * self.len)

    def ball(self, x, f, t, size, tilt=0.0):
        """Spierbuik: size = (breed, diep, lang)."""
        return (self.at(x, f, t), size, self.m @ Matrix.Rotation(tilt, 3, 'Y'))


def turn(a): return V((0, -math.sin(a), -math.cos(a)))  # hoek 0 = recht naar beneden, 90 = naar voren


def solve(pose):
    """Zoekt de armhoek waarbij het zwaartepunt precies onder de stang hangt."""
    lean = math.radians(pose['lean'])

    def body(arm):
        sh = V((0, math.sin(arm), -math.cos(arm))) * (ARM + FORE + HAND - 0.035 * pose.get('set', 0)); hip = sh + turn(lean) * TRUNK
        legs, com = [], (sh - turn(lean) * 0.17) * 0.08 + (sh + turn(lean) * 0.27) * 0.50 + sh * 0.5 * 0.10
        for h, k in pose['legs']:
            up = lean + math.radians(h); kn = hip + turn(up) * THIGH; low = up - math.radians(k); an = kn + turn(low) * SHIN
            legs.append((hip, kn, an, up, low)); com += (hip.lerp(kn, 0.43) * 0.10 + kn.lerp(an, 0.6) * 0.06)
        return sh, hip, legs, com
    lo, hi = -0.2, 1.35
    for _ in range(40):
        mid = (lo + hi) / 2
        if body(mid)[3].y < 0: lo = mid
        else: hi = mid
    return (*body((lo + hi) / 2), lean, (lo + hi) / 2)


def parts(pose, arms=True):
    """Alle spiergroepen voor een houding, per materiaal."""
    sh, hip, legs, com, lean, arm = solve(pose); down = turn(lean); front = V((0, -math.cos(lean), math.sin(lean)))
    T = Bone(sh, hip, front); skin, short, shoe, hair, armp = [], [], [], [], []
    up = 1 - min(1, lean / 1.2)  # hoe ver de armen boven het hoofd staan
    for s in (-1, 1):
        skin += [
            (T.at(s * 0.062, 0.008, 0.16), 0.092, T.at(s * 0.058, 0.010, 0.38), 0.092), (T.at(s * 0.058, 0.010, 0.38), 0.092, T.at(s * 0.045, 0.002, 0.72), 0.064), (T.at(s * 0.045, 0.002, 0.72), 0.064, T.at(s * 0.06, -0.008, 0.98), 0.082),
            (T.at(s * 0.142, -0.022, 0.09), 0.050, T.at(s * 0.078, -0.012, 0.62), 0.046),                      # brede rugspier
            T.ball(s * 0.074, 0.076, 0.22, (0.076, 0.038, 0.066), s * 0.35), T.ball(s * 0.115, 0.045, 0.12, (0.05, 0.035, 0.05)),  # borst
            T.ball(s * 0.075, -0.058, 0.18, (0.07, 0.036, 0.085)), T.ball(s * 0.030, -0.052, 0.62, (0.026, 0.026, 0.14)),           # rug
            T.ball(s * 0.028, 0.082, 0.45, (0.026, 0.018, 0.028)), T.ball(s * 0.028, 0.072, 0.58, (0.026, 0.018, 0.028)), T.ball(s * 0.027, 0.062, 0.71, (0.025, 0.017, 0.029)), T.ball(s * 0.026, 0.058, 0.88, (0.027, 0.017, 0.045)),
            T.ball(s * 0.086, 0.030, 0.70, (0.028, 0.040, 0.085), -s * 0.15), T.ball(s * 0.095, 0.034, 0.42, (0.022, 0.032, 0.05), -s * 0.3),
            (T.at(s * 0.03, -0.012, 0.0), 0.054, T.at(s * 0.155, -0.004, 0.04), 0.048),                        # monnikskap naar schouder
        ]
        short += [(T.at(s * 0.045, -0.004, 0.90), 0.083, T.at(s * 0.060, -0.010, 1.0), 0.092), T.ball(s * 0.064, -0.050, 1.02, (0.074, 0.062, 0.080))]
    # Hoofd en nek: de kin gaat naar de borst als het lichaam ligt
    look = lean + math.radians(10 * (1 - up) - 4); ax = -turn(look); base = T.at(0, -0.010, 0.0); neck = base + ax * 0.095; H = Bone(neck + ax * 0.03, neck + ax * 0.16, V((0, -math.cos(look), math.sin(look))))
    skin += [(base, 0.060, neck, 0.052), (neck, 0.052, H.at(0, -0.004, 0.2), 0.053), H.ball(0, -0.006, 0.70, (0.072, 0.092, 0.092)), H.ball(0, 0.030, 0.26, (0.056, 0.060, 0.070)), H.ball(0, 0.066, -0.02, (0.026, 0.022, 0.022)),
             H.ball(0, 0.090, 0.36, (0.011, 0.018, 0.022)), H.ball(0, 0.074, 0.66, (0.050, 0.014, 0.010)), H.ball(0, 0.082, 0.14, (0.022, 0.010, 0.012))]
    skin += [H.ball(s * 0.072, -0.008, 0.42, (0.009, 0.018, 0.028)) for s in (-1, 1)]
    hair += [H.ball(0, -0.022, 0.80, (0.079, 0.092, 0.092)), H.ball(0, -0.045, 0.45, (0.068, 0.058, 0.075))]
    for i in range(34):
        a, r = i * 2.39996, math.sqrt((i + 0.5) / 34); hair.append((H.at(0.066 * r * math.cos(a), -0.016 + 0.080 * r * math.sin(a), 1.44 - 0.42 * r * r + 0.05 * math.sin(i * 5.1)), (0.017 + 0.005 * math.sin(i * 3.3),) * 3, Matrix.Identity(3)))
    # Benen
    for s, (hp, kn, an, a1, a2) in zip((-1, 1), legs):
        o = V((s * 0.088, 0, 0)); tuck = min(1, (a1 - a2) / 1.4); F1 = V((0, -math.cos(a1), math.sin(a1))); F2 = V((0, -math.cos(a2), math.sin(a2)))
        U = Bone(hp + o, kn + o * 0.92, F1); L = Bone(kn + o * 0.92, an + o * 0.88, F2)
        skin += [(U.at(0, 0, 0.0), 0.090, U.at(0, 0.004, 0.45), 0.083), (U.at(0, 0.004, 0.45), 0.083, U.at(0, 0, 0.97), 0.055), U.ball(s * 0.026, 0.030, 0.46, (0.048, 0.046, 0.150), s * 0.05), U.ball(-s * 0.022, 0.030, 0.68, (0.036, 0.034, 0.085)), U.ball(0, 0.040, 0.42, (0.036, 0.040, 0.150)), U.ball(0, -0.036, 0.50, (0.052, 0.042, 0.145)),
                 U.ball(0, 0.016, 1.0, (0.043, 0.043, 0.055)), (L.at(0, 0, 0.02), 0.052, L.at(0, -0.010, 0.33), 0.055), (L.at(0, -0.010, 0.33), 0.055, L.at(0, -0.004, 0.96), 0.032), L.ball(s * 0.019, -0.028, 0.32, (0.036, 0.040, 0.115)), L.ball(-s * 0.018, -0.030, 0.35, (0.035, 0.040, 0.120)), L.ball(0, 0.020, 0.3, (0.026, 0.024, 0.13))]
        short += [(U.at(0, 0, 0.0), 0.095, U.at(0, 0.004, 0.33), 0.093), U.ball(0, 0.006, 0.34, (0.096, 0.094, 0.030)), (T.at(s * 0.06, -0.008, 0.97), 0.092, U.at(0, 0, 0.12), 0.094)]
        toe = a2 + math.radians(lerp(-14, -4, tuck)); K = Bone(an + o * 0.88, an + o * 0.88 + turn(toe + math.radians(32)) * 0.20, F2)
        shoe += [(L.at(0, -0.006, 0.93), 0.039, L.at(0, -0.012, 1.09), 0.040), (L.at(0, -0.012, 1.09), 0.040, K.at(0, 0.0, 0.62), 0.036), (K.at(0, 0.0, 0.62), 0.037, K.at(0, 0.004, 1.0), 0.028), K.ball(0, -0.012, 0.55, (0.041, 0.022, 0.085))]
    if arms:
        for s in (-1, 1):
            hand = V((s * 0.215, 0, 0)); S = V((s * 0.168, sh.y, sh.z)); d = (S - hand).normalized(); back = V((0, math.cos(arm), math.sin(arm)))
            wr = hand + d * HAND; el = wr + d * FORE; E = Bone(S, el, -back); A = Bone(el, wr, -back)
            armp += [(E.at(0, 0, 0.02), 0.052, E.at(0, 0, 0.95), 0.038), E.ball(s * 0.012, 0.004, 0.10, (0.058, 0.060, 0.082)), E.ball(0, 0.020, 0.52, (0.034, 0.032, 0.085)), E.ball(s * 0.004, -0.024, 0.46, (0.037, 0.034, 0.105)), (S, 0.054, T.at(s * 0.115, -0.01, 0.14), 0.056),
                     (A.at(0, 0, -0.03), 0.040, A.at(0, 0, 0.28), 0.043), (A.at(0, 0, 0.28), 0.043, A.at(0, 0, 0.97), 0.026), A.ball(s * 0.016, 0.010, 0.20, (0.026, 0.030, 0.070)), A.ball(-s * 0.014, -0.004, 0.24, (0.026, 0.030, 0.072))]
            armp += grip(hand, d, back, s)
    return dict(skin=skin + armp, short=short, shoe=shoe, hair=hair, info=dict(shoulder=sh, hip=hip, com=com, arm=arm, lean=lean, legs=legs))


def grip(hand, d, back, s):
    """Hand rond de stang (straal 1,6 cm), duim aan de andere kant."""
    out = [(hand + d * 0.082, 0.026, hand + d * 0.040 + back * 0.010, 0.029), (hand + d * 0.045 + back * 0.014 + V((0.024, 0, 0)), 0.017, hand + d * 0.045 + back * 0.014 - V((0.024, 0, 0)), 0.017)]
    for i in range(4):
        x = V(((i - 1.5) * 0.0195, 0, 0)); ring = [hand + x + (back * math.cos(a) - d * math.sin(a)) * 0.0275 for a in (-0.5, 0.35, 1.2, 2.05, 2.9)]
        out += [(a, 0.0108, b, 0.0102) for a, b in zip(ring, ring[1:])]
    t = [hand + V((-s * 0.040, 0, 0)) + v for v in (d * 0.044 + back * 0.004, d * 0.030 - back * 0.018, -back * 0.031 - d * 0.004)]
    return out + [(t[0], 0.0130, t[1], 0.0120), (t[1], 0.0120, t[2] + V((s * 0.012, 0, 0)), 0.0105)]


KEYS = [  # 0 hangen, 1 knieën ingetrokken, 2 één been gestrekt, 3 front lever
    (0.00, dict(lean=0, legs=[(2, 4), (2, 4)], set=0)), (0.30, dict(lean=5, legs=[(48, 78), (48, 78)], set=1)), (0.60, dict(lean=42, legs=[(96, 122), (96, 122)], set=1)), (1.00, dict(lean=88, legs=[(112, 138), (112, 138)], set=1)),
    (1.45, dict(lean=88, legs=[(112, 138), (64, 82)], set=1)), (2.00, dict(lean=88, legs=[(112, 138), (4, 2)], set=1)), (2.50, dict(lean=88, legs=[(66, 84), (3, 1)], set=1)), (3.00, dict(lean=88, legs=[(2, 1), (2, 1)], set=1)),
]


def pose_at(v):
    """Vloeiende houding tussen de sleutels (monotone kromme, dus zonder doorschieten)."""
    X = [k[0] for k in KEYS]; f = lambda k: [k['lean'], *k['legs'][0], *k['legs'][1], k['set']]; Y = [f(k[1]) for k in KEYS]; n = len(X); v = min(max(v, 0), X[-1]); i = max(j for j in range(n - 1) if X[j] <= v)
    out = []
    for c in range(6):
        sl = [(Y[j + 1][c] - Y[j][c]) / (X[j + 1] - X[j]) for j in range(n - 1)]; m = [0] + [0 if sl[j - 1] * sl[j] <= 0 else 2 * sl[j - 1] * sl[j] / (sl[j - 1] + sl[j]) for j in range(1, n - 1)] + [0]
        h = X[i + 1] - X[i]; t = (v - X[i]) / h; out.append((2 * t ** 3 - 3 * t * t + 1) * Y[i][c] + (t ** 3 - 2 * t * t + t) * h * m[i] + (-2 * t ** 3 + 3 * t * t) * Y[i + 1][c] + (t ** 3 - t * t) * h * m[i + 1])
    return dict(lean=out[0], legs=[(out[1], out[2]), (out[3], out[4])], set=out[5])
