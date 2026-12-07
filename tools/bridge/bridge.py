#!/usr/bin/env python3
"""Rose Street console bridge — runs on YOUR Windows PC only.

Captures your emulator's window (PCSX2, DuckStation, ...) and streams it to the Big TV in the Rose Street page,
and turns the keys you press in the page into a virtual Xbox controller the emulator can read.

* Off by default: nothing happens until you start this script AND press "Connect bridge" in the page.
* Listens on 127.0.0.1 only (your own PC). It refuses to listen on other addresses.
* Only accepts connections from the origins listed in config.json, plus an optional pairing code.
* Never downloads games or BIOS files. Point it at your own folder (my-games/) in config.json.

Setup (once):
    py -m pip install -r tools/bridge/requirements.txt
    copy tools\\bridge\\config.example.json tools\\bridge\\config.json   (then edit it)
    For the virtual controller also install ViGEmBus: https://github.com/nefarius/ViGEmBus/releases
Run:
    py tools\\bridge\\bridge.py
"""
import asyncio, io, json, os, secrets, subprocess, sys, time
from pathlib import Path
from urllib.parse import urlparse, parse_qs

HERE = Path(__file__).resolve().parent
CFG_PATH = HERE / "config.json" if (HERE / "config.json").exists() else HERE / "config.example.json"
CFG = json.loads(CFG_PATH.read_text(encoding="utf-8"))
HOST = "127.0.0.1"                     # loopback only, on purpose
PORT = int(CFG.get("port", 8765))
FPS = max(5, min(60, int(CFG.get("fps", 30))))
QUALITY = int(CFG.get("jpeg_quality", 70))
MAX_W = int(CFG.get("max_width", 960))
ORIGINS = CFG.get("allowed_origins", ["https://mcmoses369.github.io", "http://localhost", "http://127.0.0.1"])
CODE = CFG.get("pairing_code") or ""
if CODE == "random":
    CODE = secrets.token_hex(3)

try:
    import websockets
except ImportError:
    sys.exit("Missing package: py -m pip install -r tools/bridge/requirements.txt")
try:
    import mss
    from PIL import Image
except ImportError:
    sys.exit("Missing packages mss / Pillow: py -m pip install -r tools/bridge/requirements.txt")
try:
    import pygetwindow as gw            # Windows window finder
except Exception:
    gw = None
try:
    import vgamepad as vg               # virtual Xbox 360 pad (needs ViGEmBus driver)
except Exception:
    vg = None


def find_window(title_part):
    if not gw:
        return None
    for w in gw.getAllWindows():
        if title_part.lower() in (w.title or "").lower() and w.width > 100 and w.height > 100 and not w.isMinimized:
            return w
    return None


# ---- keyboard -> virtual controller (defaults follow PCSX2's own keyboard layout ideas; edit in config.json)
DEFAULT_MAP = {
    "ArrowUp": "DPAD_UP", "ArrowDown": "DPAD_DOWN", "ArrowLeft": "DPAD_LEFT", "ArrowRight": "DPAD_RIGHT",
    "KeyX": "A", "KeyZ": "B", "KeyS": "X", "KeyA": "Y",           # Cross, Circle, Square, Triangle
    "KeyQ": "LEFT_SHOULDER", "KeyE": "RIGHT_SHOULDER", "Digit1": "LT", "Digit3": "RT",
    "Enter": "START", "Backspace": "BACK", "KeyW": "LS_UP", "KeyD": "LS_RIGHT", "KeyF": "LS_DOWN", "KeyR": "LS_LEFT",
}
KEYMAP = {**DEFAULT_MAP, **CFG.get("keymap", {})}


class Pad:
    def __init__(self):
        self.pad = vg.VX360Gamepad() if vg and CFG.get("input", "vgamepad") == "vgamepad" else None
        self.stick = {"x": 0, "y": 0}
        if not self.pad:
            print("[bridge] virtual controller off (install vgamepad + ViGEmBus, or use a real controller in the emulator)")

    def key(self, code, down):
        if not self.pad:
            return
        act = KEYMAP.get(code)
        if not act:
            return
        B = vg.XUSB_BUTTON
        if act in ("LT", "RT"):
            (self.pad.left_trigger if act == "LT" else self.pad.right_trigger)(value=255 if down else 0)
        elif act.startswith("LS_"):
            d = {"LS_UP": ("y", 1), "LS_DOWN": ("y", -1), "LS_LEFT": ("x", -1), "LS_RIGHT": ("x", 1)}[act]
            self.stick[d[0]] = d[1] if down else 0
            self.pad.left_joystick_float(x_value_float=float(self.stick["x"]), y_value_float=float(self.stick["y"]))
        else:
            btn = getattr(B, "XUSB_GAMEPAD_" + act, None)
            if btn is None:
                return
            (self.pad.press_button if down else self.pad.release_button)(button=btn)
        self.pad.update()


