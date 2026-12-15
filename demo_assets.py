"""Draw an independent demo skin. Requires Python 3, Pillow and FFmpeg.

Run this script at the source root. It creates only missing files in
project/assets and web/assets. It never reads the original game art or audio.
"""
from pathlib import Path
from io import BytesIO
from math import sin, cos, pi
import os
import subprocess
from PIL import Image, ImageDraw

BASE = Path(__file__).resolve().parent
ART = BASE / "project" / "assets"
WEB = BASE / "web" / "assets"
INK, MILK, GOLD = "#25213E", "#FFF5DC", "#FFD340"
COLORS = ["#FF7F47", "#9AD04D", "#E8424C", "#F978B2", "#32BADF", "#DF9966",
          "#FFAE35", "#A77BF1", "#1CB792", "#F68B55", "#4E78D9", "#F4BE39"]


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    try:
        with path.open("xb") as stream:
            stream.write(data)
    except FileExistsError:
        print("Kept", path.relative_to(BASE))


def store(path, image):
    buf = BytesIO()
    if path.suffix == ".jpg":
        image.convert("RGB").save(buf, "JPEG", quality=88)
    else:
        image.save(buf, "PNG")
    save(path, buf.getvalue())


def disk(d, x, y, r, color, w=0):
    d.ellipse((x-r, y-r, x+r, y+r), color, INK, w)


def snack(k):
    im = Image.new("RGBA", (176, 176))
    d = ImageDraw.Draw(im)
    if k == 0:  # Pizza slice
        d.polygon([(14, 43), (126, 8), (129, 159)], GOLD, INK, 6)
        d.line([(15, 43), (65, 20), (124, 10)], INK, 19, joint="curve")
        d.line([(15, 43), (65, 20), (124, 10)], "#CE7037", 10, joint="curve")
        for x, y in [(65, 52), (104, 42), (101, 90)]:
            disk(d, x, y, 13, "#D83742", 2)
    elif k == 1:  # Burger
        d.rounded_rectangle((13, 47, 163, 150), 31, "#FFB543", INK, 6)
        for y, c in [(96, "#78332D"), (74, "#78CD5C")]:
            d.rounded_rectangle((7, y, 169, y+27), 14, c, INK, 5)
        d.pieslice((14, 22, 162, 131), 180, 360, "#FFA836", INK, 5)
        for x, y in [(48, 55), (78, 41), (98, 56), (124, 49)]:
            d.ellipse((x-5, y-3, x+5, y+3), MILK)
    elif k == 2:  # Fries
        for i, top in enumerate([32, 13, 27, 9, 36]):
            x = 31+24*i
            d.rounded_rectangle((x, top, x+21, 121), 5, "#FFCC42", INK, 4)
        d.polygon([(18, 65), (86, 84), (158, 65), (138, 162), (38, 162)], COLORS[k], INK, 6)
        disk(d, 88, 119, 19, GOLD, 4)
    elif k == 3:  # Doughnut
        disk(d, 88, 91, 74, "#E1863B", 6)
        disk(d, 88, 83, 67, COLORS[k], 4)
        disk(d, 88, 88, 25, (0, 0, 0, 0), 5)
        for i in range(10):
            a = i*pi/5
            x, y = 87+47*cos(a), 82+47*sin(a)
            d.line((x-5, y-5, x+5, y+4), [MILK, GOLD, "#5A4DA5"][i%3], 6)
    elif k == 4:  # Soda
        d.line([(89, 66), (104, 14), (135, 8)], INK, 15, joint="curve")
        d.line([(89, 66), (104, 14), (135, 8)], "#EA4363", 7, joint="curve")
        d.polygon([(26, 44), (150, 44), (130, 161), (46, 161)], COLORS[k], INK, 6)
        d.rounded_rectangle((19, 37, 157, 59), 9, MILK, INK, 5)
        d.polygon([(88, 72), (64, 114), (84, 114), (77, 149), (116, 99), (96, 99), (110, 72)], MILK)
    elif k == 5:  # Cookie
        disk(d, 88, 88, 73, COLORS[k], 6)
        for x, y in [(50, 62), (85, 43), (90, 87), (57, 119), (125, 105), (99, 134)]:
            disk(d, x, y, 11, "#643736", 3)
        bites = [(124, 16), (151, 37), (165, 60)]
        mask = im.getchannel("A")
        for x, y in bites:
            disk(d, x, y, 29, INK)
        im.putalpha(mask)
        for x, y in bites:
            disk(d, x, y, 24, (0, 0, 0, 0))
    elif k == 6:  # Drumstick
        d.line((58, 117, 27, 148), INK, 26)
        d.line((58, 117, 27, 148), MILK, 15)
        for x, y in [(19, 135), (36, 153)]:
            disk(d, x, y, 14, MILK, 4)
        d.polygon([(36, 101), (79, 31), (144, 95), (71, 137)], "#D06726", INK, 6)
        disk(d, 108, 65, 53, "#D06726", 6)
        d.arc((73, 30, 146, 99), 199, 304, "#FFCE6B", 9)
    else:  # Wrapped sweet
        for x, x2 in [(6, 70), (169, 106)]:
            d.polygon([(x, 39), (x2, 88), (x, 137)], "#51DBCB", INK, 5)
        disk(d, 88, 88, 48, COLORS[k], 6)
        d.line((68, 53, 97, 126), MILK, 12)
        d.line((92, 47, 118, 108), MILK, 8)
    return im


