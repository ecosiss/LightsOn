"""Check a painted native window and a visible tab change on an isolated X server."""
import subprocess
import time

from PIL import ImageChops, ImageGrab


def wait_for_frame(accept):
    deadline = time.monotonic() + 35
    while time.monotonic() < deadline:
        frame = ImageGrab.grab()
        if accept(frame):
            return frame
        time.sleep(0.4)
    print("Most frequent colors:", sorted(frame.getcolors(frame.width * frame.height), reverse=True)[:8])
    subprocess.run(["xdotool", "search", "--onlyvisible", "--name", "Lights On", "getwindowgeometry"])
    raise RuntimeError("The expected Lights On view did not render")


def lighting(frame):
    colors = frame.getcolors(frame.width * frame.height)
    # A blank GTK window is insufficient: look for the graphite workspace,
    # the active blue tab and text from the rendered frontend.
    graphite = sum(n for n, rgb in colors if rgb in ((20, 20, 20), (28, 28, 28)))
    accent = sum(n for n, rgb in colors if rgb == (144, 187, 243))
    text = sum(n for n, rgb in colors if min(rgb) >= 210)
    return graphite > 100000 and accent > 50 and text > 250


first = wait_for_frame(lighting)
window = subprocess.check_output(
    ["xdotool", "search", "--onlyvisible", "--name", "Lights On"], text=True
).splitlines()[0]
subprocess.run(["xdotool", "windowfocus", "--sync", window, "key", "ctrl+3"], check=True)
wait_for_frame(
    lambda f: lighting(f) and sum(ImageChops.difference(first, f).convert("L").histogram()[20:]) > 5000
)
print("Lighting rendered and Ctrl+3 opened Settings.")
