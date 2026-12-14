import math
import os
import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
root_col = bpy.context.scene.collection


def make_mat(name, color, metallic=0.0, roughness=0.5, coat=0.0, coat_rough=0.08, alpha=1.0, emission=None, em_str=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = coat_rough
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = em_str
    return mat


mat_crimson = make_mat("body_crimson", (0.36, 0.015, 0.018), metallic=0.38, roughness=0.18, coat=1.0, coat_rough=0.05)
mat_chrome = make_mat("chrome", (0.82, 0.85, 0.88), metallic=0.96, roughness=0.1)
mat_black = make_mat("matte_black", (0.022, 0.024, 0.028), metallic=0.08, roughness=0.72)
mat_glass = make_mat("glass_tinted", (0.03, 0.05, 0.08), metallic=0.15, roughness=0.04, coat=1.0, alpha=0.88)
mat_tire = make_mat("rubber_tire", (0.02, 0.022, 0.025), metallic=0.02, roughness=0.86)
mat_alloy = make_mat("alloy_rim", (0.72, 0.75, 0.78), metallic=0.9, roughness=0.18)
mat_hub = make_mat("hub_dark", (0.06, 0.07, 0.08), metallic=0.4, roughness=0.45)
mat_ford_blue = make_mat("ford_blue", (0.02, 0.14, 0.58), metallic=0.5, roughness=0.22)
mat_headlight = make_mat("headlight_bowl", (0.98, 0.96, 0.90), metallic=0.85, roughness=0.1, emission=(1.0, 0.96, 0.84), em_str=1.5)
mat_amber = make_mat("amber_signal", (0.88, 0.36, 0.01), metallic=0.15, roughness=0.18, emission=(0.95, 0.42, 0.02), em_str=0.4)
mat_tail_red = make_mat("tail_red", (0.55, 0.015, 0.015), metallic=0.1, roughness=0.2, emission=(0.9, 0.04, 0.04), em_str=0.8)
mat_vinyl = make_mat("vinyl_dash", (0.03, 0.032, 0.036), metallic=0.04, roughness=0.85)
mat_wood = make_mat("woodgrain", (0.16, 0.05, 0.016), metallic=0.04, roughness=0.32, coat=0.45)
mat_seat = make_mat("ribbed_seat", (0.035, 0.038, 0.042), metallic=0.02, roughness=0.9)


def set_smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def build_taunus_body():
    """
    Malla quad con edge-creases para conservar las líneas tensas del Ford Taunus 1983
    y asignar vidrios flush directamente en las caras de parabrisas, luneta y laterales.
    """
    mesh = bpy.data.meshes.new("taunus_shell")
    bm = bmesh.new()
    crease_layer = bm.edges.layers.float.new("crease_edge")

    # Estaciones longitudinales: +Y = FRENTE (+2.14), -Y = COLA (-2.14)
    # (y, w_sk, w_wh, w_bl, w_rf, z_sk, z_bl, z_rf, is_cabin_glass_zone)
    stations = [
        (2.14,  0.76, 0.78, 0.78, 0.74, 0.34, 0.62, 0.65, 0),  # 0: Frente
        (1.94,  0.80, 0.83, 0.84, 0.78, 0.30, 0.69, 0.72, 0),  # 1: Capó delantero
        (1.68,  0.81, 0.85, 0.86, 0.79, 0.28, 0.74, 0.77, 0),  # 2: Delante arco del.
        (1.52,  0.81, 0.87, 0.86, 0.79, 0.56, 0.76, 0.79, 0),  # 3: Arco del. sube
        (1.32,  0.81, 0.88, 0.86, 0.79, 0.67, 0.78, 0.81, 0),  # 4: Tope arco del.
        (1.12,  0.81, 0.87, 0.86, 0.79, 0.56, 0.79, 0.82, 0),  # 5: Arco del. baja
        (0.95,  0.80, 0.85, 0.86, 0.79, 0.27, 0.80, 0.83, 0),  # 6: Guardabarros
        (0.56,  0.80, 0.85, 0.86, 0.76, 0.26, 0.80, 0.83, 1),  # 7: Base parabrisas
        (0.14,  0.80, 0.85, 0.86, 0.63, 0.26, 0.80, 1.21, 2),  # 8: Techo delantero
        (-0.56, 0.80, 0.85, 0.86, 0.63, 0.26, 0.80, 1.20, 2),  # 9: Techo trasero
        (-1.12, 0.81, 0.87, 0.86, 0.72, 0.56, 0.80, 0.96, 1),  # 10: Fastback / arco tras.
        (-1.32, 0.81, 0.88, 0.86, 0.74, 0.67, 0.79, 0.89, 1),  # 11: Tope arco tras.
        (-1.52, 0.81, 0.87, 0.85, 0.76, 0.56, 0.78, 0.82, 0),  # 12: Base luneta
        (-1.74, 0.80, 0.84, 0.84, 0.77, 0.29, 0.77, 0.79, 0),  # 13: Baúl
        (-2.12, 0.76, 0.79, 0.80, 0.74, 0.35, 0.73, 0.75, 0),  # 14: Cola trasera
    ]

    cols = []
    for (y, w_sk, w_wh, w_bl, w_rf, z_sk, z_bl, z_rf, _) in stations:
        z_center_top = z_rf + 0.02
        pts = [
            (0.0, y, min(z_sk, 0.27)),  # 0: centro piso
            (w_sk, y, z_sk),            # 1: zócalo / labio arco rueda
            (w_wh, y, z_sk * 0.4 + z_bl * 0.6),  # 2: flanco medio
            (w_bl, y, z_bl),            # 3: línea de cintura
            (w_rf, y, z_rf),            # 4: borde techo / capó
            (0.0, y, z_center_top),     # 5: centro techo / capó
        ]
        cols.append([bm.verts.new(p) for p in pts])

    num_pts = len(cols[0])
    for i in range(len(cols) - 1):
        c1 = cols[i]
        c2 = cols[i + 1]
        zone1 = stations[i][8]
        zone2 = stations[i + 1][8]

        for j in range(num_pts - 1):
            f = bm.faces.new((c1[j], c2[j], c2[j + 1], c1[j + 1]))
            # Asignar material vidrio (slot 1) a parabrisas, luneta y ventanillas laterales
            if j == 3 and (zone1 >= 1 and zone2 >= 1):
                # Ventanilla lateral
                f.material_index = 1
            elif j == 4 and ((zone1 == 1 and zone2 == 2) or (zone1 == 2 and zone2 == 1) or (zone1 == 1 and zone2 == 1)):
                # Parabrisas (7->8) y luneta fastback (9->12)
                f.material_index = 1
            else:
                f.material_index = 0

    # Cerrar frente y cola
    f0 = cols[0]
    for j in range(1, num_pts - 2):
        f = bm.faces.new((f0[0], f0[j], f0[j + 1], f0[-1]))
        f.material_index = 0

    b0 = cols[-1]
    for j in range(1, num_pts - 2):
        f = bm.faces.new((b0[-1], b0[j + 1], b0[j], b0[0]))
        f.material_index = 0

    # Aplicar edge creases en líneas de carácter (zócalo/arco, cintura, bordes techo, frente y cola)
    bm.edges.ensure_lookup_table()
    for i, ring in enumerate(cols):
        # Crease transversal en frente (0), base parabrisas (7), bordes techo (8, 9), cola (14)
        if i in (0, 7, 8, 9, 14):
            for j in range(num_pts - 1):
                e = bm.edges.get((ring[j], ring[j + 1]))
                if e:
                    e[crease_layer] = 0.85
        # Crease longitudinal en zócalo/arco (j=1), cintura (j=3) y borde techo/capó (j=4)
        if i < len(cols) - 1:
            next_ring = cols[i + 1]
            for j, val in [(1, 0.85), (3, 0.78), (4, 0.82)]:
                e = bm.edges.get((ring[j], next_ring[j]))
                if e:
                    e[crease_layer] = val

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("taunus_body", mesh)
    root_col.objects.link(obj)
    obj.data.materials.append(mat_crimson)  # slot 0
    obj.data.materials.append(mat_glass)    # slot 1
    set_smooth(obj)

    mir = obj.modifiers.new("Mirror", "MIRROR")
    mir.use_axis = (True, False, False)
    mir.use_clip = True
    mir.merge_threshold = 0.002

    sub = obj.modifiers.new("Subsurf", "SUBSURF")
    sub.levels = 2
    sub.render_levels = 2

    return obj


def make_curved_bumper(name, y_pos, z_pos, is_front=True):
    curve_data = bpy.data.curves.new(name + "_curve", type="CURVE")
    curve_data.dimensions = "3D"
    spline = curve_data.splines.new("BEZIER")
    sign = 1 if is_front else -1
    pts = [
        (-0.84, y_pos - sign * 0.22, z_pos),
        (-0.78, y_pos - sign * 0.02, z_pos),
        (0.0, y_pos + sign * 0.04, z_pos),
        (0.78, y_pos - sign * 0.02, z_pos),
        (0.84, y_pos - sign * 0.22, z_pos),
    ]
    spline.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        bp = spline.bezier_points[i]
        bp.co = p
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"

    curve_data.extrude = 0.048
    curve_data.bevel_depth = 0.022
    curve_data.bevel_resolution = 3
    obj = bpy.data.objects.new(name, curve_data)
    root_col.objects.link(obj)
    obj.data.materials.append(mat_chrome)
    return obj


def add_rounded_part(name, loc, scale, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    set_smooth(obj)
    bev = obj.modifiers.new("Bevel", "BEVEL")
    bev.width = min(scale) * 0.16
    bev.segments = 2
    return obj


def build_exterior_trim():
    # Parrilla frontal negro mate + 3 listones + óvalo Ford azul
    add_rounded_part("grille_housing", (0, 2.13, 0.50), (0.90, 0.05, 0.16), mat_black)
    for i, dz in enumerate([-0.045, 0.0, 0.045]):
        add_rounded_part(f"grille_slat_{i}", (0, 2.155, 0.50 + dz), (0.86, 0.018, 0.01), mat_chrome)

    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.038, depth=0.018, location=(0, 2.165, 0.50), rotation=(math.pi / 2, 0, 0))
    oval = bpy.context.active_object
    oval.name = "ford_oval"
    oval.scale = (1.65, 1.0, 0.78)
    bpy.ops.object.transform_apply(scale=True)
    oval.data.materials.append(mat_ford_blue)

    # Faros rectangulares + giros ámbar envolventes
    for side, sx in [("L", -0.57), ("R", 0.57)]:
        add_rounded_part(f"headlight_bowl_{side}", (sx, 2.145, 0.52), (0.24, 0.04, 0.14), mat_headlight)
        add_rounded_part(f"turn_signal_{side}", (sx + (0.17 if sx > 0 else -0.17), 2.105, 0.52), (0.085, 0.09, 0.13), mat_amber)

    # Pilar B interior negro
    for side, sx in [("L", -0.68), ("R", 0.68)]:
        add_rounded_part(f"b_pillar_{side}", (sx, -0.20, 0.96), (0.02, 0.05, 0.30), mat_black, rot=(0, math.radians(-18 if sx > 0 else 18), 0))

    # Paragolpes curvos cromados + topes de goma negra
    make_curved_bumper("bumper_front", 2.22, 0.34, is_front=True)
    make_curved_bumper("bumper_rear", -2.22, 0.34, is_front=False)
    for sx in [-0.40, 0.40]:
        add_rounded_part(f"overrider_f_{sx}", (sx, 2.26, 0.35), (0.055, 0.045, 0.15), mat_black)

    # Moldura lateral negra dividida en 3 tramos (NO cruza las ruedas!)
    for side, sx in [("L", -0.865), ("R", 0.865)]:
        add_rounded_part(f"rub_front_{side}", (sx * 0.97, 1.88, 0.48), (0.022, 0.34, 0.045), mat_black)
        add_rounded_part(f"rub_door_{side}", (sx, 0.0, 0.48), (0.022, 1.80, 0.045), mat_black)
        add_rounded_part(f"rub_rear_{side}", (sx * 0.97, -1.86, 0.48), (0.022, 0.36, 0.045), mat_black)
        add_rounded_part(f"door_handle_{side}", (sx, -0.18, 0.72), (0.024, 0.12, 0.026), mat_chrome)
        add_rounded_part(f"mirror_{side}", (sx * 1.03, 0.44, 0.82), (0.14, 0.085, 0.07), mat_black)

    # Ópticas traseras tricolores y doble escape
    for side, sx in [("L", -0.54), ("R", 0.54)]:
        add_rounded_part(f"tail_red_{side}", (sx, -2.14, 0.52), (0.38, 0.03, 0.075), mat_tail_red)
        add_rounded_part(f"tail_amber_{side}", (sx + (0.08 if sx > 0 else -0.08), -2.14, 0.60), (0.20, 0.03, 0.06), mat_amber)
    for idx, ex in enumerate([-0.48, -0.39]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.028, depth=0.22, location=(ex, -2.18, 0.23), rotation=(math.pi / 2, 0, 0))
        p = bpy.context.active_object
        p.name = f"exhaust_{idx}"
        p.data.materials.append(mat_chrome)
        set_smooth(p)


def build_interior():
    add_rounded_part("dashboard_main", (0, 0.46, 0.72), (1.26, 0.34, 0.20), mat_vinyl)
    add_rounded_part("dashboard_wood", (0.04, 0.28, 0.73), (1.10, 0.02, 0.11), mat_wood)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.155,
        minor_radius=0.017,
        major_segments=32,
        minor_segments=12,
        location=(-0.34, 0.14, 0.76),
        rotation=(math.radians(72), 0, 0),
    )
    st = bpy.context.active_object
    st.name = "steering_wheel"
    st.data.materials.append(mat_black)
    set_smooth(st)
    for side, sx in [("L", -0.35), ("R", 0.35)]:
        add_rounded_part(f"seat_{side}", (sx, -0.36, 0.60), (0.42, 0.42, 0.52), mat_seat)


