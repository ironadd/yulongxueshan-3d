"""Build a portable Cycles scene and JPEG from a mountain GLB in Blender 5.3.

  blender -b --factory-startup -P tools/blender_scene.py -- --glb exports/yulongxueshan-3d.glb

The default output directory is exports/ at the project root. Supply --out to
choose another directory, and --terrain to use a matching alternate terrain.bin.
"""
import argparse
import json
import math
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Vector
import numpy as np


def options():
    root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--glb", type=Path)
    parser.add_argument("--terrain", type=Path, default=root / "public" / "terrain.bin")
    parser.add_argument("--out", type=Path, default=root / "exports")
    parser.add_argument("--samples", type=int, default=32)
    parser.add_argument("--width", type=int, default=1600)
    parser.add_argument("--preview-only", action="store_true")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if args.glb is None:
        site = json.loads((root / "package.json").read_text(encoding="utf-8"))["name"]
        args.glb = root / "exports" / (site + ".glb")
    args.out.mkdir(exist_ok=True, parents=True)
    return args


def load_model(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(path.resolve()), import_pack_images=True)
    with path.open("rb") as stream:
        stream.seek(12)
        length, kind = struct.unpack("<I4s", stream.read(8))
        if kind != b"JSON":
            raise ValueError("Expected GLB 2.0 JSON chunk")
        info = json.loads(stream.read(length))
    notice = info["asset"].get("copyright")
    if notice:
        bpy.data.texts.new("LICENSE & DATA").write(notice)
    cameras = [obj for obj in scene.objects if obj.type == 'CAMERA']
    if len(cameras) < 13:
        raise ValueError("Expected at least thirteen preset cameras")
    scene.camera = next(c for c in cameras if c.name == "冰川公园")
    scene.name = "玉龙雪山 · 冰川公园与蓝月谷"
    for obj in cameras:
        obj.data.clip_start = 0.08
        obj.data.clip_end = 60000
        obj.data.display_size = .64
    return scene


def node(tree, kind, x, y, title=""):
    result = tree.nodes.new(kind)
    result.location = x, y
    result.label = title
    return result


def mountains(scene, path):
    """Extend the GLB's detailed central tiles with the same public DEM."""
    if not path.exists():
        print("No outer elevation file supplied. Keeping the GLB extent.")
        return
    grid = np.fromfile(path, dtype="<i2").reshape((1537, 1537))
    edge = 4608
    step = 32
    # Keep the original vertex spacing along the join. In the distant hills
    # 128 m samples are sufficient. Blender +Y is north, opposite DEM rows.
    axis = np.concatenate((np.arange(-18432, -edge, 128),
                           np.arange(-edge, edge, step),
                           np.arange(edge, 18433, 128)))
    u, v = np.meshgrid(axis, axis)
    x, y = u / 24 + 768, 768 - v / 24
    i, j = np.minimum(x.astype(int), 1535), np.minimum(y.astype(int), 1535)
    a, b = x-i, y-j
    z = ((1-a)*((1-b)*grid[j,i] + b*grid[j+1,i])
         + a*((1-b)*grid[j,i+1] + b*grid[j+1,i+1])) * .25
    for obj in scene.objects:
        if obj.type != 'MESH' or not obj.name.startswith("地形 "):
            continue
        co = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
        obj.data.vertices.foreach_get("co", co)
        co = co.reshape((-1, 3))
        boundary = co[np.abs(co[:, :2]).max(axis=1) == edge]
        z[np.searchsorted(axis, boundary[:, 1]), np.searchsorted(axis, boundary[:, 0])] = boundary[:, 2]
    w = len(axis)
    keep = np.maximum(abs(u), abs(v)) >= edge
    id_grid = np.full(z.shape, -1, dtype=int)
    id_grid[keep] = np.arange(keep.sum())
    valid = keep[:-1,:-1] & keep[:-1,1:] & keep[1:,:-1] & keep[1:,1:]
    r, c = np.nonzero(valid)
    faces = np.column_stack((id_grid[r,c], id_grid[r,c+1], id_grid[r+1,c+1], id_grid[r+1,c]))
    positions = np.column_stack((u[keep], v[keep], z[keep]))
    mesh = bpy.data.meshes.new("远山 · DEM")
    mesh.from_pydata(positions.tolist(), [], faces.tolist(), shade_flat=False)
    mesh.update()
    distant = bpy.data.objects.new("远山 · DEM", mesh)
    scene.collection.objects.link(distant)
    mat = bpy.data.materials.new("远山 · 林线")
    mesh.materials.append(mat)
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs["Base Color"].default_value = (.063, .103, .052, 1)
    bsdf.inputs["Roughness"].default_value = .96


