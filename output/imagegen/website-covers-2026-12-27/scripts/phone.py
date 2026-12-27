import json,subprocess,shutil,sys,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
S=Path(__file__).parent
B={
'ferryA':('practA-4',"He is practising words by voice. The arm on the window ledge stays as it is. His other forearm rests along his thigh and that hand holds the phone low over his lap, tilted back towards his face. He has heard a word, has just glanced up from the screen to the water and, lips slightly parted, says its meaning quietly. The closed book is gone."),
'ferryB':('practA-4',"He leans forward a little, both elbows resting on his thighs, holding the phone in one hand between his knees at the height of his lower chest, the other hand loosely round the wrist. His face is bent to the screen, lips slightly parted as he says a word. The closed book is gone; the window and the grey water stay behind him."),
'deskA':('practB-4',"A break from work. He leans on the bench with both forearms. One hand holds the phone just above the wood, its lower edge resting on the table, tilted back to his eyes; the other hand is round the tea glass. Head bent, lips slightly parted, saying a word. The book, card and pencil are gone; the pushed-aside tools stay."),
'windowA':('listD-5',"Father and son listen together. The father's forearm rests on his raised thigh and that hand holds the phone low, tilted so that both can see it. His other arm is round the boy's shoulders under the blanket. Both look down at the screen, the father's head tipped slightly towards the boy, their mouths closed: they are listening. The book is gone."),
'windowB':('listD-5',"Father and son listen together. The phone rests propped against the father's raised thigh, steadied by one hand along its long edge, with the thumb just lifted from the screen after starting the sound. The boy, wrapped in the blanket, leans on his arm with half-closed eyes, only listening. The father looks at the screen, mouth closed. The book is gone."),
'benchA':('listA-5',"Grandfather and grandson listen together. The boy sits close, holding the phone in both hands in his own lap, thumbs along its sides, as children do; the grandfather leans in with his head tipped to hear better, one hand resting on his own knee, the other in his coat pocket. Mouths closed, both listening. The book is gone."),
'quayA':('closA-3',"He reads on his phone. The elbow of the holding arm rests against his side and the forearm on his raised thigh; the phone sits low in one hand, tilted back to his bent face, his thumb resting beside the screen, about to scroll. The other hand is in his coat pocket. The book is gone."),
'quayB':('closA-3',"He reads on his phone, holding it in one hand on his crossed leg while the forefinger of the other hand has just tapped a word and is lifting off the glass. Back against the wall, chin down. The book is gone."),
'doorA':('closC-5',"He reads on his phone. Both forearms rest on his thighs, he bends forward over his knees and holds the phone in one hand between them, the other hand hanging loosely across the wrist. Face down to the screen. The book is gone."),
}
def go(k):
  ref,b=B[k]
  p=f"""Use the built-in image generation tool to EDIT the attached photograph (edit target). Do not write files or run shell commands. The result is one 16:9 frame for the home page of an app for reading and hearing classical Arabic texts. The client loves this photograph but the person must be using the APP, on a phone, not a book.

KEEP exactly: the place, framing, light, colour, grain, the people, their faces, ages, beards, caps and clothes, their position and size in the frame, and all the empty dark areas. Change only arms, hands, gaze, slight posture and the object.

THE NEW ACTION: {b}

HOW A REAL HAND HOLDS A PHONE. The phone is an ordinary current model: 7 by 15 centimetres, 8 millimetres thick, in a plain, slightly scuffed matte black case. Next to a man's hand it is about as long as the hand from wrist to fingertip and narrower than his palm with thumb: small. One-handed grip: the lower half lies in the hand; the four fingers wrap loosely round the far long edge at slightly different heights and angles, the first finger higher and straighter against the back, the little finger curled under the bottom corner; the other long edge presses into the fleshy base of the thumb; the thumb lies relaxed over the near edge. The wrist is a little bent, never stiff. The arm is tired: the elbow or forearm always rests on something. The phone leans back 30 to 50 degrees and is 30 to 35 centimetres from eyes that point exactly at the glass, lids lowered.
WHAT WE SEE OF IT: the screen faces HIM, not us. From our side we see its narrow edge, the dark back or a steep sliver of dark glass at most. NEVER show a readable or glowing screen, icons, letters or interface: a real app screen may not be invented. No light from the phone in daylight; at dusk at most a barely visible cool touch on the fingers. No logo; if the back shows, one small plain camera corner. One phone only, no cable, no earphones, no floating or transparent device.

NOT THIS: phone held up in front of the face or at arm's length, pinched by fingertips, offered to the camera like an advertisement, held flat like a tray, gripped with a straight wrist; oversized tablet; missing, fused or extra fingers; a smile at the screen; a posed model. They have done this every day for years and forgot themselves.
ALSO: average or slim build, full natural beards, sleeves to the wrist, plain caps without lettering. Real skin, cloth and film grain. No gloss, haze or HDR.

RAISE THE BAR. First act the pose out joint by joint: what carries the elbow, which edge of the phone presses where, which finger is hidden behind it. After every take zoom in on hand, wrist and phone, count the fingers, compare phone length with hand length, follow the line from eyes to glass, and list each fault as a hostile photo editor who wants to prove it is generated. Make at least 3 and up to 5 takes, each from the attached original, correcting the worst fault. Choose only one that would fool that editor. Finish with ONLY this JSON on one line: {{"pick": <take number, 1-based>, "score": <0-10, honest>, "flaw": "<worst remaining flaw, or empty>"}}"""
  t=time.time()
  r=subprocess.run(['codex','exec','--json','--skip-git-repo-check','-s','read-only','-m','gpt-6.3-astra','-c','model_reasoning_effort="high"','-C',str(S/'empty'),'-i',str(S/f'calm/{ref}.png'),'--',p],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=1700)
  tid=msg=None
  for l in r.stdout.splitlines():
    try:e=json.loads(l)
    except ValueError:continue
    tid=e.get('thread_id') or tid; it=e.get('item') or {}
    if it.get('type')=='agent_message': msg=it.get('text')
  fs=sorted((Path.home()/'.codex/generated_images'/str(tid)).glob('*'),key=lambda f:f.stat().st_mtime) if tid else []
  for n,f in enumerate(fs,1): shutil.copy(f,S/f'phone/{k}-{n}.png')
  print(k,f'{time.time()-t:.0f}s',len(fs),msg or r.stderr[-300:],flush=True)
if __name__=='__main__':
  with ThreadPoolExecutor(9) as ex: list(ex.map(go,sys.argv[1:] or B))
