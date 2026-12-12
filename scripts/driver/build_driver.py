"""Builds src/assets/models/driver.glb: a generic, invented racing driver body.

Runs inside Blender's Python (the `bpy` module, Blender 4.2) with MPFB2 as a user extension. Keep Blender's
user files in a throwaway folder:

    export BLENDER_USER_RESOURCES=$PWD/blres
    mkdir -p blres/extensions/user_default && ln -s /path/to/mpfb2/src/mpfb blres/extensions/user_default/mpfb
    python build_driver.py out.glb
    npx gltfpack@0.22.0 -i out.glb -o src/assets/models/driver.glb -cc -kn
    npx gltfpack@0.22.0 -i out.glb -o src/assets/models/driver-lite.glb -cc -kn -si 0.35

Body: MakeHuman base mesh and shape targets via MPFB2 (assets CC0). Macro sliders only, set to an average
athletic adult, so the body is nobody in particular. The head is covered by the helmet in the app.
Materials are split by the skeleton's weights: suit, gloves, boots, balaclava. The app tints them.
"""
import sys, bpy, bmesh, addon_utils

out = sys.argv[-1]
addon_utils.enable('bl_ext.user_default.mpfb', default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService  # noqa: E402

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)

macro = {
    'gender': 1.0, 'age': 0.45, 'muscle': 0.55, 'weight': 0.32, 'proportions': 1.0, 'height': 0.52,
    'cupsize': 0.5, 'firmness': 0.5, 'race': {'asian': 0.33, 'caucasian': 0.33, 'african': 0.34},
}
body = HumanService.create_human(mask_helpers=True, detailed_helpers=False, extra_vertex_groups=False,
                                 feet_on_ground=False, scale=0.1, macro_detail_dict=macro)
# A slim, athletic adult (racing drivers are light): about 7.5 heads tall, crotch at half height, shoulders about
# two head widths and clearly wider than the hips (about 1.5), no bottom or crotch shape. The loose suit is shaped
# separately below, on top of this body.
import os
from bl_ext.user_default.mpfb.services.targetservice import TargetService  # noqa: E402
from bl_ext.user_default.mpfb.services.locationservice import LocationService  # noqa: E402
targets = {
    'legs/upperlegs-height-incr': 0.4, 'legs/l-leg-valgus-incr': 0.25, 'legs/r-leg-valgus-incr': 0.25,
    'legs/l-upperleg-fat-decr': 0.4, 'legs/r-upperleg-fat-decr': 0.4,
    'arms/measure-upperarm-length-incr': 0.15, 'arms/measure-lowerarm-length-incr': 0.25,
    'arms/l-upperarm-shoulder-muscle-decr': 0.5, 'arms/r-upperarm-shoulder-muscle-decr': 0.5,
    'hands/l-hand-scale-decr': 0.7, 'hands/r-hand-scale-decr': 0.7,
    'neck/measure-neck-circ-incr': 0.6, 'neck/neck-scale-horiz-incr': 0.3,
    'torso/measure-shoulder-dist-decr': 0.35, 'torso/torso-muscle-pectoral-decr': 0.8,
    'hip/hip-scale-horiz-decr': 0.5, 'torso/measure-hips-circ-decr': 0.6, 'buttocks/buttocks-volume-decr': 1.0,
    'pelvis/bulge-decr': 1.0, 'stomach/stomach-pregnant-decr': 0.3,
    # no nipple or pec points showing through the suit
    'breast/nipple-point-decr': 1.0, 'breast/nipple-size-decr': 1.0, 'breast/breast-point-decr': 1.0,
}
tdir = LocationService.get_mpfb_data('targets')
for name, w in targets.items():
    TargetService.load_target(body, os.path.join(tdir, name + '.target.gz'), weight=w)
rig = HumanService.add_builtin_rig(body, 'game_engine', import_weights=True)

# Bake the shape keys (targets) and drop the helper geometry.
bpy.context.view_layer.objects.active = body
body.select_set(True)
if body.data.shape_keys:
    body.shape_key_add(name='baked', from_mix=True)
    for kb in list(body.data.shape_keys.key_blocks):
        if kb.name != 'baked':
            body.shape_key_remove(kb)
    body.shape_key_remove(body.data.shape_keys.key_blocks['baked'])
for m in list(body.modifiers):
    if m.type == 'MASK':
        bpy.ops.object.modifier_apply(modifier=m.name)

