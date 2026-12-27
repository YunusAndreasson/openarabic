import {createRequire} from 'node:module';import fs from 'node:fs';
const {chromium}=createRequire('/home/yunus/Work/openarabic-web/package.json')('playwright-core');
const S='/home/yunus/.cache/tmp/claude-1000/s/888236004503/scratchpad/shots/';fs.mkdirSync(S,{recursive:true});
const exe=['/usr/bin/chromium','/usr/bin/google-chrome-stable','/usr/bin/brave'].find(f=>fs.existsSync(f));
const b=await chromium.launch({executablePath:exe});
const go=async(name,url,vp,hero,full)=>{const c=await b.newContext({viewport:vp,deviceScaleFactor:vp.width<500?2:1,reducedMotion:'reduce',colorScheme:'dark'});const p=await c.newPage();await p.route(/@vite\/client/,r=>r.fulfill({contentType:'text/javascript',body:'export const createHotContext=()=>({accept(){},dispose(){},prune(){},on(){},data:{}});export const updateStyle=(i,c)=>{const s=document.createElement("style");s.textContent=c;document.head.append(s)};export const removeStyle=()=>{};export const injectQuery=u=>u;'}));
 if(hero==='alt')for(const[a,b]of[['desk','ferry'],['bench','window'],['quay','door']])await p.route(new RegExp('/home/'+a),r=>r.continue({url:r.request().url().replace('/home/'+a,'/home/'+b)}));else if(hero)await p.route(/\/home\/ring/,r=>r.continue({url:r.request().url().replace('/home/ring','/home/'+hero)}));
 await p.goto(url,{waitUntil:'load'});
 if(full){await p.evaluate(async()=>{document.querySelectorAll('img').forEach(i=>i.loading='eager');for(let y=0;y<document.body.scrollHeight;y+=600){scrollTo(0,y);await new Promise(r=>setTimeout(r,60))}await Promise.all([...document.images].map(i=>i.decode().catch(()=>0)));scrollTo(0,0)});await p.waitForFunction(()=>[...document.images].every(i=>i.complete&&i.naturalWidth),null,{timeout:40000});await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode().catch(()=>0))));await p.waitForTimeout(1500)}
 await p.waitForTimeout(700);await p.screenshot({path:S+name+'.png',fullPage:!!full});console.log(name,await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth,[...document.images].filter(i=>i.complete&&!i.naturalWidth).length]));await c.close()};
const L='http://localhost:4417/',D={width:1440,height:900},M={width:390,height:844};
await Promise.all([go('v-full',L,D,null,1),go('v-alt',L,D,'alt',1),go('v-phone',L,M,null,1)]);await b.close();
