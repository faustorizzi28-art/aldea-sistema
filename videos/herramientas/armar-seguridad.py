# Arma las 3 historias de seguridad (clips + guiones). Uso: python3 armar-seguridad.py <carpeta_mov>
import json, subprocess, sys, os
SRC = sys.argv[1]; V = os.path.dirname(os.path.abspath(__file__)) + "/.."
H = {
 "pileta": {"ceja": "SEGURIDAD EN LA PILETA", "titulo": "Al agua,\ntranquilos", "cierre": "Pileta todos los días,\nsiempre cuidada",
   "puntos": [("0434",3.4,"2 guardavidas a la mañana y 1 a la tarde"),("0434",0.4,"Pileta chica para los más chicos"),
              ("0427",0.3,"Entran por grupo, siempre con su profe"),("0470",1.0,"Nadie entra al agua sin guardavidas")]},
 "cuidado": {"ceja": "EL CUIDADO DE TUS HIJOS", "titulo": "Cada chico,\ncuidado", "cierre": "Tus hijos,\nen buenas manos",
   "puntos": [("0580",1.0,"Grupos por edad, cada uno con su profe"),("0566",0.5,"Sala de 2 y 3 con su seño"),
              ("0583",0.3,"Asistencia en la app, todos los días"),("0585",3.0,"Retiro solo con adultos autorizados y DNI")]},
 "equipo": {"ceja": "NUESTRO EQUIPO", "titulo": "Personal\ncapacitado", "cierre": "Un equipo que\ncuida y acompaña",
   "puntos": [("0574",4.0,"Profes con experiencia trabajando con chicos"),("0569",2.5,"Coordinación presente todo el día"),
              ("0572",1.0,"Apto médico de cada chico antes de empezar"),("0347",3.6,"Fotos y novedades del día en la app")]},
}
PUNTO = 2.6
for nombre, h in H.items():
    pts = []
    for k, (img, ini, txt) in enumerate(h["puntos"]):
        out = f"seg-{nombre}-{k}.mp4"
        f = [x for x in os.listdir(SRC) if x.endswith(f"IMG_{img}.mov")][0]
        subprocess.run(["ffmpeg","-v","error","-y","-ss",str(ini),"-i",os.path.join(SRC,f),"-t",str(PUNTO+0.3),"-an",
          "-vf","scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30","-c:v","libx264","-crf","18","-pix_fmt","yuv420p",f"{V}/public/clips/{out}"],check=True)
        pts.append({"clip": out, "texto": txt})
    g = {"ceja": h["ceja"], "titulo": h["titulo"], "cierre": h["cierre"], "puntos": pts, "intro": 1.8, "punto": PUNTO, "final": 2.6}
    json.dump(g, open(f"{V}/guiones/seguridad-{nombre}.json","w"), ensure_ascii=False, indent=1)
print("ok")
