# Arma el guion y el audio (latidos + monitor) del video de tension.
# Uso: python3 armar-tension.py <carpeta_con_los_mov>
import json, subprocess, sys, os, numpy as np, wave
SRC = sys.argv[1]; V = os.path.dirname(os.path.abspath(__file__)) + "/.."
SR = 44100
# (IMG, segundo de inicio, palabra que aparece)
TOMAS = [("0591",1.0,"ALGO"),("0589",0.6,""),("0352",1.2,"SE"),("0375",3.2,""),("0574",4.2,"VIENE"),
 ("0569",3.0,""),("0470",0.3,""),("0572",2.0,""),("0566",0.5,"RISAS"),("0580",0.6,""),("0585",0.6,"JUEGOS"),
 ("0434",1.0,"PILETA"),("0427",0.6,""),("0347",3.6,"FIESTA"),("0583",0.3,""),("0328",3.3,"¿LISTOS?")]
INTRO = 3.0
n = len(TOMAS) - 1
dur = list(np.linspace(1.8, 0.8, n).round(3)) + [1.6]
TIPOS = ["destello","zoom","glitch","barrido","giro"]
beats = [0.4, 1.4, 2.4]
tomas = []; t = INTRO
for i, ((img, ini, pal), d) in enumerate(zip(TOMAS, dur)):
    out = f"tension-{i:02d}.mp4"
    f = [x for x in os.listdir(SRC) if x.endswith(f"IMG_{img}.mov")][0]
    subprocess.run(["ffmpeg","-v","error","-y","-ss",str(ini),"-i",os.path.join(SRC,f),"-t",str(d+0.4),"-an",
        "-vf","scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30","-c:v","libx264","-crf","18","-pix_fmt","yuv420p",f"{V}/public/clips/{out}"],check=True)
    tomas.append({"clip": out, "inicio": round(t,3), "fin": round(t+d,3), "palabra": pal, "tipo": TIPOS[i % len(TIPOS)]})
    if i < n:
        beats += [round(t,3), round(t+d/2,3)]
    else:
        beats += [round(t + k*0.27,3) for k in range(6)]
    t += d
plano = round(t,3); revela = round(t + 1.3, 3); total = round(revela + 5.0, 3)
guion = {"segundos": total, "intro": INTRO, "tomas": tomas, "latidos": beats, "plano": plano, "revela": revela, "audio": "tension-latidos.wav"}
json.dump(guion, open(f"{V}/guiones/tension-escuela-verano.json","w"), ensure_ascii=False, indent=1)
# ---- audio
N = int(total*SR); a = np.zeros(N)
def add(sig, t0):
    i = int(t0*SR); j = min(N, i+len(sig)); a[i:j] += sig[:j-i]
def golpe(f0, largo, vol):
    tt = np.arange(int(largo*SR))/SR
    f = f0*(1+1.2*np.exp(-tt*40)); ph = 2*np.pi*np.cumsum(f)/SR
    return vol*np.sin(ph)*np.exp(-tt*18)*(1-np.exp(-tt*600))
def beep(f, largo, vol):
    tt = np.arange(int(largo*SR))/SR
    env = np.minimum(1, tt*400) * np.minimum(1, (largo-tt)*200)
    return vol*np.sin(2*np.pi*f*tt)*env
for k, b in enumerate(beats):
    prev = beats[k-1] if k else b-1
    gap = max(0.25, b - prev)
    add(golpe(58, 0.35, 0.95), b)
    add(golpe(52, 0.3, 0.6), b + min(0.2, gap*0.33))
    add(beep(1046, 0.07, 0.10), b)
add(beep(1046, revela - plano - 0.05, 0.16), plano)  # plano: pitido continuo
tt = np.arange(int(3.5*SR))/SR  # golpe final
add(0.95*np.sin(2*np.pi*(40+60*np.exp(-tt*6))*tt)*np.exp(-tt*1.6) + 0.25*np.random.default_rng(1).standard_normal(len(tt))*np.exp(-tt*9), revela)
a = np.tanh(a*1.3); a /= np.abs(a).max()*1.08
w = wave.open(f"{V}/public/sonidos/tension-latidos.wav","wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((a*32767).astype(np.int16).tobytes()); w.close()
print("total", total, "plano", plano, "revela", revela, "latidos", len(beats))
