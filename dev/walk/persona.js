// Whole lifters, each with one habit, use the real app for weeks: does the plan follow them, and is every line it says true for them?
// node dev/walk/persona.js <habit> [weeks] [lines]   Without "lines" one row a block: maxes against true strength, sets, misses, sets near failure,
// the reps really left on the last sets. With it, every report as it is shown. About a second a week: run habits side by side, 20 weeks is a macro.
// OUT=<file.json> keeps the stored state, ENDTODAY=1 lets the log end this week (for looking at it in a browser). Habits: the keys of P below.
// A lifter's strength is a straight line with 3% of daily wobble and half a rep lost a set: read whether the app keeps up, not what it gains.
const H=require('./harness.js');const {World,E,seed,cur,canon,iso}=H;
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const half=x=>Math.round(x*2)/2,cl=(a,b,x)=>Math.max(a,Math.min(b,x));
const BASE={squat:365,bench:255,deadlift:425};
const P={
 anchor:{rate:(t,x)=>Math.abs(t-x.rpeTarget)<=1?x.rpeTarget:half(t)},
 honest:{}, fast:{grow:.14}, norate:{rate:()=>null}, lastonly:{rate:(t,x,i,n)=>i===n-1?half(t):null},
 three:{skip:d=>d===3}, two:{skip:d=>d>=2},
 under:{dw:-5}, over:{dw:5}, light:{max:{squat:115,bench:65,deadlift:135}},
 low20:{entered:.8}, high15:{entered:1.15}, eight:{rate:(t)=>t>=9.5?half(t):8},
 deficit:{settings:{energy:'deficit'},grow:0}, surplus:{settings:{energy:'surplus'},grow:.1},
 nocal:{settings:{autoCalibrate:false}}, peak:{settings:{includePeak:true}}, stale:{grow:0}, falling:{grow:-.08},
 slow:{gap:2.6}, soso:{color:'yellow'}, recover:{color:d=>d<48?'yellow':'green'}, recoverStr:{color:d=>d>=40&&d<72?'yellow':'green'}, weakohp:{ratio:{ohp:.85,rdl:.85}}, plates10:{settings:{plates:[45,25,10,5],increment:10}},
};
const name=process.argv[2],weeks=+process.argv[3]||21,show=process.argv[4];const Q=P[name];if(!Q){console.log('Habits: '+Object.keys(P).join(' '));process.exit(2);}
(async()=>{
 const r=rng(4242),w=new World();if(process.env.ENDTODAY){const t=new Date();t.setHours(9,0,0,0);t.setDate(t.getDate()-(t.getDay()+6)%7);w.now=t.getTime()-(weeks-1)*7*864e5;};const tru=Object.assign({},Q.max||BASE);const ent={};for(const l in tru)ent[l]=Math.round(tru[l]*(Q.entered||1)/2.5)*2.5;
 seed(w,{blockIdx:0,week:1,dayIdx:0,macroPos:0,startedAt:iso(w.now)},Object.assign({includePeak:false},Q.settings||{}),null,st=>{for(const l in ent){Object.assign(st.lifts[l],{blockStartRM:null,floorRM:null,beganRM:null,est:null,ratedAtBlockStart:0,rated:0,starts:[]});E.applyTM(st,l,ent[l]);}});
 const p=await w.tab('A').open();let lastBlock='',S=null;const rows=[];let lastRep='';
 const flush=()=>{if(!S)return;rows.push(`${S.k.padEnd(13)} max ${S.m} true ${S.t} | sets ${S.n} miss ${S.miss} rpe>=9.5 ${S.hard} meanLastRIR ${(S.rir/S.nl||0).toFixed(1)} est min ${Math.round(S.min/S.ns)} modes ${JSON.stringify(S.modes)} dial ${S.dial} tm ${S.tm}`);};
 for(let d=0;d<weeks*4-(process.env.ENDTODAY?1:0);d++){
  const s0=w.stored(),pos=E.position(s0);const key=`${s0.program.mesoCount}:${pos.rest?'easy':pos.block.id}${pos.isDeload?'-dl':''}`;
  if(key!==lastBlock){flush();S={k:key,n:0,miss:0,hard:0,rir:0,nl:0,ns:0,min:0,modes:{}};lastBlock=key;}
  S.dial=s0.program.volumeDial;S.tm=s0.settings.tmPct;S.m=['squat','bench','deadlift'].map(l=>s0.lifts[l].oneRM).join('/');S.t=['squat','bench','deadlift'].map(l=>Math.round(tru[l])).join('/');
  for(const a of['deload-later','offer-keep'])if(p.$(`[data-action="${a}"]`)){if(a==='deload-later'&&p.$('[data-action="deload-now"]')){console.log(`  [${key} w${s0.program.week}] DELOAD SUGGESTED, taken`);await p.click('[data-action="deload-now"]');}else await p.click(`[data-action="${a}"]`);}
  if(p.$('[data-action="layoff-skip"]'))await p.click('[data-action="layoff-skip"]');
  const s1=w.stored();
  if(Q.skip&&Q.skip(s1.program.dayIdx)){await H.skipDay(p);}
  else{
   if((typeof Q.color==='function'?Q.color(d):Q.color)==='yellow'){await p.click('[data-action="checkin"]');for(const g of['legs','push','hinge']){const b=p.$(`[data-action="ci"][data-k="g:${g}"][data-v="2"]`);if(b)await p.click(b);}for(const k of['sleep','energy','motivation'])await p.click(`[data-action="ci"][data-k="${k}"][data-v="${k==='energy'?2:3}"]`);await p.click('[data-action="ci-submit"]');await p.click('[data-action="start-session"]');}
   else await H.start(p,'green');
   const day=1+(r()+r()-1)*.03;let c=cur(w);S.modes[c.mode]=(S.modes[c.mode]||0)+1;S.ns++;S.min+=c.estMinutes||0;let worst=0;
   for(let ei=0;ei<c.exercises.length;ei++){const wi=c.exercises[ei].sets.map((x,i)=>i).filter(i=>c.exercises[ei].sets[i].kind!=='warm');let k=0;
    for(const si of wi){const e=cur(w).exercises[ei],x=e.sets[si];if(!x||x.done)continue;if(!p.$(H.doneBtn(ei,si)))continue;
     let W=x.actualW!=null?x.actualW:x.w;const o={};
     if(e.lift){if(W==null){W=Math.round(tru[e.lift]*.97/5)*5;o.w=W;}if(Q.dw&&x.kind==='work'&&W>50&&k===0){W+=Q.dw;o.w=W;}
      const C=tru[e.lift]*E.EX[e.ex].mult*((Q.ratio||{})[e.ex]||1)*day;const rtf=Math.max(0,W>C?0:E.rtfForPct(W/C)-.5*k*(x.reps<=5?.75:1));
      let reps=x.reps;if(rtf<reps){reps=Math.floor(rtf);o.r=reps;}const t=cl(4,10,10-(rtf-reps));let rp=reps<x.reps?10:(Q.rate?Q.rate(t,x,k,wi.length):half(t));
      if(x.kind==='work'){S.n++;if(reps<x.reps)S.miss++;if(t>=9.5)S.hard++;if(si===wi[wi.length-1]){S.rir+=rtf-reps;S.nl++;}}worst=Math.max(worst,t);
      o.rpe=rp==null?undefined:rp;}
     else{if(W==null&&e.load!=='bw')o.w=50;o.rpe=Q.rate&&Q.rate(8,x,k,wi.length)==null?undefined:8;}
     await H.logSet(p,ei,si,o);if(p.sheet()){const b=p.$('#overlay [data-action="check-keep"]');if(b){await p.click(b);if(p.sheet()){const q=p.$(`#overlay [data-action="rpe-pick"][data-v="${o.rpe!=null?o.rpe:'skip'}"]`);if(q)await p.click(q);}}}
     k++;}}
   await H.finish(p,worst>=9.5?3:2);
  }
  if(p.errors.length){console.log('ERR',p.errors[0]);break;}
  const s2=w.stored(),R=s2.lastReport;if(R&&JSON.stringify(R)!==lastRep){lastRep=JSON.stringify(R);if(show)console.log(`[${key} w${s1.program.week} d${s1.program.dayIdx}] ${R.title}\n     ${R.lines.join('\n     ')}`);}
  for(const l in tru)tru[l]*=1+(Q.grow!=null?Q.grow:.05)/76;
  await w.advance((Q.gap||[1,2,1,3][d%4])*864e5);
 }
 if(process.env.OUT)require('fs').writeFileSync(process.env.OUT,w.raw());flush();console.log('== '+name);console.log(rows.join('\n'));
})().catch(e=>{console.log('FAIL',name,e.stack);process.exit(1);});
