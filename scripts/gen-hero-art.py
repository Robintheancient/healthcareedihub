import random
random.seed(7)
W,H=1300,560  # 1200 for the scene + 100 of plain city on the right that fades out
out=[]
A=out.append
A(f'<svg class="hero-art" viewBox="0 0 {W} {H}" preserveAspectRatio="xMaxYMax slice" role="img" aria-labelledby="hero-art-t" xmlns="http://www.w3.org/2000/svg">')
A('<title id="hero-art-t">A city at night. A glowing data path runs between the buildings to a health plan office, passing four stops: 834 enrollment, 270/271 eligibility, 837 claims and 835 remittance.</title>')
A('<defs>')
A('<linearGradient id="hs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07111c"/><stop offset=".65" stop-color="#0e2236"/><stop offset="1" stop-color="#123049"/></linearGradient>')
A('<linearGradient id="hp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5fb3a8"/><stop offset=".62" stop-color="#5fb3a8"/><stop offset="1" stop-color="#d08a5c"/></linearGradient>')
A('<radialGradient id="hg" cx=".78" cy=".55" r=".5"><stop offset="0" stop-color="#5fb3a8" stop-opacity=".18"/><stop offset="1" stop-color="#5fb3a8" stop-opacity="0"/></radialGradient>')
A('<filter id="hb" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>')
A('</defs>')
A(f'<rect width="{W}" height="{H}" fill="url(#hs)"/><rect width="{W}" height="{H}" fill="url(#hg)"/>')
# stars
s=[]
for i in range(70):
    x=random.randint(0,W); y=random.randint(0,230); r=random.choice([.8,1,1.2,1.6])
    s.append(f'<circle cx="{x}" cy="{y}" r="{r}"/>')
A('<g fill="#cfe3f5" opacity=".55">'+''.join(s)+'</g>')
# far skyline
def skyline(base, hmin, hmax, wmin, wmax, color, win, wino, x0=0):
    g=[];w_=[]
    x=x0
    while x<W:
        w=random.randint(wmin,wmax); h=random.randint(hmin,hmax)
        g.append(f'<rect x="{x}" y="{base-h}" width="{w}" height="{h+2}"/>')
        if win:
            for wy in range(base-h+12, base-10, 16):
                for wx in range(x+7, x+w-8, 12):
                    if random.random()<wino:
                        w_.append(f'<rect x="{wx}" y="{wy}" width="5" height="7"/>')
        x+=w+random.randint(2,10)
    return g,w_
g,w=skyline(470,120,250,40,90,'#0f2236',True,.12)
A('<g fill="#10243a">'+''.join(g)+'</g>')
A('<g fill="#8fb3d1" opacity=".35">'+''.join(w)+'</g>')
g,w=skyline(560,90,190,50,110,'#0b1a2a',True,.18)
# leave a gap for the payer tower around x 860-1010
g2=[];
A('<g fill="#0b1a2a">'+''.join(g)+'</g>')
A('<g fill="#d9b56a" opacity=".55">'+''.join(w)+'</g>')
# payer tower
tx,tw,ty=930,150,150
A(f'<g><rect x="{tx}" y="{ty}" width="{tw}" height="{H-ty}" fill="#0f2a40" stroke="#5fb3a8" stroke-opacity=".5" stroke-width="2"/>')
A(f'<rect x="{tx+tw/2-3}" y="{ty-46}" width="6" height="46" fill="#1f4766"/><circle cx="{tx+tw/2}" cy="{ty-50}" r="4" fill="#d08a5c"/>')
ww=[]
for wy in range(ty+120, H-20, 22):
    for wx in range(tx+16, tx+tw-16, 20):
        lit=random.random()<.55
        ww.append(f'<rect x="{wx}" y="{wy}" width="10" height="12" fill="{"#8cc5bd" if lit else "#173a55"}"{"" if lit else ""}/>')
A(''.join(ww))
# shield mark on the tower
cx=tx+tw/2
A(f'<path d="M{cx} {ty+14} l24 9 v15 c0 15 -10 24 -24 30 c-14 -6 -24 -15 -24 -30 v-15z" fill="#0c1b2a" stroke="#5fb3a8" stroke-width="2.5"/>')
A(f'<path d="M{cx} {ty+30} v14 M{cx} {ty+44} l-8 10 M{cx} {ty+44} l8 10" stroke="#5fb3a8" stroke-width="3" fill="none" stroke-linecap="round"/>')
A(f'<path d="M{cx} {ty+44} l8 10" stroke="#d08a5c" stroke-width="3" fill="none" stroke-linecap="round"/>')
A(f'<text x="{cx}" y="{ty+98}" text-anchor="middle" font-family="Segoe UI, system-ui, sans-serif" font-size="15" font-weight="700" letter-spacing="1.5" fill="#a9cfc9">HEALTH PLAN</text>')
A('</g>')
# data path
d="M470 560 C 540 500, 580 450, 620 440 S 700 400, 740 370 S 810 300, 860 300 S 905 320, 930 300"
d2="M1080 330 C 1100 335, 1115 345, 1135 345 S 1175 335, 1200 330 S 1260 322, 1300 326"
A(f'<path d="{d}" stroke="url(#hp)" stroke-width="10" fill="none" filter="url(#hb)" opacity=".9"/>')
A(f'<path d="{d}" stroke="url(#hp)" stroke-width="3.5" fill="none" stroke-linecap="round"/>')
A(f'<path d="{d}" stroke="#e8f2f0" stroke-width="1.2" fill="none" stroke-dasharray="2 14" opacity=".9"/>')
nodes=[(620,440,'834','Enrollment','#5fb3a8',1),(740,370,'270/271','Eligibility','#5fb3a8',-1),(860,300,'837','Claims','#5fb3a8',-1),(1130,345,'835','Remittance','#d08a5c',-1)]
A(f'<path d="{d2}" stroke="#d08a5c" stroke-width="10" fill="none" filter="url(#hb)" opacity=".8"/><path d="{d2}" stroke="#d08a5c" stroke-width="3.5" fill="none" stroke-linecap="round"/>')
for x,y,code,lab,c,side in nodes:
    A(f'<circle cx="{x}" cy="{y}" r="16" fill="{c}" opacity=".35" filter="url(#hb)"/><circle cx="{x}" cy="{y}" r="7.5" fill="#0c1b2a" stroke="{c}" stroke-width="3.5"/>')
    bw=150 if len(code)>4 else 136; bh=56
    bx=x-bw/2; by=y-bh-22 if side<0 else y+22
    A(f'<g><rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="10" fill="#0c1b2a" fill-opacity=".88" stroke="{c}" stroke-width="1.6"/>')
    A(f'<text x="{x}" y="{by+24}" text-anchor="middle" font-family="Segoe UI, system-ui, sans-serif" font-size="23" font-weight="800" fill="{c}">{code}</text>')
    A(f'<text x="{x}" y="{by+45}" text-anchor="middle" font-family="Segoe UI, system-ui, sans-serif" font-size="17" font-weight="600" fill="#e5edf5">{lab}</text></g>')
A('</svg>')
svg=''.join(out)
open(__import__('pathlib').Path(__file__).resolve().parent.parent/'src/components/HeroArt.astro','w').write('---\n// Original illustration (no stock or AI image): payer-side city at night with the EDI data path.\n// Generated by scripts/gen-hero-art.py (seeded, repeatable). Edit the script, then run: python3 scripts/gen-hero-art.py\n---\n'+svg+'\n')
print(len(svg))
