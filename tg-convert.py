"""Convert Telegram sticker media in the isolated qq-enhance environment."""

import argparse
import gzip
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading


HIDE_WINDOW = {"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}
PALETTE = (
    "format=rgba,split[s0][s1];"
    "[s0]palettegen=reserve_transparent=1:transparency_color=ffffff:stats_mode=diff[p];"
    "[s1][p]paletteuse=alpha_threshold=128:dither=bayer:bayer_scale=3:diff_mode=rectangle"
)


def ffmpeg_exe():
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except (ImportError, OSError, RuntimeError):
        return shutil.which("ffmpeg")


def check():
    result = dict(ffmpeg=False, rlottie=False, pillow=False)
    try:
        exe = ffmpeg_exe()
        if exe:
            result["ffmpeg"] = subprocess.run(
                [exe, "-version"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                timeout=8, **HIDE_WINDOW,
            ).returncode == 0
    except (OSError, subprocess.SubprocessError):
        pass
    try:
        from rlottie_python import LottieAnimation

        animation = LottieAnimation.from_data('{"v":"5.7.4","w":8,"h":8,"fr":30,"ip":0,"op":2,"layers":[]}')
        result["rlottie"] = animation.lottie_animation_get_size() == (8, 8)
    except (ImportError, OSError, RuntimeError, ValueError):
        pass
    try:
        from PIL import Image, features

        result["pillow"] = Image.new("RGBA", (1, 1)).mode == "RGBA" and features.check("webp")
    except (ImportError, OSError):
        pass
    return {"ok": all(result.values()), **result}


def valid_gif(path):
    try:
        with path.open("rb") as gif:
            return gif.read(6) in (b"GIF89a", b"GIF87a") and path.stat().st_size > 13
    except OSError:
        return False


def ffmpeg_args(exe, inputs, filters, output):
    return [
        exe, "-nostdin", "-hide_banner", "-loglevel", "error", "-y", *inputs,
        "-filter_complex_threads", "1", "-filter_complex", filters,
        "-an", "-loop", "0", "-f", "gif", str(output),
    ]


def webm2gif(args, output):
    exe = ffmpeg_exe()
    if not exe:
        raise ValueError("FFmpeg is unavailable")
    size = args.max_size
    filters = (
        f"fps={args.fps},scale='min({size},iw)':'min({size},ih)':"
        "force_original_aspect_ratio=decrease:flags=lanczos," + PALETTE
    )
    for decoder in (["-c:v", "libvpx-vp9"], []):
        command = ffmpeg_args(exe, [*decoder, "-i", str(args.input)], filters, output)
        try:
            result = subprocess.run(
                command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                timeout=90, **HIDE_WINDOW,
            )
        except subprocess.TimeoutExpired:
            continue
        if result.returncode == 0 and valid_gif(output):
            return
    raise ValueError("FFmpeg could not decode the WebM")


def fit(width, height, maximum, even=False):
    ratio = min(1, maximum / max(width, height))
    size = tuple(max(1, round(value * ratio)) for value in (width, height))
    return tuple(value - value % 2 if value > 1 else value for value in size) if even else size


def raw_gif(exe, frames, size, fps, output):
    width, height = size
    inputs = ["-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{width}x{height}", "-r", str(fps), "-i", "pipe:0"]
    command = ffmpeg_args(exe, inputs, PALETTE, output)
    with subprocess.Popen(
        command, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        **HIDE_WINDOW,
    ) as process:
        deadline = threading.Timer(90, process.kill)
        deadline.start()
        try:
            with process.stdin as stream:
                for frame in frames:
                    stream.write(frame.tobytes())
            return process.wait() == 0 and valid_gif(output)
        finally:
            if process.poll() is None:
                process.kill()
            deadline.cancel()


def pillow_gif(frames, fps, output):
    paletted = []
    for frame in frames:
        transparent = frame.getchannel("A").point([255] * 128 + [0] * 128)
        indexed = frame.convert("RGB").quantize(colors=255)
        palette = indexed.getpalette()
        palette = (palette + [0] * 768)[:768]
        palette[765:] = [255, 255, 255]
        indexed.putpalette(palette)
        indexed.paste(255, mask=transparent)
        indexed.info["transparency"] = 255
        paletted.append(indexed)
    intervals = [round((i + 1) * 100 / fps) - round(i * 100 / fps) for i in range(len(paletted))]
    paletted[0].save(
        output, format="GIF", save_all=True, append_images=paletted[1:],
        duration=[n * 10 for n in intervals], loop=0, disposal=2,
        background=255, transparency=255, optimize=False,
    )


def frames_to_gif(render, size, fps, output):
    exe = ffmpeg_exe()
    if exe:
        try:
            if raw_gif(exe, render(), size, fps, output):
                return
        except OSError:
            pass
    pillow_gif(render(), fps, output)


def tgs2gif(args, output):
    from rlottie_python import LottieAnimation

    # Bound decompression and allow vector assets only before passing the file to rlottie.
    limit = 4 * 1024 * 1024
    with gzip.open(args.input, "rb") as stream:
        payload = stream.read(limit + 1)
    if len(payload) > limit:
        raise ValueError("TGS animation is too large")
    document = json.loads(payload)
    if not isinstance(document, dict) or any(
        not isinstance(asset, dict) or "p" in asset or "u" in asset
        for asset in document.get("assets", [])
    ) or document.get("fonts"):
        raise ValueError("TGS must be a vector animation")
    animation = LottieAnimation.from_tgs(str(args.input))
    width, height = animation.lottie_animation_get_size()
    count = animation.lottie_animation_get_totalframe()
    src_fps = animation.lottie_animation_get_framerate()
    if not (width and height and count and math.isfinite(src_fps) and src_fps > 0):
        raise ValueError("TGS dimensions or timing are invalid")
    size = fit(width, height, args.max_size, even=True)
    fps = min(args.fps, src_fps)
    output_count = min(args.max_frames, max(min(count, 2), math.ceil(count / src_fps * fps)))

    def render():
        for index in range(output_count):
            frame = min(count - 1, int(index * src_fps / fps))
            yield animation.render_pillow_frame(frame, width=size[0], height=size[1]).convert("RGBA")

    frames_to_gif(render, size, fps, output)


def webp2gif(args, output):
    from PIL import Image

    with Image.open(args.input) as image:
        if image.format != "WEBP" or not getattr(image, "is_animated", False) or image.n_frames < 2:
            raise ValueError("WebP is static; keep the original image")
        size = fit(*image.size, args.max_size)

        def render():
            elapsed = 0
            index = 0
            last_sample = -1
            for source_index in range(image.n_frames):
                image.seek(source_index)
                image.load()
                elapsed += max(10, image.info.get("duration", 0))
                frame = None
                while index * 1000 / args.fps < elapsed and index < 90:
                    if frame is None:
                        frame = image.convert("RGBA").resize(size, Image.Resampling.LANCZOS)
                    yield frame
                    index += 1
                    last_sample = source_index
                if index >= 90:
                    return
            if last_sample != image.n_frames - 1:
                yield image.convert("RGBA").resize(size, Image.Resampling.LANCZOS)

        frames_to_gif(render, size, args.fps, output)


def bounded(maximum):
    def parse(value):
        number = int(value)
        if not 1 <= number <= maximum:
            raise argparse.ArgumentTypeError(f"expected an integer from 1 to {maximum}")
        return number

    return parse


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    commands = parser.add_subparsers(dest="command")
    for convert in (webm2gif, tgs2gif, webp2gif):
        command = commands.add_parser(convert.__name__)
        command.set_defaults(convert=convert)
        command.add_argument("input", type=Path)
        command.add_argument("output", type=Path)
        command.add_argument("--max-size", type=bounded(512), default=256)
        command.add_argument("--fps", type=bounded(100), default=15)
        if convert is tgs2gif:
            command.add_argument("--max-frames", type=bounded(300), default=90)
    args = parser.parse_args()
    if args.check:
        print(json.dumps(check()))
        return 0
    if args.command is None:
        parser.error("expected --check or a conversion command")
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=args.output.parent, suffix=".gif", delete=False) as stream:
            temporary = Path(stream.name)
        args.convert(args, temporary)
        if not valid_gif(temporary):
            raise ValueError("conversion did not produce a valid GIF")
        os.replace(temporary, args.output)
    except (OSError, ValueError, TypeError, AttributeError, ImportError, RuntimeError, EOFError, subprocess.SubprocessError) as error:
        print(str(error), file=sys.stderr)
        return 1
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
