#!/bin/sh
# Records the demo, cuts it and adds the voice-over: ./make.sh (or ./make.sh cut, to skip recording)
set -e
cd "$(dirname "$0")"
[ "$1" = cut ] || reshoot web storyboard.py takes/web.mp4
D=$(ffprobe -v error -show_entries format=duration -of csv=p=0 takes/web.mp4)
AT=$(echo "$D - 0.5" | bc)
# endcard.png is endcard.html, rendered
ffmpeg -v error -y -i takes/web.mp4 -loop 1 -framerate 60 -t 6.3 -i endcard.png -filter_complex "
 [0:v]scale=1920:1080:flags=lanczos,setsar=1,fps=60,format=yuv420p[a];
 [1:v]setsar=1,fps=60,format=yuv420p[b];
 [a][b]xfade=transition=fade:duration=0.5:offset=$AT[v]" -map "[v]" -c:v libx264 -preset slow -crf 18 -movflags +faststart takes/timbre-demo-silent.mp4
python3 mix.py
# The smaller copy the README links to (GitHub plays files up to 10 MB)
ffmpeg -v error -y -i takes/timbre-demo.mp4 -vf scale=1280:-2:flags=lanczos -r 30 -c:v libx264 -preset veryslow -crf 23 -pix_fmt yuv420p \
 -c:a aac -b:a 128k -map_metadata -1 -movflags +faststart timbre-demo.mp4
