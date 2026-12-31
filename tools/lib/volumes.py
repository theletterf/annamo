"""Changes to the volumes of a square that the city's other files have to follow."""

def joined(count,pairs):
    """Groups of the numbers below `count` that hang together through `pairs`, in order of their first member."""
    root=list(range(count)); groups={}
    def find(i):
        while root[i]!=i: root[i]=root[root[i]]; i=root[i]
        return i
    for a,b in pairs: root[find(a)]=find(b)
    for i in range(count): groups.setdefault(find(i),[]).append(i)
    return list(groups.values())

def take_out(key,tile,out,places,uses,ages):
    """Takes the volumes numbered `out` from a tile, and what places.json, uses.json and ages.json say by their number or for houses that go with them.
    Returns {old number: new number} of those that stay, and how many whole houses are gone."""
    units=tile['units']; order=list(dict.fromkeys(u[2] for u in units)); new={n:m for m,n in enumerate(n for n in range(len(units)) if n not in out)}
    tile['units']=[units[n] for n in new]; have={u[2] for u in tile['units']}
    if 'setbacks' in tile: tile['setbacks']={str(new[int(n)]):v for n,v in tile['setbacks'].items() if int(n) in new}
    if len(ages.get(key,''))==len(order): ages[key]=''.join(c for c,b in zip(ages[key],order) if b in have)
    if key in uses:
        uses[key]=[r for r in uses[key] if r[0] in have]
        if not uses[key]: del uses[key]
    if len(places.get(key,()))>3: places[key][3]=[[new[n],v] for n,v in places[key][3] if n in new]
    return new,len(order)-len(have)