def list_games(console):
    d = CFG.get("consoles", {}).get(console, {}).get("games_dir")
    if not d or not Path(d).exists():
        return []
    exts = tuple(CFG.get("consoles", {}).get(console, {}).get("extensions", [".iso", ".chd", ".cso", ".bin", ".cue", ".sfc", ".smc", ".zip"]))
    return sorted(p.name for p in Path(d).iterdir() if p.suffix.lower() in exts)


def launch(console, game):
    c = CFG.get("consoles", {}).get(console, {})
    exe, d = c.get("emulator_path"), c.get("games_dir")
    if not exe or not Path(exe).exists():
        return "Set emulator_path for %s in tools/bridge/config.json" % console
    path = Path(d) / game
    if not path.exists() or path.parent != Path(d):
        return "Game not found in your games folder"
    args = [exe] + [a.replace("{game}", str(path)) for a in c.get("launch_args", ["{game}"])]
    subprocess.Popen(args, cwd=str(Path(exe).parent))
    return None


async def handler(ws, path=None):
    req = getattr(ws, "request", None)
    origin = (req.headers.get("Origin") if req else ws.request_headers.get("Origin")) or ""
    rpath = req.path if req else (path or "/")
    if not any(origin == o or origin.startswith(o + ":") or origin.startswith(o + "/") for o in ORIGINS):
        print("[bridge] refused connection from origin", origin or "(none)")
        await ws.close(code=4003, reason="origin not allowed")
        return
    if CODE and parse_qs(urlparse(rpath).query).get("code", [""])[0] != CODE:
        await ws.send(json.dumps({"t": "auth"}))
        await ws.close(code=4001, reason="pairing code needed")
        return
    print("[bridge] page connected from", origin)
    pad, console = Pad(), "ps2"
    stop = asyncio.Event()

    async def video():
        title = CFG.get("consoles", {}).get(console, {}).get("window_title", "PCSX2")
        warned = False
        with mss.mss() as sct:
            while not stop.is_set():
                t0 = time.perf_counter()
                w = find_window(title)
                if w is None:
                    if not warned:
                        await ws.send(json.dumps({"t": "error", "msg": "Can't see a window named '%s'. Start the emulator (not minimized)." % title}))
                        warned = True
                    await asyncio.sleep(1)
                    continue
                warned = False
                shot = sct.grab({"left": w.left, "top": w.top, "width": w.width, "height": w.height})
                img = Image.frombytes("RGB", shot.size, shot.rgb)
                if img.width > MAX_W:
                    img = img.resize((MAX_W, int(img.height * MAX_W / img.width)))
                buf = io.BytesIO()
                img.save(buf, "JPEG", quality=QUALITY)
                await ws.send(buf.getvalue())
                await asyncio.sleep(max(0, 1 / FPS - (time.perf_counter() - t0)))

    task = None
    try:
        async for msg in ws:
            if isinstance(msg, bytes):
                continue
            m = json.loads(msg)
            if m.get("t") == "hello":
                console = m.get("console") or "ps2"
                await ws.send(json.dumps({"t": "games", "games": list_games(console)}))
                if task is None:
                    task = asyncio.create_task(video())
            elif m.get("t") == "key":
                pad.key(m.get("code", ""), bool(m.get("down")))
            elif m.get("t") == "launch":
                err = launch(m.get("console", console), m.get("game", ""))
                if err:
                    await ws.send(json.dumps({"t": "error", "msg": err}))
    finally:
        stop.set()
        if task:
            task.cancel()
        print("[bridge] page disconnected")


async def main():
    print("Rose Street bridge on ws://%s:%d  (this PC only)" % (HOST, PORT))
    print("Allowed pages:", ", ".join(ORIGINS))
    if CODE:
        print("Pairing code:", CODE, " (type it in the page under 'Bridge settings')")
    if not gw:
        print("[bridge] pygetwindow not available: window capture works on Windows only")
    async with websockets.serve(handler, HOST, PORT, max_size=2 ** 20):
        await asyncio.Future()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
