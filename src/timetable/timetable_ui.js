/* ======================= timetable UI ======================= */
function lessonAt(M,st,b,s){const v=st.grid[b*M.S+s];return v>=0?M.B[b].J[v]:null;}
function headRows(M){
  return `<tr><th class="name" rowspan="2"></th>${DATA.days.map(d=>`<th class="dstart" colspan="${M.P}">${d}</th>`).join('')}</tr>
    <tr>${DATA.days.map(()=>DATA.periods.map((p,i)=>`<th class="${i?'':'dstart'}" title="${p.s}–${p.e}">${p.n.slice(1)}</th>`).join('')).join('')}</tr>`;
}
const initials=n=>n.replace(/[^A-Za-z ]/g,'').split(' ').filter(Boolean).map(x=>x[0]).join('').slice(0,2);
function teacherAt(M,st){const at=new Map();M.B.forEach((b,bi)=>{for(let s=0;s<M.S;s++){const x=st.grid[bi*M.S+s];if(x<0)continue;const k=b.J[x].t*M.S+s;if(!at.has(k))at.set(k,[]);at.get(k).push(bi);}});return at;}
let SELCELL=null;
function renderGrid(hide){
  if(!SOL||!SOL.ok){$('#gridB').innerHTML='';$('#gridT').innerHTML='';$('#clashBar').innerHTML='';return;}
  const {M,st}=SOL,CL=hide?new Map():clashCells(M,st),at=teacherAt(M,st);
  if(!hide)renderClashBar(M,CL);
  $('#legend').innerHTML=[...new Set(M.B.flatMap(b=>b.J.map(j=>j.sub)))].map(s=>`<span><i style="background:${subColor(s)}"></i>${s}</span>`).join('')+'<span><i style="outline:3px solid #F29F05;outline-offset:-3px"></i>locked</span><span><i style="box-shadow:inset 0 0 0 3px #E23B3F"></i>clash</span>';
  const cls=k=>{const c=CL.get(k);return c?(c.some(x=>x.sev==='bad')?' clash':' warnc'):'';};
  const tip=k=>{const c=CL.get(k);return c?'&#10;⚠ '+c.map(x=>esc(x.m)).join('&#10;⚠ '):'';};
  let h=headRows(M);
  M.B.forEach((b,bi)=>{h+=`<tr><th class="name">${esc(b.name)}<small>${esc(M.C[b.c].name)}</small></th>`;
    for(let s=0;s<M.S;s++){const ds=s%M.P===0?' dstart':'',k=bi*M.S+s;
      if(!b.allowed[s]){h+=`<td class="na${ds}"></td>`;continue;}
      const J=lessonAt(M,st,bi,s);const lk=J&&LOCKS.has(`${b.id}|${M.key(s)}|${jKey(J)}`);
      const shown=J&&(!hide||hide.has(k)),sel=SELCELL&&SELCELL.b===bi&&SELCELL.s===s?' sel':'';
      const tp=J&&DATA.topics[`${b.id}|${M.key(s)}|${jKey(J)}`];
      const rm=roomOf(M,st,bi,s),cgN=J&&J.cg?M.CG[J.cg].name:'';
      h+=shown?`<td class="les${ds}${lk?' lock':''}${sel}${cls(k)}" data-b="${bi}" data-s="${s}" style="background:${subColor(J.sub)}" title="${esc(b.name)} · ${M.key(s)} · ${J.sub} · ${esc(M.T[J.t].name)}${rm?' · '+esc(rm.name)+' ('+rm.str+'/'+rm.cap+')':''}${cgN?'&#10;Combined class: '+esc(cgN):''}${tp?'&#10;Topic: '+esc(tp.ch+' – '+tp.topic):''}${tip(k)}">${J.sub[0]}${J.cg?'<sup>+</sup>':''}<small>${initials(M.T[J.t].name)}</small></td>`
        :`<td class="${ds.trim()}" data-b="${bi}" data-s="${s}"></td>`;}
    h+='</tr>';});
  $('#gridB').innerHTML=h;
  let t=headRows(M);
  M.T.forEach((T,ti)=>{t+=`<tr><th class="name">${esc(T.name)}<small>${T.subjects.join(', ')}${T.transport==='public'&&T.centres.length>1?' · public transport':''}</small></th>`;
    for(let s=0;s<M.S;s++){const ds=s%M.P===0?' dstart':'',bs=at.get(ti*M.S+s)||[],key=M.key(s),off=T.offS.has(key),why=off?((T.offWhy||{})[key]||'unavailable'):'';
      if(bs.length){const b=bs[0],J=M.B[b].J[st.grid[b*M.S+s]],dbl=new Set(bs.map(x=>M.B[x].J[st.grid[x*M.S+s]].cg||('b'+x))).size>1;
        t+=`<td class="les${ds}${off||dbl?' clash':''}" data-t="${ti}" data-s="${s}" style="background:${subColor(J.sub)}" title="${esc(T.name)} · ${key} · ${bs.map(x=>esc(M.B[x].name)+' ('+esc(M.C[M.B[x].c].name)+')').join(' + ')}${off?'&#10;⚠ '+esc(why):''}">${dbl?bs.length+'!':J.cg?bs.map(x=>esc(M.B[x].id.slice(-1))).join('+'):esc(M.B[b].id.split('-').pop())}<small>${esc(M.C[M.B[b].c].id)}</small></td>`;}
      else t+=`<td class="${off?'off':''}${ds}" data-t="${ti}" data-s="${s}" title="${esc(T.name)} · ${key}${off?' · '+esc(why):''}"></td>`;}
    t+='</tr>';});
  $('#gridT').innerHTML=t;
  if(hide)return;
  document.querySelectorAll('#gridB td[data-b]').forEach(td=>td.onclick=()=>cellClick(+td.dataset.b,+td.dataset.s));
  document.querySelectorAll('#gridT td[data-t]').forEach(td=>td.onclick=()=>{if(canEdit())toggleOff(+td.dataset.t,+td.dataset.s);});
}
function renderCard(){
  if(!SOL||!SOL.ok){$('#cardView').innerHTML='';return;}
  const {M,st}=SOL,sel=$('#cardSel').value||'b0',[kind,ix]=[sel[0],+sel.slice(1)];
  const topic=(b,s,J)=>{const tp=DATA.topics[`${M.B[b].id}|${M.key(s)}|${jKey(J)}`];return tp?`<span class="tt-topic">Topic: ${esc(tp.ch)} – ${esc(tp.topic)}</span>`:'';};
  let h=`<table class="card-tt"><tr><th></th>${DATA.periods.map(p=>`<th>${p.n}<br><span style="font-weight:400">${p.s}–${p.e}</span></th>`).join('')}</tr>`;
  for(let d=0;d<M.D;d++){h+=`<tr><th>${DATA.days[d]}</th>`;
    for(let p=0;p<M.P;p++){const s=d*M.P+p;
      const room=(b)=>{const r=roomOf(M,st,b,s);return r?` · ${esc(r.name)}`:'';},comb=J=>J.cg?`<br><span class="tt-topic">Combined: ${esc(M.CG[J.cg].name)}</span>`:'';
      if(kind==='b'){const J=lessonAt(M,st,ix,s);
        /* a free period: the student plans it themself (self study, school, tuition…); parents see it read-only */
        const own=ownOf(M.B[ix].id),mine=own&&own.p.own[M.key(s)];
        h+=J?`<td class="les" style="background:${subColor(J.sub)}"><b><span class="sfull">${J.sub}</span><span class="sshort">${subShort(J.sub)}</span></b><br><span class="sfull">${esc(M.T[J.t].name)}</span><span class="sshort">${esc(String(M.T[J.t].name).split(/[\s.]+/).filter(Boolean).pop())}</span><span class="sfull">${room(ix)}${comb(J)}</span>${topic(ix,s,J)}</td>`
          :mine?`<td class="own" ${own.edit?`data-own="${s}"`:''} title="${own.edit?'Your own plan: tap to change':'Planned by the student'}">✎ ${esc(mine)}</td>`
          :own&&own.edit?`<td class="ownadd" data-own="${s}" title="Free: tap to plan it">+</td>`:`<td style="${M.B[ix].allowed[s]?'':'background:var(--na)'}"></td>`;}
      else{const b=st.tBusy[ix*M.S+s];if(b>=0){const J=M.B[b].J[st.grid[b*M.S+s]];h+=`<td class="les" style="background:${subColor(J.sub)}"><b>${J.cg?esc(M.CG[J.cg].name):esc(M.B[b].name)}</b><br>${J.sub} · ${esc(M.C[M.B[b].c].name)}${room(b)}${topic(b,s,J)}</td>`;}
        else{const k=M.key(s),off=M.T[ix].offS.has(k),why=(M.T[ix].offWhy||{})[k]||'Unavailable';h+=`<td style="${off?'background:var(--off)':''}">${off?`<span class="note">${esc(why.split(' · ')[0])}</span>`:''}</td>`;}}}
    h+='</tr>';}
  /* Sunday: no classes. It is a test day (an exam of this batch that Sunday) or a holiday (Arpit 2026-12-03) */
  if(!DATA.days.includes('Sun')){const sun=weekDate(6),bid=kind==='b'?M.B[ix].id:null;
    const ex=(DATA.exams||[]).filter(e=>e.date===sun&&(bid?e.batches.includes(bid):kind==='t'&&e.batches.some(b=>teacherSubs(M.T[ix].id).some(x=>x.b===b))));
    h+=`<tr><th>Sun</th><td colspan="${M.P}" class="${ex.length?'sunTest':'sunOff'}">${ex.length?ex.map(e=>`📝 <b>${esc(e.name)}</b> · ${e.from}–${e.to}`).join('<br>'):`🌿 ${tr('Holiday')}`}</td></tr>`;}
  $('#cardView').innerHTML=h+'</table>'+(kind==='b'&&ownOf(M.B[ix].id)&&ownOf(M.B[ix].id).edit?'<p class="note" style="margin-top:6px">+ = a free period. Tap it to plan your own study, school or tuition time.</p>':'');
  document.querySelectorAll('#cardView [data-own]').forEach(td=>td.onclick=()=>planOwn(+td.dataset.own));
}
/* short subject names for the phone's weekly card */
const subShort=s=>({Physics:'Phy',Chemistry:'Chem',Maths:'Math',Mathematics:'Math',Biology:'Bio',Science:'Sci',English:'Eng',School:'Sch'})[s]||String(s).slice(0,4);
/* the student's own plan for free periods (Arpit 2026-12-03): kept in their homework planner, DATA.plan[sid].own['Mon-P2'] */
function ownOf(bid){const sid=myStudent()||(roleKind()==='parent'&&(R.parentHw!==false)?curWard():null),S=sid&&DATA.students.find(x=>x.id===sid);
  if(!S||S.batch!==bid)return null;const p=planOf(sid);p.own=p.own||{};return{sid,p,edit:!!myStudent()};}
