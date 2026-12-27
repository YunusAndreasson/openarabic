import json,subprocess,shutil,sys,time
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
S=Path(__file__).parent
B={
'hill':"High above the sea on a clear, cool morning. A father of about thirty-eight, full dark beard, white knitted cap, clean dark wool coat, and his son of about nine in a plain cap and navy jacket sit side by side on a low dry-stone wall. The father holds the phone low on his thigh in one relaxed hand and the sound plays aloud; the boy leans in slightly and both look out over the water, listening. Clean pale sky, long soft hills, calm sea far below.",
'arcade':"The shaded arcade of a clean, simple stone mosque courtyard early in the morning. A bearded man of about thirty-five, white cap, long plain off-white shirt under a dark wool coat, sits on the smooth stone step with his back against a pale column. A small dark wireless earbud is in the ear we see. The phone lies loosely in his hand on his thigh; he has lifted his eyes from it towards the bright courtyard and listens, face open and calm. Plain arches, no ornament, no lettering.",
'walk':"A walk before work. A bearded man of about forty in a white cap and clean dark coat walks along a wide, empty seafront promenade of pale swept concrete, seen from the side, mid-step. A small earbud in the visible ear, one hand in his coat pocket, the other swinging low with the phone held loosely, thumb over its edge. He looks ahead, listening. Fresh low morning light, a quiet sea and a few gulls far off.",
'kitchen':"A clean, simple kitchen on a bright morning. A father with a full dark beard, plain dark cap and pressed dark shirt and his daughter of about eight in a plain cream headscarf and blue wool dress sit at the corner of a scrubbed pale wooden table by a big clear window. The phone lies flat on the wood between two glasses of tea and a loaf of bread, playing aloud. The girl rests her chin on her folded arms with her eyes on the phone; he has stopped with his glass in his hand, head tilted, listening. Whitewashed smooth wall.",
'carpenter':"A tidy carpenter's workshop with tall clean windows. A bearded man of fifty, white cap, clean grey work shirt with sleeves to the wrist and a canvas apron, runs his palm along a freshly planed pale board on his bench. A small earbud in the ear we see; the phone stands leaning against a wooden block at the back of the bench, its back to us. He listens while he works, eyes on the wood, mouth relaxed. Curls of pale shavings, tools hung in order.",
'field':"A father and his son of about ten rest on a grassy bank beside a wheat field in clear early light, two bicycles lying in the grass behind them. The father, full dark beard, white cap, dark wool jacket, leans back on one hand; his other hand holds the phone on his raised knee, playing aloud. The boy, plain cap, sits with his arms round his knees and looks at the horizon, listening. Wide clean sky, wind in the wheat.",
}
def go(k):
  b=B[k]
  p=f"""Use the built-in image generation tool. Do not write files or run shell commands. Make a NEW 16:9 photograph for the home page of an app where people read and hear classical Arabic texts. The section is called "Listen to the same sentence in Arabic". The attached sheet shows two photographs from the same page: match their natural colour, dark wool, quiet mood and level of realism. Do NOT repeat their places or men.

THE PICTURE: {b}

WHY WE MAKE IT: the client rejected the last picture, a father and son on the floor of a stained room, as unrealistic, dirty and not inspiring. So this place is CLEAN, well kept and airy, clothes are clean and fit well, and light and space make you want to be there. Uplifting through calm and dignity, never through sunbeams, smiles for the camera or a holy glow. People really LISTEN: attention turned inwards, face at ease, body settled.

FRAME: the person or people are in the upper left half, between 6 and 46 percent of the width and in the upper 60 percent of the height, big enough that faces and hands read clearly. The right half is quiet, simple background in a middle or darker tone. The lowest 35 percent is plain ground, wall or shade without detail: a heading and a phone will cover it. Overall exposure on the darker side so white headings can stand on it.

HOW IT WAS TAKEN: 50 mm on medium-format colour negative by a living documentary master, handheld, available light only, one direction of light, a slightly imperfect composition, natural fall-off, faint grain. The observed instant between two actions. No haze, beams, flare, golden glow, HDR, teal and orange, extreme sharpness, painted or repeated texture.

PEOPLE: practising Muslims with dignity, slim or average build, full natural beards on grown men, sleeves to the wrist, plain caps without pattern. Ordinary asymmetrical faces, real pores and hairs, different from each other; children with real childlike proportions and posture, not small adults or dolls. Correct weight: bodies sink into what they sit on. Five correct fingers with joints and nails.
THE PHONE: one ordinary phone, 7 by 15 centimetres, thin, plain matte black case, no logo, small next to a man's hand. Held as after years of daily use: lower half in the palm, fingers loosely round the far edge, little finger under the corner, wrist slightly bent, arm resting on something. The screen faces the user or down; never a visible interface, letters or glow. Nothing floats. No books in this picture. No lettering anywhere.

RAISE THE BAR. Before each take decide where the weight of each body and arm rests and what each person attends to. After each take judge like a hostile photo editor who wants to prove it is generated: doll child, wax skin, stiff embrace, staged gaze, wrong fingers, oversized phone, dirt, gloom. Make at least 3 and up to 5 takes, correcting the worst fault each time. Keep only one you would hang. Finish with ONLY this JSON on one line: {{"pick": <take number, 1-based>, "score": <0-10, honest>, "flaw": "<worst remaining flaw, or empty>"}}"""
  t=time.time()
  r=subprocess.run(['codex','exec','--json','--skip-git-repo-check','-s','read-only','-m','gpt-6.3-astra','-c','model_reasoning_effort="high"','-C',str(S/'empty'),'-i',str(S/'hear/ref.png'),'--',p],stdin=subprocess.DEVNULL,capture_output=True,text=True,timeout=1700)
  tid=msg=None
  for l in r.stdout.splitlines():
    try:e=json.loads(l)
    except ValueError:continue
    tid=e.get('thread_id') or tid; it=e.get('item') or {}
    if it.get('type')=='agent_message': msg=it.get('text')
  fs=sorted((Path.home()/'.codex/generated_images'/str(tid)).glob('*'),key=lambda f:f.stat().st_mtime) if tid else []
  for n,f in enumerate(fs,1): shutil.copy(f,S/f'hear/{k}-{n}.png')
  print(k,f'{time.time()-t:.0f}s',len(fs),msg or r.stderr[-300:],flush=True)
if __name__=='__main__':
  with ThreadPoolExecutor(6) as ex: list(ex.map(go,sys.argv[1:] or B))
