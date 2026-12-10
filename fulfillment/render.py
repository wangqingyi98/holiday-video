"""Render an order's local English narration, HD keepsake, and printable certificate."""
import math
import os
import subprocess
import wave
from pathlib import Path

import imageio_ffmpeg
import pymupdf
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
FONTS = Path(os.environ["WINDIR"]) / "Fonts"
GREEN, CREAM, GOLD, RED = "#183e33", "#fff6df", "#c6a563", "#913b35"


def font(size, italic=False):
    return ImageFont.truetype(str(FONTS / ("georgiai.ttf" if italic else "georgia.ttf")), size)


def card(bg, label, text, path):
    frame = Image.new("RGB", (1920, 1080), GREEN)
    frame.paste(bg, (0, 0))
    draw = ImageDraw.Draw(frame)
    draw.rectangle((34, 34, 1885, 1045), outline=GOLD, width=3)
    draw.text((1000, 175), "W O N D E R P O S T", font=font(28), fill=GOLD)
    draw.text((1000, 263), label, font=font(44, True), fill=CREAM)
    draw.line((1000, 344, 1790, 344), fill=GOLD, width=2)
    for size in range(68, 17, -2):
        face = font(size)
        lines = [""]
        for word in text.split():
            for index, char in enumerate(word):
                prefix = " " if index == 0 and lines[-1] else ""
                if index == 0 and lines[-1] and face.getlength(lines[-1] + " " + word) > 785:
                    lines.append("")
                    prefix = ""
                if face.getlength(lines[-1] + prefix + char) > 785:
                    lines.append("")
                lines[-1] += prefix + char
        if len(lines) * (size + 15) <= 480:
            break
    for i, line in enumerate(lines):
        draw.text((1000, 400 + i * (size + 15)), line, font=face, fill=CREAM)
    draw.text((1000, 939), "Letters from the North Pole", font=font(30, True), fill=GOLD)
    frame.save(path)


def certificate(name, path):
    doc = pymupdf.open()
    page = doc.new_page(width=792, height=612)
    area = page.rect
    page.draw_rect(area, color=None, fill=(1, .976, .922))
    for inset, width in [(24, 2), (31, .7)]:
        page.draw_rect(area + (inset, inset, -inset, -inset), color=(.58, .46, .22), width=width)
    def centered(text, y, size, face="Times-Roman", color=(.09, .23, .19)):
        font_obj = pymupdf.Font(face)
        size = min(size, 680 / max(1, font_obj.text_length(text, fontsize=1)))
        page.insert_text((396 - font_obj.text_length(text, fontsize=size)/2, y), text,
                         fontsize=size, fontname=face, color=color)
    centered("W O N D E R P O S T", 100, 15)
    centered("The Official Nice List", 194, 53)
    centered("This Christmas, a place on the Nice List is reserved for", 254, 18, "Times-Italic")
    # Embed the name as a raster to preserve all characters supported by the Windows font.
    img = Image.new("RGB", (2000, 230), (255, 249, 235))
    draw = ImageDraw.Draw(img)
    size = min(178, int(1800 / max(.1, font(100).getlength(name)/100)))
    draw.text((1000, 114), name, anchor="mm", font=font(size, True), fill=RED)
    import io
    data = io.BytesIO()
    img.save(data, "PNG")
    page.insert_image(pymupdf.Rect(80, 281, 712, 354), stream=data.getvalue())
    centered("In recognition of a kind heart and a thoughtful deed.", 408, 20)
    centered("Santa Claus", 496, 33, "Times-Italic")
    centered("NORTH POLE  /  CHRISTMAS WORKSHOP", 536, 12)
    doc.set_metadata({"title": "Nice List Certificate for " + name, "author": "Wonderpost"})
    doc.save(path, deflate=True)
    doc.close()


def render(name, message, target):
    target.mkdir(parents=True, exist_ok=True)
    certificate(name, target / "certificate.pdf")
    text = target / "narration.txt"
    text.write_text(message, encoding="utf-8")
    wav = target / "voice.wav"
    subprocess.run(["powershell.exe", "-NoProfile", "-File", str(ROOT/"fulfillment/voice.ps1"),
                    str(text), str(wav)], check=True, timeout=120)
    with wave.open(str(wav)) as sound:
        seconds = sound.getnframes() / sound.getframerate()
    duration = max(45, math.ceil(seconds + 7))
    bg = ImageOps.fit(Image.open(ROOT/"public/santa.webp").convert("RGB"), (920, 1080))
    praise = message.partition("It says, “")[2].rpartition("” That kindness")[0] or message
    stages = [("A letter from Santa", "Merry Christmas, " + name + "!"),
              ("A note from my workshop", praise),
              ("With love from Santa", "Your kindness deserves a place on my Nice List.")]
    intervals = [max(6, seconds * .32), max(8, seconds * .55)]
    intervals.append(duration - sum(intervals))
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    for i, ((label, value), length) in enumerate(zip(stages, intervals)):
        card(bg, label, value, target/f"slide{i}.png")
        frames = round(length * 24)
        subprocess.run([ffmpeg, "-v", "error", "-y", "-i", f"slide{i}.png", "-vf",
            f"zoompan=z='1+0.025*on/{frames}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={frames}:s=1920x1080:fps=24",
            "-frames:v", str(frames), "-threads", "2", "-c:v", "libx264", "-preset", "veryfast",
            "-pix_fmt", "yuv420p", f"part{i}.mp4"], cwd=target, check=True, timeout=300)
    (target/"parts.txt").write_text("".join(f"file 'part{i}.mp4'\n" for i in range(3)), encoding="ascii")
    subprocess.run([ffmpeg, "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", "parts.txt",
                    "-i", "voice.wav", "-af", "adelay=1800:all=1,apad", "-t", str(duration),
                    "-c:v", "copy", "-c:a", "aac", "-movflags", "+faststart", "video.mp4"],
                   cwd=target, check=True, timeout=120)

