"""Original category models. Run in a fresh, background Blender 5 session:
blender -b --factory-startup -t 6 -P scripts/models.py -- /path/to/output
Then run scripts/model-images.py on the same directory.
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

if not bpy.app.background or "--" not in sys.argv:
    raise RuntimeError("Use a disposable background scene and specify an output directory.")

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
rng = random.Random(20)
scene = bpy.context.scene
pi = math.pi
tau = math.tau


def enum(owner, prop, wanted):
    return next(i.identifier for i in owner.bl_rna.properties[prop].enum_items
                if i.identifier == wanted)


def add(name, data, pos):
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = pos
    return obj


def material(name, color, metal=0.0, rough=.36):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    m.diffuse_color = (*color, 1)
    return m


pcb = material("Graphite PCB", (.014, .018, .024), .33)
body = material("Graphite polymer", (.028, .034, .044), .24, .32)
black = material("Black rubber", (.006, .008, .012), .08, .55)
fin = material("Anodized aluminum", (.055, .064, .078), .76, .3)
steel = material("Brushed steel", (.31, .34, .4), .89, .28)
edge = material("Gunmetal", (.12, .137, .16), .73, .3)
gold = material("Contacts", (.48, .29, .11), .83, .3)
blade = material("Smoked impeller", (.078, .092, .116), .31, .28)
diffuser = material("Light pipe", (.17, .18, .21))
diode = next(n for n in diffuser.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
diode.inputs["Emission Color"].default_value = (1, 1, 1, 1)


def mesh(name, verts, faces, mat, bevel=0, position=(0, 0, 0)):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    obj = add(name, data, position)
    if bevel:
        b = obj.modifiers.new("Milled edges", enum(bpy.types.Modifier, "type", "BEVEL"))
        b.width = bevel
        b.segments = 3
        b.harden_normals = True
    return obj


def extrusion(name, points, z, height, mat, bevel=0, x=0, y=0):
    n = len(points)
    verts = [(a, b, h) for h in (z, z + height) for a, b in points]
    faces = [tuple(reversed(range(n))), tuple(range(n, n * 2))]
    faces.extend((i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n))
    return mesh(name, verts, faces, mat, bevel, (x, y, 0))


def box(name, x, y, z, w, d, h, mat, bevel=.025, angle=0):
    a, b = w / 2, d / 2
    obj = extrusion(name, [(-a, -b), (a, -b), (a, b), (-a, b)],
                    z, h, mat, bevel, x, y)
    obj.rotation_euler.z = angle
    return obj


def polar(r, angle):
    return r * math.cos(angle), r * math.sin(angle)


def disk(x, y, z, r, h, mat, n=40, bevel=.012):
    return extrusion("Boss", [polar(r, i*tau/n) for i in range(n)],
                     z, h, mat, bevel, x, y)


def ring(x, y, z, inner, outer, height, mat, bevel=.02, n=144):
    verts = [(*polar(r, i*tau/n), h) for i in range(n)
             for r, h in [(inner, z), (outer, z), (outer, z+height), (inner, z+height)]]
    faces = [(4*i+j, 4*((i+1) % n)+j, 4*((i+1) % n)+(j+1) % 4, 4*i+(j+1) % 4)
             for i in range(n) for j in range(4)]
    return mesh("Collar", verts, faces, mat, bevel, (x, y, 0))


def screw(x, y, z, r):
    disk(x, y, z, r, .062, steel, 32)
    disk(x, y, z+.062, r*.55, .01, black, 6, 0)


def impeller():
    # Twisted, cambered blades with a rounded leading edge and narrow tip clearance.
    for i in range(9):
        verts, faces = [], []
        rows, cols = 26, 14
        for j in range(rows+1):
            t = j/rows
            for k in range(cols+1):
                u = k/cols
                r = 1.42 + t*3.98 - t**9 * (.34*u**6 + .15*(1-u)**6)
                angle = tau*i/9 + .73*t**1.5 + (.91-.36*t)*(u-.5)
                z = .42 + 1.18*u + .28*math.sin(pi*u) + .12*t
                verts.append((*polar(r, angle), z))
                if j and k:
                    a = j*(cols+1)+k
                    faces.append((a-cols-2, a-1, a, a-cols-1))
        obj = mesh("Airfoil", verts, faces, blade)
        for f in obj.data.polygons:
            f.use_smooth = True
        wall = obj.modifiers.new("Blade stock", enum(bpy.types.Modifier, "type", "SOLIDIFY"))
        wall.thickness = .085
        rim = obj.modifiers.new("Rolled edge", enum(bpy.types.Modifier, "type", "BEVEL"))
        rim.width = .035
        rim.segments = 3
    ring(0, 0, -.15, 5.51, 5.98, 2.3, body, .055)
    ring(0, 0, 1.84, 5.46, 5.53, .3, diffuser)
    ring(0, 0, 2.14, 5.57, 5.84, .06, diffuser)
    ring(0, 0, 2.145, 5.89, 5.94, .04, edge, .01)
    for i in range(4):
        a = pi*i/2
        s = pi/4+a
        x, y = polar(7.4, s)
        for z in (-.2, 1.79):
            pts = [(5.99, .02), (5.99, 5.3), (5.3, 5.99), (.02, 5.99)]
            pts += [polar(5.85, (24-k)*pi/48) for k in range(25)]
            frame = extrusion("Frame", pts, z, .38, body, .07)
            frame.rotation_euler.z = a
        pad = extrusion("Isolator", [(5.96, 2.76), (5.96, 5.28), (5.28, 5.96),
                                     (2.76, 5.96), (3.14, 5.31), (5.31, 3.14)],
                        2.16, .127, black, .045)
        pad.rotation_euler.z = a
        disk(x, y, -.17, .51, 2.4, body)
        disk(x, y, 2.283, .32, .024, edge)
        disk(x, y, 2.307, .248, .015, black)
        for r, mat in [(6.04, body), (6.17, diffuser), (6.31, body)]:
            box("Side rail", *polar(r, s), .12, .105, 3.6, 1.53, mat, .026, s)
        box("Strut", *polar(3.14, s), -.25, 5.1, .36, .28, black, .06, s)
        for x1 in [-1, 1]:
            box("Bridge", *polar(5.91, a+.37*x1), .03, .24, .34, 1.8, fin, .05, a)
    disk(0, 0, -.24, 1.74, 2.16, body, 120, .08)
    ring(0, 0, 1.9, 1.5, 1.65, .065, diffuser)
    disk(0, 0, 1.89, 1.47, .16, fin, 112, .06)
    for r in [1.27, 1.34, 1.39]:
        ring(0, 0, 2.05, r, r+.018, .012, edge, .004)
    extrusion("Bolt", [(-.31, -.8), (-.16, -.08), (-.6, -.08), (.3, .8),
                       (.16, .08), (.6, .08)][::-1], 2.05, .02, steel)


def motherboard():
    box("ATX", 0, 0, -.17, 12.2, 15.25, .17, pcb, .05)
    for i in range(74):
        x = rng.uniform(-5.6, 5.7)
        y = rng.uniform(-6.4, 6.9)
        for j in range(3):
            box("Trace", x+j*.063, y, .001, .019, 1.02, .005, fin, 0)
            box("Trace", x+.201+j*.063, y-.71, .001, .019, .57, .006, fin, 0, .785)
    for x in [-5.65, .65, 5.66]:
        for y in [-7.2, -.22, 7.18]:
            ring(x, y, .01, .117, .21, .021, steel, .005, 28)
            disk(x, y, .01, .118, .01, black, 28, 0)
    for i in range(174):
        x = rng.uniform(-5.6, 5.75)
        y = rng.uniform(-7.14, 7.25)
        box("SMD", x, y, .01, .11, .088, .053, rng.choice([edge, steel, black]), 0)
    for i in range(8):
        y = 6.42 - i*.84
        box("I/O", -5.67, y, .01, 1.16, .76, 1.1, steel)
        box("I/O port", -6.26, y, .21, .035, .59, .62, black)
    box("I/O shroud", -4.92, 3.47, .08, 2.48, 6.92, 1.31, fin, .09)
    for j in range(14):
        box("VRM fins", -3.56, .52+j*.41, .38, .76, .22, .89, edge)
    for i in range(10):
        box("Intake", -5.1, 1.06+i*.29, 1.39, 1.62, .13, .052,
            diffuser if i == 8 else black, .012, .54)
    box("Inlay", -5.05, 4.29, 1.396, 2.18, .22, .03, diffuser, .009, .54)
    box("VRM cooler", -.62, 6.56, .03, 4.59, 1.45, 1.02, fin, .06)
    for i in range(13):
        box("Fin", -2.65+i*.337, 6.56, 1.04, .18, 1.27, .18, edge, .015, -.15)
    for i in range(8):
        for x, y in [(-2.81, .96+i*.56), (-2.42+i*.54, 5.44)]:
            disk(x, y, .01, .185, .42, fin, 20)
            disk(x, y, .42, .16, .035, steel, 20)
    box("Socket base", -.52, 3.02, .01, 3.67, 3.85, .23, black)
    box("Socket frame", -.52, 3.02, .24, 3.08, 3.49, .16, steel, .05)
    box("CPU carrier", -.52, 3.02, .4, 2.7, 2.72, .09, pcb)
    box("Heat spreader", -.52, 3.02, .49, 2.42, 2.48, .12, steel, .06)
    for i in (-1, 1):
        box("Bracket", -.52, 3.02+i*1.66, .35, 2.83, .14, .17, edge)
        for j in (-1, 1):
            screw(-.52+j*1.58, 3.02+i*1.61, .24, .133)
    box("Latch", 1.07, 3.02, .29, .087, 3.22, .1, steel)
    for j in range(4):
        x = 2.28+j*.52
        box("DIMM", x, 3.33, 0, .37, 6.86, .66, body if j % 2 else edge)
        box("Slot", x, 3.33, .66, .15, 6.45, .024, black)
        for k in range(32):
            box("Contact", x-.055, .22+k*.199, .685, .035, .082, .01, gold, 0)
        for y in (-.05, 6.72):
            box("Lock", x, y, .64, .4, .34, .16, fin)
    for x, y, nx, ny in [(5.19, 3.35, 2, 12), (-4.35, 7.24, 4, 2)]:
        box("Power", x, y, .01, .25*nx+.06, .25*ny+.06, .57, body)
        for a in range(nx):
            for b in range(ny):
                box("Pin well", x+(a-(nx-1)/2)*.25, y+(b-(ny-1)/2)*.25,
                    .582, .173, .173, .02, black, .005)
    for y in [-1.55, -5.91]:
        box("PCIe x16", -1.83, y, .03, 5.27, .46, .79, steel if y > -3 else fin)
        box("Slot", -1.83, y, .821, 5.02, .21, .03, black)
        for i in range(48):
            box("Contact", -4.2+i*.102, y-.06, .85, .05, .043, .01, gold, 0)
        box("Latch", 1.07, y, .48, .55, .52, .44, body)
    for y, h in [(-.54, .9), (-3.29, 1.87), (-4.9, .96)]:
        box("M.2 shield", -1.75, y, .07, 5.74, h, .43, fin, .055)
        for a in (-1, 1):
            screw(-1.75+a*2.52, y, .51, .113)
        for k in range(11):
            box("Machined groove", -2.82+k*.302, y, .5, .1, h*.91, .02, body, .007, -.38)
    box("Chipset", 3.28, -3.87, .03, 3.52, 4.33, .57, fin, .08)
    for i in range(9):
        box("Vent", 3.25, -5.0+.25*i, .598, 3.42, .104, .054,
            diffuser if i in (1, 2) else edge, .018, .55)
    for i in range(6):
        box("SATA", 5.59, -4.96+i*.59, .02, 1.0, .51, .74, body, .033)
        box("Opening", 6.09, -4.96+i*.59, .22, .03, .36, .23, black)
    for i in range(9):
        disk(-5.51, -1.71-i*.55, .04, .195, .42, fin, 24)
        disk(-5.51, -1.71-i*.55, .46, .175, .03, gold, 24)
    for x in [-4.47, -2.12, .24, 2.6]:
        box("Header", x, -7.06, .02, 1.96, .54, .18, body)
        for i in range(8):
            for j in [-.1, .1]:
                box("Pin", x-.82+.23*i, -7.06+j, .2, .07, .07, .34, gold, .01)


def render(name, model, view, scale):
    for obj in list(scene.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    model()
    target = Vector((0, 0, .65))
    cam = add("Product camera", bpy.data.cameras.new("Product camera"), view)
    cam.rotation_euler = (target-cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.type = enum(cam.data, "type", "ORTHO")
    cam.data.ortho_scale = scale
    scene.camera = cam
    for pos, energy, size, color in [
        ((-8, -6, 14), 1350, 9, (1, .97, .94)),
        ((10, 8, 6), 1900, 6, (.75, .84, 1)),
        ((-4, 10, 8), 1200, 8, (.92, .97, 1)),
        ((8, -8, 3), 740, 5, (.84, .9, 1)),
    ]:
        light = add("Softbox", bpy.data.lights.new("Softbox", enum(bpy.types.Light, "type", "AREA")), pos)
        light.rotation_euler = (target-light.location).to_track_quat("-Z", "Y").to_euler()
        light.data.energy, light.data.size, light.data.color = energy, size, color
    for suffix, strength in [("", 0), ("-lit", 6)]:
        diode.inputs["Emission Strength"].default_value = strength
        scene.render.filepath = str(out / (name+suffix+".png"))
        if not suffix:
            bpy.ops.wm.save_as_mainfile(filepath=str(out / (name+".blend")))
        bpy.ops.render.render(write_still=True)


try:
    scene.render.engine = "CYCLES"
except TypeError as error:
    raise RuntimeError(f"Cycles is required: {error}") from error
scene.render.film_transparent = True
scene.render.image_settings.file_format = enum(scene.render.image_settings, "file_format", "PNG")
scene.render.resolution_x = scene.render.resolution_y = 1152
scene.render.resolution_percentage = 100
scene.cycles.samples = 10
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
render("fan", impeller, (5.9, -12, 28), 17.9)
render("motherboard", motherboard, (8, -15, 23), 20)
