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
    'gender': 1.0, 'age': 0.5, 'muscle': 0.68, 'weight': 0.42, 'proportions': 0.7, 'height': 0.5,
    'cupsize': 0.5, 'firmness': 0.5, 'race': {'asian': 0.33, 'caucasian': 0.33, 'african': 0.34},
}
body = HumanService.create_human(mask_helpers=True, detailed_helpers=False, extra_vertex_groups=False,
                                 feet_on_ground=False, scale=0.1, macro_detail_dict=macro)
# Shorter, thicker arms; a thicker neck and broader shoulders: a driver's build, not a catwalk model's.
import os
from bl_ext.user_default.mpfb.services.targetservice import TargetService  # noqa: E402
from bl_ext.user_default.mpfb.services.locationservice import LocationService  # noqa: E402
targets = {
    'arms/measure-upperarm-length-decr': 1.0, 'arms/measure-lowerarm-length-decr': 0.8,
    'arms/measure-upperarm-circ-incr': 0.6,
    'arms/l-lowerarm-scale-horiz-incr': 0.45, 'arms/r-lowerarm-scale-horiz-incr': 0.45,
    'arms/l-lowerarm-scale-depth-incr': 0.4, 'arms/r-lowerarm-scale-depth-incr': 0.4,
    'neck/measure-neck-circ-incr': 0.9, 'neck/neck-scale-horiz-incr': 0.5, 'neck/neck-scale-depth-incr': 0.4,
    'torso/measure-shoulder-dist-incr': 0.5, 'torso/torso-muscle-dorsi-incr': 0.4,
    'torso/torso-muscle-pectoral-decr': 0.6,
    # a straight, boxy torso: race suits hang off the shoulders instead of following the waist
    'torso/measure-waist-circ-incr': 0.9, 'torso/torso-vshape-decr': 0.6, 'stomach/stomach-pregnant-incr': 0.12,
    'torso/measure-hips-circ-incr': 0.2,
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
suit = [v for v in bm.verts if vpart[v.index] == 'suit']
for _ in range(14):
    bmesh.ops.smooth_vert(bm, verts=suit, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
# Chest and groin: smooth much harder so no anatomy shows through the suit.
hip_z = (rig.matrix_world @ rig.data.bones['pelvis'].head_local).z
chest_z = (rig.matrix_world @ rig.data.bones['spine_03'].head_local).z
torso = [v for v in suit if (abs(v.co.z - hip_z) < 0.14 and abs(v.co.x) < 0.16) or (abs(v.co.z - chest_z) < 0.15 and abs(v.co.x) < 0.2)]
for _ in range(90):
    bmesh.ops.smooth_vert(bm, verts=torso, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
# Fill the waist: per height band, widen the trunk to at least a straight line between hip and chest width,
# so the suit hangs from the chest instead of following the waist (no hourglass).
dl = bm.verts.layers.deform.active
def dom(v):
    w = {g: x for g, x in v[dl].items() if g in names}
    return names[max(w, key=w.get)] if w else ''
trunk = [v for v in suit if dom(v) in ('pelvis', 'spine_01', 'spine_02', 'spine_03') and hip_z - 0.02 < v.co.z < chest_z + 0.06]
def band(z, w=0.02):
    vs = [v for v in trunk if abs(v.co.z - z) < w]
    if not vs:
        return None
    cy = sum(v.co.y for v in vs) / len(vs)
    return max(abs(v.co.x) for v in vs), max(abs(v.co.y - cy) for v in vs), cy
hb, cb = band(hip_z + 0.02), band(chest_z)
bands = {v.index: band(v.co.z) for v in trunk}  # measured before anything moves
for v in trunk:
    f = min(1, max(0, (v.co.z - (hip_z + 0.02)) / (chest_z - hip_z - 0.02)))
    b_ = bands[v.index]
    if not b_:
        continue
    want_x = hb[0] + (cb[0] - hb[0]) * f
    want_y = hb[1] + (cb[1] - hb[1]) * f
    sx, sy = max(1, want_x / b_[0]), max(1, want_y / b_[1])
    v.co.x *= sx
    v.co.y = b_[2] + (v.co.y - b_[2]) * sy
for _ in range(10):
    bmesh.ops.smooth_vert(bm, verts=trunk, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.normal_update()
for v in bm.verts:
    grow = {'glove': 0.0025, 'suit': 0.013}.get(vpart[v.index], 0)
    if grow:
        v.co += v.normal * grow
# Boots: a solid shell per foot, made by voxel-remeshing the foot (merges the toes), bound to the foot bone.
boot_src = {}
for side, bone in ((1, 'foot_l'), (-1, 'foot_r')):
    b2 = bm.copy()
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
mesh.update()
for bone, ob in boot_src.items():
    bpy.context.view_layer.objects.active = ob
    for m in [('SOLIDIFY', dict(thickness=0.012, offset=1.0)), ('REMESH', dict(mode='VOXEL', voxel_size=0.007)),
              ('SMOOTH', dict(factor=1.0, iterations=10)), ('DECIMATE', dict(ratio=0.12))]:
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
for ob in list(boot_src.values()) + list(cuff_src.values()):
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_skins=True,
                          export_animations=False, export_morph=False, export_apply=False,
                          export_yup=True, export_texcoords=True, export_normals=True)
print('boot tris', [len(o.data.polygons) for o in boot_src.values()])
print('tris', sum(len(p.vertices) - 2 for p in mesh.polygons), 'verts', len(mesh.vertices),
      'height', max(v.co.z for v in mesh.vertices) - min(v.co.z for v in mesh.vertices))
