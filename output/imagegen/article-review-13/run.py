#!/usr/bin/env python3
"""Ask Astra for the best photograph for each brief. usage: run.py WORKERS [id ...]"""
import json,sys,subprocess,os,shutil,threading,queue,time
from pathlib import Path
here=Path(__file__).resolve().parent; scratch=Path(os.environ['SCRATCH']); 
arts={a['id']:a for a in json.load(open(scratch/'articles.json'))}; text=json.load(open(scratch/'text.json'))
LOOK={
'LF':'Large-format view camera on a tripod, colour negative film, about f/22. Deep even sharpness, level verticals, soft unforced contrast, open shadows, a slightly muted true palette. The composition is patient and exact and rewards looking for a full minute.',
'SUN':'35mm slide film in real sun, 35mm lens, deep focus, exposed for the highlights so that shadows close into clean graphic shapes. Full natural colour. Several things happen on different planes and the timing is exact.',
'BW':'Black and white 35mm fast film, printed on matte fibre paper. Long scale of greys, real grain, true black only where it is earned.',
'NIGHT':'Medium-format colour film at night with only the light that is really there. One small practical source, honest falloff, most of the frame dark but with detail breathing in it. Not teal and orange. Tungsten looks tungsten, tube light looks slightly green, moonlight is nearly colourless.',
'PORT':'Medium-format colour negative, 80mm lens, window light or open shade. Skin has pores, uneven tone, sweat, age. Shallow but not creamy focus. The photographer has been in the room so long that nobody performs.',
'AERIAL':'Photographed straight or steeply down from a mast or helicopter on medium format. Flat graphic field, tiny exact human scale, matte natural colour.',
'MACRO':'Close still life on a large-format camera with bellows, one window or one practical light, shallow plane of focus laid exactly where it matters, tactile surfaces.',
'SEA':'Large-format black and white with a very long exposure, silver tones, almost no contrast, absolute formal restraint.'}
RULES='''You are the photographer AND the ruthless picture editor for one cover in a series that must hang in a serious museum beside contemporary master photographers. Previous covers were rejected because they look like images quickly generated for an app: black shadows with teal and orange neon, wet reflective ground, bokeh city lights, volumetric haze, glossy HDR sharpness, a centred noble face doing nothing.

THE SERIES. Islamic cyberpunk, photographed by a master of documentary art photography: the Muslim world around 2080. __WORLD__

WHAT MAKES IT A MASTERPIECE. One human or physical fact that you could not have invented in an office. A decisive instant or a deep stillness. Structure that holds when the picture is turned upside down. A restrained palette that comes from real things. Light with a cause. Something left unexplained. Imperfection: an awkward elbow, a cropped figure, a stain, someone looking the wrong way. Air and empty space. People look like particular people: varied ages, bodies, ethnicities, ordinary worn clothes, real skin.

HARD RULES. One edge-to-edge horizontal photograph, about 3:2. The main subject must survive a crop to 1.6:1 and be readable as a small thumbnail. No text, letters, signs, numerals, logos, watermark, frame, border or film edges. No depiction of God, angels, prophets or the Prophet's companions. PEOPLE, the client's most important correction: these are visibly practising, orthodox Muslims, shown with dignity. Every grown man has a full natural beard, about a fist long or longer, untrimmed, with a short moustache, and usually a cap, turban or headcloth, with loose clothes that cover him from neck to shin and long sleeves. Women wear full niqab and loose abaya or jilbab in dark plain cloth, only the eyes visible, sleeves to the wrist and no bare forearm ever; little girls wear a headscarf. BODIES: lean, wiry, upright or ordinary. No overweight or pot-bellied men, no double chins, no clownish or gross faces, no stock "oriental" types. Vary peoples widely: Malay, Hausa, Uzbek, Yemeni, Bengali, Bosnian, Somali, Turkish, Moroccan, Uyghur, Pashtun. Correct anatomy, fingers, physics, reflections, shadows, and correct Muslim practice. No idealised beauty, no plastic skin, no smoke for mood, no lens flare, no orange-and-teal grade, no added wet streets, no lanterns, no floating sparks. The series already has too many trains, viaducts, stacked balcony towers and pierced star-pattern concrete: none of those may appear. It also has far too many rusty WALKING MACHINES, LEGGED ROBOTS, ROBOT ARMS and HUMANOID ROBOTS: absolutely none of those here, not even in the background. No AIRSHIP unless the brief names one. If the article is about a prophet or companion, no lone or leading figure may appear who could be mistaken for him.

HOW TO WORK. Use the built-in image generation tool, one image per call. Do not write files or run shell commands.
1. Privately improve the brief: decide camera position, distance, where the edges cut, the light's exact direction, the gesture, the one accident.
2. Generate take 1.
3. Look hard at it as a hostile editor: would you hang it, or does it look generated? Name the worst thing. Check hands, limbs, counts, shadows and logic against the brief.
4. Generate take 2 as a really different solution (another viewpoint, distance or moment), not a small variation.
5. If neither is truly excellent or both have a fault, generate take 3, and if needed take 4, fixing that. Never more than 4.
6. Choose ONE. A take with a physical or religious error may not be chosen.
Finish with ONLY this JSON on one line: {"pick": <take number, 1-based, in order of generation>, "score": <0-10, honest, 8 = would hang>, "caption": "<one plain sentence, max 16 words, on what we see>", "why": "<one plain sentence, max 25 words, on how it fits the article>", "flaw": "<the worst remaining flaw, or empty>"}'''
FUTURE='''The future must be unmistakable in this picture, felt within two seconds, and yet nobody in it finds it remarkable. Carry it through ARCHITECTURE, SCALE and MACHINERY that is really built and already old: colossal industrial works fading into haze, worn ordinary infrastructure on an impossible scale, exposed repairs. Use only the future element named in the brief; if none is named, invent one quiet structural one that is not a ship, airship, tower or dish. Make it physically convincing, with stains, rust, dust and maintenance. Low and high life in one frame. Never sleek, never holograms, never glowing outlines, never costumes. A plain present-day scene is a failure; so is concept art. Coloured artificial light is allowed when one real fixture causes it and it is the only strong colour in the frame. Full tonal scale: one clear luminous key, open readable shadows, deep blacks only in small areas. It must be striking and legible at 120 pixels wide. Weight and mystery come from structure, never from murk.'''
QUIET='''This one is a natural, historical or close still-life picture: leave the future out, but keep the density, weight and slight strangeness of the series. Full tonal scale: one clear luminous key, open readable shadows, rich true colour, never murky brown darkness. It must be striking and legible at 120 pixels wide, and never look like stock photography.'''
NOFUT={277,325,330,334,341,390,411,431,518,433,435,458,508,529,531,535,538,540,543,565,400,542,373,381,395,424,434,452,493,520,527,572,574,462,402,507,360,369,441,504,460,521,523,524,525,526,527,528,529,532,533,535,536,537,539,541,568,576,423,562,336,374}
def job(i,look,brief,extra=''):
  d=here/'takes'/str(i); 
  if (d/'result.json').exists(): return 'cached'
  a=arts[i]
  att=[]
  if look=='EDIT':
    ref,brief=brief.split('|',1); k=ref.split(':')[1]; old=here.parent/f"article-review-{ref.split(':')[0]}/takes"/k; rr=json.load(open(old/'result.json')); att=['-i',str(old/f"{rr['pick']}.png")]
    p=f"""You are retouching the attached photograph, the client's chosen picture. Use the built-in image generation tool to EDIT the attached image (edit target). Do not write files or run shell commands.\n\nKeep this photograph as it is: same framing, place, clothes and light, except for this.\n\nTHE CHANGE: {brief}\n\nIt must still look like the same photograph: same crop, optics, grain, colour, light and shadows; the changed faces are particular real-looking people with natural hair texture in the beards, not costumes. No text, no extra people. Look hard at the result; if anything else drifted, anatomy is wrong, or the change is incomplete, edit again from the attached original, up to 4 takes. Then finish with ONLY this JSON on one line: {{"pick": <take number, 1-based, in order of generation>, "score": <0-10>, "caption": "<one plain sentence, max 16 words, on what we see>", "why": "<one plain sentence, max 25 words, on how it fits the article {a['title']}: {a['summary']}>", "flaw": "<worst remaining flaw, or empty>"}}"""
  else: p=RULES.replace("__WORLD__",QUIET if i in NOFUT else FUTURE)+f"\n\nARTICLE: {a['title']}\nSUMMARY: {a['summary']}\nOPENING: {text.get(str(i),'')[:700]}\n\nTHE PICTURE: {brief}\n\nCAMERA AND LIGHT: {LOOK[look]}\n{extra}"
  t=time.time()
  r=subprocess.run(['codex','exec','--json','--skip-git-repo-check','-s','read-only','-m','gpt-6.3-astra','-c','model_reasoning_effort="high"','-C',str(scratch/'empty')]+att+['--',p],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=1800)
  tid=msg=None
  for l in r.stdout.splitlines():
    try:e=json.loads(l)
    except ValueError:continue
    tid=e.get('thread_id') or tid
    it=e.get('item') or {}
    if it.get('type')=='agent_message': msg=it.get('text')
  src=Path.home()/'.codex/generated_images'/str(tid)
  fs=sorted((f for f in src.glob('*') if f.suffix in('.png','.jpg','.webp')),key=lambda f:f.stat().st_mtime) if tid and src.exists() else []
  d.mkdir(parents=True,exist_ok=True); (d/'log.jsonl').write_text(r.stdout+'\n'+r.stderr)
  for n,f in enumerate(fs,1): shutil.copy(f,d/f'{n}{f.suffix}')
  try: res=json.loads(msg[msg.index('{'):msg.rindex('}')+1])
  except Exception: return f'NO JSON takes={len(fs)} msg={str(msg)[:200]} err={r.stderr[-200:]}'
  if not fs: return 'NO IMAGES '+str(msg)[:200]
  res.update(takes=len(fs),thread=tid); (d/'result.json').write_text(json.dumps(res,ensure_ascii=False))
  return f"{time.time()-t:.0f}s takes={len(fs)} pick={res['pick']} score={res['score']} flaw={res.get('flaw')}"
gate=threading.Lock(); running=[]
def avail(): return int(next(l for l in open('/proc/meminfo') if l.startswith('MemAvailable')).split()[1])//1024
if __name__=='__main__':
  (scratch/'empty').mkdir(exist_ok=True)
  jobs=[l.rstrip('\n').split('|',2) for l in open(here/'briefs.txt')]
  VAR={}
  want=set(map(int,sys.argv[2:])); q=queue.Queue()
  for i,l,b in jobs:
    b+=VAR.get(int(i),'')
    if not want or int(i) in want: q.put((int(i),l,b))
  def w():
    while True:
      try:j=q.get_nowait()
      except queue.Empty:return
      with gate:
        while running and avail()<2600: time.sleep(5)
        running.append(1); time.sleep(8)
      try:m=job(*j)
      except Exception as e:m='ERR '+repr(e)[:200]
      running.pop(); print(j[0],m,flush=True)
  ts=[threading.Thread(target=w) for _ in range(int(sys.argv[1]))]
  [t.start() for t in ts];[t.join() for t in ts]
