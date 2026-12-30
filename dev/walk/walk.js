// A random lifter uses the real app for weeks: check-ins, sets, swaps, deletes, edits, breaks, settings, reloads. After each step: no error or broken
// text, Undo exact, a reload changes nothing, an edit that changes nothing re-reads to the same maxes, previews and arrows equal what then happens,
// the review's counts equal the next week's. node dev/walk/walk.js <seed> [steps] [calm]; run many seeds side by side. Prints what it found.
const H=require('./harness.js');const {World,E,seed,cur,workIdx,doneBtn,canon,iso,KEY}=H;
const seedN=Number(process.argv[2]||1), steps=Number(process.argv[3]||120);
let s0=seedN*2654435761>>>0;const rnd=()=>{s0=(s0+0x6D2B79F5)|0;let t=Math.imul(s0^s0>>>15,1|s0);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1)),pick=a=>a[ri(0,a.length-1)],ch=p=>rnd()<p;
const issues=new Map();const issue=(k,m,c)=>{const key=k+': '+m;if(!issues.has(key))issues.set(key,{n:0,c});issues.get(key).n++;};
const txt=e=>e?H.decode(e.textContent.replace(/\s+/g,' ')):'';
const BAD=/undefined|NaN|\bnull\b|Infinity|\[object|\$\{/;
let trail=[];
const want=(a)=>{trail.push(a);if(trail.length>12)trail.shift();};
(async()=>{
  const w=new World();const mx={squat:pick([95,185,365,337.5,500]),bench:pick([65,135,255,287.5]),deadlift:pick([115,225,425,600])};
  const cap={};for(const l in mx)cap[l]=mx[l]*(0.93+rnd()*0.14);
  seed(w,{blockIdx:0,week:1,dayIdx:0,macroPos:0,startedAt:iso(w.now)},{includePeak:ch(0.5),energy:pick(['','','deficit','surplus']),plates:pick([[45,35,25,10,5,2.5],[45,35,25,10,5,2.5],[45,25,10,5],[45,25,10,5,2.5,1.25]]),dbIncrement:pick([5,2.5])},null,st=>{for(const l in mx){st.lifts[l].oneRM=0;E.applyTM(st,l,mx[l]);for(const k of['blockStartRM','floorRM','beganRM'])st.lifts[l][k]=mx[l];st.lifts[l].ratedAtBlockStart=0;}});
  const T=w.tab('A');let p=await T.open();
  const st=()=>w.stored();
  const errs=()=>{for(const e of p.errors)issue('error',String(e&&e.stack||e).split('\n').slice(0,3).join(' | '),trail.join(' > '));p.errors.length=0;};
  const view=async v=>{await p.click(`#tabbar [data-view="${v}"]`);};
  const scan=async()=>{for(const v of['program','history','settings','today']){await view(v);const t=txt(p.$('#main'));const m=BAD.exec(t);if(m)issue('text '+v,t.slice(Math.max(0,m.index-60),m.index+60),trail.join(' > '));for(const e of p.$$('#main *')){for(const [k,val]of e.attrs)if(BAD.test(val)&&k!=='data-id')issue('attr '+v,k+'='+val.slice(0,100),trail.join(' > '));}}errs();};
  const core=s=>({program:s.program,lifts:s.lifts,learned:s.learned,ratio:s.ratio&&Object.values(s.ratio).forEach(v=>{v.n=0;})||s.ratio,acc:s.acc,lastReport:s.lastReport,sessions:s.sessions,settings:s.settings,log:s.log});
  const diff=(a,b)=>{core(a);core(b);const o=[];for(const k of Object.keys(core(a)))if(canon(a[k])!==canon(b[k])){const x=a[k],y=b[k];if(x&&y&&typeof x==='object'&&!Array.isArray(x))for(const q of new Set([...Object.keys(x),...Object.keys(y)])){if(canon(x[q]===undefined?null:x[q])!==canon(y[q]===undefined?null:y[q]))o.push(k+'.'+q+':'+JSON.stringify(x[q])+'=>'+JSON.stringify(y[q]));}else o.push(k);}return o.map(x=>x.slice(0,200));};
  const undoable=async(name,act)=>{const a=st();await act();const b=st();if(b.undo&&ch(0.5)){await p.click('[data-action="undo"]');const c=st();const d=diff(a,c).filter(x=>!/^program\.(deloadOffer)/.test(x));if(d.length)issue('undo '+name,d.map(x=>x.replace(/[\d.]+/g,'#')).slice(0,4).join(' ; '),d.join(' ; ')+' @@ '+trail.join(' > '));return false;}return true;};
  const reload=async()=>{const raw=w.raw();p.unload();p=await T.open();await w.advance(1500);const r2=w.raw();const a=JSON.parse(raw),b=JSON.parse(r2);if(canon(E.sanitizeState(a,{trusted:true}))!==canon(E.sanitizeState(b,{trusted:true})))issue('reload','a reload changed the data',trail.join(' > '));};
  const planRows=()=>p.$$('#main .hero .pv-row').map(r=>txt(r));
  const lifter=(e,x,i)=>{const c=cap[e.lift]*(E.EX[e.ex].mult)*(1-0.012*i)*(1+(rnd()-0.5)*0.03);return c;};
  const session=async(bf)=>{
    const color=bf?null:pick(['green','green','green','green','yellow','yellow','red']);
    if(p.$('[data-action="layoff-ease"]')&&!bf){if(ch(0.7)){want('ease');await undoable('layoff',()=>p.click('[data-action="layoff-ease"]'));}if(p.$('[data-action="layoff-skip"]')){want('carry on');await p.click('[data-action="layoff-skip"]');}}
    if(p.$('[data-action="offer-skip"]')){want('offer');if(ch(0.6))await undoable('offer',()=>p.click('[data-action="offer-skip"]'));else await p.click('[data-action="offer-keep"]');}
    if(p.$('[data-action="deload-later"]')&&ch(0.6)){if(ch(0.5)){want('push on');await undoable('push',()=>p.click('[data-action="deload-later"]'));}else{want('deload');await undoable('deload',()=>p.click('.btnrow [data-action="deload-now"]'));}}
    const prev=planRows();
    if(bf){want('backfill');const a=st();await p.click('[data-action="backfill-open"]');await p.click('[data-action="backfill-start"]');if(!cur(w)){issue('backfill','did not open',p.toasts.slice(-1)[0]);return;}}
    else{want('checkin '+color);await p.click('[data-action="checkin"]');const sore=color==='red'?4:color==='yellow'?3:ri(1,2),v=color==='red'?1:color==='yellow'?pick([2,3]):pick([3,4,5]);
      for(const g of['legs','push','hinge']){const b=p.$(`[data-action="ci"][data-k="g:${g}"][data-v="${sore}"]`);if(b)await p.click(b);}
      for(const k of['sleep','energy','motivation'])await p.click(`[data-action="ci"][data-k="${k}"][data-v="${v}"]`);
      await p.click('[data-action="ci-submit"]');
      const shown=p.$$('#main .pv-row').map(r=>txt(r));
      if(BAD.test(txt(p.$('#main'))))issue('text checkin',txt(p.$('#main')).slice(0,200));
      if(ch(0.3)&&p.$('[data-action="ci-choice"][data-v="full"]'))await p.click('[data-action="ci-choice"][data-v="full"]');
      const rows=p.$$('#main .pv-row').map(r=>txt(r));
      await p.click('[data-action="start-session"]');
      const c=cur(w);if(!c){issue('start','no session');return;}
      if(c.mode==='full'&&prev.length&&JSON.stringify(prev)!==JSON.stringify(rows)&&!st().program.lightRestOfWeek)issue('preview','Today preview differs from the check-in plan',JSON.stringify([prev,rows]).slice(0,600)+trail.join(' > '));
    }
    let c=cur(w);want(`${c.block} w${c.week} d${c.dayIdx} ${c.mode}`);
    for(let ei=0;ei<c.exercises.length;ei++){
      if(c.exercises[ei].optional&&ch(0.4)){await p.click(`[data-action="toggle-skip"][data-ei="${ei}"]`);continue;}
      if(ch(0.05)){const e=cur(w).exercises[ei],o=E.swapOptions(st(),e.slotKey).filter(x=>x!==e.ex);if(o.length&&p.$(`select[data-action="swap"][data-ei="${ei}"]`)){want('swap '+e.ex);await p.change(`select[data-action="swap"][data-ei="${ei}"]`,pick(o));}}
      let i=0;
      for(let guard=0;guard<30;guard++){
        const e=cur(w).exercises[ei];const si=e.sets.findIndex((x,j)=>!x.done&&(x.kind!=='warm'||(ch(0.3)&&!e.sets.some(y=>y.done&&y.kind!=='warm'))));if(si<0)break;
        const x=e.sets[si];const wt=x.actualW!=null?x.actualW:x.w;const o={};
        if(x.kind==='warm'){await H.logSet(p,ei,si,{});continue;}
        if(e.lift){const C=lifter(e,x,i++);let tw=wt;if(tw==null){tw=Math.round(cap[e.lift]*0.97/5)*5;o.w=tw;}const rtf=E.rtfForPct(tw/C);let r=x.reps;let ok=true;if(rtf<x.reps){r=Math.max(0,Math.floor(rtf));if(tw>C)r=0;o.r=r;}let rpe=Math.round((10-Math.max(0,rtf-r))*2)/2;rpe=Math.max(4,Math.min(10,rpe+pick([0,0,0,-0.5,0.5])));if(ch(0.85))o.rpe=rpe;if(x.plus&&ch(0.5)&&rpe<8.5)o.r=x.reps+1;}
        else{if(e.load!=='bw'&&wt==null){o.w=pick([25,40,60,100]);}if(ch(0.3))o.r=Math.max(1,x.reps+pick([-1,1,2,3]));if(ch(0.3)){}}
        await H.logSet(p,ei,si,o);
        if(p.sheet()){const b=p.$('#overlay [data-action="check-keep"]');if(b){await p.click(b);if(p.sheet()){const q=p.$('#overlay [data-action="rpe-pick"][data-v="skip"]');if(q)await p.click(q);}}}
        const e2=cur(w).exercises[ei];
        if(ch(0.03)){want('untick');const d=e2.sets.findIndex(y=>y.done);if(d>=0&&p.$(doneBtn(ei,d)))await p.click(doneBtn(ei,d));}
        if(ch(0.03)&&e2.sets.filter(y=>y.kind!=='warm').length>1){want('delete set');const dl=p.$(`#main .set[data-si] [data-action="del-set"][data-ei="${ei}"]`);if(dl){await p.click(dl);if(ch(0.5)&&p.$('[data-action="undo-del"]'))await p.click('[data-action="undo-del"]');}}
        if(e2.cut>0&&ch(0.3)&&p.$(`[data-action="restore-sets"][data-ei="${ei}"]`)){want('restore');await p.click(`[data-action="restore-sets"][data-ei="${ei}"]`);}
        if(ch(0.02))await reload();
        if(p.$$('#main .ex-note.adj').some(n=>BAD.test(txt(n))))issue('note','bad text',txt(p.$('#main .ex-note.adj')));
      }
      if(BAD.test(txt(p.$('#main'))))issue('text session',(t=>{const m=BAD.exec(t);return t.slice(Math.max(0,m.index-80),m.index+80);})(txt(p.$('#main'))),trail.join(' > '));
      if(ch(0.03))break;
    }
    await p.click('[data-action="finish-lifting"]');if(p.$('[data-action="finish-confirm"]'))await p.click('[data-action="finish-confirm"]');
    await p.click(`[data-action="post-diff"][data-v="${pick([1,2,2,2,2,3,3,4])}"]`);
    // the post screen's arrows against what saving does
    const ar={};for(const m of txt(p.$('#main')).matchAll(/(Squat|Bench|Deadlift)\s*(?:~\d+|–)\s*max ([\d.]+) → ([\d.]+)/g))ar[m[1].toLowerCase()]=[Number(m[2]),Number(m[3])];
    if(BAD.test(txt(p.$('#main'))))issue('text post',txt(p.$('#main')).slice(0,300));
    const before=st();
    const isW=before.program.dayIdx===3;
    await p.click('[data-action="post-next"]');
    let after=st();const ss=after.sessions.find(x=>x.id===before.current.id);
    if(!ss){issue('save','session not saved',p.toasts.slice(-2).join('|'));return;}
    if(ss.calib)for(const l in cap){const m=ss.calib[l];const a=ar[l];if((m[0]!==m[1])!==!!a||(a&&a[1]!==m[1]))issue('post arrow','differs from the saved calibration',JSON.stringify([l,m,a,trail.join(' > ')]));}
    if(BAD.test(JSON.stringify(after.lastReport||{}).replace(/"sessionId":null/g,'').replace(/null/g,'')))issue('report text',JSON.stringify(after.lastReport));
    // claims of the week review against next week's sessions
    if(isW&&after.lastReport&&after.lastReport.sessionId===ss.id&&/^Week \d+ review$/.test(after.lastReport.title)&&!after.program.special){
      for(const l of after.lastReport.lines){let m=/^(Squat|Bench|Deadlift): (\d+) -> (\d+) sets next week/.exec(l);if(m){const n=E.weeklySets(after,m[1].toLowerCase());if(n!==Number(m[3]))issue('review count',`${m[1]} said ${m[3]} has ${n}`,trail.join(' > ')+JSON.stringify(after.lastReport.lines));}
        m=/^(Squat|Bench|Deadlift): \+1 set next week, on top of the plan: (\d+)/.exec(l);if(m){const n=E.weeklySets(after,m[1].toLowerCase());if(n!==Number(m[2]))issue('review plus',`${m[1]} said ${m[2]} has ${n}`,JSON.stringify(after.lastReport.lines));}
        m=/Volume dial [-+]?\d+: (\d+) -> (\d+) barbell sets in next week/.exec(l);if(m){let n=0;const q=H.clone(after);for(let d=0;d<4;d++){q.program.dayIdx=d;for(const e of E.buildSession(q,'full').exercises)if(e.lift)n+=e.sets.filter(x=>x.kind==='work').length;}if(n!==Number(m[2]))issue('review dial',`said ${m[2]} has ${n}`,JSON.stringify(after.lastReport.lines));}
      }
    }
    // replay equality
    if(!isW&&ss.calibrated&&after.settings.autoCalibrate!==false&&!bf&&ch(0.35)&&!ss.isDeload&&!ss.isRest&&!ss.isTest&&[1,2].includes(ss.post.difficulty)){
      want('replay');const a=st();await view('history');const row=p.$(`.session-item[data-id="${ss.id}"]`);if(row){if(!row.open)await p.click(row.querySelector(':scope > summary'));await p.click(`[data-action="edit-session"][data-id="${ss.id}"]`);await p.click(`[data-action="post-diff"][data-v="${ss.post.difficulty===1?2:1}"]`);await p.click('[data-action="edit-save"]');const b=st();
        const R=r=>Object.fromEntries(Object.entries(r||{}).map(([k,v])=>[k,{f:v.f,base:v.base}]));const L=x=>canon({l:x.lifts,c:x.program.calibDrops,f:x.program.fatigueBase,r:R(x.ratio),acc:x.acc});if(L(a)!==L(b)){const d=diff(a,b).filter(x=>/^(lifts|ratio|acc|program)/.test(x));issue('replay','an edit that changes nothing moved the maxes',d.join(' ; ').slice(0,700)+' @@ '+trail.join(' > '));}
        await p.click('[data-action="undo"]');const c=st();const d=diff(a,c);if(d.length)issue('undo edit',d.map(x=>x.replace(/[\d.]+/g,'#')).slice(0,3).join(' ; '),d.join(' ; ').slice(0,600)+' @@ '+trail.join(' > '));}
      await view('today');
    }
    for(const l in cap)cap[l]*=1+(rnd()-0.42)*0.004;
  };
  for(let k=0;k<steps;k++){
    try{
      errs();if(p.$('#tabbar [data-view="today"]'))await view('today');
      const r=process.argv[4]==='calm'?(ch(0.93)?0.1:rnd()):rnd();
      if(cur(w)){await p.click('[data-action="abandon"]');await p.click('[data-action="abandon-confirm"]');}
      if(r<0.70){w.now+=864e5*pick([1,1,2,2,3]);await w.settle();await p.show(false);await p.show(true);await session(false);}
      else if(r<0.74){w.now+=864e5*2;await p.show(false);await p.show(true);if(!p.$('[data-action="layoff-ease"]'))await session(true);}
      else if(r<0.78){want('skip');await undoable('skip',async()=>{await p.click('[data-action="skip-session"]');await p.click('[data-action="skip-session"]');});}
      else if(r<0.80){const d=pick([8,9,15,18,25,45]);want('off '+d);w.now+=864e5*d;await p.show(false);await p.show(true);}
      else if(r<0.83){await view('program');const v=pick(['','deficit','surplus']);want('energy '+v);await p.change('#energy',v);}
      else if(r<0.84){await view('program');const v=pick(['-1','0','1','0']);want('dial '+v);await p.change('#dial',v);}
      else if(r<0.86){await view('program');const b=p.$('[data-action="deload-now-confirm"]');if(b){want('deload now');await p.click(b);await undoable('deload now',()=>p.click('.callout [data-action="deload-now"]'));}}
      else if(r<0.875){await view('program');const b=p.$('[data-action="rest-now-confirm"]');if(b){want('rest now');await p.click(b);await undoable('rest now',()=>p.click('[data-action="rest-now"]'));}}
      else if(r<0.90){await view('settings');const l=pick(['squat','bench','deadlift']);const v=Math.round(st().lifts[l].oneRM*(1+(rnd()-0.5)*0.2)*2)/2;want('max '+l+' '+v);await p.change('#set-1rm-'+l,String(v));}
      else if(r<0.91){await view('settings');want('tm');await p.change('#set-tm',pick(['0.85','0.9','0.925']));}
      else if(r<0.95){const s=st().sessions.filter(x=>!x.skipped);if(s.length){const x=s[Math.max(0,s.length-1-ri(0,5))];await view('history');const row=p.$(`.session-item[data-id="${x.id}"]`);if(row){if(!row.open)await p.click(row.querySelector(':scope > summary'));want('delete '+x.block+x.week+'d'+x.dayIdx);await undoable('delete',async()=>{await p.click(`[data-action="delete-session"][data-id="${x.id}"]`);await p.click(`[data-action="delete-session"][data-id="${x.id}"][data-sure="1"]`);});}}}
      else if(r<0.96){await view('settings');want('cal toggle');const b=p.el('#set-cal');b.checked=!b.checked;p.fire(b,'change',{});await w.settle();}
      else if(r<0.98)await reload();
      else await scan();
      if(k%15===0)await scan();
      errs();
    }catch(e){issue('threw',String(e&&e.stack||e).split('\n').slice(0,2).join(' | '),trail.join(' > '));p.errors.length=0;if(process.env.DBG)break;try{p.unload();}catch(x){}p=await T.open();}
  }
  const f=st();console.log(`seed ${seedN}: ${f.sessions.length} sessions, macro ${f.program.mesoCount}, ${issues.size} kinds of issue`);
  for(const [k,v]of issues)console.log(`  [${v.n}] ${k}\n      ${String(v.c).slice(0,900)}`);
})();
