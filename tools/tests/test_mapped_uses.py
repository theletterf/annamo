from shapely.geometry import box
from mapped_uses import uses

def test_registry_first_then_the_map_and_homes_stay_homes():
    houses={1:box(0,0,20,20),2:box(30,0,50,20),3:box(60,0,80,20),4:box(90,0,110,20),5:box(120,0,140,20)}
    known={2:11,3:17}
    buildings=[(box(0,0,20,15),'retail'),(box(30,0,50,20),'school'),(box(60,0,80,20),'office'),(box(120,0,140,20),'apartments')]
    grounds=[(box(85,-5,145,25),'school')]
    assert uses(houses,buildings,grounds,known)=={1:17,2:0,4:0}
