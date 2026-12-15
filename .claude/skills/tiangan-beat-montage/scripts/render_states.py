#!/usr/bin/env python3
"""Render the「如果十天干有不同状态」format: title card, then N states (each 1-6 shots) with a centred label.

Usage: python3 render_states.py PLAN_JSON OVERLAY_DIR WORK_DIR OUT_MP4

plan.json:
{
  "bgm": "/path/bgm.wav", "clips_dir": "/path/clips",
  "cuts": [0, 2.473, 3.918, ...],          # len(cuts) == len(shots) + 1, every cut on a drum hit
  "shots": [
    {"clip": "k123.mp4", "in": 2.0, "state": -1, "subject": "云海日出", "why": "标题卡底图"},   # state -1 = title card
    {"clip": "k456.mp4", "in": null, "state": 0, "subject": "浓烟压住火堆", "why": "木多火塞：柴多火被闷住"},
    ...
  ]
}
Overlays come from states_titles.js (title_###.png, chrome.png, badge.png, label_K.png).
The first shot of the first state opens with a white flash (the reference's title -> state transition).
Run check_shots.py on the plan first (it ignores the "state" field).
"""
import json, os, subprocess, sys

FPS = 30
plan_path, ov, work, out = sys.argv[1:5]
P = json.load(open(plan_path))
C, S = P['cuts'], P['shots']
assert len(C) == len(S) + 1, f'{len(C) - 1} segments in cuts but {len(S)} shots'
F = [round(t * FPS) for t in C]
seg = os.path.join(work, 'seg'); os.makedirs(seg, exist_ok=True)
GRADE = ("scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1,fps=30,"
         "unsharp=5:5:0.7:5:5:0,eq=contrast=1.10:saturation=1.30,"
         "curves=master='0/0 0.07/0 0.25/0.19 0.5/0.48 0.85/0.87 1/0.96'")

def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))

first_state_shot = next(i for i, s in enumerate(S) if s['state'] >= 0)
for i, sh in enumerate(S):
    n = F[i + 1] - F[i]; o = os.path.join(seg, f'{i:02d}.mp4')
    p = os.path.join(P['clips_dir'], sh['clip']); d = dur(p); sd = n / FPS
    inp = sh.get('in')
    if inp is None: inp = max(0, min(d * 0.35, d - sd - 0.15))
    assert inp + sd <= d + 0.01, f'shot {i}: {sh["clip"]} is {d:.2f}s, cannot take {sd:.2f}s from {inp:.2f}s'
    vf = GRADE + (f",vignette=angle={sh['vig']}" if sh.get('vig') else '') + (f",{sh['vf']}" if sh.get('vf') else '')
    if sh['state'] < 0: vf += ',fade=in:0:8'                       # title card rises out of black
    if i == first_state_shot: vf += ',fade=in:0:9:color=white'     # white flash into the first state
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{inp:.3f}', '-i', p, '-vf', vf, '-frames:v', str(n), '-an',
                    '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', o], check=True)
    print(f'{i:02d} st{sh["state"]:>2} {sh["clip"]:<14} in {inp:6.2f} {n:3d}f  {sh.get("subject", "")}', flush=True)

lst = os.path.join(seg, 'list.txt')
open(lst, 'w').write(''.join(f"file '{i:02d}.mp4'\n" for i in range(len(S))))
body = os.path.join(seg, 'body.mp4')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', body], check=True)

# state spans in seconds
spans = {}
for i, sh in enumerate(S):
    k = sh['state']; a, b = C[i], C[i + 1]
    spans[k] = (min(a, spans.get(k, (a, b))[0]), max(b, spans.get(k, (a, b))[1]))
title_end = spans[-1][1]
nt = int(open(os.path.join(ov, 'title_frames.txt')).read())
t0 = 0.2  # title reveal starts
inputs = ['-i', body, '-framerate', '30', '-i', os.path.join(ov, 'title_%03d.png'),
          '-loop', '1', '-i', os.path.join(ov, f'title_{nt - 1:03d}.png'),
          '-loop', '1', '-i', os.path.join(ov, 'chrome.png'), '-loop', '1', '-i', os.path.join(ov, 'badge.png')]
eps = 0.5 / FPS
fc = (f"[1]setpts=PTS-STARTPTS+{t0}/TB[tr];[0][tr]overlay=eof_action=pass:enable='between(t,{t0 - eps:.4f},{t0 + nt / FPS - eps:.4f})'[v0];"
      f"[v0][2]overlay=enable='between(t,{t0 + nt / FPS - eps:.4f},{title_end - eps:.4f})'[v1];"
      f"[v1][3]overlay[v2];[v2][4]overlay=enable='gte(t,{title_end - eps:.4f})'[v3]")
last = 'v3'; idx = 5
for k in sorted(x for x in spans if x >= 0):
    a, b = spans[k]
    inputs += ['-loop', '1', '-i', os.path.join(ov, f'label_{k}.png')]
    fc += f";[{last}][{idx}]overlay=enable='between(t,{a - eps:.4f},{b - eps:.4f})'[l{k}]"
    last = f'l{k}'; idx += 1
inputs += ['-i', P['bgm']]
subprocess.run(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-filter_complex', fc, '-map', f'[{last}]', '-map', f'{idx}:a',
                '-t', f'{C[-1]:.3f}', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-r', '30',
                '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out], check=True)
print('wrote', out)
