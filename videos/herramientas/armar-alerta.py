"""Pista de audio para el video de alerta (reunión de familias): sirena, pitidos de alarma y bombo.
Uso: python3 herramientas/armar-alerta.py  → public/sonidos/alerta.wav (14,4 s)"""
import math, struct, wave, random
SR, DUR = 44100, 14.4
n = int(SR * DUR); buf = [0.0] * n
def add(t0, dur, f, vol=1.0):
    i0 = int(t0 * SR)
    for i in range(int(dur * SR)):
        if i0 + i >= n: break
        buf[i0 + i] += vol * f(i / SR, dur)
env = lambda t, d, a=0.005, r=0.05: min(1, t / a) * min(1, max(0, (d - t) / r))
# sirena (sube y baja) los primeros 2,7 s
ph = 0.0
for i in range(int(2.7 * SR)):
    t = i / SR; fr = 700 + 500 * (0.5 - 0.5 * math.cos(2 * math.pi * t / 0.9))
    ph += 2 * math.pi * fr / SR
    s = 0.6 * math.sin(ph) + 0.25 * math.sin(2 * ph) + 0.1 * math.sin(3 * ph)
    buf[i] += 0.32 * s * min(1, t / 0.05) * min(1, (2.7 - t) / 0.15)
# bombo
def kick(t, d):
    f = 50 + 120 * math.exp(-t * 30); return math.sin(2 * math.pi * f * t) * math.exp(-t * 7)
# pitido de alarma
def beep(f0):
    return lambda t, d: (math.copysign(1, math.sin(2 * math.pi * f0 * t)) * 0.3 + math.sin(2 * math.pi * f0 * t) * 0.7) * env(t, d)
# golpe de ruido (impacto)
def hit(t, d):
    return (random.uniform(-1, 1) * math.exp(-t * 18) * 0.6 + math.sin(2 * math.pi * 45 * t) * math.exp(-t * 4))
add(2.7, 1.2, hit, 0.9)                    # ESTE VIERNES
add(3.7, 1.2, hit, 0.9)                    # 11/12
add(4.4, 1.2, hit, 0.9)                    # 18 H
t = 2.7
while t < 11.4:                            # pulso: bombo cada 0,5 s y pitido doble cada 1 s
    add(t, 0.45, kick, 0.75)
    if round((t - 2.7) / 0.5) % 2 == 0:
        add(t, 0.09, beep(1760), 0.13); add(t + 0.13, 0.09, beep(1760), 0.13)
    t += 0.5 if t < 8.6 else 0.25          # acelera en la lista de temas
add(11.4, 2.5, hit, 1.0)                   # placa final
add(11.4, 1.6, lambda t, d: math.sin(2 * math.pi * (880 + 200 * t) * t) * math.exp(-t * 2.2), 0.18)
m = max(abs(x) for x in buf)
with wave.open('public/sonidos/alerta.wav', 'w') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(struct.pack('<h', int(32000 * x / m)) for x in buf))
print('ok')
