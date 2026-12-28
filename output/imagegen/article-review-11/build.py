#!/usr/bin/env python3
"""Build site/ (page + jpgs) from the picks. usage: SCRATCH=... build.py"""
import json,os,subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
h=Path(__file__).resolve().parent; s=Path(os.environ['SCRATCH']); o=h/'site'
arts={a['id']:a for a in json.load(open(s/'articles.json'))}
ids=[int(l.split('|')[0]) for l in open(h/'briefs.txt')]
top=[402,507,397]
ids=[i for i in top if i in ids]+[i for i in ids if i not in top]
for d in 'ptc': (o/d).mkdir(parents=True,exist_ok=True)
def one(i):
  r=json.load(open(h/f'takes/{i}/result.json')); src=str(h/f"takes/{i}/{r['pick']}.png")
  if not (o/f'p/{i}.jpg').exists() or os.path.getmtime(src)>os.path.getmtime(o/f'p/{i}.jpg'):
    subprocess.run(['magick',src,'-strip','-sampling-factor','4:4:4','-quality','90',str(o/f'p/{i}.jpg')],check=True)
    subprocess.run(['magick',src,'-strip','-resize','480x','-quality','82',str(o/f't/{i}.jpg')],check=True)
    subprocess.run(['magick',str(s/f'live/{i}.webp'),'-strip','-resize','480x','-quality','80',str(o/f'c/{i}.jpg')],check=True)
  w,hh=subprocess.check_output(['magick','identify','-format','%w %h',src],text=True).split()
  return dict(id=str(i),title=arts[i]['title'],caption=r['caption'],why=r['why'],flaw=r.get('flaw') or '',w=int(w),h=int(hh))
with ThreadPoolExecutor(4) as e: D=list(e.map(one,ids))
for k in 'tc': subprocess.run(['magick','montage']+[str(o/k/(d['id']+'.jpg')) for d in D]+['-resize','400x248^','-gravity','center','-extent','400x248','-tile','10x','-geometry','+0+0','-quality','84',str(o/(k+'.jpg'))],check=True,stderr=subprocess.DEVNULL)
takes=sum(len(list((h/x).glob('*/[0-9].png'))) for x in('takes','takes-first','takes-second','takes-pilot'))
intro=f'''<p>The first three are the reshoots from rounds 9 and 10. The other {len(D)-3} are new. Astra shot {takes} takes in all. Nothing here is in the app yet.</p><p>33 of the new ones replace covers from rounds 4 to 7. The last 17 are for articles where you kept the older cover in those rounds, so you can compare again now that the style has changed. Stories about prophets and companions show places, objects and animals, with nobody who could be taken for them.</p><p class="soft">All pictures are AI-generated, and the people in them are invented. The “weak point” is Astra’s own criticism of the picture.</p>'''
p=(h/'page.html').read_text().replace('__HERO__','p/457.jpg').replace('__N__',str(len(D))).replace('__INTRO__',intro).replace('__DATA__',json.dumps(D,ensure_ascii=False).replace('<','\\u003c'))
(o/'index.html').write_text(p); print(len(D),takes)
