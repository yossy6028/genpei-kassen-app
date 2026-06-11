#!/usr/bin/env python3
"""data/japan.geojson を簡略化して js/japan-data.js を生成する。

- Douglas-Peucker（tol=0.008度）でリングを簡略化
- 面積 0.004 平方度未満の小島を除去
- 出力は ES module（export default）
"""
import json
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'data', 'japan.geojson')
DST = os.path.join(ROOT, 'js', 'japan-data.js')

TOL = 0.008
MIN_AREA = 0.004


def ring_area(ring):
    s = 0.0
    n = len(ring)
    for i in range(n):
        x1, y1 = ring[i][0], ring[i][1]
        x2, y2 = ring[(i + 1) % n][0], ring[(i + 1) % n][1]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2.0


def douglas_peucker(pts, tol):
    if len(pts) < 3:
        return pts
    x1, y1 = pts[0]
    x2, y2 = pts[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy)
    maxd, idx = -1.0, 0
    for i in range(1, len(pts) - 1):
        if norm == 0:
            d = math.hypot(pts[i][0] - x1, pts[i][1] - y1)
        else:
            d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / norm
        if d > maxd:
            maxd, idx = d, i
    if maxd > tol:
        left = douglas_peucker(pts[:idx + 1], tol)
        right = douglas_peucker(pts[idx:], tol)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def main():
    with open(SRC) as f:
        gj = json.load(f)

    out_features = []
    for feat in gj['features']:
        geom = feat['geometry']
        polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
        new_polys = []
        for poly in polys:
            outer = poly[0]
            if ring_area(outer) < MIN_AREA:
                continue
            pts = [(round(p[0], 3), round(p[1], 3)) for p in outer]
            ring = douglas_peucker(pts, TOL)
            if len(ring) >= 4:
                new_polys.append([[list(p) for p in ring]])
        if new_polys:
            out_features.append({
                'type': 'Feature',
                'properties': {'name': feat['properties']['nam_ja'], 'id': feat['properties']['id']},
                'geometry': {'type': 'MultiPolygon', 'coordinates': new_polys},
            })

    result = {'type': 'FeatureCollection', 'features': out_features}
    js = 'const JAPAN_GEO = ' + json.dumps(result, ensure_ascii=False, separators=(',', ':')) + ';\nexport default JAPAN_GEO;\n'
    with open(DST, 'w') as f:
        f.write(js)
    print(f'features: {len(out_features)}, size: {len(js) // 1024} KB -> {DST}')


if __name__ == '__main__':
    main()