# Split materials by dominant bone weight (and height for the boot tops).
mesh = body.data
bones = {b.name for b in rig.data.bones}
names = {g.index: g.name for g in body.vertex_groups if g.name in bones}  # skip 'body' and helper groups
mats = {}
for name, rgb in [('suit', (0.8, 0.8, 0.8)), ('glove', (0.08, 0.08, 0.09)), ('boot', (0.05, 0.05, 0.06)), ('balaclava', (0.1, 0.1, 0.11))]:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*rgb, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.7
    mesh.materials.append(m)
    mats[name] = len(mesh.materials) - 1

z_ankle = min(v.co.z for v in mesh.vertices) + 0.15  # boot collar height, metres
def part(v):
    best = max((g for g in v.groups if g.group in names), key=lambda g: g.weight, default=None)
    bone = names.get(best.group, '') if best else ''
    if bone.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')):
        return 'glove'
    if bone.startswith(('foot', 'ball')) or v.co.z < z_ankle:
        return 'boot'
    if bone in ('head',):
        return 'balaclava'
    return 'suit'
vpart = [part(v) for v in mesh.vertices]
for p in mesh.polygons:
    votes = {}
    for vi in p.vertices:
        votes[vpart[vi]] = votes.get(vpart[vi], 0) + 1
    p.material_index = mats[max(votes, key=votes.get)]
for p in mesh.polygons:
    p.use_smooth = True

# Kit shapes: soften anatomy under the suit (race suits are not skin-tight), thicken the gloves.
bm = bmesh.new()
bm.from_mesh(mesh)
bm.verts.ensure_lookup_table()
ground = min(v.co.z for v in bm.verts)  # before the feet are swapped for boots
# Clean sleeve ends: cut the mesh with a plane across each wrist so the glove/suit border is one straight loop
# (the weight split leaves a ragged edge there), then re-assign the faces near the wrist by side of the cut.
from mathutils import Vector
for s_ in ('l', 'r'):
    wrist = rig.matrix_world @ rig.data.bones['hand_' + s_].head_local
    elbow = rig.matrix_world @ rig.data.bones['lowerarm_' + s_].head_local
    axis = (wrist - elbow).normalized()
    cut = wrist - axis * 0.012
    near = [f for f in bm.faces if (f.calc_center_median() - wrist).length < 0.1 and f.material_index in (mats['glove'], mats['suit'])]
    geom = list({v for f in near for v in f.verts}) + list({e for f in near for e in f.edges}) + near
    bmesh.ops.bisect_plane(bm, geom=geom, plane_co=cut, plane_no=axis)
    for f in bm.faces:
        c = f.calc_center_median()
        if (c - wrist).length < 0.1 and f.material_index in (mats['glove'], mats['suit']):
            f.material_index = mats['glove'] if (c - cut).dot(axis) > 0 else mats['suit']
bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
order = {mats['suit']: 'suit', mats['glove']: 'glove', mats['boot']: 'boot', mats['balaclava']: 'balaclava'}
vpart = []
for v in bm.verts:
    ps = {order[f.material_index] for f in v.link_faces}
    vpart.append('suit' if 'suit' in ps else (next(iter(ps)) if ps else 'suit'))
bm_feet = bm.copy()  # boots are made from the bare leg, so the trouser hem can cover their tops
suit = [v for v in bm.verts if vpart[v.index] == 'suit']
dl = bm.verts.layers.deform.active
def dom(v):
    w = {g: x for g, x in v[dl].items() if g in names}
    return names[max(w, key=w.get)] if w else ''
