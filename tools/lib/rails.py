"""Where the trams of a city run, as the game works it out from its tram.json (src/transit/tramNetwork.js)."""
import json,os,subprocess
import numpy as np
from repo import ROOT

def rails(world):
    """The tracks as arrays of points in metres of the city, one for each way. None in a city without trams."""
    if not os.path.exists(os.path.join(world,'tram.json')): return []
    js="import {readFileSync} from 'node:fs';import {tramNetwork} from './src/transit/tramNetwork.js';const {timetable}=tramNetwork(JSON.parse(readFileSync(process.argv[1])));console.log(JSON.stringify(timetable.paths.map(p=>p.flatMap(q=>[q[0],q[1]]))))"
    return [np.array(p).reshape(-1,2) for p in json.loads(subprocess.check_output(['node','--input-type=module','-e',js,os.path.join(world,'tram.json')],cwd=ROOT))]
