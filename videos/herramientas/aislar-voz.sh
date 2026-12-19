#!/bin/bash
# Aísla la voz y saca el ruido de fondo sin dejarla "robótica" (DeepFilterNet, red neuronal).
# Uso: bash herramientas/aislar-voz.sh entrada(video o audio) salida.wav [atenuación_dB, 100 = todo el ruido]
set -e
BIN="${DEEPFILTER_BIN:-/tmp/deep-filter}"
if [ ! -x "$BIN" ]; then
  curl -sSL -o "$BIN" https://github.com/Rikorose/DeepFilterNet/releases/download/v0.5.6/deep-filter-0.5.6-x86_64-unknown-linux-musl
  chmod +x "$BIN"
fi
T=$(mktemp -d)
ffmpeg -y -v error -i "$1" -vn -ac 1 -ar 48000 "$T/voz.wav"
"$BIN" -D -a "${3:-100}" -o "$T/out" "$T/voz.wav" >/dev/null 2>&1
ffmpeg -y -v error -i "$T/out/voz.wav" -af "highpass=f=70" "$2"
rm -rf "$T"
echo "listo: $2"
