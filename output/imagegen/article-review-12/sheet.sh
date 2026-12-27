#!/bin/bash
# sheet.sh OUT WIDTH COLS ids... : contact sheet of Astra's picks
o=$1 w=$2 c=$3; shift 3; a=()
for i in "$@"; do p=$(grep -o '"pick": [0-9]*' takes/$i/result.json | grep -o '[0-9]*'); a+=(-label "$i/$p" takes/$i/$p.png); done
magick montage -font "$(fc-match -f '%{file}' sans)" "${a[@]}" -resize ${w}x -tile ${c}x -geometry +5+4 -pointsize 16 $o
