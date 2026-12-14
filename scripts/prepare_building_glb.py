import os
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath("scripts/building_raw.glb"))

objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
print("BUILDING_MESHES:", len(objs))
for o in objs:
    print("  OBJ:", o.name, "LOC:", tuple(round(v, 3) for v in o.location), "DIM:", tuple(round(v, 3) for v in o.dimensions))

# Desemparentar manteniendo transformaciones y unir en una sola malla
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
if len(objs) > 1:
    bpy.ops.object.join()

bldg = bpy.context.view_layer.objects.active
bldg.name = "concrete_building"

# Eliminar objetos vacios residuales
for o in list(bpy.context.scene.objects):
    if o != bldg:
        bpy.data.objects.remove(o, do_unlink=True)

# Eliminar color attributes si oscurecen el material
while len(bldg.data.color_attributes) > 0:
    bldg.data.color_attributes.remove(bldg.data.color_attributes[0])

bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# Centrar X/Y en 0 y apoyar la base en Z = 0
bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
bldg.location = (0, 0, 0)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
min_z = min((bldg.matrix_world @ Vector(b)).z for b in bldg.bound_box)
bldg.location.z -= min_z
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Escalar a altura realista de edificio de 2 pisos (~8.5m de alto)
max_z = max((bldg.matrix_world @ Vector(b)).z for b in bldg.bound_box)
if max_z > 0.01:
    s = 8.5 / max_z
    bldg.scale = (s, s, s)
    bpy.ops.object.transform_apply(scale=True)

tris = sum(len(p.vertices) - 2 for p in bldg.data.polygons)
print("BUILDING_TRIS:", tris, "FINAL_DIM:", tuple(round(v, 3) for v in bldg.dimensions))

# Reducir texturas a 512px max para mantener 60 FPS
for img in bpy.data.images:
    if img.size[0] > 512 or img.size[1] > 512:
        img.scale(512, 512)

out_path = os.path.abspath("public/models/concrete_building.glb")
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
)
print(f"EXPORTED_BUILDING_GLB: {out_path}")
