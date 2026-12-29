"""Build the compact metre-space park survey. See docs/beiyanhu.md for inputs."""
import gzip
import json
import sys
from itertools import groupby
from math import hypot
from pathlib import Path

import numpy as np
from shapely import box, get_parts, set_precision, unary_union
from shapely.geometry import LineString, Polygon
from shapely.ops import linemerge

elements = json.loads(Path(sys.argv[1]).read_text())['elements']
ways = {o['id']: o for o in elements if o['type'] == 'way'}
lake = next(o for o in elements if o['type'] == 'relation' and o['id'] == 20802743)


def project(p):
    return round((p['lon'] - 117.147) * 94686), round((31.814 - p['lat']) * 110880)


def points(o):
    return [p for p, _ in groupby(map(project, o["geometry"]))]


def coords(line):
    return [(round(x), round(z)) for x, z in line.coords]


outer = linemerge([points(m) for m in lake['members'] if m['role'] == 'outer'])
pools = sorted(outer.geoms, key=lambda l: -l.length)
assert len(pools) == 2 and all(l.is_ring for l in pools)
pools = [coords(l) for l in pools] + [points(ways[1510411868])]
islands = [points(m) for m in lake['members'] if m['role'] == 'inner']
assert len(islands) == 3 and Polygon(pools[0], islands).is_valid
park = Polygon(points(ways[875295672]))
path_ids = (
    1510411865, 1510411866, 1510411867, 1510411869, 1510411870,
    1525367051, 1525367052, 1525367060, 1525367061, 1525367062,
    1525367063, 1525367059, 1525367064, 1525367065, 1533853100)
paths = [points(ways[i]) for i in path_ids]
bridges = [i for i, key in enumerate(path_ids) if ways[key]['tags'].get('bridge') == 'yes']
# Keep the northern road verge traversable without taking a shortcut across the bay.
paths.append([paths[0][-1], (-399,-949), (-315,-949), (-175,-950), (-8,-950), paths[0][0]])
buildings = []
for w in ways.values():
    if not w.get('tags', {}).get('building') or len(w['geometry']) < 4:
        continue
    poly = Polygon(points(w))
    x, z = coords(poly.centroid)[0]
    if not (-1850 < x < 1850 and -2100 < z < 1700) or park.distance(poly) < 12 or poly.area < 45:
        continue
    tags = w['tags']
    use = tags['building']
    # Low sheds disappear behind the park belt. Keep outlying residential
    # estates and larger footprints to give each shore its own skyline.
    if not (-940 < x < 1160 and -1230 < z < 1170):
        # Keep the low street fronts in the gap between the estates and the hill.
        front = -2080 < z < -700 and 0 < x < 1800 and use in ('industrial', 'retail', 'school', 'house')
        if not (front and poly.area >= 115) and (poly.area < 240 or use not in ('residential', 'apartments', 'commercial', 'yes')):
            continue
    a, b, c = list(poly.minimum_rotated_rectangle.exterior.coords)[:3]
    kind = 1 if use in ('residential', 'apartments') else 2 if use in ('warehouse', 'industrial') else 0
    try:
        height = round(float(tags.get('height') or 3.1 * float(tags.get('building:levels', 0))))
    except ValueError:
        height = 0
    if not height and use == 'house' and z < -1230:
        height = 7
    buildings.append([x, z, round(b[0]-a[0]), round(b[1]-a[1]),
                      round(hypot(c[0]-b[0], c[1]-b[1])), kind, height])

