// usage: apply.mjs DIR [--write]  : put choice=new covers live
import {readFile,writeFile} from 'node:fs/promises';import {existsSync} from 'node:fs';import {execFileSync,execFile} from 'node:child_process';import {createHash} from 'node:crypto';import {promisify} from 'node:util';
const dir=process.argv[2],write=process.argv.includes('--write'),root='/home/yunus/Work/open-arabic',ref='kkmnzbeugdoajtzfjkxg',url=`https://${ref}.supabase.co`,S=import.meta.dirname;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY||JSON.parse(execFileSync('supabase',['projects','api-keys','--project-ref',ref,'--output','json'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']})).find(k=>k.name==='service_role').api_key;
const H={apikey:key,Authorization:'Bearer '+key};
const picks=JSON.parse(await readFile(dir+'/picks.json','utf8')),snap=new Map(JSON.parse(await readFile(S+'/articles.json','utf8')).map(a=>[a.id,a]));
const ids=Object.keys(picks).filter(i=>picks[i].choice==='new').map(Number);
const live=await(await fetch(`${url}/rest/v1/articles?select=id,title,image_url,published&id=in.(${ids})`,{headers:H})).json();
const bad=live.filter(a=>{const s=snap.get(a.id);return s.title!==a.title||s.image_url!==a.image_url||(!a.published&&![362,373,479].includes(a.id))});
console.log('approved',ids.length,'live rows',live.length,'changed since review',bad.map(b=>b.id));if(live.length!==ids.length||bad.length)process.exit(1);
const run=promisify(execFile),log=existsSync(dir+'/applied.json')?JSON.parse(await readFile(dir+'/applied.json','utf8')):[];const q=[...live];
await Promise.all([...Array(8)].map(async()=>{let a;while(a=q.pop()){const r=JSON.parse(await readFile(`${dir}/takes/${a.id}/result.json`,'utf8'));const out=`${S}/webp-${a.id}.webp`;
 await run('magick',[`${dir}/takes/${a.id}/${r.pick}.png`,'-strip','-quality','92','-define','webp:method=5',out]);const b=await readFile(out),name=createHash('sha256').update(b).digest('hex').slice(0,20)+'.webp';
 const nu=a.image_url.slice(0,a.image_url.lastIndexOf('/')+1)+name;
 if(!write){console.log(a.id,(b.length/1024|0)+'KB',nu.slice(-60));continue}
 let u=await fetch(`${url}/storage/v1/object/images/${name}`,{method:'POST',headers:{...H,'Content-Type':'image/webp','Cache-Control':'max-age=31536000'},body:b});
 if(!u.ok){const t=await u.text();if(!/exist|Duplicate/i.test(t)){console.log('UPLOAD FAIL',a.id,u.status,t.slice(0,120));continue}}
 const pub=Buffer.from(await(await fetch(`${url}/storage/v1/object/public/images/${name}`)).arrayBuffer());if(!pub.equals(b)){console.log('BYTES DIFFER',a.id);continue}
 const p=await fetch(`${url}/rest/v1/articles?id=eq.${a.id}&image_url=eq.${encodeURIComponent(a.image_url)}`,{method:'PATCH',headers:{...H,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({image_url:nu})});const rows=await p.json();
 if(rows.length!==1||rows[0].image_url!==nu||rows[0].title!==a.title){console.log('PATCH FAIL',a.id,p.status);continue}
 log.push({id:a.id,title:a.title,old:a.image_url,new:nu})}}));
if(write){await writeFile(dir+'/applied.json',JSON.stringify(log,null,1));const v=await(await fetch(`${url}/rest/v1/articles?select=id,image_url&id=in.(${ids})`,{headers:H})).json();const m=new Map(log.map(l=>[l.id,l.new]));console.log('applied',log.length,'verified',v.filter(x=>m.get(x.id)===x.image_url).length)}
