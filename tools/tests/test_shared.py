"""The math the tools share: a city's frame, and the rings of a finished square."""
import importlib,io,json
import numpy as np,pytest
from pyproj import Transformer
from shapely.geometry import GeometryCollection,LineString,MultiPolygon,Point,Polygon,box
import ckan,overture,relief,runpasses as P
from finished import Squares,each,rewrite
from volumes import joined,take_out
from tiles import area,corners,ground_edges,lane_lines,origin,own_side,pack,points,poly,polygons,run,steps,tile_of,walls,way

@pytest.fixture(params=['barcelona','roma'])
def frame(request,monkeypatch):
    monkeypatch.setenv('CITY',request.param)
    import frame
    return importlib.reload(frame)

def test_frame_starts_at_the_point_of_the_city(frame):
    assert frame.ll(frame.lon0,frame.lat0)==pytest.approx((0,0),abs=1e-3)

def test_frame_agrees_with_pyproj(frame):   # our series is cut short: in Rome it is up to 2 cm from pyproj's
    city=json.loads((P.ROOT/'cities'/frame.CITY/'frame.json').read_text())
    project=Transformer.from_crs('EPSG:4326',f'EPSG:{25800+city["zone"]}',always_xy=True)
    lon=city['lon']+np.array([-.08,0,.05]); lat=city['lat']+np.array([-.05,.03,.06])
    east,north=project.transform(lon,lat)
    assert frame.many(lon,lat)==pytest.approx(frame.loc(np.stack([east,north],1)),abs=.05)

def test_frame_goes_back_and_forth(frame):
    for point in [(0,0),(1234.5,-987.6),(-6000,4000)]:
        assert frame.loc([frame.utm(*point)])[0]==pytest.approx(point,abs=1e-5)

# x east, z south, in metres; a square with a hole
OUTLINE=[(410,-390),(450,-390),(450,-350),(410,-350)]; HOLE=[(420,-380),(420,-370),(430,-370),(430,-380)]; ORIGIN=np.array([400.,-400.])
def test_rings_are_packed_as_steps_of_decimetres():
    assert pack(Polygon(OUTLINE,[HOLE]),ORIGIN)==[[100,100,400,0,0,400,-400,0],[200,200,0,100,100,0,0,-100]]

def test_packed_rings_are_read_back():
    assert poly([[100,100,400,0,0,400,-400,0],[200,200,0,100,100,0,0,-100]],ORIGIN).equals(Polygon(OUTLINE,[HOLE]))

def test_road_audit_reads_and_writes_the_same_steps():
    import road_audit as R
    o=R.origin('1_-1'); assert o.tolist()==[4000,-4000]
    steps=[[100,100,400,0,0,400,-400,0]]
    assert list(R.encode(R.polygon(steps,o),o))==steps

def test_a_ring_is_read_as_a_list_of_points_or_as_an_array():
    steps=[100,100,400,0,0,400,-400]                        # half a step at the end is nothing
    assert origin('1_-1').tolist()==list(ORIGIN)
    assert points(steps,*ORIGIN)==[(410,-390),(450,-390),(450,-350)]
    assert points(steps[:6],*ORIGIN)==[tuple(p) for p in run(steps[:6],origin('1_-1')).tolist()]

def test_a_ring_too_small_to_pack_is_left_out():
    assert pack(Polygon([(400,-400),(400.01,-400),(400.01,-399.99)]),ORIGIN) is None

def test_road_audit_reads_edges_with_more_to_say(tmp_path,monkeypatch,capsys):
    import road_audit as R
    (tmp_path/'public/world').mkdir(parents=True)
    street=[1,1,1,100,'Street',[100,100,900,0],[0]]; tunnel=street+[0,1]
    (tmp_path/'public/world/0_0.json').write_text(json.dumps({'0_0':{'edges':[street,tunnel]}}))
    monkeypatch.setattr(R,'world',lambda:tmp_path/'public/world'); R.main(False)
    assert capsys.readouterr().out.startswith('1 lane paths checked')

def test_outlines_that_cross_themselves_keep_their_ground():
    bow=[0,0,100,100,0,-100,-100,100]                       # an hourglass: two triangles of 25 m2
    assert area([bow],(0,0)).area==pytest.approx(50)
    assert area([[0,0]],(0,0)).is_empty

def test_corners_leave_out_points_that_fall_together():
    ring=[(400,-400),(410,-400),(410.01,-400),(410,-390)]
    assert corners(Polygon(ring),ORIGIN)==[[0,0,100,0,0,100]]
    assert steps([(400,-400),(410,-390)],ORIGIN)==[0,0,100,100]

def test_walls_are_read_one_after_another():
    chain=[10,20,100,0,0,1, 0,50,3,2, 9999,300,300,-10,0,0,0]
    assert list(walls(chain))==[(10,20,100,0,0,1),(110,20,0,50,3,2),(300,300,-10,0,0,0)]
    assert list(walls([]))==[]

def test_the_lanes_of_a_street():
    street=[0,0,0,80,'Street',[0,0,1000,0,0,0],[15]]; tunnel=[*street,None,1]
    assert ground_edges({'edges':[street,tunnel]})==[street] and ground_edges({})==[]
    assert way(street,(0,0)).tolist()==[[0,0],[100,0]]      # no point twice in a row
    assert sorted(l.coords[0][1] for l in lane_lines(street,(0,0)))==[-1.5,1.5]
    assert own_side([0,2.5],8)==[1.5,2.5] and own_side([0],4)==[1]

