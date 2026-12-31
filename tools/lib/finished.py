"""The finished squares of a city: the files 3_-2.json in its folder. Each holds a few tiles of 400 m by their key, such as `7_-3`."""
import json,os,re
from pathlib import Path
SQUARE=re.compile(r'-?\d+_-?\d+\.json')

def square_files(folder):
    """The paths of the squares, always in the same order."""
    return sorted(str(f) for f in Path(folder).iterdir() if SQUARE.fullmatch(f.name))

def each(folder):
    """The tiles of all squares, one square at a time: (key, tile). For scripts that only read."""
    for f in square_files(folder): yield from json.loads(Path(f).read_text()).items()

def dumps(data):
    """JSON as the game's files have it, without spaces."""
    return json.dumps(data,ensure_ascii=False,separators=(',',':'))

def rewrite(path,data):
    """Writes over a file of the city. A line break at its end stays."""
    path=Path(path); path.write_text(dumps(data)+('\n' if path.read_text().endswith('\n') else ''))

class Squares:
    """All the squares of a folder: `files` is what each holds, `tiles` all of that by key. Change the tiles in place, then `save`."""
    def __init__(self,folder):
        self.files={f:json.loads(Path(f).read_text()) for f in square_files(folder)}
        self.tiles={k:t for d in self.files.values() for k,t in d.items()}
    def save(self,keys=None):
        """Writes the squares that hold one of the tiles in `keys`, or all of them. Returns how many. All go aside first, so that a stop halfway spoils nothing."""
        todo=[f for f,d in self.files.items() if keys is None or not d.keys().isdisjoint(keys)]
        for f in todo: Path(f+'.part').write_text(dumps(self.files[f]))
        for f in todo: os.replace(f+'.part',f)
        return len(todo)
