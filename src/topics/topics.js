/* ======================= topics covered ======================= */
const SYL={Physics:['Units and measurement','Kinematics','Laws of motion','Work, energy and power','Rotational motion','Gravitation','Thermodynamics','Oscillations and waves','Electrostatics','Current electricity','Magnetism','Optics','Modern physics'],
  Chemistry:['Mole concept','Atomic structure','Chemical bonding','Thermodynamics','Equilibrium','Redox reactions','Periodic table','s- and p-block','General organic chemistry','Hydrocarbons','Solutions','Electrochemistry','Coordination compounds'],
  Maths:['Sets and relations','Quadratic equations','Sequences and series','Trigonometry','Straight lines','Circles','Conic sections','Limits and continuity','Differentiation','Integration','Vectors and 3D','Probability','Matrices and determinants'],
  Biology:['Cell structure','Biomolecules','Cell division','Plant physiology','Human physiology','Genetics','Evolution','Ecology','Reproduction','Biotechnology'],
  Science:['Matter','Atoms and molecules','Motion','Force and laws of motion','Gravitation','Sound','Life processes','Light','Electricity','Chemical reactions']};
function nowSlot(M){if($('#asOf').value==='end')return M.S;const n=new Date(),d=(n.getDay()+6)%7;if(d>=M.D)return M.S;const m=n.getHours()*60+n.getMinutes();let p=0;while(p<M.P&&M.pr[p].b<=m)p++;return d*M.P+p;}
function lectures(M,st){const out=[];M.B.forEach((b,bi)=>{for(let s=0;s<M.S;s++){const J=lessonAt(M,st,bi,s);if(J)out.push({bi,s,J,k:`${b.id}|${M.key(s)}|${jKey(J)}`});}});return out.sort((a,b)=>a.s-b.s||a.bi-b.bi);}
function slotLabel(M,s){const p=DATA.periods[s%M.P];return`${DATA.days[Math.floor(s/M.P)]} ${p.n} <span class="note">${p.s}</span>`;}
function renderTopics(){
  const me=myT(),lb=myStudentBatches();
  if(!SOL||!SOL.ok){$('#topicsView').innerHTML='<p class="muted">Upload a timetable first (Timetable tab).</p>';$('#topicsKpi').innerHTML='';return;}
  const {M,st}=SOL,ns=nowSlot(M),fsel=$('#topicFilter'),cur=fsel.value;
  if(me)fsel.hidden=true;else{fsel.hidden=false;const ids=lb||M.B.map(b=>b.id);fsel.innerHTML=(lb?'':'<option value="all">All batches</option>')+ids.map(id=>`<option value="${id}">${esc(M.B.find(b=>b.id===id).name)}</option>`).join('');if([...fsel.options].some(o=>o.value===cur))fsel.value=cur;}
  let rows=lectures(M,st);
  if(me)rows=rows.filter(r=>M.T[r.J.t].id===me);else if(fsel.value!=='all')rows=rows.filter(r=>M.B[r.bi].id===fsel.value);
  const past=rows.filter(r=>r.s<ns),done=past.filter(r=>DATA.topics[r.k]),due=past.filter(r=>!DATA.topics[r.k]);
  $('#topicsTitle').textContent=me?'My lectures: topics covered':'Topics covered';
  $('#topicsHelp').textContent=me?'After each lecture, pick the chapter and write the topic you covered, the same day. A substitute fills it for lectures they took. Students and parents see it on the weekly card.':lb?'What was taught in each lecture, written by the teacher after class.':'Every lecture taken needs its topic by the end of the day. Missing ones show as "topic due" here and to the teacher.';
  $('#topicsKpi').innerHTML=`<div><b>${done.length}</b><span>topic(s) filled</span></div><div><b style="color:var(--bad)">${due.length}</b><span>topic(s) due</span></div><div><b>${rows.length-past.length}</b><span>lecture(s) to come</span></div>`;
  /* pages of 20 (Arpit 2026-12-03); the first time it opens on the page with the latest lecture */
  const PER=20;if(PAGE.topics==null)PAGE.topics=Math.max(1,Math.ceil(Math.max(1,past.length)/PER));const all=rows;rows=pageSlice('topics',rows,PER);
  $('#topicsView').innerHTML=all.length?`<table class="list"><tr><th>When</th><th>Batch</th><th>Subject</th><th>Teacher</th><th>Chapter and topic covered</th><th>Status</th></tr>${rows.map(r=>{const b=M.B[r.bi],tp=DATA.topics[r.k],isPast=r.s<ns,mine=me&&M.T[r.J.t].id===me;
    const cell=mine&&isPast?`<div class="row" style="gap:6px"><select data-tc="${r.k}">${(SYL[r.J.sub]||['General']).map(c=>`<option ${tp&&tp.ch===c?'selected':''}>${c}</option>`).join('')}</select><input type="text" data-tt="${r.k}" value="${tp?esc(tp.topic):''}" placeholder="e.g. Projectile motion: range and height"><button class="btn ghost" data-ts="${r.k}">Save</button></div>`
      :tp?`<b>${esc(tp.ch)}</b> – ${esc(tp.topic)}<br><span class="note">by ${esc(tp.by)}, ${esc(tp.at)}</span>`:isPast?'<span class="note">not filled yet</span>':'<span class="note">after the lecture</span>';
    const stt=tp?'<span class="tag t-ok">filled</span>':isPast?'<span class="tag t-bad">topic due</span>':'<span class="tag">upcoming</span>';
    return`<tr><td>${slotLabel(M,r.s)}</td><td>${esc(r.J.cg?M.CG[r.J.cg].name:b.name)}<br><span class="note">${esc(M.C[b.c].name)}</span></td><td><span class="chip" style="background:${subColor(r.J.sub)}"></span>${r.J.sub}</td><td>${esc(M.T[r.J.t].name)}</td><td>${cell}</td><td>${stt}</td></tr>`;}).join('')}</table>${pager('topics',all.length,PER)}`:'<p class="muted">No lectures to show.</p>';
  bindPager('topics',renderTopics);
  document.querySelectorAll('[data-ts]').forEach(b=>b.onclick=()=>{const k=b.dataset.ts,inp=document.querySelector(`[data-tt="${CSS.escape(k)}"]`),t=inp.value.trim(),ch=document.querySelector(`[data-tc="${CSS.escape(k)}"]`).value;
    if(t.length<3){inp.placeholder='Write the topic first';inp.focus();return;}
    /* a combined lecture: one entry fills every batch of the group */
    const [bid,sk,jk]=k.split('|'),cg=jk.includes('+')?jk.split('+')[1]:null,keys=cg?SOL.M.CG[cg].members.map(([mb])=>`${SOL.M.B[mb].id}|${sk}|${jk}`):[k];
    keys.forEach(x=>DATA.topics[x]={ch,topic:t,by:roleName(),at:nowStr()});save();renderTopics();renderCard();});
}
$('#topicFilter').onchange=()=>{PAGE.topics=null;renderTopics();};$('#asOf').onchange=()=>{renderTopics();renderHW();};
if(LIVE)$('#asOf').closest('label').hidden=true;   /* "end of week" is a demo shortcut; live = real time only */