function planOwn(s){const M=SOL.M,k=M.key(s),o=ownOf(DATA.students.find(x=>x.id===myStudent()).batch);if(!o||!o.edit)return;const cur=o.p.own[k]||'';
  const sh=sheet(`<h2>${esc(DATA.days[Math.floor(s/M.P)])} ${esc(DATA.periods[s%M.P].n)} <span class="muted">${DATA.periods[s%M.P].s}–${DATA.periods[s%M.P].e}</span></h2>
    <p class="muted">No class here. What will you do?</p>
    <div class="row" style="gap:6px;margin-bottom:10px">${['Self study','School','Tuition','Revision','Sports','Rest'].map(x=>`<button class="btn ghost sm" data-q="${x}">${x}</button>`).join('')}</div>
    <input type="text" id="ownT" value="${esc(cur)}" maxlength="40" placeholder="e.g. Physics: DPP 4" style="width:100%">
    <div class="row" style="margin-top:12px"><button class="btn" id="ownOk">Save</button>${cur?'<button class="btn ghost" id="ownDel">Clear</button>':''}</div>`);
  sh.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{sh.querySelector('#ownT').value=b.dataset.q;});
  sh.querySelector('#ownOk').onclick=()=>{const v=sh.querySelector('#ownT').value.trim();if(v)o.p.own[k]=v;else delete o.p.own[k];save();closeSheet();renderCard();toast(v?`Planned: ${esc(v)}`:'Cleared');};
  if(sh.querySelector('#ownDel'))sh.querySelector('#ownDel').onclick=()=>{delete o.p.own[k];save();closeSheet();renderCard();toast('Cleared');};}
