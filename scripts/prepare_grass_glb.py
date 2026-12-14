import os
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath("scripts/grass_raw.glb"))

objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
print("GRASS_MESHES:", len(objs))
for o in objs:
    print("  OBJ:", o.name, "POLYS:", len(o.data.polygons), "DIM:", tuple(round(v, 3) for v in o.dimensions))

# Unir en una sola malla para InstancedMesh en Three.js
bpy.ops.object.select_all(action="DESELECT")
for o in objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
if len(objs) > 1:
    bpy.ops.object.join()

grass = bpy.context.view_layer.objects.active
grass.name = "grass_generic_small"

# Eliminar objetos vacios (EMPTY) residuales para exportar un GLB limpio
for o in list(bpy.context.scene.objects):
    if o != grass:
        bpy.data.objects.remove(o, do_unlink=True)

# Eliminar atributos de color de vertice (COLOR_0/COLOR_1) que oscurecen el material en Three.js
while len(grass.data.color_attributes) > 0:
    grass.data.color_attributes.remove(grass.data.color_attributes[0])

bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# Centrar X/Y en 0 y apoyar la base en Z = 0
bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
grass.location = (0, 0, 0)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
min_z = min((grass.matrix_world @ Vector(b)).z for b in grass.bound_box)
grass.location.z -= min_z
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Escalar a altura realista de pasto pampeano (~0.45m de alto)
max_z = max((grass.matrix_world @ Vector(b)).z for b in grass.bound_box)
if max_z > 0.01:
    s = 0.45 / max_z
    grass.scale = (s, s, s)
    bpy.ops.object.transform_apply(scale=True)

tris = sum(len(p.vertices) - 2 for p in grass.data.polygons)
print("GRASS_TRIS:", tris, "FINAL_DIM:", tuple(round(v, 3) for v in grass.dimensions))

# Reducir texturas a 512px max y corregir material PBR para pasto no metalico
for img in bpy.data.images:
    if img.size[0] > 512 or img.size[1] > 512:
        img.scale(512, 512)
    # Aclarar sutilmente si la textura baked es demasiado oscura y generar mascara alfa para fondo negro
    if "_bake_clr" in img.name:
        px = list(img.pixels)
        for i in range(0, len(px), 4):
            r, g, b = px[i], px[i + 1], px[i + 2]
            lum = max(r, g, b)
            # Convertir fondo casi negro en transparente (cutout) y realzar tonos verdes naturales
            if lum < 0.03:
                px[i + 3] = 0.0
            else:
                px[i] = min(1.0, r * 1.45 + 0.05)
                px[i + 1] = min(1.0, g * 1.75 + 0.12)
                px[i + 2] = min(1.0, b * 1.25 + 0.03)
                px[i + 3] = 1.0
        img.pixels = px
        img.update()

for mat in bpy.data.materials:
    if not mat.use_nodes or not mat.node_tree:
        continue
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    tex_clr = next((n for n in nt.nodes if n.type == "TEX_IMAGE" and n.image and "_bake_clr" in n.image.name), None)
    if bsdf:
        # Desconectar Metallic (el pasto nunca es metalico) y Roughness
        for link in list(nt.links):
            if link.to_node == bsdf and link.to_socket.name in ("Metallic", "Roughness", "Base Color", "Alpha"):
                nt.links.remove(link)
        bsdf.inputs["Metallic"].default_value = 0.0
        bsdf.inputs["Roughness"].default_value = 0.88
        if tex_clr:
            nt.links.new(tex_clr.outputs["Color"], bsdf.inputs["Base Color"])
            nt.links.new(tex_clr.outputs["Alpha"], bsdf.inputs["Alpha"])
    if hasattr(mat, "blend_method"):
        mat.blend_method = "CLIP"
    if hasattr(mat, "alpha_threshold"):
        mat.alpha_threshold = 0.35

out_path = os.path.abspath("public/models/grass_tuft.glb")
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
)
print(f"EXPORTED_GRASS_GLB: {out_path}")
