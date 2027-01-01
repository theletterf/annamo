"""The ways along the streets (tools/lib/routing.py) and the course of the marathon (tools/world/build_marathon.py), in a made-up town."""
import json,math
import pytest
import build_marathon as B,routing as W

def street(n,a,b,joins,**more):
    return dict(subtype='road',**{'class':'residential'},geometry=dict(coordinates=[a,b]),connectors=[dict(at=t,connector_id=c) for t,c in joins])|more
# Two long streets, 100 m apart, with three streets between them. A dead end leaves the first one.
ROWS=[street(1,(20,50),(720,50),[(0,'a'),(3/7,'b'),(1,'c')]),street(2,(20,150),(720,150),[(0,'d'),(3/7,'e'),(1,'f')]),
      street(3,(20,50),(20,150),[(0,'a'),(1,'d')]),street(4,(320,50),(320,150),[(0,'b'),(1,'e')]),street(5,(720,50),(720,150),[(0,'c'),(1,'f')])]
ONE_WAY=[dict(access_type='denied',when=dict(heading='backward'))]

@pytest.fixture
def town(tmp_path,monkeypatch):
    """Where the made-up streets and squares lie. Places are given in metres in place of degrees."""
    monkeypatch.setattr(W.frame,'ll',lambda x,z:(x,z)); monkeypatch.setattr(W.frame,'many',lambda x,z:list(zip(x,z)))
    (tmp_path/'city.json').write_text(json.dumps(dict(tiles=[[0,0],[1,0]]))); (tmp_path/'segment.json').write_text(json.dumps(dict(rows=ROWS)))
    return tmp_path
def streets(town,rows=ROWS,**how):
    (town/'segment.json').write_text(json.dumps(dict(rows=rows))); return W.Streets(str(town),town,**how)
def way(s,a,b,back=None): return s.route(s.snap(*a),s.snap(*b),back)[0]

def test_the_shortest_way_follows_the_streets(town):
    P=way(streets(town,closed=True),(100,50),(400,150)); assert W.length(P)==pytest.approx(400) and P[0]==(100,50) and P[-1]==(400,150)
def test_nobody_passes_a_place_that_is_shut(town):
    P=way(streets(town,closed=True,shut=[(320,100)]),(100,50),(400,150)); assert W.length(P)==pytest.approx(80+100+380)
def test_traffic_keeps_right_and_runners_take_the_middle(town):
    assert way(streets(town),(100,50),(200,50))[0]==(100,51.1) and way(streets(town,closed=True),(100,50),(200,50))[0]==(100,50)
def test_a_one_way_street_is_run_both_ways_only_when_closed(town):
    rows=[ROWS[0]|dict(access_restrictions=ONE_WAY),*ROWS[1:]]
    assert W.length(way(streets(town,rows),(250,50),(100,50)))>400 and W.length(way(streets(town,rows,closed=True),(250,50),(100,50)))==pytest.approx(150)
def test_to_turn_back_costs_more_than_a_way_round_the_block(town):
    s=streets(town,closed=True); A,Z=s.snap(180,50),s.snap(170,150); assert s.route(A,Z)[0][1]==(320,50) and s.route(A,Z,(A[1],-1))[0][1]==(20,50)
@pytest.mark.parametrize('more',[dict(subtype='rail'),{'class':'motorway'},dict(subclass='driveway'),dict(road_flags=[dict(values=['is_tunnel'])]),dict(access_restrictions=[dict(access_type='denied')])])
def test_tunnels_and_private_ways_are_no_streets(more): assert W.open_to(ROWS[0],W.COST) and not W.open_to(ROWS[0]|more,W.COST)
def test_a_thin_line_keeps_its_corners(): assert W.thin([(0,0),(5,.1),(10,0),(10,10)],.6)==[(0,0),(10,0),(10,10)]

def test_a_detour_to_the_other_side_is_cut_but_not_a_turning_point():
    P=B.even([(0,0),(100,0),(100,60),(103,60),(103,0),(200,0)]); cut=B.shorten(P,[]); assert max(z for _,z in cut)<20
    assert max(z for _,z in B.shorten(P,[(100,60)]))>=55
def test_the_line_keeps_off_a_parapet_on_the_side_of_the_road():
    line=[(x,0.) for x in range(0,50,5)]; wall=[([1],(x,.5),(x+10,.5)) for x in range(0,50,10)]
    assert {round(z,2) for _,z in B.clear(line,wall)}=={.5-B.BESIDE} and B.clear(line,[([5],a,b) for _,a,b in wall])==line
def test_the_end_of_a_bridge_is_opened_and_no_other_wall():
    end,far,along=([1],(0,0),(4,0)),([1],(40,0),(44,0)),([1],(0,0),(0,9))
    assert B.unblock([end,far,along],[(2,.3)])==1 and [e[0][0] for e in (end,far,along)]==[5,1,1] and B.unblock([far],[(2,.3)])==0