function renderSide(note){
  if(!SOL){$('#checks').innerHTML='<p class="muted">Not generated yet.</p>';$('#stats').innerHTML='';$('#log').innerHTML='';return;}
  if(!SOL.ok){$('#checks').innerHTML=`<p><span class="tag t-bad">No timetable</span></p><p>${esc(SOL.why)}</p>${SOL.list.map(x=>`<div class="stat"><span>${esc(x)}</span></div>`).join('')}`;$('#stats').innerHTML='';$('#log').innerHTML='';return;}
  const {M,st,ctx}=SOL,v=check(M,st),total=Object.values(v).reduce((a,x)=>a+x,0);
  $('#checks').innerHTML=`<p><span class="tag ${total?'t-bad':'t-ok'}">${total?total+' rule breaks':'All hard rules hold'}</span></p>`+
    HARD.map(([id,t,,k])=>`<div class="stat"><span>${id} · ${t}${k&&!R[k]?' <span class="muted">(off)</span>':''}${id==='H8'&&R.travel&&R.travelMode==='warn'?' <span class="muted">(warn only)</span>':''}</span><span class="tag ${v[id]?'t-bad':'t-ok'}">${v[id]?v[id]+' broken':'ok'}</span></div>`).join('');
  const sc=SOL.after;
  $('#stats').innerHTML=(note?`<p><span class="tag t-warn">${esc(note)}</span></p>`:'')+[
    ['Board',`${M.B.length} batches × ${M.S} slots, ${M.B.reduce((a,b)=>a+b.J.reduce((x,j)=>x+j.n,0),0)} lectures`],
    ['Givens (locked / kept)',ctx.path.filter(x=>x.why==='given').length],['Naked singles',ctx.single],['Hidden singles',ctx.hidden],['Guesses',ctx.guess],['Backtracks',ctx.back],['Restarts',SOL.restarts||0],
    ['Polish swaps',`${SOL.swaps} (comfort ${SOL.before.total} → ${sc.total})`],
    ['Teacher idle gaps',sc.gap],['Teacher days at two centres',sc.two],['Time',`${Math.round(SOL.ms)} ms`]
  ].map(([a,b])=>`<div class="stat"><span>${a}</span><b>${b}</b></div>`).join('');
  const nm={given:'given',single:'only option',hidden:'hidden single',guess:'guess',free:'free'};
  $('#log').innerHTML=ctx.path.filter(x=>x.v>=0).slice(0,160).map((x,i)=>{const b=M.B[x.b],J=b.J[x.v];return`${String(i+1).padStart(3)}. ${b.name} · ${M.key(x.s)} → ${J.sub} (${M.T[J.t].name}) <span style="color:var(--muted)">${nm[x.why]}</span>`;}).join('<br>');
}
function renderAll(note){
  persistTT();const bs=myStudentBatches();if(typeof attnCount==='function'){demoSeed2();attnCount();reqCount();}
  if(SOL&&SOL.ok){const M=SOL.M,cur=$('#cardSel').value;
    $('#cardSel').innerHTML=bs?bs.map(id=>{const i=M.B.findIndex(b=>b.id===id);return`<option value="b${i}">${esc(M.B[i].name)}</option>`;}).join('')
      :myT()?M.T.map((t,i)=>t.id===myT()?`<option value="t${i}">${esc(t.name)}</option>`:'').join('')
      :`<optgroup label="Batches">${M.B.map((b,i)=>`<option value="b${i}">${esc(b.name)}</option>`).join('')}</optgroup><optgroup label="Teachers">${M.T.map((t,i)=>`<option value="t${i}">${esc(t.name)}</option>`).join('')}</optgroup>`;
    if(cur&&[...$('#cardSel').options].some(o=>o.value===cur))$('#cardSel').value=cur;}
  ['#boardCard','#teacherCard','#checkCard','#ttTools'].forEach(x=>$(x).hidden=!!bs||!!myT());
  renderGrid();renderCard();renderSide(note);renderPub();noticeCount();
  if(CURTAB==='leave')renderLeave();if(CURTAB==='topics')renderTopics();if(CURTAB==='hw')renderHW();if(CURTAB==='home')renderHome();if(CURTAB==='exams')renderExams();
}
$('#cardSel').onchange=renderCard;

