"""Reading what tools/fetch/fetch_overture.py has fetched: a file for each layer, with a list of rows."""
import json,os

def rows(*path):
    """Of a folder and a layer, `rows(WORK,'land')`, or of a file, `rows('land.json')`."""
    path=os.path.join(*path)
    with open(path if path.endswith('.json') else path+'.json') as f: return json.load(f)['rows']

def name(row):
    """What the map calls it, or an empty string."""
    return (row.get('names') or {}).get('primary') or ''

def tags(row):
    """The tags of OpenStreetMap that came with it."""
    return dict(row.get('source_tags') or ())
