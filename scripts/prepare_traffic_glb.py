import os
import math
import bpy
from mathutils import Vector

CARS = [
    ("scripts/traffic_raw_1.glb", "public/models/traffic_car_1.glb", 4.75),  # Audi RS6 Avant
    ("scripts/traffic_raw_2.glb", "public/models/traffic_car_2.glb", 4.25),  # Hyundai Veloster
    ("scripts/traffic_raw_3.glb", "public/models/traffic_car_3.glb", 4.85),  # BMW 5-series
    ("scripts/traffic_raw_4.glb", "public/models/traffic_car_4.glb", 5.35),  # Ford Raptor 2020
    ("scripts/traffic_raw_5.glb", "public/models/traffic_car_5.glb", 4.38),  # Toyota Supra 2021
]

for raw_rel, out_rel, target_len in CARS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(raw_rel))

    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    for o in list(bpy.context.scene.objects):
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)

    # Calcular bounding box global
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for o in meshes:
        for b in o.bound_box:
            w = o.matrix_world @ Vector(b)
            for k in range(3):
                min_v[k] = min(min_v[k], w[k])
                max_v[k] = max(max_v[k], w[k])

    dim = max_v - min_v
    ctr = (min_v + max_v) * 0.5

    # Si el largo está en X en vez de Y, rotar 90° en Z
    rot_z = 0.0
    if dim.x > dim.y * 1.15:
        rot_z = math.pi / 2.0

    cur_len = max(dim.x, dim.y)
    scale_f = target_len / max(cur_len, 0.01)

    parent_empty = bpy.data.objects.new("TrafficRoot", None)
    bpy.context.collection.objects.link(parent_empty)
    for o in meshes:
        o.location -= Vector((ctr.x, ctr.y, min_v.z))
        o.parent = parent_empty

    parent_empty.rotation_euler = (0.0, 0.0, rot_z)
    parent_empty.scale = (scale_f, scale_f, scale_f)

    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.data.objects.remove(parent_empty, do_unlink=True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Reducir texturas a 512px max y optimizar polígonos si excede 24k tris
    for img in bpy.data.images:
        if img.size[0] > 512 or img.size[1] > 512:
            img.scale(512, 512)

    total_tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
    if total_tris > 24000:
        ratio = 20000.0 / float(total_tris)
        for o in meshes:
            if len(o.data.polygons) > 120:
                dec = o.modifiers.new("DecTraffic", "DECIMATE")
                dec.ratio = max(0.18, min(1.0, ratio))
                bpy.context.view_layer.objects.active = o
                bpy.ops.object.modifier_apply(modifier=dec.name)

    final_tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
    out_abs = os.path.abspath(out_rel)
    bpy.ops.export_scene.gltf(
        filepath=out_abs,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED {out_rel}: TRIS={final_tris}")