# Render only the surface street network outside the playable park. Union the
# carriageways before clipping so neighbouring ways share their intersections.
# Include the Fushan Rd to Wangjiang West Rd approach in the skyline.
# These roads are scenery; only the paths inside the park are navigable.
extent = box(-1940, -1690, 1940, 1690).union(box(-460, -2240, 2350, -1500))
widths = {'motorway': 14, 'trunk': 12, 'primary': 11, 'secondary': 9, 'tertiary': 7}
lanes = []
for way in ways.values():
    tags = way.get('tags', {})
    kind = tags.get('highway')
    if tags.get('tunnel') == 'yes' or tags.get('layer', '0') != '0':
        continue
    if kind in ('service', 'residential'):
        # Only retain local streets on the approach. Exclude short driveways.
        line = points(way)
        if len(line) < 2 or LineString(line).length < 88 or not any(
                -2110 < z < -610 and 15 < x < 1710 for x, z in line):
            continue
        width = 6 if kind == 'service' else 8
    elif kind in widths:
        width = widths[kind]
    else:
        continue
    if tags.get('lanes', '').isdigit():
        width = min(19, max(5, 3.3 * int(tags['lanes']) + .6))
    if kind == 'tertiary' and 'oneway' not in tags:
        width = max(10, width)
    line = points(way)
    if len(line) < 2:
        continue
    lane = LineString(line).simplify(1.65)
    lanes.append(lane.buffer(width/2, cap_style='flat', join_style='bevel'))
# Match the rectangular footprints used by the game, including the parapets.
frames = []
for x, z, u, v, span, _, _ in buildings:
    k = span/hypot(u, v)
    frames.append(Polygon([(x+(a*u-b*v*k)/2, z+(a*v+b*u*k)/2)
                           for a, b in ((1, 1), (-1, 1), (-1, -1), (1, -1))]))
blocks = unary_union(frames)
mask = unary_union([park.buffer(14.5), blocks.buffer(3, join_style='mitre')])
paved = unary_union(lanes).intersection(extent).difference(mask).simplify(.8)
asphalt = set_precision(paved, 1)
kerbs = asphalt.buffer(1, join_style='bevel').difference(asphalt)


def rings(shape):
    return [[coords(l)[:-1] for l in (p.exterior, *p.interiors)]
            for p in get_parts(shape) if p.area > 30]


# Space the tree belts along real verges, leaving crossings and facades open.
verge = asphalt.buffer(5, join_style='bevel').boundary.intersection(box(-1120, -1170, 1130, 1060).union(box(-290, -2200, 1860, -1000)))
verge = verge.difference(mask.buffer(4, join_style='mitre'))
trees = [coords(l.simplify(1.3)) for l in get_parts(verge) if l.length >= 48]
streets = dict(surface=rings(asphalt), kerbs=rings(kerbs), trees=trees)

# Sample alternate rows and columns of the original grid, in metres above sea level.
height = np.frombuffer(gzip.open(sys.argv[2]).read(), dtype='>i2').reshape(3601,3601)
relief = height[512:638:2,525:724:2]
i, j = np.unravel_index(relief.argmax(), relief.shape)
assert 260 < relief.max() < 310
# Retain the native (~26 x 31 m) grid near the reservoir. Avoid confusing tree
# tops/buildings in the elevation data with individual landscape features.
near = height[636:705,501:560]
assert near.min() > 0 and near.max() < 100
data = dict(terrain=near.tolist(), corner=project(dict(lon=117+501/3600,lat=32-636/3600)),
            park=coords(park.exterior), pools=pools, islands=islands, paths=paths, bridges=bridges,
            dam=points(ways[1510411873]), buildings=buildings, streets=streets, relief=relief.tolist(),
            origin=project(dict(lon=117+525/3600,lat=32-512/3600)), step=[52.60333,61.6])
Path('web/beiyangeo.js').write_text(
    '// Generated by scripts/beiyanhu.py. © OpenStreetMap contributors (ODbL), AWS Terrain Tiles.\n'
    'const BeiyanGeo=' + json.dumps(data, separators=(',', ':')) + ';\n')
print('park hectares',park.area/10000,'water hectares',(sum(Polygon(l).area for l in pools)-
      sum(Polygon(l).area for l in islands))/10000, 'ring m',LineString(paths[0]).length+LineString(paths[-1]).length,
      'buildings',len(buildings),'bridges',bridges,'peak',data['origin'][0]+j*52.60333,data['origin'][1]+i*61.6,relief.max())