/* restarts: a stuck search is abandoned quickly and tried again in a different order */
function solveR(opts,budgetMs=5000){
  const t0=performance.now();let res;
  for(let k=0;;k++){res=solve({...opts,seed:opts.seed+k*7919,limit:2500+k*300});
    if(res.ok||res.why.indexOf('Gave up')<0){res.restarts=k;break;}
    if(performance.now()-t0>budgetMs){res.why=`No timetable found in ${Math.round(budgetMs/1000)} s (${k+1} attempts). It is probably impossible with these rules.`;break;}}
  return res;
}
function generate(seed,keep,note,pub){
  $('#msg').textContent='Solving…';
  setTimeout(()=>{
    const res=solveR({seed,keep});
    if(!res.ok&&!res.list.length&&!keep){ /* which rule blocks it? retry with each switchable rule off */
      const names={travel:'H8 travel time',perDayOn:'H9 subject per day',maxDay:'H7 teacher daily limit',rooms:'H6 rooms',off:'H4 teacher availability',window:'H5 batch time window'},hits=[];
      for(const k of Object.keys(names)){if(!R[k])continue;R[k]=false;const r=solveR({seed,keep,iters:0},1500);R[k]=true;if(r.ok)hits.push(names[k]);}
      res.list=hits.length?hits.map(h=>`Possible if "${h}" is relaxed: look at the teachers or batches it affects.`):['Not fixed by relaxing any single rule: check teacher loads and batch needs.'];
    }
    SOL=res;$('#msg').textContent=res.ok?`Solved in ${Math.round(res.ms)} ms`:'No timetable';
    if(pub&&res.ok)publishTT(pub,true);renderAll(note);roleCard();
  },20);
}
$('#gen').onclick=()=>generate(SEED);
$('#another').onclick=()=>{SEED++;generate(SEED);};
$('#unlock').onclick=()=>{LOCKS.clear();save();renderGrid();};

