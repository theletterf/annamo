"""Barcelona's trees have the plaza they stand in for an address (Open Data BCN, arbrat-zona, CC BY 4.0): this reads them for
tools/passes/squares.py, which does the rest. WORK keeps what is fetched."""
import re,unicodedata
from ckan import table
import frame as G
# one plaza, one key: the map writes "Plaça de Sant Agustí Vell", the tree list "Pl Sant Agustí Vell, 3"
def key(n):
    n=unicodedata.normalize('NFD',n.split(',')[0].lower()); n=''.join(c for c in n if not unicodedata.combining(c)); n=re.sub(r"^(placa|placeta|pla|pl|plta)\b\.?",'',n)
    return ' '.join(w for w in re.split(r"[^a-z0-9]+",n) if w not in('','de','del','d','la','el','les','los','l','dels','en','i'))
def records(work):
    """[(address, x, z)] of the trees in a plaza"""
    r=[q for q in table(work,'arbrat-zona') if re.match(r'(Pl|Pla|Plta|Placeta|Plaça)\b',q.get('adreca') or '') and q['x_etrs89']]
    return [(q['adreca'],*p) for q,p in zip(r,G.loc([(float(q['x_etrs89']),float(q['y_etrs89'])) for q in r]))]