def teacher(clip, i, count):
    im = Image.new("RGBA", (224, 256))
    d = ImageDraw.Draw(im)
    a = 2*pi*i/count
    t = 1 if clip == "teach" else i/(count-1) if clip == "turn" else 0
    x = 112 + round(10*sin(t*pi) + 3*sin(a))
    y = 84 + round(4*cos(a))
    caught = clip == "caught"
    coat = "#EF5551" if caught else "#5380DB"
    fur = "#F0AD56"
    d.rounded_rectangle((40, 134, 185, 250), 52, coat, INK, 6)
    if t < .5:
        d.polygon([(83, 149), (141, 149), (112, 190)], MILK, INK, 4)
        d.polygon([(112, 165), (125, 199), (112, 214), (99, 199)], GOLD, INK, 4)
    else:
        d.line((115, 163, 115, 246), "#395DB2", 4)
        d.line((160, 177, 190, 132, 205, 54+round(12*sin(a))), INK, 8)
        disk(d, 190, 132, 16, fur, 5)
    for sign in [-1, 1]:
        ex = x + sign*(59-abs(round(15*sin(pi*t))))
        d.polygon([(ex-26, y-21), (ex+sign*18, y-75), (ex+26, y-21)], fur, INK, 6)
    d.rounded_rectangle((x-80, y-52, x+80, y+65), 47, fur, INK, 6)
    for j in [-1, 0, 1]:
        d.rounded_rectangle((x+j*19-5, y-47, x+j*19+5, y-28+5*(j == 0)), 4, "#BF6039")
    if t < .66:
        center = x + round(91*t)
        for side in [-1, 1]:
            xx = center + side*33
            if xx > x+62:
                continue
            disk(d, xx, y+3, 24, MILK, 5)
            disk(d, xx+round(3*sin(a)), y+5, 11 if caught else 8, INK)
            disk(d, xx+3, y+1, 3, "white")
            if caught:
                d.line((xx+side*18, y-26, xx-side*14, y-12), INK, 7)
        d.polygon([(center-9, y+25), (center+9, y+25), (center, y+35)], INK)
        if caught:
            disk(d, center, y+47, 10, "#942D43", 4)
        else:
            d.arc((center-15, y+28, center+15, y+46), 12, 168, INK, 4)
    else:
        for j in [-1, 0, 1]:
            d.rounded_rectangle((x+j*21-5, y+36, x+j*21+5, y+56), 4, "#BF6039")
    if caught:
        d.rounded_rectangle((193, 15, 209, 54), 7, "#FF433E", INK, 4)
        disk(d, 201, 67, 8, GOLD, 3)
    return im


def room(w, h):
    im = Image.new("RGB", (w, h), "#FBE1A8")
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((w*.026, h*.055, w*.974, h*.68), 22, "#226652", "#9C5B32", 15)
    d.line((w*.1, h*.21, w*.17, h*.17, w*.16, h*.25, w*.1, h*.21), "#B6D7C9", 4)
    d.ellipse((w*.8, h*.17, w*.91, h*.17+w*.11), outline="#B6D7C9", width=4)
    return im


def main():
    silent = subprocess.check_output([
        os.getenv("FFMPEG") or "ffmpeg", "-nostdin", "-v", "error", "-f", "lavfi",
        "-i", "anullsrc=r=44100:cl=mono", "-t", "0.6", "-c:a", "libmp3lame",
        "-b:a", "32k", "-f", "mp3", "pipe:1"])
    for name in ["alert", "bite", "caught", "flip", "win", "bgm"]:
        save(ART / (name+".mp3"), silent)
    for clip, count in [("idle", 24), ("teach", 20), ("turn", 12), ("caught", 12)]:
        sheet = Image.new("RGBA", (224*4, 256*(count//4)))
        for i in range(count):
            sheet.paste(teacher(clip, i, count), (224*(i%4), 256*(i//4)))
        store(ART / (clip+".png"), sheet)
    for i in range(8):
        store(ART / f"f{i}.png", snack(i))
    for i, color in enumerate(COLORS):
        badge = Image.new("RGBA", (240, 240))
        d = ImageDraw.Draw(badge)
        disk(d, 120, 120, 114, MILK, 6)
        disk(d, 120, 120, 101, color, 4)
        icon = snack(i) if i < 8 else teacher("caught" if i == 11 else "idle", i, 24)
        icon.thumbnail((148, 155))
        badge.alpha_composite(icon, ((240-icon.width)//2, (240-icon.height)//2))
        for j in range(1+i//4):
            disk(d, 120+24*j-12*(i//4), 206, 10, GOLD, 3)
        store(ART / f"s{i}.png", badge)
    store(ART / "room.jpg", room(540, 960))
    store(WEB / "wide.jpg", room(1280, 720))
    share = room(750, 600).convert("RGBA")
    share.alpha_composite(teacher("idle", 0, 24).resize((336, 384)), (207, 35))
    for i in range(4):
        share.alpha_composite(snack(i), (12+183*i, 380))
    store(ART / "share.jpg", share)
    print("Demo assets ready. All six audio placeholders are silent.")


if __name__ == "__main__":
    main()
