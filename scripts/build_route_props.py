import math
import os
import random
import bpy
import bmesh

out_dir = os.path.abspath("public/models")
os.makedirs(out_dir, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, metallic=0.0, roughness=0.6, emission=None, em_str=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_str
    return mat


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def add_bevel(obj, width=0.02):
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = width
    bev.segments = 2


def add_box(name, loc, scale, mat, rot=(0, 0, 0), bevel=0.015):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    set_smooth(obj)
    if bevel > 0:
        add_bevel(obj, bevel)
    return obj


def export_glb(filename):
    path = os.path.join(out_dir, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"EXPORTED: {path}")


# ==============================================================================
# 1. ALTAR DEL GAUCHITO GIL (gauchito_shrine.glb)
# ==============================================================================
def build_gauchito_shrine():
    reset_scene()
    mat_red = make_mat("gauchito_red", (0.55, 0.02, 0.02), roughness=0.65)
    mat_dark_red = make_mat("gauchito_roof", (0.32, 0.012, 0.012), roughness=0.72)
    mat_wood = make_mat("quebracho", (0.14, 0.08, 0.04), roughness=0.92)
    mat_white = make_mat("cross_white", (0.92, 0.92, 0.92), roughness=0.45)
    mat_concrete = make_mat("base_concrete", (0.35, 0.35, 0.34), roughness=0.9)
    mat_candle = make_mat("candle_glow", (1.0, 0.72, 0.25), roughness=0.2, emission=(1.0, 0.65, 0.15), em_str=3.5)
    mat_chrome = make_mat("pole_steel", (0.75, 0.78, 0.82), metallic=0.85, roughness=0.25)

    # Plataforma de hormigón y escalón
    add_box("base_pad", (0, 0, 0.06), (2.4, 2.0, 0.12), mat_concrete, bevel=0.02)

    # Capilla roja con pilares y nicho abierto
    add_box("wall_back", (0, -0.48, 0.82), (1.36, 0.12, 1.40), mat_red)
    add_box("wall_left", (-0.62, 0.02, 0.82), (0.12, 1.05, 1.40), mat_red)
    add_box("wall_right", (0.62, 0.02, 0.82), (0.12, 1.05, 1.40), mat_red)
    add_box("altar_table", (0, -0.22, 0.45), (1.10, 0.45, 0.65), mat_red)

    # Techo a dos aguas con alero
    add_box("roof_left", (-0.42, 0.02, 1.72), (0.98, 1.35, 0.09), mat_dark_red, rot=(0, math.radians(-26), 0))
    add_box("roof_right", (0.42, 0.02, 1.72), (0.98, 1.35, 0.09), mat_dark_red, rot=(0, math.radians(26), 0))

    # Cruz blanca en la cumbre
    add_box("cross_v", (0, 0.05, 2.22), (0.07, 0.07, 0.56), mat_white, bevel=0.008)
    add_box("cross_h", (0, 0.05, 2.32), (0.34, 0.07, 0.07), mat_white, bevel=0.008)

    # Velas encendidas en el altar
    for dx in [-0.22, 0.0, 0.22]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.032, depth=0.14, location=(dx, -0.15, 0.85))
        c = bpy.context.active_object
        c.data.materials.append(mat_candle)

    # Mástiles con banderas rojas onduladas
    for sx in [-1.05, 1.05]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.022, depth=2.8, location=(sx, 0.35, 1.4))
        p = bpy.context.active_object
        p.data.materials.append(mat_chrome)

        # Bandera ondulada con bmesh
        mesh = bpy.data.meshes.new("flag_mesh")
        bm = bmesh.new()
        rows, cols = 4, 8
        verts = []
        for r in range(rows):
            row_v = []
            for c in range(cols):
                fx = sx + (c / (cols - 1)) * 0.72
                fy = 0.35 + math.sin(c * 0.9 + sx) * 0.06
                fz = 2.25 + (r / (rows - 1)) * 0.42
                row_v.append(bm.verts.new((fx, fy, fz)))
            verts.append(row_v)
        for r in range(rows - 1):
            for c in range(cols - 1):
                bm.faces.new((verts[r][c], verts[r][c + 1], verts[r + 1][c + 1], verts[r + 1][c]))
        bm.to_mesh(mesh)
        bm.free()
        fobj = bpy.data.objects.new(f"flag_{sx}", mesh)
        bpy.context.scene.collection.objects.link(fobj)
        fobj.data.materials.append(mat_red)
        set_smooth(fobj)

    # Cerco bajo de madera de quebracho
    for px in [-1.0, 1.0]:
        add_box(f"fence_p_{px}", (px, 0.85, 0.32), (0.08, 0.08, 0.55), mat_wood, bevel=0.008)

    export_glb("gauchito_shrine.glb")


