"""Reel Pretemporada de Verano Aldea. Uso: python3 armar.py <carpeta_uploads> <scratch>"""
import json, os, subprocess, sys
U, S = sys.argv[1], sys.argv[2]
AQUI = os.path.dirname(os.path.abspath(__file__))
V = os.path.join(AQUI, "..", "..", "videos", "public")
os.makedirs(S, exist_ok=True)
def run(c): subprocess.run(c, check=True)
TM = "zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p"
SEG = [  # archivo, in, out, subtitulos (src_i, src_f, texto), etiqueta
 ("c621baea-IMG_5539", 2.35, 6.50, [(2.58,3.35,"¿TU HIJO VIVE"),(3.35,4.65,"PARA EL <b>FÚTBOL</b>?"),(4.73,5.34,"ESTE VIDEO"),(5.34,6.0,"ES PARA <b>ÉL</b>")], None),
 ("81c21301-IMG_5540", 1.05, 5.15, [(1.24,2.18,"EN ENERO ARRANCAMOS"),(2.18,3.59,"UNA <b>PROPUESTA NUEVA</b>"),(3.59,5.15,"<b>PRETEMPORADA</b> DE FÚTBOL ⚽")], "NUEVO · ENERO 2027"),
 ("dadd44e2-IMG_5541", 0.75, 5.35, [(0.92,2.22,"UN ENTRENAMIENTO"),(2.22,3.72,"PENSADO PARA NIÑOS"),(3.72,5.35,"DE <b>7 A 14 AÑOS</b>")], "7 A 14 AÑOS"),
 ("677880fe-IMG_5544", 2.55, 11.25, [(2.74,3.6,"ESTO ES PARA"),(3.6,5.0,"<b>MEJORAR</b> EN VERANO"),(6.4,7.95,"<b>TRABAJO TÉCNICO</b> ⚽"),(8.02,9.64,"Y ENTRENAMIENTO"),(9.64,11.25,"<b>EN EL AGUA</b> 💦")], "TÉCNICA · FÍSICO · PILETA"),
 ("bb19f81a-IMG_5546", 1.65, 6.35, [(1.82,2.9,"PARA CHICOS"),(2.9,4.07,"QUE JUEGAN EN <b>CLUB</b>"),(4.07,4.97,"Y QUIEREN LLEGAR"),(4.97,6.35,"<b>A PUNTO</b> A LA TEMPORADA")], "PRETEMPORADA"),
 ("e467859f-IMG_5547", 1.95, 10.75, [(2.1,3.59,"LOS ENTRENAMIENTOS"),(3.59,4.96,"<b>DE LUNES A VIERNES</b>"),(4.96,5.81,"TURNO MAÑANA"),(5.81,6.72,"<b>DE 9 A 12 HS</b>"),(6.78,7.7,"Y POR LA TARDE"),(7.7,10.75,"<b>DE 16:30 A 19:30</b>")], "LUN A VIE"),
 ("3b7bcce6-IMG_5548", 0.45, 5.23, [(0.6,1.63,"LOS CUPOS SON"),(1.63,2.36,"<b>LIMITADOS</b>"),(2.36,3.51,"ASÍ QUE ANOTATE"),(3.51,5.23,"¡<b>ESCRIBINOS</b>! 👇")], "CUPOS LIMITADOS"),
]
FIN = 3.4
# ---- tiempos en la línea de tiempo
t = 0; subs = []; tags = []; starts = []
for f, a, b, ss, tag in SEG:
    starts.append(t)
    for i, e, tx in ss: subs.append((t + i - a, t + min(e, b) - a, tx))
    if tag: tags.append((t + 0.15, t + b - a, tag))
    t += b - a
