import json,subprocess,shutil,sys,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
S=Path(__file__).parent
B={
'cross':"He sits cross-legged on the lowest point of the curve, turned three quarters towards the left. Both shins lie on the concrete. His trunk leans clearly FORWARD from the hips over his legs, upper back softly rounded, head bent. Both forearms rest their full weight on his thighs; the open book lies in the hollow of his lap between them, one hand flat on a page, the other under the far cover.",
'edge':"He sits on the very edge of the opening, facing us and turned a little to the left, his lower legs hanging relaxed over the rusted ring, boots loose in the air at slightly different heights. He is bent FORWARD, elbows and forearms planted on his thighs, the open book held low between his knees by both hands, head down to the page. His weight is on seat and thighs; his shoulders are above his knees.",
'knees':"He sits in profile facing left with both knees drawn up and both boots flat on the concrete close to his seat. His trunk leans FORWARD so his chest nearly meets his thighs; both forearms lie across the tops of his knees and carry his shoulders. The open book rests on his knees between his forearms, one hand holding it open. Shoulders are above the middle of his thighs, clearly in front of his hips.",
'pack':"He sits in profile facing left, one leg stretched along the concrete, the other knee raised with the open book leaning on that thigh. His back rests on a big, full canvas duffel bag standing firmly behind him on the concrete; the cloth is pressed in deeply where his back meets it from the waist to the shoulder blades, with no gap. The bag is as high as his shoulder blades, dull brown-grey, worn, without lettering.",
}
def go(k):
  p=f"""Use the built-in image generation tool to EDIT the attached photograph (edit target). Do not write files or run shell commands. It is a piece cut from a larger photograph and will be laid back into it.

THE FAULT TO MEND: the reading man leans backwards against nothing. His back is behind his hips with empty air behind it; a real man would tip over or strain his stomach. The client saw it at once: "no real human would have that posture".

THE NEW POSTURE: {B[k]}

BALANCE IS THE WHOLE POINT. Before each take work it out as a physiotherapist: where is his seat, where do his feet touch, where is the centre of his chest, what carries each arm? A plumb line from the middle of his chest must fall inside the area between seat and feet, or his back must visibly press into something solid. He has read like this for an hour with every muscle at rest: heavy shoulders, soft belly, cloth folding at hip, elbow and knee where it is compressed. He touches the concrete with real weight and a dark contact shadow, no gap.

KEEP to the pixel: the pipe, every bolt, rust, streak, light, exposure, colour, grain and framing. Same man: about fifty, full greying beard, white knitted cap, dark brown shirt and trousers with sleeves to the wrist, laced boots, slim. Same size against the pipe: his trunk and head no larger or smaller than now, in about the same place in the frame. Low sun from the left, so his shadow falls to the right along the curve and follows the new pose; remove every trace of the old shadow and body.
THE BOOK: one thick, worn, old cloth volume, pale pages, unreadable grey lines, no lettering. Resting on his body, never held up in the air. His eyes point at the page. Five correct fingers on each hand, right number of arms and legs, boots that match and point where the shins point.
No gloss, haze, HDR, painted pattern. Real wool, skin and film grain.

After every take judge it as a hostile photo editor: cover the background in your mind and ask if that body could sit there alone on a flat floor without falling. Then check hands, neck, leg lengths, shadow and scale. Make at least 3 and up to 5 takes, each from the attached original, correcting the worst fault. Finish with ONLY this JSON on one line: {{"pick": <take number, 1-based>, "score": <0-10, honest>, "flaw": "<worst remaining flaw, or empty>"}}"""
  t=time.time()
  r=subprocess.run(['codex','exec','--json','--skip-git-repo-check','-s','read-only','-m','gpt-6.3-astra','-c','model_reasoning_effort="high"','-C',str(S/'empty'),'-i',str(S/'sit/ref.png'),'--',p],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=1700)
  tid=msg=None
  for l in r.stdout.splitlines():
    try:e=json.loads(l)
    except ValueError:continue
    tid=e.get('thread_id') or tid; it=e.get('item') or {}
    if it.get('type')=='agent_message': msg=it.get('text')
  fs=sorted((Path.home()/'.codex/generated_images'/str(tid)).glob('*'),key=lambda f:f.stat().st_mtime) if tid else []
  for n,f in enumerate(fs,1): shutil.copy(f,S/f'sit/{k}-{n}.png')
  print(k,f'{time.time()-t:.0f}s',len(fs),msg or r.stderr[-300:],flush=True)
with ThreadPoolExecutor(4) as ex: list(ex.map(go,sys.argv[1:] or B))