J = lambda n: rig.matrix_world @ rig.data.bones[n].head_local
hip_z, chest_z = J('pelvis').z, J('spine_03').z
crotch_z = min(v.co.z for v in bm.verts if abs(v.co.x) < 0.012 and v.co.z > ground + 0.5)
# Hide anatomy first: chest, bottom and groin smoothed flat (not down at the crotch itself, where smoothing
# would round it into an arch between the thighs).
torso = [v for v in suit if (crotch_z + 0.07 < v.co.z < hip_z + 0.14 and abs(v.co.x) < 0.16) or (abs(v.co.z - chest_z) < 0.15 and abs(v.co.x) < 0.2)]
for _ in range(60):
    bmesh.ops.smooth_vert(bm, verts=torso, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
# Chest front: iron it flat. Each front vertex moves toward a smooth plane through the chest so no point or
# ridge survives (the body faces -y).
front = [v for v in suit if abs(v.co.z - chest_z) < 0.13 and abs(v.co.x) < 0.17 and v.co.y < J('spine_03').y - 0.03]
for _ in range(3):
    for _ in range(40):
        bmesh.ops.smooth_vert(bm, verts=front, factor=0.8, use_axis_x=False, use_axis_y=True, use_axis_z=False)

# The suit is cut as a loose garment around the body: each part is pushed out to a simple tube or box, never
# pulled in, so the body's curves vanish inside it.
import math
def tube(verts, top, bottom, r_top, r_bottom, side=0, hem=0.0):
    axis = (bottom - top)
    L = axis.length
    axis.normalize()
    ref = Vector((0, 1, 0)) if abs(axis.y) < 0.9 else Vector((1, 0, 0))
    e1 = axis.cross(ref).normalized(); e2 = axis.cross(e1)
    for v in verts:
        d = v.co - top
        t = max(0.0, min(1.0, d.dot(axis) / L))
        radial = d - axis * d.dot(axis)
        r = radial.length
        if r < 1e-6:
            continue
        R = r_top + (r_bottom - r_top) * t
        if hem and t > 0.86:  # the hem bunches a little where it sits on the boot
            ang = math.atan2(radial.dot(e2), radial.dot(e1))
            R *= 1 + hem * math.sin(ang * 5 + t * 30) * (t - 0.86) / 0.14
        if R > r:
            v.co += radial * (R / r - 1)
        if side and v.co.x * side < 0.006:  # trouser legs meet at the middle, they don't cross
            v.co.x = side * 0.006
groups = {}
for v in suit:
    groups.setdefault(dom(v), []).append(v)
pick = lambda *names_: [v for n in names_ for v in groups.get(n, [])]
for s_, side in (('l', 1), ('r', -1)):
    # trousers: straight from the hip to a hem over the boot top
    leg = [v for v in pick('thigh_' + s_, 'calf_' + s_) if v.co.z < crotch_z + 0.03]
    tube(leg, J('thigh_' + s_), J('foot_' + s_), 0.094, 0.074, side=side, hem=0.05)
    # sleeves: loose from the shoulder to the cuff
    tube(pick('upperarm_' + s_, 'lowerarm_' + s_), J('upperarm_' + s_), J('hand_' + s_), 0.066, 0.05)
# Torso: a box hanging from the chest; per height band it is at least a straight line from chest to hip width.
trunk = [v for v in suit if dom(v) in ('pelvis', 'spine_01', 'spine_02', 'spine_03') and hip_z - 0.04 < v.co.z < chest_z + 0.06]
outline = [v for v in suit if dom(v).startswith(('pelvis', 'spine', 'thigh'))]
def band(z, w=0.02):
    vs = [v for v in outline if abs(v.co.z - z) < w]
    if not vs:
        return None
    cy = sum(v.co.y for v in vs) / len(vs)
    return max(abs(v.co.x) for v in vs), max(abs(v.co.y - cy) for v in vs), cy
hb, cb = band(hip_z + 0.02, 0.04), band(chest_z, 0.04)
bands = {v.index: band(v.co.z) for v in trunk}
for v in (trunk if hb and cb else []):
    f = min(1, max(0, (v.co.z - (hip_z + 0.02)) / (chest_z - hip_z - 0.02)))
    b_ = bands[v.index]
    if not b_:
        continue
    want_x = max(hb[0], cb[0] * 0.9) + (cb[0] - max(hb[0], cb[0] * 0.9)) * f
    want_y = max(hb[1], cb[1] * 0.95) + (cb[1] - max(hb[1], cb[1] * 0.95)) * f
    v.co.x *= max(1, want_x / b_[0])
    v.co.y = b_[2] + (v.co.y - b_[2]) * max(1, want_y / b_[1])
# blend where the parts meet (shoulders, hips, crotch) and add the cloth's own thickness
for _ in range(8):
    bmesh.ops.smooth_vert(bm, verts=suit, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.normal_update()
for v in bm.verts:
    grow = {'glove': 0.002, 'suit': 0.008}.get(vpart[v.index], 0)
    if grow:
        v.co += v.normal * grow
# Boots: a solid shell per foot, made by voxel-remeshing the foot (merges the toes), bound to the foot bone.
boot_src = {}
for side, bone in ((1, 'foot_l'), (-1, 'foot_r')):
    b2 = bm_feet.copy()
    # the foot plus the bottom of the leg, so the boot shell rises above where the suit leg ends
    kill = [f for f in b2.faces if (f.material_index != mats['boot'] and f.calc_center_median().z > z_ankle + 0.06)
            or f.material_index == mats['glove'] or (f.calc_center_median().x * side) <= 0]
    bmesh.ops.delete(b2, geom=kill, context='FACES')
    me = bpy.data.meshes.new('boot_' + bone)
    b2.to_mesh(me); b2.free()
    ob = bpy.data.objects.new('Boot_' + bone, me)
    bpy.context.collection.objects.link(ob)
    boot_src[bone] = ob
# Gauntlet cuffs are modelled in the app (src/three/DriverFigure.tsx) so they stay round and clean.
cuff_src = {}
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == mats['boot']], context='FACES')
bm.to_mesh(mesh)
bm.free()
bm_feet.free()
mesh.update()
# The suit becomes its own mesh, a separate layer over the body (same skeleton and weights); the body keeps
# only what shows outside it (head, hands).
suit_ob = body.copy()
suit_ob.data = mesh.copy()
bpy.context.collection.objects.link(suit_ob)
for ob, keep_suit in ((suit_ob, True), (body, False)):
    b3 = bmesh.new(); b3.from_mesh(ob.data)
    bmesh.ops.delete(b3, geom=[f for f in b3.faces if (f.material_index == mats['suit']) != keep_suit], context='FACES')
    b3.to_mesh(ob.data); b3.free()
