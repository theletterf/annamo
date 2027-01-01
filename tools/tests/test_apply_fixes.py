import glob,inspect,json,os

from apply_fixes import STEPS,World
from repo import ROOT


def test_every_fix_names_steps_that_exist_with_what_they_take():
    files=glob.glob(os.path.join(ROOT,'cities','*','fixes','*.json'))
    assert files
    for path in files:
        with open(path,encoding='utf-8') as f: fixes=json.load(f)
        assert fixes['about'],path
        for step in fixes['steps']:
            given=dict(step); inspect.signature(STEPS[given.pop('do')]).bind(None,**given)


def test_a_square_is_written_back_as_it_was_read(tmp_path):
    (tmp_path/'0_0.json').write_text('{"1_1":{"trees":[[1,2,0]],"name":"Plaça"}}\n',encoding='utf-8')
    w=World(str(tmp_path)); assert w.square('1_1')['name']=='Plaça'; w.save()
    assert (tmp_path/'0_0.json').read_text(encoding='utf-8')=='{"1_1":{"trees":[[1,2,0]],"name":"Plaça"}}\n'
    assert w.square('9_9') is None


def test_a_roof_covers_a_yard_and_takes_the_walls_round_it():
    unit=[73,2,9,0,0,0,[[0,0,0,100,100,0,0,-100],[20,20,60,0,0,60,-60,0]],[0,0,0,100,5,1,100,0,5,1,9999,20,20,60,0,5,1]]
    class One: square=staticmethod(lambda key:{'units':[unit]})
    STEPS['cover'](One,[['0_0',9,15]]); assert unit[0]==150 and unit[6]==[[0,0,0,100,100,0,0,-100]] and unit[7]==[0,0,0,100,5,1,100,0,5,1]
