#!/bin/sh
# A town too far off to be part of the city's map gets a world of its own, public/towns/ID/, in the city's frame. public/world is not touched.
#   PYTHON=python sh tools/world/faraway.sh WORK vic "Vic" BU.zip CP.zip
# BU.zip and CP.zip are the land registry's buildings and parcels of the whole town. WORK needs
#   overture/    fetch_overture.py of the town and a margin
#   relief.npz   fetch_relief.py 13 of the town and 8 km round it
#   plan.json    python tools/world/faraway.py plan WORK/overture WORK "Vic"   (it also prints the box in UTM 31N)
# and BOX="W S E N" is that box. Some 10 minutes.
set -e; P=${PYTHON:-python}; W=$(cd "$1" && pwd); ID=$2; TOWN=$3; BU=$4; CP=$5; R=$W/registry
export TOP=2000   # inland ground stands higher than anything in Barcelona
mkdir -p "$R"
[ -f "cities/barcelona/towns/cleared-$ID.json" ] && export CLEARED="$PWD/cities/barcelona/towns/cleared-$ID.json"
$P tools/fetch/catastro.py whole $BOX "$R" "$BU" "$CP"
$P tools/fetch/outlines.py level "$R" "$W/plan.json"
$P tools/fetch/outlines.py tall $BOX "$R"
$P tools/world/registry_survey.py survey "$W/overture" "$R" "$W"
$P tools/world/heights.py "$W/spots" "$W/relief.npz" "$W/plan.json" "$W/heights.npz"
$P tools/world/cut_city.py "$W/ov" "$W/none" "$W/plan.json" "$W/cut"
tools/world/build_all.sh $P "$W" "$W/sq" "$W/survey.pkl"
$P tools/world/audit.py "$W/sq" --fix
ORTHO=icgc $P tools/fetch/fetch_ortho.py "$W/plan.json" "$W/ortho.webp" 2
rm -rf "$W/world"; $P tools/world/build_far.py "$W/plan.json" "$W/heights.npz" "$W/relief.npz" "$W/ortho.webp" "$W/sq" "$W/world"
# The finishing passes write into public/world: they run in a copy of the repository that has the town there.
S=$W/stage; rm -rf "$S"; mkdir -p "$S/public/world"; cp -r cities data src package.json "$S/"; mkdir "$S/tools"; tar cf - --exclude=.venv --exclude=__pycache__ -C tools . | tar xf - -C "$S/tools"
cp -r "$W/world/." "$S/public/world/"; cp public/world/fronts.json "$S/public/world/"
# Places, shops and uses the way every other city gets them, not from Barcelona's own lists
rm "$S"/cities/barcelona/tools/places.py "$S"/cities/barcelona/tools/trades.py "$S"/cities/barcelona/tools/uses.py
cp "$S/cities/barcelona/towns/places-ca.json" "$S/cities/barcelona/places.json"
( cd "$S"; export PYTHONPATH="$S/tools/lib:$S/tools/world:$S/tools/passes"
  $P tools/world/faraway.py ready "$W"
  $P tools/passes/restand.py
  $P tools/world/build_places.py "$W/overture"
  $P tools/world/build_trades.py "$W/overture"
  $P tools/world/build_uses.py "$W/overture"
  $P tools/world/faraway.py finish "$W"
  $P tools/passes/twins.py --write
  $P tools/passes/clear_lanes.py --write
  $P tools/passes/build_lamps.py
  $P tools/world/horizon.py edge )
rm -rf "public/towns/$ID"; mkdir -p "public/towns/$ID"; cp -r "$S/public/world/." "public/towns/$ID/"
