"""Reel: ¿Cumplís años o tenés un evento en enero? Festejalo en Aldea.
Uso: python3 armar.py <uploads> <scratch>"""
import json, os, subprocess, sys
U, S = sys.argv[1], sys.argv[2]
AQUI = os.path.dirname(os.path.abspath(__file__))
V = os.path.abspath(os.path.join(AQUI, "..", "..", "videos", "public"))
os.makedirs(S, exist_ok=True)
def run(c): subprocess.run(c, check=True)
def hlg(p): return subprocess.run(["ffprobe","-v","error","-select_streams","v:0","-show_entries","stream=color_transfer","-of","csv=p=0",p],capture_output=True,text=True).stdout.strip()=="arib-std-b67"
TM = "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p,"
# (fuente, inicio, duración, etiqueta)   fuente .jpg = foto del predio
TOMAS = [
 ("70a36d20-WhatsApp_Video_2026-11-03_at_11.59.03_AM.mp4", 7.0, 1.7, None),
 ("91246ead-WhatsApp_Video_2026-11-03_at_11.58.59_AM.mp4", 4.5, 1.5, None),
 ("pileta-verano.jpg", 0, 1.15, "PILETA 💦"),
 ("8714c9ea-IMG_4542.mov", 1.0, 1.15, "AL AIRE LIBRE ☀️"),
 ("444630b3-IMG_5206.mov", 3.5, 1.15, "COMIDA RICA 🍖"),
 ("e66c1b49-WhatsApp_Video_2026-11-03_at_11.58.52_AM.mp4", 2.0, 1.15, "MÚSICA EN VIVO 🎸"),
 ("574e53e9-IMG_4943.mov", 2.2, 1.1, "FÚTBOL ⚽"),
 ("555015d1-IMG_4941.mov", 1.0, 1.1, "CUMPLES INFANTILES 🎈"),
 ("13ab3d7f-IMG_4947.mov", 2.3, 1.1, "DECORACIÓN 🎉"),
 ("37d1d246-IMG_0245.mov", 3.0, 1.15, "NOCHES ÚNICAS ✨"),
 ("fc61480f-IMG_4540.mov", 4.5, 1.15, "EN FAMILIA"),
 ("c57547ab-IMG_5283.mov", 3.5, 1.15, "CON AMIGOS"),
 ("aldea-pileta-tobogan.jpg", 0, 1.3, None),
 ("aee0614b-WhatsApp_Video_2026-11-03_at_11.59.06_AM.mp4", 6.5, 1.6, None),
]
FIN = 3.4
TXT = [  # textos grandes: (desde, hasta, html)
 (0.05, 1.7, '<div class="q">¿CUMPLÍS<br><span class="y">AÑOS</span> EN ENERO? 🎂</div>'),
 (1.7, 3.2, '<div class="q">¿TENÉS UN<br><span class="y">EVENTO ESPECIAL?</span></div>'),
]
t = 0; starts = []
for s in TOMAS: starts.append(t); t += s[2]
T_FIN = t; TOTAL = t + FIN
TXT.append((starts[12] + 0.05, starts[13], '<div class="q">FESTEJALO<br>EN <span class="y">ALDEA</span> ⛺</div>'))
TXT.append((starts[13] + 0.05, T_FIN, '<div class="q" style="font-size:118px">FECHAS<br><span class="y">DISPONIBLES</span><br>EN ENERO</div>'))
tags = [(starts[i] + 0.08, starts[i] + s[2], s[3]) for i, s in enumerate(TOMAS) if s[3]]
# ---- PNGs
html = f"""<!doctype html><html><head><meta charset=utf-8><style>
@font-face{{font-family:Anton;src:url(file://{V}/fonts/anton-latin-400-normal.woff2)}}
@font-face{{font-family:Arch;src:url(file://{V}/fonts/archivo-latin-800-normal.woff2);font-weight:800}}
@font-face{{font-family:IS;src:url(file://{V}/fonts/instrument-serif-latin-400-italic.woff2);font-style:italic}}
body{{margin:0;background:transparent}}.f{{width:1080px;height:1920px;position:relative}}
.q{{position:absolute;left:40px;right:40px;top:330px;text-align:center;font:400 150px/0.95 Anton;color:#fff;-webkit-text-stroke:12px #1E3226;paint-order:stroke fill;text-shadow:0 10px 30px rgba(0,0,0,.5)}}
.y{{color:#F2CA11}}
.t{{position:absolute;left:0;right:0;top:1400px;text-align:center}}
.t span{{display:inline-block;font:400 92px/1 Anton;letter-spacing:.02em;background:#F2CA11;color:#1E3226;padding:18px 44px 12px;border-radius:22px;transform:rotate(-2deg);box-shadow:0 10px 30px rgba(0,0,0,.4)}}
.fin{{background:radial-gradient(ellipse at 50% 40%,#2F4A38,#1E3226 65%,#142219);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#F4EFE3}}
.r{{position:absolute;inset:44px;border:5px solid rgba(242,202,17,.7);border-radius:32px}}
</style></head><body>"""
for k, (_, _, h) in enumerate(TXT): html += f'<div class=f id=q{k}>{h}</div>'
for k, (_, _, tx) in enumerate(tags): html += f'<div class=f id=g{k}><div class=t><span>{tx}</span></div></div>'
html += f"""<div class="f fin" id=fin><div class=r></div><img src="file://{V}/fotos/logo-aldea.png" style="height:190px">
<div style="font:italic 400 84px IS;color:#F2CA11;margin-top:34px">Tu festejo te espera</div>
<div style="font:400 140px/0.95 Anton;margin-top:14px">CUMPLES<br>Y EVENTOS<br><span style="color:#F2CA11">EN ENERO</span></div>
<div style="font:800 46px Arch;letter-spacing:.14em;margin-top:40px">ESCRIBINOS 👇</div>
<div style="margin-top:22px"><span style="display:inline-block;font:800 50px Arch;background:#F2CA11;color:#1E3226;padding:20px 48px;border-radius:999px">WhatsApp 351 530 8489</span></div>
<div style="font:800 34px Arch;letter-spacing:.14em;color:#F2CA11;margin-top:26px">@ALDEADEVALLE</div></div></body></html>"""
open(f"{S}/ov.html", "w").write(html)
ids = [f"q{k}" for k in range(len(TXT))] + [f"g{k}" for k in range(len(tags))] + ["fin"]
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1080,height:1920}}}});
await p.goto('file://{S}/ov.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
for(const id of {json.dumps(ids)}){{await p.locator('#'+id).screenshot({{path:'{S}/'+id+'.png',omitBackground:id!=='fin'}})}}await b.close()}})();"""
open(f"{S}/ov.js", "w").write(js); run(["node", f"{S}/ov.js"])
# ---- tomas
partes = []
for k, (src, a, d, _) in enumerate(TOMAS):
    o = f"{S}/v{k}.mp4"
    punch = "scale=w='trunc(1080*(1.0+0.14*exp(-t*9))/2)*2':h=-2:eval=frame,crop=1080:1920:x='(iw-1080)/2+if(lt(t,0.18),12*sin(t*100),0)':y='(ih-1920)/2+if(lt(t,0.18),9*cos(t*90),0)'"
    base = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,eq=saturation=1.15:contrast=1.05"
    if src.endswith(".jpg"):
        zp = f"scale=1296:2304:force_original_aspect_ratio=increase,crop=1296:2304,zoompan=z='1.0+0.08*on/{int(d*30)}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={int(d*30)}:s=1080x1920:fps=30"
        run(["ffmpeg","-loglevel","error","-y","-loop","1","-t",f"{d}","-i",f"{V}/fotos/{src}","-vf",f"{zp},eq=saturation=1.12,setsar=1,fade=t=in:d=0.1:color=white","-t",f"{d}","-c:v","libx264","-crf","17","-preset","fast","-pix_fmt","yuv420p","-r","30",o])
    else:
        p = f"{U}/{src}"
        vf = (TM if hlg(p) else "") + f"{base},{punch},setsar=1,fps=30" + (",fade=t=in:d=0.1:color=white" if k else "")
        run(["ffmpeg","-loglevel","error","-y","-ss",str(a),"-t",f"{d:.3f}","-i",p,"-vf",vf,"-an","-c:v","libx264","-crf","17","-preset","fast","-pix_fmt","yuv420p",o])
    partes.append(o)
run(["ffmpeg","-loglevel","error","-y","-loop","1","-t",str(FIN),"-i",f"{S}/fin.png","-vf","scale=1080:1920,setsar=1,fps=30,fade=t=in:d=0.15:color=white","-c:v","libx264","-crf","17","-pix_fmt","yuv420p",f"{S}/vfin.mp4"])
partes.append(f"{S}/vfin.mp4")
open(f"{S}/lista.txt","w").write("".join(f"file '{p}'\n" for p in partes))
run(["ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i",f"{S}/lista.txt","-c","copy",f"{S}/base.mp4"])
inp = ["-i", f"{S}/base.mp4"]; fc = []; last = "0:v"; n = 1
for k, (i, e, _) in enumerate(TXT):
    inp += ["-loop","1","-t",f"{e-i+0.05:.3f}","-framerate","30","-i",f"{S}/q{k}.png"]
    fc.append(f"[{n}:v]format=rgba,fade=t=in:st=0:d=0.1:alpha=1,setpts=PTS+{i:.3f}/TB[o{n}]")
    fc.append(f"[{last}][o{n}]overlay=0:0:enable='between(t,{i:.3f},{e:.3f})'[x{n}]"); last = f"x{n}"; n += 1
for k, (i, e, _) in enumerate(tags):
    inp += ["-i", f"{S}/g{k}.png"]
    fc.append(f"[{last}][{n}:v]overlay=0:0:enable='between(t,{i:.3f},{e-0.03:.3f})'[x{n}]"); last = f"x{n}"; n += 1
run(["ffmpeg","-loglevel","error","-y",*inp,"-filter_complex",";".join(fc),"-map",f"[{last}]","-c:v","libx264","-crf","19","-preset","slow","-pix_fmt","yuv420p",f"{S}/video.mp4"])
json.dump({"starts": starts, "fin": T_FIN, "total": TOTAL}, open(f"{S}/plan.json","w"))
print("OK", round(TOTAL,2), [round(x,2) for x in starts], round(T_FIN,2))