def test_polygons_of_whatever_a_cut_leaves():
    mixed=GeometryCollection([Point(0,0),MultiPolygon([box(0,0,1,1),box(2,0,3,1)]),LineString([(0,0),(1,1)]),Polygon()])
    assert [p.area for p in polygons(mixed)]==[1,1]

def test_tiles_are_found_by_place():
    assert [tile_of(*p) for p in((0,0),(-1,399),(400,-401))]==['0_0','-1_0','1_-2']

def test_heights_are_steps_along_the_rows():
    h=np.array([[5,7,4],[6,6,9]]); assert relief.steps(h)==[5,2,-3,1,0,3]
    assert relief.grid(relief.steps(h),3,2).tolist()==h.tolist()

def test_squares_are_written_whole_and_only_those_that_changed(tmp_path):
    for name in('0_0','1_-1','far-0_0'): (tmp_path/f'{name}.json').write_text('{"%s":{"name":"Gr\u00e0cia"}}'%name)
    (tmp_path/'city.json').write_text('{}')
    squares=Squares(tmp_path); assert sorted(squares.tiles)==['0_0','1_-1']==[k for k,_ in each(tmp_path)]
    squares.tiles['1_-1']['lamps']=[[1,2]]; assert squares.save({'1_-1'})==1
    assert (tmp_path/'1_-1.json').read_text()=='{"1_-1":{"name":"Gràcia","lamps":[[1,2]]}}'
    assert sorted(p.name for p in tmp_path.iterdir())==['0_0.json','1_-1.json','city.json','far-0_0.json']

def test_rewrite_keeps_the_last_line_break(tmp_path):
    for end in('','\n'):
        (tmp_path/'a.json').write_text('[1]'+end); rewrite(tmp_path/'a.json',['é']); assert (tmp_path/'a.json').read_text()=='["é"]'+end

def test_volumes_that_touch_are_one_group():
    assert joined(6,[(0,3),(3,5),(1,2)])==[[0,3,5],[1,2],[4]]

def test_what_the_lists_say_goes_with_a_house():
    unit=lambda house:[30,1,house,0,0,0,[],[]]
    tile={'units':[unit(7),unit(8),unit(8),unit(9)],'setbacks':{'0':1,'3':2}}
    places={'0_0':[[],[],[],[[0,5],[3,6]]]}; uses={'0_0':[[7,14]]}; ages={'0_0':'abc'}
    assert take_out('0_0',tile,{0,1},places,uses,ages)==({2:0,3:1},1)
    assert [u[2] for u in tile['units']]==[8,9] and tile['setbacks']=={'1':2} and places['0_0'][3]==[[1,6]] and uses=={} and ages=={'0_0':'bc'}

def test_rows_of_overture(tmp_path):
    row={'names':{'primary':'Parc'},'source_tags':[['surface','grass']]}; (tmp_path/'land.json').write_text(json.dumps({'rows':[row]}))
    assert overture.rows(tmp_path,'land')==overture.rows(str(tmp_path/'land.json'))==[row]
    assert (overture.name(row),overture.tags(row))==('Parc',{'surface':'grass'}) and (overture.name({'names':None}),overture.tags({}))==('',{})

def test_the_portal_is_read_page_by_page_and_again_if_it_fails(monkeypatch,tmp_path):
    asked=[]
    def urlopen(url,timeout):
        asked.append(url)
        if len(asked)==1: raise OSError('busy')
        if 'package_show' in url: answer={'resources':[{'id':'old','datastore_active':True,'created':'2024'},{'id':'new','datastore_active':True,'last_modified':'2026'},{'id':'pdf'}]}
        else: at=int(url.split('offset=')[1].split('&')[0]); answer={'total':3,'records':[{'n':n} for n in range(at,min(3,at+2))]}
        return io.StringIO(json.dumps({'result':answer}))
    monkeypatch.setattr(ckan.urllib.request,'urlopen',urlopen); monkeypatch.setattr(ckan.time,'sleep',lambda s:None)
    assert ckan.newest('trees')['id']=='new' and ckan.records('new')==[{'n':0},{'n':1},{'n':2}]
    n=len(asked); assert ckan.table(tmp_path,'trees')==ckan.table(tmp_path,'trees') and len(asked)==n+3      # asked for once, then kept

def test_what_the_tools_import_from_each_other_exists():
    """The linter looks at one file at a time and does not see a name that another file no longer has."""
    import ast,collections
    files=[f for f in [*P.TOOLS.rglob('*.py'),*P.ROOT.glob('cities/*/tools/**/*.py')] if '.venv' not in f.parts]
    trees={f:ast.parse(f.read_text(encoding='utf-8')) for f in files}; named=collections.defaultdict(list)
    for f in files: named[f.stem].append(f)
    def has(f,seen=()):
        for n in ast.walk(trees[f]):
            if isinstance(n,(ast.FunctionDef,ast.ClassDef)): yield n.name
            elif isinstance(n,ast.Name) and isinstance(n.ctx,ast.Store): yield n.id
            elif isinstance(n,(ast.Import,ast.ImportFrom)):
                for a in n.names:
                    if a.name!='*': yield (a.asname or a.name).split('.')[0]
                    else: yield from (v for g in named[n.module] if g not in seen for v in has(g,(*seen,f)))
    missing=[f'{f.name}: {a.name} of {n.module}' for f,t in trees.items() for n in ast.walk(t) if isinstance(n,ast.ImportFrom) and n.module in named
        for a in n.names if a.name!='*' and not any(a.name in has(g) for g in named[n.module])]
    assert not missing