/* teacher leave: re-plan only what is needed */
function lessonsOf(M,st,filter){const out=[];M.B.forEach((b,bi)=>{for(let s=0;s<M.S;s++){const v=st.grid[bi*M.S+s];if(v>=0&&filter(bi,s,v))out.push({k:`${b.id}|${M.key(s)}|${jKey(b.J[v])}`});}});return out;}
function flashChanged(before){if(!SOL.ok)return;const {M,st}=SOL;
  document.querySelectorAll('#gridB td.les').forEach(td=>{const b=+td.dataset.b,s=+td.dataset.s,J=lessonAt(M,st,b,s);if(!before.has(`${M.B[b].id}|${M.key(s)}|${jKey(J)}`)){td.style.outline='3px dashed #CB3438';td.style.outlineOffset='-3px';}});}

/* replay the order in which the solver filled the board */
let replayTimer=null;
$('#replay').onclick=()=>{
  if(!SOL||!SOL.ok)return;clearInterval(replayTimer);
  const {M}=SOL,steps=SOL.ctx.path.filter(x=>x.v>=0),shown=new Set();
  renderGrid(shown);let i=0;
  const col={given:'#0D2A62',single:'#1E9E5A',hidden:'#2F6FE0',guess:'#F29F05'};
  $('#msg').innerHTML='Replaying: <span style="color:#1E9E5A">■ only option</span> <span style="color:#2F6FE0">■ hidden single</span> <span style="color:#F29F05">■ guess</span> <span style="color:#0D2A62">■ given</span>';
  replayTimer=setInterval(()=>{
    for(let n=0;n<3&&i<steps.length;n++,i++){const x=steps[i];
      const td=document.querySelector(`#gridB td[data-b="${x.b}"][data-s="${x.s}"]`);if(!td)continue;
      const J=M.B[x.b].J[x.v];td.className='les flash'+(x.s%M.P===0?' dstart':'');td.style.background=col[x.why]||'#555';td.innerHTML=`${J.sub[0]}<small>${initials(M.T[J.t].name)}</small>`;}
    if(i>=steps.length){clearInterval(replayTimer);setTimeout(()=>{renderGrid();$('#msg').textContent=`Replay done: ${steps.length} lectures placed in this order, then ${SOL.swaps} polish swaps gave the final board.`;},900);}
  },30);
};
$('#csv').onclick=()=>{
  if(!SOL||!SOL.ok)return;const {M,st}=SOL,rows=[['batch','centre','day','period','start','end','subject','teacher']];
  M.B.forEach((b,bi)=>{for(let s=0;s<M.S;s++){const J=lessonAt(M,st,bi,s);if(!J)continue;const p=DATA.periods[s%M.P];rows.push([b.name,M.C[b.c].name,DATA.days[Math.floor(s/M.P)],p.n,p.s,p.e,J.sub,M.T[J.t].name]);}});
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}));a.download='timetable.csv';a.click();
};

