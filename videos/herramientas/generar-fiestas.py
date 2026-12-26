"""Música ORIGINAL navideña (sin derechos de autor) para saludos de fiestas de Aldea.

Uso:  python3 herramientas/generar-fiestas.py
Crea: public/musica/fiestas-aldea.mp3  (~23 s, 88 bpm)
      Piano cálido + colchón + celesta con melodía propia + cascabeles suaves desde el compás 3,
      bajo redondo desde el compás 3 y final abierto en Do mayor con campana.
"""
import os
import subprocess
import wave

import numpy as np

SR = 44100
AQUI = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.join(AQUI, "..", "public")
rng = np.random.default_rng(25)

BPM = 88
T = 60 / BPM
COMPAS = 4 * T
LARGO = 8 * COMPAS + 2.0


def nota(m):
    return 440 * 2 ** ((m - 69) / 12)


def tt(seg):
    return np.arange(int(SR * seg)) / SR


def filtro(x, bajo=None, alto=None):
    n = len(x)
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1 / SR)
    g = np.ones_like(f)
    if alto:
        g *= 1 / np.sqrt(1 + (f / alto) ** 4)
    if bajo:
        g *= 1 / np.sqrt(1 + (bajo / np.maximum(f, 1e-3)) ** 4)
    return np.fft.irfft(X * g, n)


def pegar(pista, s, seg):
    i = int(seg * SR)
    if i >= len(pista):
        return
    n = min(len(s), len(pista) - i)
    pista[i : i + n] += s[:n]


def piano(m, largo, vel=1.0):
    t = tt(largo)
    f = nota(m)
    s = sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * (1.2 + k * 0.9)) for k, a in [(1, 1), (2, 0.45), (3, 0.2), (4, 0.1)])
    ataque = np.minimum(t / 0.004, 1)
    return s * ataque * vel


def celesta(m, largo=1.6, vel=1.0):
    t = tt(largo)
    f = nota(m)
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * f * 4.0 * t) * np.exp(-t * 6) + 0.15 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 4)
    return s * np.exp(-t * 3.2) * np.minimum(t / 0.002, 1) * vel


def colchon(ms, largo):
    t = tt(largo)
    s = np.zeros_like(t)
    for m in ms:
        for d in (-0.08, 0.08):
            f = nota(m) * 2 ** (d / 12)
            s += np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2 * t)
    env = np.minimum(t / 0.8, 1) * np.minimum((largo - t) / 0.8, 1)
    return filtro(s * env, alto=1800) / len(ms)


def bajo(m, largo):
    t = tt(largo)
    f = nota(m)
    s = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2 * t)
    return s * np.minimum(t / 0.01, 1) * np.exp(-t * 1.1)


def cascabel(largo=0.18, vel=1.0):
    t = tt(largo)
    r = rng.standard_normal(len(t))
    s = filtro(r, bajo=5000, alto=11000)
    jingle = 0.6 + 0.4 * np.sin(2 * np.pi * 38 * t)
    return s * np.exp(-t * 22) * jingle * vel


def campana(m, largo=4.0):
    t = tt(largo)
    f = nota(m)
    s = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in [(1, 1, 0.8), (2.0, 0.5, 1.2), (2.76, 0.4, 1.8), (5.4, 0.25, 3), (8.9, 0.12, 4)])
    return s * np.minimum(t / 0.002, 1)


def reverb(x, seg=2.4, mezcla=0.28):
    t = tt(seg)
    ir = rng.standard_normal(len(t)) * np.exp(-t * 3.0)
    ir = filtro(ir, alto=6000)
    n = len(x) + len(ir)
    y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[: len(x)]
    y /= np.max(np.abs(y)) + 1e-9
    return x * (1 - mezcla) + y * mezcla * np.max(np.abs(x))


n = int(LARGO * SR)
mus = np.zeros(n)
perc = np.zeros(n)

