"""Barcelona's shops come from the city's census of ground floors, Open Data BCN (CC BY 4.0), instead of Overture's places:
it overrides tools/world/build_trades.py, which runs it. Its DATA is optional, a cached JSON list of API rows.
"""
import json
from pathlib import Path

import ckan
import frame

RESOURCE = '38babeec-5c47-43d3-84e7-b13a4b89004f'
FIELDS = 'Longitud,Latitud,Nom_Activitat,Nom_Local,SN_Carrer,Nom_Via'

# Row numbers are those of KINDS in src/buildings/trades.js. The first entry that starts
# the activity's name decides.
KINDS = [
    (-1, ('Locals buits',)),
    (0, ('Restaurants', 'Bars   /', 'Xocolateries', 'serveis de menjar i begudes')),
    (25, ('Bars especials', 'Activitats emmagatzematge', 'Activitats industrials', 'Fabricació', 'Maquinària', 'Música')),
    (1, ('Pa, pastisseria',)),
    (2, ('Llibres,',)),
    (3, ('Vestir', 'Merceria')),
    (4, ('Fruites i verdures',)),
    (5, ('Farmàcies',)),
    (7, ('Calçat i pell',)),
    (8, ('Perruqueries', "Centres d'estètica")),
    (9, ('Autoservei', 'Grans magatzems')),
    (10, ('Finances',)),
    (11, ('Activitats immobiliàries', 'Agències de viatge')),
    (12, ('Sanitat', 'Veterinaris', 'Serveis Socials')),
    (13, ('Serveis a les empreses', 'Associacions', 'Administració', 'Activitats de la construcció',
          'Activitats de transport', 'Serveis de telecomunicacions')),
    (14, ('Joieria', 'Òptiques', 'Drogueria', 'Herbolaris', 'Fotografia')),
    (15, ('Basars', 'Souvenirs', 'Parament ferreteria', 'Joguines', 'Esports', 'Begudes')),
    (16, ('Tintoreries', 'Arranjaments')),
    (17, ('Carn i Porc', 'Peix i marisc', 'Ous i aus')),
    (18, ('Floristeries',)),
    (19, ('Reparacions', 'Vehicles', 'Pàrquings', 'Combustibles', 'Manteniment')),
    (20, ('Tabac',)),
    (21, ('Ensenyament', 'Gimnàs', 'Equipaments', 'Altres equipaments')),
    (22, ('Mobles', 'Material equipament', 'Aparells domèstics')),
    (23, ('Serveis de menjar take away', 'Plats preparats')),
    (24, ('Informàtica', 'Locutoris', 'Arts gràfiques')),
]
# Phone repairs are filed with car repairs.
PHONES = ('MOBIL', 'MÒBIL', 'PHONE', 'MÓVIL')

def type_of(activity, name=''):
    for kind, starts in KINDS:
        if activity.startswith(starts):
            if kind == 19 and any(w in name.upper() for w in PHONES): return 24
            return kind
    # Hotels and whatever the census itself could not name.
    return 6

def shops(rows):
    street = [r for r in rows if r['SN_Carrer'] == 'Si']
    points = frame.many([float(r['Longitud']) for r in street],
                        [float(r['Latitud']) for r in street])
    for row, (x,z) in zip(street, points):
        kind = type_of(row['Nom_Activitat'], row['Nom_Local'])
        record = [round(x*10),round(z*10),kind]
        name = ' '.join(row['Nom_Local'].split())
        if kind >= 0 and 2 <= len(name) <= 48 and name.upper() not in ('SN','S/N','SENSE NOM','S.N.','N/A','SENSE RÈTOL','SENSE RETOL','S/NOM','NO CONSTA','SIN NOMBRE','-'):
            record.append(name)
        yield record

def records(data=None):
    return sorted(shops(json.loads(Path(data).read_text()) if data else ckan.records(RESOURCE,FIELDS)))
