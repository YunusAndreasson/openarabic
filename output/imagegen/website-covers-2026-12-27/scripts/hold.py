import json,subprocess,shutil,sys,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
S=Path(__file__).parent;R=S/'read'
B={
'ringA':('ring-2',"He sits sideways in the curve, back against the concrete, both knees drawn up, boots planted. The book leans open against his thighs, so its weight is on his legs. One hand spreads over the top edge to keep it open, the other arm is loosely round his shins. Chin down, neck bent. We see him in profile, the book nearly edge-on."),
'ringB':('ring-2',"He sits facing out at a slight angle, legs stretched and crossed at the ankles. The book lies in his lap. One forearm rests on his thigh with that hand flat on the left page; the other hand props his bearded cheek, elbow on the raised knee. We look slightly down into the lap and see the pages at a shallow angle."),
'waveA':('wave-3',"He stands in profile with his weight on one leg, a small thick book in ONE hand at the height of his lower ribs: the spine lies in his palm, four fingers behind the cover, the thumb in the gutter pressing the pages open. The other hand is behind his back. His neck is bent down to it. Wind pulls his hem and the corner of one page."),
'waveB':('wave-3',"He stands in profile, shoulders rounded against the spray, a small book held close, low against his chest in both hands: the lower hand cups the spine from below, the thumb of the upper hand holds down the page the wind wants to turn. The cover faces us more than the pages do."),
'gateA':('gate-3',"He sits on the thwart leaning forward, both forearms resting on his thighs, a small book hanging low between his knees in both hands, thumbs on the inner margins, fingers behind the covers. His back is curved and his face is down over it. The oars rest in their locks, separate and complete, one each side."),
'gateB':('gate-3',"He has slid down into the bottom of the boat, back against the bow, one arm hooked over the side, reading a small book propped on his raised knee and held open there by one hand, thumb in the gutter. The oars are drawn in and lie along the boat, both whole."),
'cabA':('cab-2',"He sits cross-legged with a truly curved back. The book lies open in the hollow of his crossed legs. His left hand lies flat on the left page to keep it open; the right forefinger rests under a word halfway down the right page, the other fingers curled. His face is about 35 centimetres above the page."),
'cabB':('cab-2',"He sits on the mat with one knee up and the other leg folded. The book leans on the raised thigh, held by one hand at its lower outer corner, thumb on the page. With the other hand he has just lifted the corner of the next page between thumb and forefinger, but he is still finishing the last line."),
'classA':('class-3',"The teacher's old book lies open on a low, plain, worn wooden folding book stand on the mat in front of his knees. He leans over it, one hand flat on his thigh, the forefinger of the other following the line. Of the seven children, the boy at the far left has a thin book flat on the mat and leans over it on his hands; two share one book held between them, each holding his side of it; the others listen in their own ways, one sleepy, one distracted."),
'classB':('class-3',"The teacher holds a medium-sized old book in his lap, one hand under the spine, the wrist resting on his thigh, the other hand flat on the open page as he reads aloud with his head bent. Of the seven children, one has a thin book lying on his crossed legs with a finger on the line, one leans over to look into it; the others listen in their own ways, one sleepy, one distracted."),
'dishA':('dish-2',"He sits back against the concrete with one knee up and the other leg out along the ground, wrapped in his cloak. A medium-sized worn book leans on the raised thigh, one hand holding it at the top of the spine with a finger between the later pages; the other hand is tucked under the cloak for warmth. The small lamp stands close by the book and lights the pages from the side."),
'dishB':('dish-2',"He sits cross-legged, hunched, elbows on his knees, the book lying open on the folded cloak in his lap, one hand flat on the page, the other holding the cloak closed at his chest. His face is bent into the small lamp's light, which comes from the ground beside his knee and lights the pages from the side."),
}
def go(k):
  ref,b=B[k]
  p=f"""Use the built-in image generation tool to EDIT the attached photograph (edit target). Do not write files or run shell commands. The result is one 16:9 frame that fills the width of a reading app's home page and must hold up beside the best living documentary photographers.

KEEP exactly: the place, framing, light, colour, grain, the reader's position and size in the frame, his age, beard, cap and clothes, and the empty areas where words will stand.

THE FAULT TO MEND: the client says nobody holds a book like this. The book is a huge stage prop, spread in a perfect symmetrical V and tipped towards the camera, gripped by the edges with fingertips. Make the reading TRUE.

THE BODY AND THE BOOK, new: {b}

HOW BOOKS AND READERS REALLY ARE. An ordinary old cloth-bound volume, about 17 by 24 centimetres closed and 3 thick, no bigger than his forearm's width when shut; two uneven stacks of pages, because he is a third of the way in; pages that curve down from the gutter and lift a little at the free edge; a soft, rubbed, slightly cocked cover. It weighs over half a kilo, so its weight rests on a thigh, lap, stand or in a palm, never on fingertips. It is turned to HIS eyes, not to ours: we get it from the side, from behind or at a shallow slant, and may see mostly cover. The distance from eyes to page is 30 to 40 centimetres; the eyes point exactly at the lines, lids lowered. Wrists relaxed, five fingers each with natural length, joints and nails, pressure where skin meets paper, contact shadows under fingers and book. Shoulders sag, the spine curves, clothes bunch where he folds. He settled into this an hour ago and forgot himself. No pose, no noble profile, no glow from the pages, no light source in the book.

ALSO: no lettering or lettering-like pattern on pages, caps or anywhere; plain knitted or plain cloth caps. Same number of people. No robots, neon, haze, lens flare, gloss or HDR. Real skin, real cloth, real film grain.

RAISE THE BAR. Privately act the pose out joint by joint before you make it: where does each elbow rest, what carries the weight, which finger does what. After every take, zoom in your mind on the hands and book and list every fault as a hostile photo editor who knows this is generated and wants to prove it. A take fails if the book looks oversized, faces the camera, floats, is symmetrical, or a finger is wrong. Always make at least 3 takes and up to 5, each time from the attached original, correcting the worst fault. Choose only one that would fool that editor. Finish with ONLY this JSON on one line: {{"pick": <take number, 1-based, in order of generation>, "score": <0-10, honest>, "flaw": "<worst remaining flaw, or empty>"}}"""
  t=time.time()
  r=subprocess.run(['codex','exec','--json','--skip-git-repo-check','-s','read-only','-m','gpt-6.3-astra','-c','model_reasoning_effort="high"','-C',str(S/'empty'),'-i',str(R/f'{ref}.png'),'--',p],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=1700)
  tid=msg=None
  for l in r.stdout.splitlines():
    try:e=json.loads(l)
    except ValueError:continue
    tid=e.get('thread_id') or tid; it=e.get('item') or {}
    if it.get('type')=='agent_message': msg=it.get('text')
  fs=sorted((Path.home()/'.codex/generated_images'/str(tid)).glob('*'),key=lambda f:f.stat().st_mtime) if tid else []
  for n,f in enumerate(fs,1): shutil.copy(f,S/f'hold/{k}-{n}.png')
  print(k,f'{time.time()-t:.0f}s',len(fs),msg or r.stderr[-300:],flush=True)
if __name__=='__main__':
  with ThreadPoolExecutor(12) as ex: list(ex.map(go,sys.argv[1:] or B))
