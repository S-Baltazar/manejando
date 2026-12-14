import os
import bpy
from mathutils import Vector

bpy.ops.wm.open_mainfile(filepath=os.path.abspath("scripts/tree_raw.blend"))

tree = bpy.data.objects.get("45K")
if tree is None:
    raise RuntimeError("No se encontró el objeto '45K' en tree_raw.blend")

# Eliminar Forest A (plano con partículas de 208MB) y cualquier otro objeto ajeno al árbol
for obj in list(bpy.data.objects):
    if obj != tree:
        bpy.data.objects.remove(obj, do_unlink=True)

bpy.context.view_layer.objects.active = tree
tree.select_set(True)
tree.parent = None
tree.location = (0, 0, 0)
tree.rotation_euler = (0, 0, 0)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Centrar X/Y en 0 y apoyar la base del tronco en Z = 0
bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
tree.location = (0, 0, 0)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
min_z = min((tree.matrix_world @ Vector(b)).z for b in tree.bound_box)
tree.location.z -= min_z
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Decimar suavemente para mantener 60 FPS con múltiples árboles instanciados
tris = sum(len(p.vertices) - 2 for p in tree.data.polygons)
print("ORIGINAL_TREE_TRIS:", tris)
if tris > 9000:
    dec = tree.modifiers.new("DecimateTree", "DECIMATE")
    dec.ratio = 8000.0 / float(tris)
    bpy.ops.object.modifier_apply(modifier=dec.name)
    print("DECIMATED_TREE_TRIS:", sum(len(p.vertices) - 2 for p in tree.data.polygons))

# Reemplazar el node group invernal de hojas por un Principled BSDF verde verano limpio para glTF
for mat in tree.data.materials:
    if not mat or not mat.use_nodes:
        continue
    print("TREE_MAT:", mat.name)
    if "bark" not in mat.name.lower():
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = (0.075, 0.21, 0.05, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.86
        bsdf.inputs["Metallic"].default_value = 0.0
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

# Reducir textura Bark a 512px si es muy grande para carga instantánea
for img in bpy.data.images:
    if img.size[0] > 512 or img.size[1] > 512:
        img.scale(512, 512)

out_dir = os.path.abspath("public/models")
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, "tree.glb")

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
)
print(f"EXPORTED_TREE_GLB: {out_path}")