T_FIN = t; TOTAL = t + FIN
json.dump({"subs": subs, "tags": tags, "starts": starts, "fin": T_FIN, "total": TOTAL}, open(f"{S}/plan.json", "w"), ensure_ascii=False)
# ---- PNGs con Playwright
html = f"""<!doctype html><html><head><meta charset=utf-8><style>
@font-face{{font-family:Anton;src:url(file://{V}/fonts/anton-latin-400-normal.woff2)}}
@font-face{{font-family:Arch;src:url(file://{V}/fonts/archivo-latin-800-normal.woff2);font-weight:800}}
@font-face{{font-family:IS;src:url(file://{V}/fonts/instrument-serif-latin-400-italic.woff2);font-style:italic}}
body{{margin:0;background:transparent}}.f{{width:1080px;height:1920px;position:relative}}
.s{{position:absolute;left:40px;right:40px;top:310px;text-align:center;font:400 104px/1 Anton;color:#fff;letter-spacing:.01em;
-webkit-text-stroke:10px #1E3226;paint-order:stroke fill;text-shadow:0 8px 24px rgba(0,0,0,.55)}}
.s b{{font-weight:400;color:#F2CA11}}
.t{{position:absolute;left:0;right:0;top:1470px;text-align:center}}
.t span{{display:inline-block;font:800 38px Arch;letter-spacing:.16em;background:#F2CA11;color:#1E3226;padding:14px 34px;border-radius:999px;box-shadow:0 6px 20px rgba(0,0,0,.35)}}
.fin{{background:radial-gradient(ellipse at 50% 40%,#2F4A38,#1E3226 65%,#142219);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#F4EFE3}}
.r{{position:absolute;inset:44px;border:5px solid rgba(242,202,17,.7);border-radius:32px}}
</style></head><body>"""
for k, (_, _, tx) in enumerate(subs): html += f'<div class=f id=s{k}><div class=s>{tx}</div></div>'
for k, (_, _, tx) in enumerate(tags): html += f'<div class=f id=g{k}><div class=t><span>{tx}</span></div></div>'
html += f"""<div class="f fin" id=fin><div class=r></div><img src="file://{V}/fotos/logo-aldea.png" style="height:200px">
<div style="font:italic 400 86px IS;color:#F2CA11;margin-top:30px">Pretemporada de verano</div>
<div style="font:400 150px/0.95 Anton;margin-top:10px">FÚTBOL<br><span style="color:#F2CA11">+ PILETA</span></div>
<div style="font:800 40px/1.5 Arch;letter-spacing:.08em;margin-top:40px">ENERO · LUNES A VIERNES<br>9 A 12 HS · 16:30 A 19:30 HS<br>7 A 14 AÑOS</div>
<div style="margin-top:46px"><span style="display:inline-block;font:800 46px Arch;background:#F2CA11;color:#1E3226;padding:18px 44px;border-radius:999px">WhatsApp 351 530 8489</span></div>
<div style="font:800 34px Arch;letter-spacing:.14em;color:#F2CA11;margin-top:24px">@ALDEADEVALLE</div></div></body></html>"""
open(f"{S}/ov.html", "w").write(html)
js = f"""const {{chromium}}=require('playwright');(async()=>{{const b=await chromium.launch();const p=await b.newPage({{viewport:{{width:1080,height:1920}}}});
await p.goto('file://{S}/ov.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
for(const id of {json.dumps([f's{k}' for k in range(len(subs))]+[f'g{k}' for k in range(len(tags))]+['fin'])}){{await p.locator('#'+id).screenshot({{path:'{S}/'+id+'.png',omitBackground:id!=='fin'}})}}await b.close()}})();"""
open(f"{S}/ov.js", "w").write(js); run(["node", f"{S}/ov.js"])
# ---- segmentos de video
partes = []
SOLO_OV = os.environ.get("SOLO_OV")
for k, (f, a, b, _, _) in enumerate(SEG if not SOLO_OV else []):
    d = b - a; o = f"{S}/v{k}.mp4"
    punch = "scale=w='trunc(1080*(1.0+0.12*exp(-t*8))/2)*2':h=-2:eval=frame,crop=1080:1920:x='(iw-1080)/2+if(lt(t,0.2),10*sin(t*90),0)':y='(ih-1920)/2+if(lt(t,0.2),8*cos(t*80),0)'"
    if k == 0:  # gancho: zoom hacia la pelota al final
        punch = f"scale=w='trunc(1080*(1.0+if(gt(t,{d-0.45}),(t-{d-0.45})*1.6,0))/2)*2':h=-2:eval=frame,crop=1080:1920"
    vf = f"{TM},scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,eq=saturation=1.12:contrast=1.04,{punch},setsar=1,fps=30"
    if k > 0: vf += ",fade=t=in:d=0.12:color=white"
    run(["ffmpeg","-loglevel","error","-y","-ss",str(a),"-t",f"{d:.3f}","-i",f"{U}/{f}.mov","-vf",vf,"-an","-c:v","libx264","-crf","17","-preset","fast","-pix_fmt","yuv420p",o])
    run(["ffmpeg","-loglevel","error","-y","-ss",str(a),"-t",f"{d:.3f}","-i",f"{U}/{f}.mov","-vn","-ac","1","-ar","48000","-af",f"afade=t=in:d=0.03,afade=t=out:st={d-0.04:.3f}:d=0.04",f"{S}/a{k}.wav"])
    partes.append(o)
if not SOLO_OV: run(["ffmpeg","-loglevel","error","-y","-loop","1","-t",str(FIN),"-i",f"{S}/fin.png","-vf","scale=1080:1920,setsar=1,fps=30,fade=t=in:d=0.15:color=white","-c:v","libx264","-crf","17","-pix_fmt","yuv420p",f"{S}/vfin.mp4"])
partes.append(f"{S}/vfin.mp4")
if not SOLO_OV: open(f"{S}/lista.txt","w").write("".join(f"file '{p}'\n" for p in partes))
run(["ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i",f"{S}/lista.txt","-c","copy",f"{S}/base.mp4"])
open(f"{S}/alista.txt","w").write("".join(f"file '{S}/a{k}.wav'\n" for k in range(len(SEG))))
run(["ffmpeg","-loglevel","error","-y","-f","concat","-safe","0","-i",f"{S}/alista.txt",f"{S}/voz_raw.wav"])
# ---- overlays
inp = ["-i", f"{S}/base.mp4"]; fc = []; last = "0:v"; n = 1
for k, (i, e, _) in enumerate(subs):
    inp += ["-loop", "1", "-t", f"{e-i+0.05:.3f}", "-framerate", "30", "-i", f"{S}/s{k}.png"]
    fc.append(f"[{n}:v]format=rgba,fade=t=in:st=0:d=0.1:alpha=1,setpts=PTS+{i:.3f}/TB[o{n}]")
    fc.append(f"[{last}][o{n}]overlay=0:0:enable='between(t,{i:.3f},{e:.3f})'[x{n}]"); last = f"x{n}"; n += 1
for k, (i, e, _) in enumerate(tags):
    inp += ["-i", f"{S}/g{k}.png"]
    fc.append(f"[{last}][{n}:v]overlay=0:0:enable='between(t,{i:.3f},{e-0.05:.3f})'[x{n}]"); last = f"x{n}"; n += 1
run(["ffmpeg","-loglevel","error","-y",*inp,"-filter_complex",";".join(fc),"-map",f"[{last}]","-c:v","libx264","-crf","19","-preset","slow","-pix_fmt","yuv420p",f"{S}/video_ov.mp4"])
print("OK", TOTAL, starts, T_FIN)
