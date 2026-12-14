#!/usr/bin/env python3
"""Baixa as ruas em volta de um ponto (OpenStreetMap, grátis) e grava o mapa em metros.

  python3 ferramentas/mapa.py <latitude> <longitude> dados/mapas/meu.json [--raio 900] [--bruto arquivo.json]

x = leste, z = sul; a origem é o ponto pedido (o centro do terreno). --bruto usa um arquivo já baixado.
"""
import argparse, json, math, sys, time, urllib.parse, urllib.request
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument('lat', type=float); p.add_argument('lon', type=float); p.add_argument('saida')
p.add_argument('--raio', type=float, default=900); p.add_argument('--bruto')
# latitude e longitude negativas (Brasil) não são opções
a = p.parse_args()
if not (-85 < a.lat < 85 and -180 <= a.lon <= 180 and 100 <= a.raio <= 3000): sys.exit('mapa: latitude, longitude ou raio (100 a 3000 m) fora do limite.')
kx, kz = 111320 * math.cos(math.radians(a.lat)), 110574
if a.bruto: d = json.load(open(a.bruto, encoding='utf-8'))
else:
    c = f'({a.lat-a.raio/kz:.5f},{a.lon-a.raio/kx:.5f},{a.lat+a.raio/kz:.5f},{a.lon+a.raio/kx:.5f})'
    q = f'[out:json][timeout:60];(way["highway"]{c};way["leisure"="park"]{c};way["place"="square"]{c};nwr["amenity"="place_of_worship"]["name"]{c};);out geom;'
    d = None
    for i in range(4):
        try:
            r = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'maquete-mapa/1.0'})
            d = json.load(urllib.request.urlopen(r, timeout=90)); break
        except Exception as e:
            print(f'tentativa {i+1}: servidor do mapa ocupado ({e}).', file=sys.stderr)
            if i < 3: time.sleep(8 * 2 ** i)
    if d is None: sys.exit('mapa: o servidor não respondeu. Tente de novo em alguns minutos.')
L = {'motorway':16,'trunk':14,'primary':13,'secondary':12,'tertiary':10,'residential':8,'living_street':7,'unclassified':8,'trunk_link':7,'primary_link':7,'secondary_link':7,'service':4,'pedestrian':6,'footway':2}
xy = lambda g: [round((g['lon'] - a.lon) * kx, 1), round(-(g['lat'] - a.lat) * kz, 1)]
ruas, lugares = [], []
for e in d['elements']:
    t = e.get('tags', {}); h = t.get('highway')
    if h in L and e.get('geometry'):
        ruas.append({'nome': t.get('name'), 'tipo': h, 'largura': L[h], 'pontos': [xy(g) for g in e['geometry']]})
    elif not h and t.get('name') and e['type'] != 'relation':
        g = [xy(x) for x in e['geometry']] if e.get('geometry') else [xy(e)]
        lugares.append({'nome': t['name'], 'tipo': t.get('leisure') or t.get('amenity') or t.get('place'), 'centro': [round(sum(c) / len(g), 1) for c in zip(*g)], 'contorno': g if len(g) > 2 else None})
if not ruas: sys.exit('mapa: nenhuma rua encontrada nesse ponto. Confira a latitude e a longitude.')
json.dump({'credito': '© colaboradores do OpenStreetMap', 'unidade': 'metros; x=leste, z=sul; origem = terreno do prédio', 'ruas': ruas, 'lugares': lugares}, open(a.saida, 'w', encoding='utf-8'), ensure_ascii=False)
# sugestão de giro: alinha a frente com a rua mais próxima que tem nome
def perto(p0, p1):
    dx, dz = p1[0]-p0[0], p1[1]-p0[1]; l = dx*dx+dz*dz or 1; k = max(0, min(1, -(p0[0]*dx+p0[1]*dz)/l))
    return math.hypot(p0[0]+k*dx, p0[1]+k*dz), math.degrees(math.atan2(dz, dx)), (p0[0]+k*dx, p0[1]+k*dz)
com_nome = [(*perto(*s), r['nome'], r['largura']) for r in ruas if r['nome'] and r['tipo'] not in ('footway', 'service') for s in zip(r['pontos'], r['pontos'][1:])]
print(f'{len(ruas)} ruas e {len(lugares)} lugares → {a.saida}')
if com_nome:
    m = min(com_nome, key=lambda v: v[0]); ang = (m[1] + 90) % 180 - 90
    if abs(ang) > 45: print(f'rua mais próxima: {m[3]}, a {m[0]:.0f} m; ela corre no sentido norte-sul.')
    else: print(f'rua mais próxima: {m[3]}, a {m[0]:.0f} m; sugestão para a ficha: "giro_graus": {ang + (180 if m[2][1] < 0 else 0):.0f}')
    if m[0] < m[4] / 2 + 8: print('aviso: o ponto está perto demais da rua; o prédio pode cair em cima dela. Mova o ponto para dentro do quarteirão.')
