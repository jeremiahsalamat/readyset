// Presses any control on any screen and types into any field; the screen must then equal a fresh redraw of it, and a reload change nothing.
// node dev/walk/monkey.js <seed> [steps] [folder of stored states *.json]. Known harmless: a refused tick leaves the marker where it was, and an
// accessory cleared in Settings keeps its empty row until the next redraw.
const H=require('./harness.js');const {World,E,seed,cur,canon,iso}=H;const fs=require('fs');
const sn=Number(process.argv[2]||1),steps=Number(process.argv[3]||300);let s0=sn*7919;const rnd=()=>{s0=(s0+0x6D2B79F5)|0;let t=Math.imul(s0^s0>>>15,1|s0);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[ri(0,a.length-1)],ch=p=>rnd()<p;
const issues=new Map();const issue=(k,m,c)=>{const key=k+': '+m;if(!issues.has(key))issues.set(key,{n:0,c});issues.get(key).n++;};
const txt=e=>e?H.decode(e.textContent.replace(/\s+/g,' ')):'';const BAD=/undefined|NaN|\bnull\b|Infinity|\[object|\$\{/;const trail=[];
const norm=p=>{const m=p.$('#main');if(!m)return'';let h=m.innerHTML;return h.replace(/\n\s*/g,' ').replace(/(<textarea[^>]*>)[^<]*/g,'$1').replace(/<div class="callout warn row between"><span>[^<]*<\/span><span class="row nowrap".*?<\/span><\/div>/,'').replace(/(<input[^>]*?) value="[^"]*"/g,"$1").replace(/ data-steps="[^"]*"/g,'').replace(/<div id="foldpad"[^>]*><\/div>/,'').replace(/ style="min-height:[^"]*"/g,'').replace(/ (width|height)="\d+"/g,'');};
const vals=p=>p.$$("#main input, #main select").filter(e=>e.id!=="extra-cardio").map(e=>[e.id,e.type==='checkbox'?e.checked:e.value]);
(async()=>{const w=new World();const dir=process.argv[4],files=dir?fs.readdirSync(dir).filter(f=>/\.json$/.test(f)):[];const f=files[sn%(files.length+1)];
 if(f){const st=JSON.parse(fs.readFileSync(dir+'/'+f));w.now=new Date(2026,11,30,9,0,0).getTime();w.local.set(H.KEY,JSON.stringify(st));}else if(sn%2){seed(w,{blockIdx:pick([0,1,2]),week:pick([1,2,3]),dayIdx:pick([0,1,2,3]),startedAt:iso(w.now)},{includePeak:true});}
 const T=w.tab('A');let p=await T.open();let last='';
 for(let k=0;k<steps;k++){try{
  const btns=p.$$('#main button[data-action], #tabbar button, #overlay button[data-action], #timer button, #main .tap-chart').filter(b=>!b.disabled&&!b.closest('[inert]')&&!(p.sheet()&&!b.closest('#overlay')));
  const fields=p.sheet()?[]:p.$$('#main input, #main select, #main textarea').filter(e=>!e.closest('[inert]')&&e.type!=='file');
  let what='';
  if(fields.length&&ch(0.3)){const e=pick(fields);what=`${e.tagName} ${e.id||e.getAttribute('data-action')||e.getAttribute('data-setting')}`;
   if(e.type==='checkbox'){e.checked=!e.checked;p.fire(e,'change',{});await w.settle();}
   else if(e.tagName==='SELECT'){const o=pick(e.querySelectorAll('option')).value;what+='='+o;await p.change(e,o);}
   else if(e.type==='date'){const v=iso(w.now-ri(0,20)*864e5);what+='='+v;await p.change(e,v);}
   else if(e.type==='number'){const c=Number(e.value||e.getAttribute('placeholder'))||10;const v=pick(['',String(Math.round(c)),String(Math.round(c*1.05)),String(Math.round(c*0.9*2)/2),String(ri(0,12)),String(ri(20,400)),String(Math.round(c*3))]);what+='='+v;await p.change(e,v,ch(0.3));}
   else{const v=pick(['knee ok','<b>x</b> & "q"','']);what+='='+v;await p.change(e,v);}}
  else{let b=pick(btns);if(!b)continue;const a=b.getAttribute('data-action')||'view:'+b.getAttribute('data-view');if(/^(reset|reset-confirm|abandon|share-backup|export|aside|skip-session|delete-session)$/.test(a)&&ch(0.7))continue;what=a+(b.getAttribute('data-v')?'='+b.getAttribute('data-v'):'')+(b.getAttribute('data-ei')?'@'+b.getAttribute('data-ei')+'.'+b.getAttribute('data-si'):'');await p.click(b);}
  last=what;trail.push(what);if(trail.length>10)trail.shift();const ctx=trail.join(' > ');
  for(const e of p.errors)issue('error',String(e&&e.stack||e).split('\n').slice(0,3).join(' | ').slice(0,400),ctx);p.errors.length=0;
  if(p.reloadAsked||!p.alive){p=T.page;await w.settle();p=T.page;}
  const t=txt(p.$('#main'));const m=BAD.exec(t);if(m)issue('text',t.slice(Math.max(0,m.index-50),m.index+50),ctx);
  if(p.toasts.some(x=>BAD.test(x)))issue('toast',p.toasts.find(x=>BAD.test(x)),ctx);p.toasts.length=0;
  if(ch(0.5)&&!p.sheet()&&p.$('#tabbar')&&!p.$('#tabbar').hidden&&p.$('#tabbar [aria-current="page"]')){ // the screen against a fresh draw of it
   const v=p.$('#tabbar [aria-current="page"]').getAttribute('data-view');const before=norm(p),bv=JSON.stringify(vals(p));
   const keep=/ui-only/;const other=v==='today'?'program':'today';
   if(!/confirm|import-toggle|chart|vol|log-all|hist-all|report-all|backfill|ci|checkin|setup|max-|1rm|delete|restore-/.test(what)&&!p.$('.callout [data-action="confirm-cancel"]')&&!p.$('[data-action="backfill-start"]')&&!p.$('[data-action="ci-submit"],[data-action="ci-back"]')&&!p.$('[data-action="max-apply"]')&&!p.$('#import-text')&&!p.$('.pt-card')){
    await p.blur();if(p.sheet())continue;const b1=norm(p),v1=JSON.stringify(vals(p));
    await p.click(`#tabbar [data-view="${other}"]`);if(p.sheet())continue;await p.click(`#tabbar [data-view="${v}"]`);const b2=norm(p),v2=JSON.stringify(vals(p));
    if(b1!==b2){let i=0;while(i<b1.length&&b1[i]===b2[i])i++;const c1=b1.slice(Math.max(0,i-90),i+110),c2=b2.slice(Math.max(0,i-20),i+110);if(!/details|histAll/.test(c1.slice(60,120)))issue('stale '+v,what.replace(/[\d.]+/g,'#'),`SHOWN ${c1} FRESH ${c2} @@ ${ctx}`);}
    else if(v1!==v2)issue('stale value '+v,what.replace(/[\d.]+/g,'#'),(()=>{const a=JSON.parse(v1),b=JSON.parse(v2);return a.map((x,i)=>JSON.stringify(x)!==JSON.stringify(b[i])?JSON.stringify(x)+'=>'+JSON.stringify(b[i]):'').filter(Boolean).slice(0,3).join(' ')})()+' @@ '+ctx);
   }}
  if(ch(0.05)&&w.raw()){const a=w.raw();p.unload();p=await T.open();await w.advance(1500);const A=canon(E.sanitizeState(JSON.parse(a),{trusted:true})),B=canon(E.sanitizeState(JSON.parse(w.raw()),{trusted:true}));if(A!==B){const x=JSON.parse(A),y=JSON.parse(B);const df=[];const walk=(a,b,q)=>{if(df.length>6)return;if(a&&b&&typeof a==='object'&&typeof b==='object'){for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],q+'.'+k);}else if(a!==b)df.push(q+': '+JSON.stringify(a)+' => '+JSON.stringify(b));};walk(x,y,'');issue('reload','changed the data',df.join(' ; ').slice(0,500)+' @@ '+ctx);}trail.push('RELOAD');}
  if(ch(0.03)){w.now+=864e5*pick([1,2,9]);await p.show(false);await p.show(true);trail.push('LATER');}
  if(w.raw()){const st=w.stored();for(let d=0;d<4;d++){const q=H.clone(st);q.program.dayIdx=d;for(const mo of['full','trim','light'])for(const e of E.buildSession(q,mo).exercises)for(const x of e.sets)if(x.w!=null&&!(x.w>=0)||!(x.reps>0))issue('plan','bad set',ctx);}}
 }catch(e){issue('threw',String(e&&e.stack||e).split('\n').slice(0,2).join(' | ').slice(0,300),trail.join(' > '));p.errors.length=0;p=T.page&&T.page.alive?T.page:await T.open();if(!T.page.alive){p=await T.open();}}}
 console.log(`seed ${sn} ${f||'fresh'}: ${issues.size} kinds`);for(const [k,v]of issues)console.log(`  [${v.n}] ${k}\n      ${String(v.c).slice(0,900)}`);
})();
