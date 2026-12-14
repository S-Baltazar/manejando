import os
import math
import bpy
from mathutils import Vector

bpy.ops.wm.open_mainfile(filepath=os.path.abspath("scripts/city_street.blend"))

# Eliminar elementos pesados innecesarios (curva de 971k polis, plano de piso, luces y arboles duplicados)
for obj in list(bpy.data.objects):
    n = obj.name.lower()
    if obj.type != "MESH" or "bezier" in n or n == "plane.001" or n.startswith("tree") or n.startswith("leaves"):
        bpy.data.objects.remove(obj, do_unlink=True)

meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
print("KEPT_MESHES:", len(meshes))

# Desemparentar manteniendo transformaciones y aplicar rotacion 90° en Z para alinear la calle con -Z en Three.js
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")

root = bpy.data.objects.new("CityStreetRoot", None)
bpy.context.collection.objects.link(root)
for o in meshes:
    o.parent = root

# En City Street.blend la calle corre en X y los edificios estan en Y = +-10..15.
# Rotar 90° en Z pone los edificios a ambos lados de X = +-13..22 y la calle a lo largo de Y (Three.js Z).
root.rotation_euler = (0.0, 0.0, math.pi / 2.0)
# Empujar ligeramente hacia afuera en X para dejar 100% libre la calzada de Ruta 2
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.data.objects.remove(root, do_unlink=True)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

for o in meshes:
    bb = [o.matrix_world @ Vector(b) for b in o.bound_box]
    ctr_x = sum(v.x for v in bb) / 8.0
    if abs(ctr_x) < 12.0:
        # Separar edificios demasiado cercanos al centro de la calzada
        sign = 1.0 if ctr_x >= 0 else -1.0
        o.location.x += sign * 6.5

bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Decimar mallas densas (> 1500 polis) y reducir texturas a 256px max para exportacion ligera
for o in meshes:
    if len(o.data.polygons) > 1500:
        dec = o.modifiers.new("DecCity", "DECIMATE")
        dec.ratio = max(0.15, 1200.0 / float(len(o.data.polygons)))
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=dec.name)

for img in bpy.data.images:
    if img.size[0] > 256 or img.size[1] > 256:
        img.scale(256, 256)

total_tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
print("FINAL_CITY_TRIS:", total_tris)

out_path = os.path.abspath("public/models/city_street_buildings.glb")
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
print("EXPORTED_CITY_GLB:", out_path)
