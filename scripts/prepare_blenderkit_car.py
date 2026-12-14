import math
import os
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath("scripts/car_raw.glb"))

root = bpy.data.objects.get("Ford Mustang 1968 Cabrio car")
if root is None:
    # Buscar padre raíz si tiene otro nombre
    roots = [o for o in bpy.context.scene.objects if o.parent is None]
    root = roots[0]

# Rotar 180° en Z para que el frente (-Y en este asset) pase a +Y en Blender (= -Z en glTF/Three.js)
# y el lado izquierdo (+X) pase a -X en glTF/Three.js.
root.rotation_mode = "XYZ"
root.rotation_euler = (0.0, 0.0, math.pi)
root.scale = (0.90, 0.90, 0.90)
root.location = (0.0, -0.20, 0.0)

bpy.context.view_layer.update()

# Aplicar transformaciones a todos los objetos sin perder pivotes de ruedas
bpy.ops.object.select_all(action="DESELECT")
for obj in bpy.context.scene.objects:
    obj.select_set(True)
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# Ajustar Z mínimo al suelo (Z = 0)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
min_z = min(min((o.matrix_world @ Vector(b)).z for b in o.bound_box) for o in meshes)
for o in meshes:
    o.location.z -= min_z

# Renombrar ruedas y centrar su origen en la geometría para giro/rotación perfecta en Three.js
wheel_map = {
    "Front_left_wheel": "wheel_fl",
    "Front_right_wheel": "wheel_fr",
    "Back_left_wheel": "wheel_rl",
    "Back_right_wheel": "wheel_rr",
}
for old_name, new_name in wheel_map.items():
    w = bpy.data.objects.get(old_name)
    if w:
        w.name = new_name
        bpy.ops.object.select_all(action="DESELECT")
        w.select_set(True)
        bpy.context.view_layer.objects.active = w
        bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")

# Pintura rojo carmesí PBR (#9E1418) en el material "Procedural Car Paint"
paint_mat = bpy.data.materials.get("Procedural Car Paint")
if paint_mat and paint_mat.use_nodes:
    bsdf = paint_mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.36, 0.015, 0.018, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.38
        bsdf.inputs["Roughness"].default_value = 0.18
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 1.0
            bsdf.inputs["Coat Roughness"].default_value = 0.06

out_dir = os.path.abspath("public/models")
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, "taunus.glb")

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
)
print(f"EXPORTED_BLENDERKIT_CAR: {out_path}")