def build_wheel(name, loc, is_left):
    parent = bpy.data.objects.new(name, None)
    parent.location = loc
    root_col.objects.link(parent)

    # Neumático
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.25,
        minor_radius=0.065,
        major_segments=36,
        minor_segments=16,
        location=(0, 0, 0),
        rotation=(0, math.pi / 2, 0),
    )
    tire = bpy.context.active_object
    tire.name = f"{name}_tire"
    tire.scale = (1.0, 1.0, 1.65)
    bpy.ops.object.transform_apply(scale=True)
    tire.data.materials.append(mat_tire)
    set_smooth(tire)
    tire.parent = parent

    # Aro exterior hueco (Torus metálico para dejar ver los 12 rayos!)
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.185,
        minor_radius=0.016,
        major_segments=36,
        minor_segments=12,
        location=(-0.075 if is_left else 0.075, 0, 0),
        rotation=(0, math.pi / 2, 0),
    )
    lip = bpy.context.active_object
    lip.name = f"{name}_lip"
    lip.data.materials.append(mat_alloy)
    set_smooth(lip)
    lip.parent = parent

    # Tambor interior oscuro
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=28,
        radius=0.175,
        depth=0.13,
        location=(0.01 if is_left else -0.01, 0, 0),
        rotation=(0, math.pi / 2, 0),
    )
    drum = bpy.context.active_object
    drum.name = f"{name}_drum"
    drum.data.materials.append(mat_hub)
    drum.parent = parent

    # 12 rayos radiales nítidos
    sx = -0.076 if is_left else 0.076
    for i in range(12):
        angle = (i * math.pi * 2) / 12
        bpy.ops.mesh.primitive_cube_add(
            size=1.0,
            location=(sx, math.cos(angle) * 0.105, math.sin(angle) * 0.105),
            rotation=(angle, 0, 0),
        )
        spoke = bpy.context.active_object
        spoke.name = f"{name}_spoke_{i}"
        spoke.scale = (0.018, 0.13, 0.016)
        bpy.ops.object.transform_apply(scale=True)
        spoke.data.materials.append(mat_alloy)
        spoke.parent = parent

    # Tapa central
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=18,
        radius=0.05,
        depth=0.025,
        location=(sx + (-0.008 if is_left else 0.008), 0, 0),
        rotation=(0, math.pi / 2, 0),
    )
    cap = bpy.context.active_object
    cap.name = f"{name}_cap"
    cap.data.materials.append(mat_hub)
    cap.parent = parent