def haze(mat, start, end, fog):
    # Only the mountain surfaces receive this economical distance haze.
    tree = mat.node_tree
    output = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
    previous = output.inputs["Surface"].links[0].from_socket
    x, y = output.location
    output.location.x += 550
    distance = node(tree, "ShaderNodeCameraData", x-240, y+430)
    fade = node(tree, "ShaderNodeMapRange", x, y+440, "大气透视 · 米")
    fade.inputs["From Min"].default_value = start
    fade.inputs["From Max"].default_value = end
    fade.inputs["To Max"].default_value = .825
    fade.interpolation_type = 'SMOOTHSTEP'
    fade.clamp = True
    air = node(tree, "ShaderNodeEmission", x, y-180, "天际")
    air.inputs["Color"].default_value = fog
    mix = node(tree, "ShaderNodeMixShader", x+300, y)
    tree.links.new(distance.outputs["View Distance"], fade.inputs[0])
    tree.links.new(fade.outputs[0], mix.inputs[0])
    tree.links.new(previous, mix.inputs[1])
    tree.links.new(air.outputs[0], mix.inputs[2])
    tree.links.new(mix.outputs[0], output.inputs["Surface"])


def surface_details():
    for mat in bpy.data.materials:
        if mat.name.startswith(("林冠","常绿灌木")):
            tree = mat.node_tree
            bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
            tc = node(tree,"ShaderNodeTexCoord",-1360,-470)
            freckle=node(tree,"ShaderNodeTexNoise",-1070,-390)
            freckle.inputs["Scale"].default_value=2.45
            freckle.inputs["Detail"].default_value=5.5
            freckle.inputs["Roughness"].default_value=.71
            tree.links.new(tc.outputs["Object"],freckle.inputs["Vector"])
            bump=node(tree,"ShaderNodeBump",-510,-530)
            bump.inputs["Strength"].default_value=.86
            bump.inputs["Distance"].default_value=.29
            tree.links.new(freckle.outputs["Fac"],bump.inputs["Height"])
            tree.links.new(bump.outputs[0],bsdf.inputs["Normal"])
            ramp=node(tree,"ShaderNodeMapRange",-719,-670)
            ramp.inputs["From Min"].default_value=.35
            ramp.inputs["From Max"].default_value=.51
            tree.links.new(freckle.outputs["Fac"],ramp.inputs[0])
            tree.links.new(ramp.outputs[0],bsdf.inputs["Alpha"])
        if mat.name.startswith(("山体", "远山", "灰岩", "节理面", "风化岩", "冰川", "崩积层")):
            haze(mat, 200, 10700, (.55, .70, .85, 1))
        if mat.name.startswith(("山体", "远山")):
            tree = mat.node_tree
            bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
            location = node(tree, "ShaderNodeTexCoord", -1050, -590)
            detail = node(tree, "ShaderNodeTexNoise", -810, -590)
            tree.links.new(location.outputs["Object"], detail.inputs["Vector"])
            detail.inputs["Scale"].default_value = .095
            detail.inputs["Detail"].default_value = 5.3
            detail.inputs["Roughness"].default_value = .65
            bump = node(tree, "ShaderNodeBump", -340, -580)
            bump.inputs["Strength"].default_value = .57
            bump.inputs["Distance"].default_value = 1.86
            tree.links.new(detail.outputs["Fac"], bump.inputs["Height"])
            tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
            if mat.name.startswith("山体"):
                # Use the geometric normal: the normal map should not decide
                # which areas hold snow. Darken only exposed high rock faces.
                geometry = node(tree, "ShaderNodeNewGeometry", -1480, -997)
                up = node(tree, "ShaderNodeSeparateXYZ", -1230, -830)
                elev = node(tree, "ShaderNodeSeparateXYZ", -1230, -1100)
                tree.links.new(geometry.outputs["True Normal"], up.inputs[0])
                tree.links.new(geometry.outputs["Position"], elev.inputs[0])
                slope = node(tree, "ShaderNodeMapRange", -1020, -865)
                high = node(tree, "ShaderNodeMapRange", -1020, -1185)
                for control, src, low, top, start, finish in [
                    (slope, up, .32, .71, 1., 0.),
                    (high, elev, 1090., 1680., 0., 1.),
                ]:
                    tree.links.new(src.outputs['Z'], control.inputs[0])
                    control.inputs['From Min'].default_value = low
                    control.inputs['From Max'].default_value = top
                    control.inputs['To Min'].default_value = start
                    control.inputs['To Max'].default_value = finish
                    control.clamp = True
                mask = node(tree, "ShaderNodeMath", -710, -1020)
                mask.operation = 'MULTIPLY'
                tree.links.new(slope.outputs[0], mask.inputs[0])
                tree.links.new(high.outputs[0], mask.inputs[1])
                face = node(tree, "ShaderNodeValToRGB", -428, -1090)
                face.color_ramp.elements[0].position = .31
                face.color_ramp.elements[0].color = (.102, .089, .079, 1)
                face.color_ramp.elements[1].position = .71
                face.color_ramp.elements[1].color = (.71, .68, .613, 1)
                tree.links.new(detail.outputs['Fac'], face.inputs[0])
                color = bsdf.inputs["Base Color"]
                if color.is_linked:
                    previous = color.links[0].from_socket
                    mix = node(tree, "ShaderNodeMixRGB", -130, -941)
                    mix.blend_type = 'MULTIPLY'
                    tree.links.new(previous, mix.inputs[1])
                    tree.links.new(mask.outputs[0], mix.inputs[0])
                    tree.links.new(face.outputs[0], mix.inputs[2])
                    tree.links.new(mix.outputs[0], color)
            if mat.name.startswith("远山"):
                ramp = node(tree, "ShaderNodeValToRGB", -519, 420)
                ramp.color_ramp.elements[0].position = .21
                ramp.color_ramp.elements[1].position = .77
                ramp.color_ramp.elements[0].color = (.017, .037, .018, 1.)
                ramp.color_ramp.elements[1].color = (.147, .157, .109, 1.)
                tree.links.new(detail.outputs["Fac"], ramp.inputs["Fac"])
                tree.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])


        if mat.name.startswith("蓝月谷 · 冰川融水"):
            tree = mat.node_tree
            bsdf = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
            vector = node(tree, "ShaderNodeTexCoord", -1060, -490)
            mapping = node(tree, "ShaderNodeVectorMath", -845, -490)
            mapping.operation = 'MULTIPLY'
            mapping.inputs[1].default_value = (.93, 2.76, 1.)
            detail = node(tree, "ShaderNodeTexNoise", -610, -490)
            detail.inputs['Scale'].default_value = 1.42
            detail.inputs['Detail'].default_value = 3.2
            bump = node(tree, "ShaderNodeBump", -381, -490)
            bump.inputs['Strength'].default_value = .39
            bump.inputs['Distance'].default_value = .037
            tree.links.new(vector.outputs['Object'], mapping.inputs[0])
            tree.links.new(mapping.outputs[0], detail.inputs['Vector'])
            tree.links.new(detail.outputs['Fac'], bump.inputs['Height'])
            tree.links.new(bump.outputs[0], bsdf.inputs['Normal'])