def square():
    """The roadways of the town as in a square of the map, in decimetres, and a bridge whose end closes the course."""
    edge=lambda n,a,b: [[a[0]*10,a[1]*10],n,0,80,0,[0,0,(b[0]-a[0])*10,(b[1]-a[1])*10]]
    return {'0_0':dict(edges=[edge(n,*r['geometry']['coordinates']) for n,r in enumerate(ROWS)],road=dict(w=[[2,20000,4600,20000,5400,0,0,0,0]]))}
def built(town,monkeypatch,km=.5):
    (town/'0_0.json').write_text(json.dumps(square())); plan=town/'plan.json'; monkeypatch.setattr(B,'SOURCE',plan); monkeypatch.setattr(B,'world',lambda:str(town))
    plan.write_text(json.dumps(dict(km=km,water=150,stages=['West','East'],course=[['Start',60,50],['Finish',700,50]],open=[[200,50]]))); B.main(str(town))
    return json.loads((town/'marathon.json').read_text())
def test_the_course_is_closed_to_traffic_and_to_the_runner(town,monkeypatch):
    out=built(town,monkeypatch); line=list(zip(out['line'][::2],out['line'][1::2])); rows=list(zip(*[iter(out['fences'])]*4)); cars=list(zip(*[iter(out['cars'])]*3))
    assert W.length(line)==pytest.approx(500,abs=1) and {z for _,z in line}=={50}
    assert any(abs(x-320)<1 and 54<z<70 and n==4 for x,z,_,n in rows), 'a row across the street that meets the course'
    assert any(abs(x-320)<4 and z>58 for x,z,_ in cars) and all(abs(z-50)>=4.7 for _,z,*_ in rows), 'nothing stands in the way'
    assert any(x<100 and z<50 for x,z,*_ in rows) and any(x<100 and z>50 for x,z,*_ in rows), 'both sides of the start are lined'
    assert len(out['shield'])==1 and max(out['shield'][0][1::2])==pytest.approx(50+B.SHIELD,abs=.1)
    assert json.loads((town/'0_0.json').read_text())['0_0']['road']['w'][0][0]==5, 'the end of the bridge is open'
def test_arches_signs_and_tables_stand_along_the_course(town,monkeypatch):
    out=built(town,monkeypatch); many=lambda k,n:list(zip(*[iter(out[k])]*n)); arches=many('arches',5); tables=many('tables',4); rows=many('fences',4)
    assert [round(a[0]) for a in arches]==[60,310,560] and all(a[2]==0 and a[3]==a[4]>=3.5 for a in arches), 'where stages begin and end'
    assert [round(t[0]) for t in tables]==pytest.approx([210,360,510],abs=21) and all(5<=abs(t[3])<=B.REACH for t in tables) and out['signs']==[]
    assert all(B.clear_of((x,z+d),rows,.5) for x,z,_,d in tables), 'not in a row of barriers'
def test_an_arch_stands_in_the_middle_of_the_road():
    assert B.legs(6,6)==pytest.approx((5.65,5.65)) and B.legs(5,8)==pytest.approx((4.65,7.65)), 'as far from one kerb as from the other'
    left,right=B.legs(5,18); assert left>=3.2 and right<12, 'the runners still pass under it where the road is very wide on one side'
def test_a_stage_ends_on_a_straight_road_and_its_arch_keeps_off_a_house():
    course=B.Course.__new__(B.Course); course.P=[(5.*i,0.) for i in range(41)]+[(200.,5.*i) for i in range(1,40)]; course.cells={}; course.own=[(0,0,12)]*80
    course.trees={'raised':B.STRtree([B.Polygon([(0,-9),(190,-9),(190,-4.6),(0,-4.6)])]),'units':B.STRtree([B.Polygon([(100,3.5),(120,3.5),(120,20),(100,20)])])}
    a,mid,b=B.ends_of(course,2); assert (a,b)==(0,79) and 30<=mid<=37
    assert course.road(33)==[6,6] and course.road(22)==[6,3.2] and course.kerbs(22)==[4.75,B.LEAST]
def test_a_sign_goes_to_the_other_side_where_barriers_are():
    course=B.Course.__new__(B.Course); course.P=[(5.*i,0.) for i in range(60)]; course.cells={}; course.room=[[5,5]]*60; course.own=[(0,0,10)]*60
    for i,p in enumerate(course.P): course.cells.setdefault((p[0]//40,p[1]//40),[]).append(i)
    wall=lambda z:(150,z,0,60); at=lambda f:B.spot(course,150,lambda r:r+1,f)
    assert at([])==(150,0,0,6) and at([wall(6)])==(150,0,0,-6) and at([wall(6),wall(-6)]) is None
def test_a_course_that_is_too_short_is_refused(town,monkeypatch):
    with pytest.raises(SystemExit,match='only'): built(town,monkeypatch,km=3)
def test_a_city_without_a_marathon_has_none(town,monkeypatch,capsys):
    monkeypatch.setattr(B,'SOURCE',town/'none.json'); B.main(str(town)); assert 'no marathon' in capsys.readouterr().out