build_taunus_body()
build_exterior_trim()
build_interior()

build_wheel("wheel_fl", (-0.79, 1.32, 0.31), is_left=True)
build_wheel("wheel_fr", (0.79, 1.32, 0.31), is_left=False)
build_wheel("wheel_rl", (-0.79, -1.32, 0.31), is_left=True)
build_wheel("wheel_rr", (0.79, -1.32, 0.31), is_left=False)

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
print(f"EXPORTED_TAUNUS_GLB: {out_path}")

# Renderizar preview 3/4 con piso oscuro para ver el contraste cromado y reflejos
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items else "BLENDER_EEVEE"
scene.render.resolution_x = 960
scene.render.resolution_y = 540
world = bpy.data.worlds.new("StudioWorld")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.16, 0.18, 0.22, 1.0)
bg.inputs["Strength"].default_value = 1.6

bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0))
floor = bpy.context.active_object
floor.data.materials.append(mat_black)

bpy.ops.object.light_add(type="SUN", location=(5, 6, 8))
sun = bpy.context.active_object
sun.data.energy = 3.5
sun.rotation_euler = (math.radians(45), math.radians(15), math.radians(-35))

bpy.ops.object.camera_add(location=(3.9, 3.8, 1.75))
cam = bpy.context.active_object
direction = Vector((0, 0, 0.62)) - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
scene.camera = cam

preview_path = os.path.abspath("scripts/taunus_preview.png")
scene.render.filepath = preview_path
bpy.ops.render.render(write_still=True)
print(f"RENDERED_PREVIEW: {preview_path}")
