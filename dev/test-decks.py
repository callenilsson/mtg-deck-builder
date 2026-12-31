"""Test decks for every test: the fixture (dev/fixtures/decks.json) with drawn pictures instead of Scryfall's (the test machine has no internet), and invented people with decks of their own.
Usage: python3 dev/test-decks.py IN OUT"""
import json, sys, hashlib
src, out = sys.argv[1:3]
d = json.load(open(src, encoding='utf-8')); decks = list(d['decks'].values()); main, empty = decks[0], decks[1]
def pic(name, w, h):
    a = int(hashlib.md5(name.encode()).hexdigest()[:4], 16) % 360
    return ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='{w}' height='{h}'%3E%3Cdefs%3E%3ClinearGradient id='g' x2='1' y2='1'%3E%3Cstop stop-color='hsl({a} 45%25 45%25)'/%3E%3Cstop offset='1' stop-color='hsl({b} 50%25 18%25)'/%3E"
            "%3C/linearGradient%3E%3C/defs%3E%3Crect width='{w}' height='{h}' fill='url(%23g)'/%3E%3Ccircle cx='{x}' cy='{y}' r='{r}' fill='hsl({c} 60%25 65%25)'/%3E%3C/svg%3E").format(w=w, h=h, a=a, b=(a + 60) % 360, c=(a + 30) % 360, x=w // 2, y=h * 41 // 100, r=w * 15 // 100)
def draw(card):
    if not card: return
    for face in (card, card.get('back')):
        if not isinstance(face, dict): continue
        n = face.get('name') or card.get('name', '')
        for k in ('img', 'large', 'art'):
            if face.get(k): face[k] = pic(n, 300, 220) if k == 'art' else pic(n, 300, 419)
for k in decks:
    draw(k.get('commander')); draw(k.get('partner'))
    for c in k.get('cards', []) + (k.get('tokens') or []): draw(c.get('card'))
def deck(i, base, name, who=None):
    k = json.loads(json.dumps(base)); k.update(id='d%d' % i, name=name, ver='v%d' % i, past=[])          # (its own version: copies of the same version count as one deck)
    k.pop('owner', None)
    if who: k['owner'] = who
    if i: 
        for n, c in enumerate(k.get('cards', [])): c['uid'] = 'd%dc%d' % (i, n)
    return k
ada, bo = {'id': 'p2', 'name': 'Ada Testsson'}, {'id': 'p3', 'name': 'Bo'}
l = [(main, 'Ygra food', None), (empty, 'Braids', None), (main, 'Cats & Dogs with a very long deck name indeed', ada), (main, 'Dragons', ada), (main, 'Mill', ada), (main, 'Elves', bo), (main, 'Goblins', bo), (main, 'Zombies', bo), (main, 'Sea monsters', bo), (main, 'Tokens', bo)]
d['decks'] = {'d%d' % i: deck(i, b, n, w) for i, (b, n, w) in enumerate(l)}
json.dump(d, open(out, 'w', encoding='utf-8'), ensure_ascii=False)
