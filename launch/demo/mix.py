"""Lays voiceover.m4a over the silent cut, phrase by phrase, and writes subtitles. Run by make.sh; needs only ffmpeg."""
import json, re, subprocess

VOICE, VIDEO, OUT = "voiceover.m4a", "takes/timbre-demo-silent.mp4", "takes/timbre-demo"
# beat, seconds into it, then where the phrase is in the recording (each cut falls in a silence), and the words as spoken
PHRASES = [
    ("hook", 0.45, 1.25, 5.80, "When AI writes for you, it sounds like AI. Timbre makes it sound like you."),
    ("compare", 0.80, 6.15, 8.66, "This is the kind of opener you usually get,"),
    ("compare", 3.70, 8.66, 11.85, "and the one gets to the point, like a person would."),
    ("alex", 0.05, 11.95, 14.70, "Meet Alex, our made-up sample user."),
    ("inputs", 0.80, 14.70, 17.22, "Alex answered four interview questions,"),
    ("inputs", 3.85, 17.22, 21.75, "then added four pieces of writing: a cold email, a text, that kind of thing."),
    ("rules", 0.50, 21.80, 24.55, "Timbre turned that into thirteen rules,"),
    ("rules", 3.95, 24.55, 28.70, "and each one shows the exact quote it came from, so you can check it."),
    ("casual", 0.60, 28.85, 33.05, "It even knows Alex's text, so it doesn't sound like Alex's emails."),
    ("export", 0.20, 33.25, 37.06, "Then take it with you. Copy a skill file into Claude,"),
    ("export", 4.15, 37.06, 40.20, "or paste a block into ChatGPT's custom instructions."),
    ("end", 0.50, 40.25, 45.45, "See Alex's full profile, or build your own, at timbreai.net."),
]
# Less rumble and hiss, steadier level
CLEAN = "highpass=f=80,afftdn=nr=10:nf=-55,acompressor=threshold=-24dB:ratio=3:attack=8:release=120:makeup=2"
LOUD = "loudnorm=I=-16:TP=-1.5:LRA=7"


def ff(*args):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-y", *args], capture_output=True, text=True)
    if p.returncode:
        raise SystemExit(p.stderr[-2000:])
    return p.stderr


def length(f):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))


beats = json.load(open("takes/web.beats.json"))
beats["end"] = length("takes/web.mp4") - 0.5  # where make.sh starts the fade to the end card
total = length(VIDEO)
at = [(beats[b] + off, beats[b] + off + e - s, s, e, words) for b, off, s, e, words in PHRASES]
for a, b in zip(at, at[1:]):
    assert a[1] <= b[0] + 0.01, f"overlap: {a[4]!r} ends {a[1]:.2f}, {b[4]!r} starts {b[0]:.2f}"
assert at[-1][1] < total, "the voice runs past the end of the video"

graph = f"[0:a]{CLEAN},asplit={len(at)}" + "".join(f"[s{i}]" for i in range(len(at))) + ";"
for i, (t, _, s, e, _) in enumerate(at):
    graph += (f"[s{i}]atrim={s}:{e},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={e - s - 0.05}:d=0.05,"
              f"adelay={round(t * 1000)}:all=1[p{i}];")
graph += "".join(f"[p{i}]" for i in range(len(at))) + f"amix=inputs={len(at)}:normalize=0:duration=longest,apad=whole_dur={total},"
# Two passes, so the level is one fixed gain
m = json.loads(re.search(r"\{[^{}]*\}\s*$", ff("-i", VOICE, "-filter_complex", graph + LOUD + ":print_format=json[a]", "-map", "[a]", "-f", "null", "-")[:].split("[out#")[0].strip())[0])
LOUD += f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true"
ff("-i", VOICE, "-i", VIDEO, "-filter_complex", graph + LOUD + ",aresample=48000[a]", "-map", "1:v", "-map", "[a]", "-c:v", "copy",
   "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-t", str(total), "-movflags", "+faststart", OUT + ".mp4")

stamp = lambda t: f"{int(t // 3600):02}:{int(t // 60 % 60):02}:{int(t % 60):02},{int(t % 1 * 1000):03}"
with open(OUT + ".srt", "w") as f:
    for i, (a, b, _, _, words) in enumerate(at, 1):
        f.write(f"{i}\n{stamp(a)} --> {stamp(b)}\n{words}\n\n")
print(f"wrote {OUT}.mp4 and .srt, {total:.1f}s")
