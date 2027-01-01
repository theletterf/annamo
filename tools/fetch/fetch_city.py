"""Saves the City of Barcelona's street inventories through its public data API (Open Data BCN, CC BY 4.0).
usage: python fetch_city.py outdir   -> one json of rows per table, newest edition of each"""
import json,sys,os,ckan,concurrent.futures as F
T='trams-aparcament-superficie infraestructures-inventari-pas-vianants infraestructures-tipologia-pas-vianants infraestructures-inventari-bancs infraestructures-inventari-pilones infraestructures-inventari-semafors infraestructures-tipologia-semafors infraestructures-inventari-senyalitzacio arbrat-zona arbrat-parcs estacions-bus taula-segimon'.split()
out=sys.argv[1]; os.makedirs(out,exist_ok=True)
def one(n):
    try:
        if os.path.exists(f'{out}/{n}.json'): return n,'kept'
        table=ckan.newest(n); r=ckan.records(table['id'])
        json.dump(dict(name=table['name'],rows=r),open(f'{out}/{n}.json','w'),ensure_ascii=False); return n,table['name'],len(r)
    except Exception as e: return n,'FAILED',str(e)[:120]
with F.ThreadPoolExecutor(2) as ex:
    for r in ex.map(one,T): print(*r,flush=True)
