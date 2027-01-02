"""Builds one 800 m square of the game's world, as four 400 m tiles, from the city's own 1:1000 map and inventories, with Overture for the roads.
usage: python build_world.py I J cut_dir mtm_dir heights.npz plan.json out_dir      (tools/world/build_all.sh does the whole city)
A survey.pkl in place of mtm_dir, or a folder with one for every square (I_J.pkl), brings houses with measured heights and roadway as areas, already in the game's frame (cities/roma/tools/survey.py).
Space: metres, x east, z south, from Sepúlveda with Villarroel (tools/lib/frame.py). Lengths are written in decimetres, from each tile's corner.
Every object has a footprint and must find a free place of its own kind (pavement, or roadway along the kerb): never on a crossing, in a
building, in a traffic lane or on top of something else. What finds none is left out. tools/world/audit.py checks the result.

The work is in tools/world/square/, a file for each part. Each does its part of the square when it is loaded and hands on what the later ones
import from it. The order matters: who comes first gets the better place."""
import square.base        # the arguments, the frame, helpers for shapes
import square.sources     # the city's map
import square.houses
import square.ground      # roadway and pavement
import square.crossings
import square.room        # where things can stand
import square.posts       # trees, lamps, signals
import square.furniture   # stairs, stops, docks, containers, benches
import square.streets     # centre lines and lanes
import square.parking
import square.markings    # paint on the road, tables
import square.walls
import square.write