# ==============================================================================
# 2. PARADOR / ESTACIÓN DE SERVICIO RUTERA (parador.glb)
# ==============================================================================
def build_parador():
    reset_scene()
    mat_concrete = make_mat("parador_concrete", (0.28, 0.29, 0.31), roughness=0.9)
    mat_blue = make_mat("parador_blue", (0.04, 0.16, 0.58), metallic=0.25, roughness=0.35)
    mat_white = make_mat("parador_white", (0.88, 0.90, 0.92), roughness=0.4)
    mat_glow = make_mat("parador_neon", (0.95, 0.97, 1.0), roughness=0.2, emission=(0.95, 0.97, 1.0), em_str=2.2)
    mat_pump_red = make_mat("pump_red", (0.65, 0.04, 0.04), metallic=0.3, roughness=0.35)
    mat_glass = make_mat("parador_glass", (0.08, 0.14, 0.20), metallic=0.2, roughness=0.06, alpha=0.55)
    mat_wall = make_mat("parador_wall", (0.68, 0.66, 0.62), roughness=0.82)

    # Playón de hormigón
    add_box("apron", (0, 0, 0.03), (18.0, 26.0, 0.06), mat_concrete, bevel=0.02)

    # Marquesina de surtidores
    add_box("canopy_main", (1.2, 0, 4.45), (11.5, 14.5, 0.55), mat_blue, bevel=0.05)
    add_box("canopy_trim", (1.2, 0, 4.80), (11.7, 14.7, 0.18), mat_glow, bevel=0.02)

    # Columnas metálicas + islas de surtidores
    for sy in [-3.8, 3.8]:
        add_box(f"col_L_{sy}", (-2.8, sy, 2.2), (0.45, 0.45, 4.4), mat_white, bevel=0.03)
        add_box(f"col_R_{sy}", (4.8, sy, 2.2), (0.45, 0.45, 4.4), mat_white, bevel=0.03)
        add_box(f"island_{sy}", (1.2, sy, 0.14), (1.4, 3.6, 0.22), mat_concrete, bevel=0.03)
        # Surtidores dobles
        for dy in [-0.9, 0.9]:
            add_box(f"pump_{sy}_{dy}", (1.2, sy + dy, 0.95), (0.65, 0.52, 1.45), mat_pump_red, bevel=0.04)
            add_box(f"pump_screen_{sy}_{dy}", (1.2, sy + dy, 1.25), (0.68, 0.36, 0.34), mat_glow, bevel=0.01)

    # Edificio del parador / minimercado con ventanal vidriado y alero
    add_box("shop_body", (-6.2, 0, 1.9), (4.8, 12.5, 3.8), mat_wall, bevel=0.04)
    add_box("shop_fascia", (-6.0, 0, 3.95), (5.2, 12.9, 0.45), mat_blue, bevel=0.03)
    add_box("shop_window", (-3.78, 0, 1.65), (0.08, 8.8, 2.1), mat_glass, bevel=0.01)

    export_glb("parador.glb")


# ==============================================================================
# 3. CORDILLERA / HORIZONTE MONTAÑOSO ESCULPIDO (mountains.glb)
# ==============================================================================
def build_mountains():
    reset_scene()
    mat_rock = make_mat("mountain_rock", (0.16, 0.19, 0.24), roughness=0.96)
    mesh = bpy.data.meshes.new("mountain_ridge")
    bm = bmesh.new()

    rng = random.Random(42)
    nx, ny = 48, 14
    width, depth = 520.0, 110.0
    grid = []
    for iy in range(ny):
        row = []
        ty = iy / (ny - 1)
        ridge_env = math.sin(ty * math.pi)
        for ix in range(nx):
            tx = ix / (nx - 1)
            x = (tx - 0.5) * width
            y = (ty - 0.5) * depth
            # Múltiples armónicos para silueta andina/serrana natural
            h = (
                math.sin(tx * math.pi * 3.0) * 28.0
                + math.cos(tx * math.pi * 7.2 + 1.1) * 16.0
                + math.sin(tx * math.pi * 15.0 + 0.4) * 7.5
                + rng.uniform(-2.5, 3.5)
            )
            z = max(0.0, (24.0 + h) * ridge_env)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)

    for iy in range(ny - 1):
        for ix in range(nx - 1):
            bm.faces.new((grid[iy][ix], grid[iy][ix + 1], grid[iy + 1][ix + 1], grid[iy + 1][ix]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("mountain_ridge_obj", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat_rock)
    set_smooth(obj)
    export_glb("mountains.glb")


# ==============================================================================
# 4. MATA DE PASTIZAL PAMPEANO (grass_tuft.glb)
# ==============================================================================
def build_grass_tuft():
    reset_scene()
    mat_grass = make_mat("pampa_grass", (0.14, 0.20, 0.07), roughness=0.92)
    mesh = bpy.data.meshes.new("grass_tuft_mesh")
    bm = bmesh.new()

    rng = random.Random(1983)
    for i in range(11):
        ang = (i / 11.0) * math.pi * 2.0 + rng.uniform(-0.2, 0.2)
        tilt = rng.uniform(0.18, 0.48)
        h = rng.uniform(0.45, 0.85)
        w = 0.045
        dx = math.cos(ang)
        dy = math.sin(ang)
        px = -dy * w
        py = dx * w

        v0 = bm.verts.new((dx * 0.06 - px, dy * 0.06 - py, 0.0))
        v1 = bm.verts.new((dx * 0.06 + px, dy * 0.06 + py, 0.0))
        v2 = bm.verts.new((dx * tilt * 0.6 + px * 0.6, dy * tilt * 0.6 + py * 0.6, h * 0.55))
        v3 = bm.verts.new((dx * tilt * 0.6 - px * 0.6, dy * tilt * 0.6 - py * 0.6, h * 0.55))
        v4 = bm.verts.new((dx * tilt * 1.2, dy * tilt * 1.2, h))

        bm.faces.new((v0, v1, v2, v3))
        bm.faces.new((v3, v2, v4))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("grass_tuft", mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat_grass)
    set_smooth(obj)
    export_glb("grass_tuft.glb")


build_gauchito_shrine()
build_parador()
build_mountains()
build_grass_tuft()