suit_ob.name = 'Suit'
for bone, ob in boot_src.items():
    bpy.context.view_layer.objects.active = ob
    for m in [('SOLIDIFY', dict(thickness=0.012, offset=1.0)), ('REMESH', dict(mode='VOXEL', voxel_size=0.007)),
              ('SMOOTH', dict(factor=1.0, iterations=24)), ('DECIMATE', dict(ratio=0.12))]:
        mod = ob.modifiers.new(m[0], m[0])
        for k, v in m[1].items():
            setattr(mod, k, v)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        print('boot step', m[0], len(ob.data.polygons))
    # flat top edge just above where the suit leg ends, so the leg tucks inside the boot
    bb = bmesh.new(); bb.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bb, geom=bb.verts[:] + bb.edges[:] + bb.faces[:], plane_co=(0, 0, z_ankle + 0.045),
                           plane_no=(0, 0, 1), clear_outer=True)
    bb.to_mesh(ob.data); bb.free()
    ob.data.materials.clear(); ob.data.materials.append(bpy.data.materials['boot'])
    for p in ob.data.polygons:
        p.use_smooth = True
    # the shaft follows the shin and the foot follows the foot, so the collar stays round the leg when the ankle bends
    vg = ob.vertex_groups.new(name=bone)
    vc = ob.vertex_groups.new(name=bone.replace('foot', 'calf'))
    for v in ob.data.vertices:
        t = min(1.0, max(0.0, (v.co.z - (z_ankle - 0.05)) / 0.09))
        vg.add([v.index], 1.0 - t, 'REPLACE')
        if t > 0:
            vc.add([v.index], t, 'REPLACE')
    ob.parent = rig
    ob.matrix_parent_inverse = rig.matrix_world.inverted()
    arm = ob.modifiers.new('Armature', 'ARMATURE'); arm.object = rig

# The rig was built around the mesh's origin; stand the whole thing on the floor by moving the rig.
rig.location.z -= ground
bpy.context.view_layer.update()

body.name = 'Driver'
rig.name = 'DriverRig'
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); rig.select_set(True)
for ob in list(boot_src.values()) + list(cuff_src.values()) + [suit_ob]:
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_skins=True,
                          export_animations=False, export_morph=False, export_apply=False,
                          export_yup=True, export_texcoords=True, export_normals=True)
print('boot tris', [len(o.data.polygons) for o in boot_src.values()])
print('tris', sum(len(p.vertices) - 2 for p in mesh.polygons), 'verts', len(mesh.vertices),
      'height', max(v.co.z for v in mesh.vertices) - min(v.co.z for v in mesh.vertices))

# Proportion report (metres): the app adds a helmet, so a 'head' here is the bare head, chin to crown.
allv = [v.co.copy() for v in mesh.vertices] + [v.co.copy() for v in suit_ob.data.vertices]
top = max(c.z for c in allv)
bz = lambda n: (rig.matrix_world @ rig.data.bones[n].head_local) + Vector((0, 0, ground))  # undo the floor shift
H = top - ground
head = top - bz('neck_01').z - 0.02  # crown to chin, roughly
width = lambda z, w=0.025: 2 * max(abs(c.x) for c in allv if abs(c.z - z) < w)
headw = width(top - 0.1)
shoulders = width(bz('upperarm_l').z - 0.03)
hips = width(bz('pelvis').z - 0.06)
print('PROP height %.3f  heads %.2f  crotch/height %.3f  shoulders %.2f heads wide  hips %.2f heads wide' % (
    H, H / head, (crotch_z - ground) / H, shoulders / headw, hips / headw))
