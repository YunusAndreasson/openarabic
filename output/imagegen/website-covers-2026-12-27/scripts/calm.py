import json,subprocess,shutil,sys,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
S=Path(__file__).parent
TOP="FRAME: the reader is in the upper left half, whole upper body between 8 and 45 percent of the width and in the upper 58 percent of the height. The right half is quiet background. The lowest 40 percent is plain dark floor or shadow with nothing important in it: headings and a phone will cover it."
END="FRAME: the reader is in the lower right, between 60 and 92 percent of the width. The whole left half is dark, plain and calm from top to bottom: a heading and buttons will stand there."
B={
'practA':(TOP,"A harbour ferry in winter, mid-morning. A man of about thirty-five with a full dark beard, brown wool cap and heavy dark work coat sits on a worn bench beside a big salt-stained window. A small book is closed on his thigh, his forefinger kept inside as a bookmark. He has just looked up from a word and, lips slightly parted, repeats it to himself while looking out at grey water. Painted steel wall, rivets, a little rust."),
'practB':(TOP,"A small repair workshop with a concrete wall and a steel-framed window at the side. A bearded man of fifty in a plain cap and work shirt has pushed his tools aside for a break. He sits at a scarred bench, forearms on it, a small book lying flat on the wood before him, a pencil in his right hand resting beside a scrap of paper. A glass of tea. He reads, chin down."),
'practC':(TOP,"A bare concrete stair landing in an old harbour building, tall window. A bearded man of about forty, white knitted cap, dark overshirt, sits on the third step with his back against the wall. The small book rests on his raised thigh, one hand flat on the page. His other hand holds a paper cup on the step. Ordinary pause in a working day."),
'practD':(TOP,"A room at home, early morning: rough plaster wall, deep window niche, a low mattress seat with a wool blanket. An old man with a long grey beard, plain dark cap and glasses sits cross-legged by the window; a small book lies on a low wooden table in front of him, one hand holding the page open, the other resting on his knee. Behind the window only pale sky and a rusty rail."),
'listA':(TOP,"A grandfather and his grandson of about nine on a wooden bench against a weathered concrete wall. The grandfather, white beard, white cap, dark coat, reads aloud from a small book held low in one hand in his lap; the boy, plain cap, sits close with his shoulder against the old man's arm and listens, looking at nothing. Hands and posture say everything. Seen by a photographer sitting across from them."),
'listB':(TOP,"A plain neighbourhood prayer hall after prayer: worn carpet, thick whitewashed pillar, one tall side window. A bearded teacher of fifty sits against the pillar reading aloud from a book on a low folding stand; two boys of about ten sit in front of him at his side, one following with bent head, one listening with his chin on his knee. Three people only. No ornament, no lettering."),
'listC':(TOP,"Two friends in their thirties, both with full beards and plain caps, on a quay wall in still grey weather. One reads aloud from a small book held against his knee, the other listens with his head turned down and eyes closed, hands in his coat pockets. A rusty mooring post and concrete behind, sea softly out of focus."),
'listD':(TOP,"A father with a full dark beard sits on the floor beside a deep window in a plain concrete-walled room, reading aloud from a small book on his raised thigh; his son of about six leans asleep-close against his side under a wool blanket, eyes open, listening. Rain light from the window. Two people only."),
'closA':(END,"Dusk on a seawall. A bearded man of forty in a white knitted cap and dark wool coat sits on the wall's edge, back against a concrete bollard hut, small book on his thigh, catching the last cool daylight on the page. Behind him flat dark sea merging into dark blue-grey sky. One faint line of horizon. Nothing else."),
'closB':(END,"Night, inside a plain room seen from the dark end of it. A bearded man sits on a wooden chair by a small table under one low, shaded lamp, a book lying on the table, his forearms on the wood around it, a coat over the chair back. The lamp lights his hands, beard and the wall behind him. All the left is a dark concrete wall fading to black."),
'closC':(END,"Blue early morning before sunrise, in a wide concrete doorway of an old harbour warehouse with a rusted sliding door. A bearded man in a white cap and dark shawl sits on the threshold in the open side, reading a small book in his lap in the cool outdoor light. The closed rusted door and the dark wall fill the left."),
'closD':(END,"The last seat of an almost empty night train. A bearded man of about thirty-five in a plain dark cap and coat leans his shoulder against the window, small book in one hand resting on his crossed leg, his free hand on the page. A single dim ceiling light above him; the rest of the carriage and its windows are dark."),
}
def go(k):
  fr,b=B[k]
  p=f"""Use the built-in image generation tool. Do not write files or run shell commands. Make a NEW 16:9 photograph for the home page of an app for reading classical Islamic texts in Arabic. The attached picture is the page's first photograph: match only its materials and mood (weathered concrete, brown rust, dark wool, muted warm and grey tones, low natural light, deep shadow). Do NOT repeat its place, its giant ring or its man.

THE PICTURE: {b}
{fr}

WHAT WENT WRONG BEFORE: the client rejected earlier pictures because the place was so strange that people wondered what it was, the book looked odd, and the drama was obviously AI. So: a place anyone knows at a glance, ordinary size, nothing colossal, no old machines on show, no star trails, storm, ruin or spectacle. The art lies in the observed moment, the shape of light on a wall, one exact gesture and the courage to leave space empty: the restraint of Josef Koudelka's quiet frames, Pentti Sammallahti, Alec Soth, Rinko Kawauchi's attention, Sergey Prokudin-type natural colour. It must look like one frame from a long personal project by a living photographer, hung large on a gallery wall.

HOW IT WAS TAKEN: 50 mm on medium-format colour negative, handheld, available light only, one light direction, correct exposure for the shadows, a slightly imperfect composition, focus on the hands and face, natural fall-off. Muted colour. Real dirt, uneven paint, worn edges where hands touch. No haze, light beams, glow, golden hour, HDR, teal and orange, extreme sharpness or painted texture.

THE BOOK: an ordinary worn cloth-bound paperback-sized volume, about 13 by 20 centimetres, 2 thick. Its weight lies on a lap, thigh, table, stand or in a palm. It is turned to the reader's eyes, not ours; seen from the side, mostly cover or page edge. Never symmetrical, never tipped to the camera, never oversized. Pages show only faint grey texture, no readable or fake letters.
THE PEOPLE: practising Muslims with dignity, slim or average build, full natural beards on grown men, sleeves to the wrist, plain caps without pattern. Ordinary asymmetrical faces with real skin, unposed, unaware of the camera, eyes on the page or lowered. Five correct fingers per hand, relaxed. Nobody noble, sad or theatrical. No lettering anywhere.

RAISE THE BAR. Before each take decide what carries the book's weight and where each elbow rests. After each take, judge as a photo editor who wants to prove it is generated: symmetry, wax skin, repeated texture, dramatic light, wrong fingers, odd book, unclear place. Make at least 3 and up to 5 takes, correcting the worst fault each time. Keep only one you would hang. Finish with ONLY this JSON on one line: {{"pick": <take number, 1-based>, "score": <0-10, honest>, "flaw": "<worst remaining flaw, or empty>"}}"""
  t=time.time()
  r=subprocess.run(['codex','exec','--json','--skip-git-repo-check','-s','read-only','-m','gpt-6.3-astra','-c','model_reasoning_effort="high"','-C',str(S/'empty'),'-i',str(S/'calm/ref.png'),'--',p],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=1700)
  tid=msg=None
  for l in r.stdout.splitlines():
    try:e=json.loads(l)
    except ValueError:continue
    tid=e.get('thread_id') or tid; it=e.get('item') or {}
    if it.get('type')=='agent_message': msg=it.get('text')
  fs=sorted((Path.home()/'.codex/generated_images'/str(tid)).glob('*'),key=lambda f:f.stat().st_mtime) if tid else []
  for n,f in enumerate(fs,1): shutil.copy(f,S/f'calm/{k}-{n}.png')
  print(k,f'{time.time()-t:.0f}s',len(fs),msg or r.stderr[-300:],flush=True)
if __name__=='__main__':
  with ThreadPoolExecutor(12) as ex: list(ex.map(go,sys.argv[1:] or B))
