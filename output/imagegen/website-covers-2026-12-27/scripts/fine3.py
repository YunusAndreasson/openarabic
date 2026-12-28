import json,subprocess,shutil,sys,time,threading
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
S=Path(__file__).parent;D=S/'fine'
PICK={'aferry':'ferryB-3','awindow':'windowA-2','aquay':'quayB-5'}
FIG={'aferry':(0,0),'awindow':(0,0),'aquay':(772,220)}
WHAT={'aferry':'a painted steel ferry cabin with rivets and a little rust, wooden bench, rainy window with grey harbour water, a bearded man in a wool coat holding a small black phone','awindow':'a grey plaster room with a rainy window, a bearded father in a plain knitted sweater (no emblem or motif on the chest) holding a small black phone, a boy in a brown wool blanket leaning on him','aquay':'dark sea with small ripples at dusk, plain blue-grey sky, flaking painted concrete with rust, a bearded man in a wool coat tapping a small black phone with one forefinger'}
def pieces(k):
  b=[(0,0),(772,0),(0,435),(772,435)]
  if FIG[k] not in b: b.append(FIG[k])
  return b
lock=threading.Lock()
def avail(): return int(next(l for l in open('/proc/meminfo') if l.startswith('MemAvailable')).split()[1])//1024
def go(j):
  k,n,(x,y)=j;out=D/f'out/{k}-{n}.png'
  if out.exists(): return
  src=D/f'in/{k}-{n}.png'
  subprocess.run(['magick',str(S/f'hold/{PICK[k]}.png'),'-crop',f'900x506+{x}+{y}','+repage','-filter','Lanczos','-resize','1672x941!',str(src)],check=True)
  with lock:
    while avail()<1500: time.sleep(4)
    time.sleep(1.5)
  p=f"""Use the built-in image generation tool to EDIT the attached picture (edit target). Do not write files or run shell commands.
It is an enlarged piece cut from a photograph: {WHAT[k]}. Give back THE SAME PIECE as a proper high-resolution drum scan of the medium-format negative. Every object, edge, person, finger, page, fold, bolt and streak stays exactly where it is, at the same size, with the same light, exposure and colour. Do not reframe, add, remove or tidy anything. This piece will be laid back into the whole, so position must match to the pixel.
WHAT TO MEND: at this size the surfaces show a generated, scaly, cell-like or painted pattern. Replace that with what a real lens would have recorded: irregular mineral grain, fine cracks and chips in concrete, powdery uneven rust, true droplets and torn foam at many sizes, woven thread in cloth, single hairs in beards, pores and creases in skin, paper fibres. Fine natural film grain. Hands: five correct fingers with nails and joints, holding the phone with real pressure; the phone stays exactly as small, dark and tilted as it is, its screen never visible as an interface, no glow, no logo. Caps are plain knit or plain cloth. No lettering anywhere; page lines stay soft and unreadable. No sharpening halos, no gloss, no HDR.
Compare your result with the original corner by corner. If anything moved or the pattern remains, go again from the attached original, up to 3 takes. Finish with ONLY this JSON on one line: {{"pick": <take number, 1-based>, "flaw": "<worst remaining, or empty>"}}"""
  for a in range(2):
    r=subprocess.run(['codex','exec','--json','--skip-git-repo-check','-s','read-only','-m','gpt-6.3-astra','-c','model_reasoning_effort="medium"','-C',str(S/'empty'),'-i',str(src),'--',p],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=1200)
    tid=msg=None
    for l in r.stdout.splitlines():
      try:e=json.loads(l)
      except ValueError:continue
      tid=e.get('thread_id') or tid; it=e.get('item') or {}
      if it.get('type')=='agent_message': msg=it.get('text')
    fs=sorted((Path.home()/'.codex/generated_images'/str(tid)).glob('*'),key=lambda f:f.stat().st_mtime) if tid else []
    if fs: break
  try: pick=json.loads(msg[msg.index('{'):msg.rindex('}')+1])['pick']
  except Exception: pick=len(fs)
  if fs: shutil.copy(fs[min(pick,len(fs))-1],out)
  print(k,n,len(fs),pick,(msg or r.stderr)[-160:],flush=True)
J=[(k,n,b) for k in PICK for n,b in enumerate(pieces(k))]
if __name__=='__main__':
  with ThreadPoolExecutor(13) as ex: list(ex.map(go,J))
