import json,subprocess,shutil,sys,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
S=Path(__file__).parent; short={x[0]:x[1] for x in json.load(open(S/'web/short.json'))}; W=S/'wide'
WORLD="""THE WORLD: around 2080, a Muslim world living among colossal industrial works that are already old: worn concrete, steel, rust, exposed repairs, impossible scale, nobody finds it remarkable. Documentary art photography on medium-format film. Palette of cool grey steel, rust and bone, true blacks only in small areas. Light with one real cause. No glow, neon, haze for mood, holograms, robots, airships, lanterns, wet mirror floors or lens flare."""
READ="""THE POINT OF THE PICTURE: someone is READING. The book is an old, thick, well-used cloth or leather volume, open, held as a person really holds a heavy book, its pale pages catching the light so that even at phone size you see at once that he is reading. His eyes are down on the page and he is lost in it. The page shows only soft, unreadable grey lines; no lettering anywhere."""
E='edit';N='new'
B={
'wave':(E,W/'297-3.png',"Keep this photograph exactly: same frame, wave, breakwater, sky, place and size of the man. THE CHANGE: he no longer stands with folded hands. He stands in the same spot, in profile, reading the open book he holds in both hands at chest height, so absorbed that he has not noticed the wave behind him."),
'gate':(E,W/'276-2.png',"Keep this photograph: same frame, gate, sea, boat and light. THE CHANGE: he has drawn the oars in, resting across the boat, and sits turned three-quarters to us, reading the open book on his knees while the boat drifts under the enormous gate."),
'ring':(N,W/'276-2.png',"A new picture in the world of the attached reference. A wall of an old dam, seen square on, with one colossal round sluice opening, thirty metres across, its rusted steel ring studded with bolts. In the bottom curve of the ring, small and whole, a bearded man in a white cap and long charcoal coat sits with his legs stretched along the curve, reading. Low sun comes from the left and lands on him and the lower ring; behind him the dry pipe runs back into shade. The ring's centre is 34% in from the left, and his seat is 70% down the frame. Below him only plain concrete in shade. The right third is only the plain stained wall."),
'lens':(E,W/'420-3.png',"Keep this photograph: same frame, room, man, clothes and light. THE CHANGE: he is no longer polishing. He leans on the rail with an open book under the bright curve of the giant lens, using its light to read, one fingertip under a word he is learning, lips slightly parted as he says it to himself. The bright crescent stays."),
'cab':(N,short[312],"A new 16:9 picture from the attached one: same crane cab, man, window, sea, machine and light, the camera stepped back. The old crane operator sits on the left, in the left half of the frame, all of him above 66% of the height, the open book on his knees, one fingertip under a word he is learning, the levers left alone and the enormous load hanging still outside. The right side and the bottom third are the dark, plain metal floor and wall of the cab in shade."),
'class':(E,W/'365-3.png',"Keep this photograph: same frame, hall, mat, light, the same seven children in the same places. THE CHANGE: the teacher no longer holds a wooden board. He reads aloud from a big open book held in both hands, and the children listen, two of them following in open books on their own laps."),
'beam':(N,short[506],"A new 16:9 picture from the attached one: the same old steel worker with cap, beard, harness and rope sits on the same rusted beam high above the clouds, now in the right 35% of the frame, whole, reading an open book on his knees at his break, his bread in its cloth beside him. It is just before sunrise: deep slate-blue cloud, dim on the left, with one low band of first light from the right touching his face, his sleeve and the pages. The left 60% is only quiet dark cloud. No airship."),
'dish':(N,next(x[1] for x in json.load(open(S/'web/jobs.json')) if x[0]==461),"A new 16:9 picture from the attached one: the same field of abandoned giant radio dishes under star trails. In the right 35% of the frame, closer to us than before and whole, a bearded man in a white cap and dark wool cloak sits against the concrete foot of a dish and reads an open book by one small battered work lamp standing on the ground beside him; its light reaches only the pages, his face and hands and a little concrete. The left 60% is only dark plain, low distant dishes and night sky."),
}
def go(k):
  mode,ref,b=B[k]
  p=f"""Use the built-in image generation tool to {'EDIT the attached photograph (edit target)' if mode==E else 'make a new photograph, with the attached one as the reference'}. Do not write files or run shell commands. A true 16:9 widescreen photograph that will fill the full width of a reading app's home page.

{b}

{READ}

{WORLD}

HARD RULES. No text, letters, signs, watermark, border. Men have full natural beards, a cap or turban, loose long clothes and long sleeves; lean or ordinary bodies. Not a costume, not posed, nobody looks at the camera. Correct hands and fingers on the book, correct shadows, reflections and number of people. Detail to the corners, real film grain, not glossy.

Look hard at each result as a hostile picture editor: is he unmistakably reading at 300 pixels wide? Hands, book, faces, stated positions? Go again if anything is wrong, up to 3 takes. Finish with ONLY this JSON on one line: {{"pick": <take number, 1-based, in order of generation>, "flaw": "<worst remaining flaw, or empty>"}}"""
  t=time.time()
  r=subprocess.run(['codex','exec','--json','--skip-git-repo-check','-s','read-only','-m','gpt-6.3-astra','-c','model_reasoning_effort="high"','-C',str(S/'empty'),'-i',str(ref),'--',p],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=1500)
  tid=msg=None
  for l in r.stdout.splitlines():
    try:e=json.loads(l)
    except ValueError:continue
    tid=e.get('thread_id') or tid; it=e.get('item') or {}
    if it.get('type')=='agent_message': msg=it.get('text')
  fs=sorted((Path.home()/'.codex/generated_images'/str(tid)).glob('*'),key=lambda f:f.stat().st_mtime) if tid else []
  for n,f in enumerate(fs,1): shutil.copy(f,S/f'read/{k}-{n}.png')
  print(k,f'{time.time()-t:.0f}s',len(fs),msg or r.stderr[-300:],flush=True)
if __name__=='__main__':
  with ThreadPoolExecutor(8) as ex: list(ex.map(go,sys.argv[1:] or B))
