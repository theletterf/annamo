"""Tables from an open data portal that runs CKAN, as most cities' do."""
import json,os,time,urllib.request
BARCELONA='https://opendata-ajuntament.barcelona.cat/data/api/3/action/'

def ask(query,api=BARCELONA):
    """The answer of the portal, which sometimes needs asking more than once."""
    for wait in(2,5,8,None):
        try:
            with urllib.request.urlopen(api+query,timeout=90) as answer: return json.load(answer)['result']
        except OSError:
            if wait is None: raise
            time.sleep(wait)

def resources(name,api=BARCELONA):
    """The tables of a dataset, in the portal's order."""
    return [r for r in ask('package_show?id='+name,api)['resources'] if r.get('datastore_active')]

def newest(name,api=BARCELONA):
    """The table of a dataset that was changed last."""
    return sorted(resources(name,api),key=lambda r:r.get('last_modified') or r.get('created') or '')[-1]

def records(resource,fields='',api=BARCELONA):
    """All the rows of a table. `fields`: only these columns, with commas."""
    found=[]; total=1
    while len(found)<total:
        page=ask(f'datastore_search?resource_id={resource}&limit=32000&offset={len(found)}&sort=_id'+(f'&fields={fields}' if fields else ''),api)
        total=page['total']; found+=page['records']
        if not page['records'] and len(found)<total: raise ValueError(f'{resource}: only {len(found)} of {total} rows came')
    return found

def table(work,name,fields='',api=BARCELONA):
    """The rows of a dataset's last table, fetched once and kept in WORK."""
    path=os.path.join(work,name+'.json')
    if not os.path.exists(path):
        found=records(resources(name,api)[-1]['id'],fields,api)
        with open(path,'w') as f: json.dump(found,f,ensure_ascii=False)
    with open(path) as f: return json.load(f)