def daylight(scene):
    scene.world = bpy.data.worlds.new("玉龙 · 晨光")
    tree = scene.world.node_tree
    tree.nodes.clear()
    output = node(tree, "ShaderNodeOutputWorld", 360, 0)
    sky = node(tree, "ShaderNodeTexSky", -380, 0, "高山大气")
    env = node(tree, "ShaderNodeBackground", 0, 0)
    altitude = math.radians(36)
    azimuth = math.radians(115)
    sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.altitude = 3000
    sky.sun_disc = False
    sky.sun_elevation = altitude
    sky.sun_rotation = azimuth
    sky.aerosol_density = 1.02
    env.inputs["Strength"].default_value = .21
    tree.links.new(sky.outputs[0], env.inputs[0])
    tree.links.new(env.outputs[0], output.inputs[0])
    sun = bpy.data.lights.new("日光", 'SUN')
    sun.energy = 3.51
    sun.color = (1, .887, .765)
    sun.angle = math.radians(1.19)
    light = bpy.data.objects.new("日光", sun)
    scene.collection.objects.link(light)
    direction = Vector((math.cos(altitude)*math.sin(azimuth),
                        math.cos(altitude)*math.cos(azimuth), math.sin(altitude)))
    light.location = direction * 1220
    light.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()
    # A broad sky bounce on the shaded station facade and forest clearing.
    fill = bpy.data.lights.new("云杉林 · 天光反射", 'AREA')
    fill.energy = 11980
    fill.shape = 'DISK'
    fill.size = 45
    lamp = bpy.data.objects.new(fill.name, fill)
    scene.collection.objects.link(lamp)
    lamp.location = Vector((887, -145, 389))
    lamp.rotation_euler = (Vector((932, -113, 359)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()


def render_settings(scene, args):
    scene.render.engine = 'CYCLES'
    cycles = scene.cycles
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX', 'CUDA', 'METAL', 'HIP', 'ONEAPI'):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
        except (TypeError, RuntimeError):
            continue
        if any(d.type == backend for d in prefs.devices):
            for device in prefs.devices:
                device.use = device.type == backend
            cycles.device = 'GPU'
            break
    cycles.samples = args.samples
    cycles.use_denoising = True
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = .045
    cycles.max_bounces = 5
    cycles.diffuse_bounces = 2
    cycles.glossy_bounces = 3
    cycles.transparent_max_bounces = 32
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .32
    scene.render.resolution_x = args.width
    scene.render.resolution_y = round(args.width * 9/16)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 95
    scene.render.filepath = "//" + args.glb.stem + ".jpg"
    for screen in bpy.data.screens:
        for area in screen.areas:
            for space in area.spaces:
                # Do not store the workstation's home folder in the Shading
                # workspace file browser, even in the unused directory buffer.
                if space.type == 'FILE_BROWSER' and space.params:
                    space.params.directory = b"//" + b"./" * 250
                    space.params.directory = b"//"
            if area.type != "VIEW_3D":
                continue
            space = area.spaces.active
            space.clip_end = 60000
            space.clip_start = .08
            space.camera = scene.camera
            space.overlay.show_overlays = False
            space.region_3d.view_perspective = 'CAMERA'
            space.shading.type = 'MATERIAL'
            space.shading.use_scene_lights = True
            space.shading.use_scene_world = True


def main():
    args = options()
    scene = load_model(args.glb)
    mountains(scene, args.terrain)
    surface_details()
    daylight(scene)
    render_settings(scene, args)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = scene.camera
    bpy.ops.file.pack_all()
    for image in bpy.data.images:
        if image.source == 'FILE' and not image.packed_file:
            raise RuntimeError("Texture not packed: " + image.name)
        if image.packed_file:
            suffix = '.jpg' if image.file_format == 'JPEG' else '.png'
            image.filepath_raw = "//textures/" + image.name + suffix
            for entry in image.packed_files:
                entry.filepath = image.filepath_raw
    if not args.preview_only:
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str((args.out / args.glb.name).with_suffix('.blend').resolve()),
                                    compress=True, relative_remap=False)
    scene.render.filepath = str((args.out / args.glb.name).with_suffix('.jpg').resolve())
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
