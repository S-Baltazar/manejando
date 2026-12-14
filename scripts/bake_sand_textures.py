import os
import bpy

bpy.ops.wm.open_mainfile(filepath=os.path.abspath("scripts/sand_material.blend"))

mats = [m for m in bpy.data.materials if m.use_nodes and m.node_tree]
print("SAND_MATS:", [m.name for m in mats])
sand_mat = next((m for m in mats if "sand" in m.name.lower()), mats[0])
print("USING_MAT:", sand_mat.name)

# Crear plano UV de 4x4m para hornear texturas PBR sin costura
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.mesh.primitive_plane_add(size=4.0, location=(0, 0, 0))
plane = bpy.context.active_object
plane.name = "BakePlane"
plane.data.materials.append(sand_mat)

nt = sand_mat.node_tree
# Asegurar que las coordenadas de textura usen UV o Object sin escala extrema
bpy.context.scene.render.engine = "CYCLES"
bpy.context.scene.cycles.device = "CPU"
bpy.context.scene.cycles.samples = 16
bpy.context.scene.cycles.use_denoising = False

out_dir = os.path.abspath("public/textures")
os.makedirs(out_dir, exist_ok=True)

def bake_pass(bake_type, filename, colorspace="sRGB", pass_filter=None):
    img = bpy.data.images.new(filename, width=512, height=512, alpha=False)
    img.colorspace_settings.name = colorspace
    tex_node = nt.nodes.new("ShaderNodeTexImage")
    tex_node.image = img
    nt.nodes.active = tex_node
    for n in nt.nodes:
        n.select = (n == tex_node)

    plane.select_set(True)
    bpy.context.view_layer.objects.active = plane
    kwargs = {"type": bake_type, "margin": 2}
    if pass_filter:
        kwargs["pass_filter"] = pass_filter
    bpy.ops.object.bake(**kwargs)

    out_path = os.path.join(out_dir, filename)
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    nt.nodes.remove(tex_node)
    print("BAKED:", out_path)

bake_pass("DIFFUSE", "sand_albedo.png", "sRGB", {"COLOR"})
bake_pass("NORMAL", "sand_normal.png", "Non-Color")
bake_pass("ROUGHNESS", "sand_roughness.png", "Non-Color")