# acordes: C  G/B  Am  F  C  G  F  G->C
ACORDES = [
    (48, [60, 64, 67, 72]),
    (47, [59, 62, 67, 71]),
    (45, [57, 60, 64, 69]),
    (41, [57, 60, 65, 69]),
    (48, [60, 64, 67, 72]),
    (43, [59, 62, 67, 71]),
    (41, [57, 60, 65, 69]),
    (43, [59, 62, 65, 67]),
]
for c, (b, notas) in enumerate(ACORDES):
    t0 = c * COMPAS
    pegar(mus, colchon([x - 12 for x in notas[:3]], COMPAS + 0.6) * 0.18, t0)
    # piano: arpegio suave en corcheas
    patron = [0, 1, 2, 3, 2, 1, 2, 3]
    for i, p in enumerate(patron):
        pegar(mus, piano(notas[p], 2.2, 0.16 if i else 0.22), t0 + i * T / 2)
    pegar(mus, piano(b, 3.0, 0.22), t0)
    if c >= 2:
        pegar(mus, bajo(b - 12 if b > 44 else b, COMPAS) * 0.32, t0)
        pegar(mus, bajo(b - 12 if b > 44 else b, COMPAS / 2) * 0.2, t0 + 2.5 * T)

# melodía de celesta (original), en negras/corcheas
MELO = [
    # (compás, tiempo, nota, duración-en-tiempos)
    (0, 0, 76, 1), (0, 1, 79, 1), (0, 2, 84, 1.5), (0, 3.5, 83, 0.5),
    (1, 0, 81, 1), (1, 1, 79, 2),
    (2, 0, 76, 1), (2, 1, 77, 1), (2, 2, 79, 1), (2, 3, 81, 1),
    (3, 0, 77, 2), (3, 2, 76, 1), (3, 3, 74, 1),
    (4, 0, 76, 1), (4, 1, 79, 1), (4, 2, 84, 1.5), (4, 3.5, 86, 0.5),
    (5, 0, 83, 1), (5, 1, 79, 2), (5, 3, 81, 1),
    (6, 0, 84, 1), (6, 1, 81, 1), (6, 2, 77, 1), (6, 3, 81, 1),
    (7, 0, 79, 2), (7, 2, 83, 1), (7, 3, 86, 1),
]
for c, tb, m, d in MELO:
    pegar(mus, celesta(m, 1.8, 0.26), c * COMPAS + tb * T)
    pegar(mus, celesta(m + 12, 1.2, 0.05), c * COMPAS + tb * T + 0.01)

# cascabeles desde compás 2: corcheas con acento en 2 y 4
for c in range(2, 8):
    for i in range(8):
        v = 0.5 if i % 2 else 0.25
        if i in (2, 6):
            v = 0.8
        pegar(perc, cascabel(0.16, v * 0.22), c * COMPAS + i * T / 2 + rng.uniform(-0.006, 0.006))

# final: acorde de Do abierto + campana
fin = 8 * COMPAS
for m in [48, 60, 64, 67, 72, 76]:
    pegar(mus, piano(m, 3.5, 0.2), fin)
pegar(mus, colchon([48, 55, 64], 2.0) * 0.18, fin)
pegar(mus, campana(84, 3.5) * 0.18, fin)
pegar(mus, celesta(88, 2.0, 0.2), fin + 0.02)
for i in range(6):
    pegar(perc, cascabel(0.3, 0.12 * (1 - i / 6)), fin + i * 0.07)

mix = reverb(mus, 2.6, 0.3) + reverb(perc, 1.4, 0.2)
mix = filtro(mix, bajo=35)
env = np.ones(n)
f_out = int(1.6 * SR)
env[-f_out:] = np.linspace(1, 0, f_out) ** 1.5
env[: int(0.02 * SR)] = np.linspace(0, 1, int(0.02 * SR))
mix *= env
mix = np.tanh(mix / np.max(np.abs(mix)) * 1.3) * 0.89

st = np.stack([mix, np.roll(mix, int(0.011 * SR)) * 0.96 + mix * 0.04], axis=1)
pcm = (st * 32767).astype(np.int16)
tmp = os.path.join(PUBLIC, "musica", "_fiestas.wav")
with wave.open(tmp, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
out = os.path.join(PUBLIC, "musica", "fiestas-aldea.mp3")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", tmp, "-af", "loudnorm=I=-15:TP=-1.5:LRA=11", "-ar", "44100", "-b:a", "192k", out], check=True)
os.remove(tmp)
print(out, f"{LARGO:.1f}s")
