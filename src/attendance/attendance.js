/* ======================= attendance: one tap per student, per lecture ======================= */
/* DATA.att[lessonId] = {absent:[ids], late:[ids], na:[ids], by, at}. lessonId = 'YYYY-MM-DD|batchId|P4' (one per batch of a combined lecture).
   Everyone is Present unless tapped: tap once = Absent, twice = Late, three times = Not attending (excused, not counted).
   Rule from the IIT Ashram demo: attendance % = (Present + Late) / (Present + Absent + Late); Not attending is left out.
   A teacher takes it for their lectures today (and can correct yesterday); a substitute for the lecture they cover; admins any. */
const attOf=id=>(DATA.att||{})[id]||null;
const ST_LABEL={P:'Present',A:'Absent',L:'Late',N:'Not attending'};
const stOf=(a,sid)=>!a?null:(a.absent||[]).includes(sid)?'A':(a.late||[]).includes(sid)?'L':(a.na||[]).includes(sid)?'N':'P';
const stChip=v=>`<span class="st ${v||''}" title="${esc(tr(ST_LABEL[v]||'No class'))}" aria-label="${esc(tr(ST_LABEL[v]||'No class'))}">${v==='N'?'–':v||'·'}</span>`;
let ATSEL=null,ATDRAFT=null,ATMSG='',ATDATE=null,ATBATCH='';
const rosterOf=L=>{const bs=L.cg?((DATA.combos||[]).find(c=>c.id===L.cg)||{batches:[L.bid]}).batches:[L.bid];return activeStudents().filter(s=>bs.includes(s.batch)).sort((a,b)=>String(a.roll).localeCompare(String(b.roll)));};
const canTakeAtt=L=>liveLesson(L)&&(canEdit()||(!!myT()&&L.t===myT()&&L.iso>=addDays(-1)&&L.iso<=addDays(0)));
/* attendance of one student: every recorded lecture of their batch, newest first */
/* the recorded lectures of each batch, newest first: worked out once until the data changes */
const attByBatch=()=>memo('attIdx',()=>{const m=new Map();Object.entries(DATA.att||{}).forEach(([id,a])=>{const [iso,bid,pn]=id.split('|');(m.get(bid)||m.set(bid,[]).get(bid)).push({id,iso,pn,a});});
  m.forEach(l=>l.sort((x,y)=>y.iso.localeCompare(x.iso)||y.pn.localeCompare(x.pn)));return m;});
/* live mode, admins and teachers: only the last weeks are loaded; ATT_OLD[sid] = {P,A,L,N} for the rest of the term (server) */
function studentAtt(sid){return memo('att|'+sid,()=>{const S=stuById(sid);if(!S)return{n:0,abs:[],list:[],P:0,A:0,L:0,N:0,pct:null};
  const list=(attByBatch().get(S.batch)||[]).map(({id,iso,pn,a})=>{const st=stOf(a,sid);return{id,iso,pn,st,absent:st==='A',sub:a.sub||''};});
  const o=(typeof ATT_OLD!=='undefined'&&ATT_OLD[sid])||{P:0,A:0,L:0,N:0},c={P:o.P,A:o.A,L:o.L,N:o.N};list.forEach(x=>c[x.st]++);const exp=c.P+c.A+c.L;
  return{n:exp,abs:list.filter(x=>x.st==='A'),list,...c,pct:exp?100*(c.P+c.L)/exp:null};});}
/* absent in a row, newest first: "Not attending" is skipped, Present or Late ends the run */
function absentStreak(sid){return memo('streak|'+sid,()=>{let n=0;for(const x of studentAtt(sid).list){if(x.st==='A')n++;else if(x.st==='N')continue;else break;}return n;});}
function lastPresent(sid){const x=studentAtt(sid).list.find(y=>y.st==='P'||y.st==='L');return x?x.iso:null;}
function saveAtt(L,all,draft){const at=new Date().toISOString(),by=roleName();DATA.att=DATA.att||{};const pick=v=>[...draft].filter(([,s])=>s===v).map(([id])=>id);
  lessonGroup(L,all).forEach(x=>{const bs=new Set(activeStudents().filter(s=>s.batch===x.bid).map(s=>s.id)),f=v=>pick(v).filter(id=>bs.has(id));
    DATA.att[x.id]={absent:f('A'),late:f('L'),na:f('N'),by,at,sub:x.sub};});save();}
const cntDraft=(ros,d)=>{const c={P:0,A:0,L:0,N:0};ros.forEach(s=>c[d.get(s.id)||'P']++);return c;};
const cntHtml=c=>`${stChip('P')} <b>${c.P}</b> ${stChip('A')} <b>${c.A}</b> ${stChip('L')} <b>${c.L}</b> ${stChip('N')} <b>${c.N}</b>`;

function renderAtt(){const el=$('#attView'),k=roleKind();
  if(!SOL||!SOL.ok){el.innerHTML='<div class="card"><p class="muted">The timetable is not ready yet.</p></div>';return;}
  if(k==='student'||k==='parent')return learnerAtt(el);
  const me=myT(),today=addDays(0);ATDATE=ATDATE||today;
  let ls;if(me){ls=[...teacherLessonsOn(me,addDays(-1)),...teacherLessonsOn(me,today)].filter(L=>L.t===me&&liveLesson(L));}
  else{const all=lessonsOn(ATDATE).filter(L=>liveLesson(L)&&(!adminCentre()||L.centre===adminCentre()));ls=ATBATCH?all.filter(L=>L.bid===ATBATCH):all;}
  if(ATSEL&&!ls.some(L=>L.id===ATSEL))ATSEL=null;
  const now=nowM(),started=L=>L.iso<today||L.a<=now+10,cur=ls.find(L=>L.id===ATSEL),allDay=cur?lessonsOn(cur.iso):[];
  const head=me?`<h2 style="margin:0">${tr('Attendance')}</h2><p class="muted">Tap a lecture, then tap only the students who are not present: once = Absent, twice = Late, three times = Not attending. Everyone else is Present. You can correct yesterday's too.</p>`
    :`<div class="row"><h2 style="margin:0">Attendance</h2><input type="date" id="atDate" value="${ATDATE}"><select id="atBatch"><option value="">All batches</option>${DATA.batches.filter(b=>!adminCentre()||b.centre===adminCentre()).map(b=>`<option value="${b.id}" ${ATBATCH===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}</select></div>`;
  el.innerHTML=`<div class="card">${head}
    ${ls.length?`<div class="row" style="margin-top:8px;gap:6px">${ls.map(L=>{const A=attOf(L.id);return`<button class="btn ${L.id===ATSEL?'':'ghost'}" data-atl="${esc(L.id)}" ${started(L)?'':'title="Not started yet"'}>${L.iso!==today?'Yesterday ':''}${L.pn} · ${esc(L.cg?L.cgName:L.bname)} · ${esc(L.sub)} ${A?`<span class="tag ${(A.absent||[]).length?'t-warn':'t-ok'}">${(A.absent||[]).length} absent</span>`:started(L)?'<span class="tag t-bad">to take</span>':''}</button>`;}).join('')}</div>`:`<p class="muted">${me?'No lectures today or yesterday.':'No lectures on this day.'}</p>`}
    ${cur?attSheet(cur,allDay):''}</div>
  ${me?'':attReport()}`;
  document.querySelectorAll('[data-atl]').forEach(b=>b.onclick=()=>{ATSEL=b.dataset.atl;ATDRAFT=null;ATMSG='';renderAtt();});
  if($('#atDate'))$('#atDate').onchange=()=>{ATDATE=$('#atDate').value||today;ATSEL=null;renderAtt();};
  if($('#atBatch'))$('#atBatch').onchange=()=>{ATBATCH=$('#atBatch').value;ATSEL=null;renderAtt();};
  if(cur)bindAttSheet(cur,allDay);}
function attSheet(L,all){const ros=rosterOf(L),A=lessonGroup(L,all).map(x=>attOf(x.id)).filter(Boolean),ok=canTakeAtt(L);
  if(!ATDRAFT){ATDRAFT=new Map();A.forEach(a=>ros.forEach(s=>{const v=stOf(a,s.id);if(v&&v!=='P'&&((a.absent||[]).includes(s.id)||(a.late||[]).includes(s.id)||(a.na||[]).includes(s.id)))ATDRAFT.set(s.id,v);}));}
  const cls={A:'abs',L:'late',N:'na'};
  return`<div style="margin-top:12px"><div class="row" style="justify-content:space-between"><b>${fmtD(L.iso)} · ${L.pn} ${hm(L.a)} · ${esc(L.cg?L.cgName:L.bname)} · ${esc(L.sub)}</b>
      <span class="note">${A.length?`Taken by ${esc(A[0].by)} at ${esc(fmtAt(A[0].at))}`:'Not taken yet'}</span></div>
    ${ros.length?`<div class="att">${ros.map(s=>{const v=ATDRAFT.get(s.id)||'P';return`<button class="${cls[v]||''}" data-ats="${s.id}" ${ok?'':'disabled'}>${stChip(v)}<b>${esc(s.name)}</b><small>${esc(s.roll||'')}${L.cg?' · '+esc(bName(s.batch)):''}</small></button>`;}).join('')}</div>
      <div class="row" style="margin-top:10px"><span class="row" id="atCnt" style="gap:6px">${cntHtml(cntDraft(ros,ATDRAFT))}</span>
        ${ok?`<button class="btn ghost" id="atAll">All present</button><button class="btn" id="atSave">${A.length?'Save changes':'Save attendance'}</button>`:'<span class="note">You can only view this one.</span>'}<span class="note">${esc(ATMSG)}</span></div>`
      :'<p class="muted">No students in this batch yet.</p>'}</div>`;}
function bindAttSheet(L,all){const ros=rosterOf(L),next={P:'A',A:'L',L:'N',N:'P'},cls={A:'abs',L:'late',N:'na'};
  document.querySelectorAll('[data-ats]').forEach(b=>b.onclick=()=>{const id=b.dataset.ats,v=next[ATDRAFT.get(id)||'P'];if(v==='P')ATDRAFT.delete(id);else ATDRAFT.set(id,v);
    b.className=cls[v]||'';b.querySelector('.st').outerHTML=stChip(v);$('#atCnt').innerHTML=cntHtml(cntDraft(ros,ATDRAFT));});
  if($('#atAll'))$('#atAll').onclick=()=>{ATDRAFT=new Map();renderAtt();};
  if($('#atSave'))$('#atSave').onclick=()=>{const before=lessonGroup(L,all).map(x=>[x.id,attOf(x.id)]),c=cntDraft(ros,ATDRAFT);saveAtt(L,all,ATDRAFT);ATMSG='';renderAtt();noticeCount();attnCount();
    toast(`Saved: ${c.A} absent, ${c.L} late.${c.A?' Their parents get a notice.':''}`,()=>{before.forEach(([id,a])=>{if(a)DATA.att[id]=a;else delete DATA.att[id];});save();ATDRAFT=null;renderAtt();noticeCount();attnCount();});};}
/* admins: low attendance and lectures not taken, over the recorded days */
function attReport(){const inC=s=>!adminCentre()||(DATA.batches.find(b=>b.id===s.batch)||{}).centre===adminCentre();
  const rows=activeStudents().filter(s=>(!ATBATCH||s.batch===ATBATCH)&&inC(s)).map(s=>({s,a:studentAtt(s.id)})).filter(x=>x.a.n).sort((x,y)=>x.a.pct-y.a.pct);
  const low=rows.filter(x=>x.a.pct<75),days=[...new Set(Object.keys(DATA.att||{}).map(k=>k.slice(0,10)))].sort().reverse().slice(0,7);
  const nt=days.flatMap(d=>lessonsOn(d).filter(L=>liveLesson(L)&&(d<addDays(0)||L.b<=nowM())&&!attOf(L.id)&&(!ATBATCH||L.bid===ATBATCH)&&(!adminCentre()||L.centre===adminCentre())));
  return`<div class="cols"><div class="card"><h2>Students${ATBATCH?' in '+esc(bName(ATBATCH)):''}</h2>${rows.length?`<div class="tw"><table class="list"><tr><th>Student</th><th>Batch</th><th>Attendance</th><th>Last 10</th></tr>${rows.map(x=>`<tr><td>${esc(x.s.name)}<br><span class="note">${esc(x.s.roll||'')}</span></td><td>${esc(bName(x.s.batch))}</td><td><b style="color:${x.a.pct<75?'var(--bad)':'inherit'}">${x.a.pct.toFixed(0)}%</b> <span class="note">of ${x.a.n}${x.a.L?` · ${x.a.L} late`:''}</span></td><td><span class="dots" style="margin:0">${x.a.list.slice(0,10).reverse().map(y=>stChip(y.st)).join('')}</span></td></tr>`).join('')}</table></div>`:'<p class="muted">No attendance recorded yet.</p>'}
      ${low.length?`<p class="note" style="color:var(--bad)">${low.length} student(s) below 75%.</p>`:''}</div>
    <div class="card"><h2>Not taken</h2>${nt.length?`<table class="list">${nt.slice(0,30).map(L=>`<tr><td>${fmtD(L.iso)} ${L.pn}</td><td>${esc(L.bname)} · ${esc(L.sub)}</td><td>${esc(tName(L.t))}</td></tr>`).join('')}</table>`:'<p class="muted">Every finished lecture on the recorded days has attendance.</p>'}</div></div>`;}
/* students and parents: their own record only */
function learnerAtt(el){const sid=curWard(),S=DATA.students.find(x=>x.id===sid);if(!S){el.innerHTML='<div class="card"><p class="muted">No ward linked.</p></div>';return;}
  const a=studentAtt(sid),mo=addDays(0).slice(0,7),m=a.list.filter(x=>x.iso.startsWith(mo)),mc={P:0,A:0,L:0};m.forEach(x=>{if(x.st in mc)mc[x.st]++;});const mx=mc.P+mc.A+mc.L;
  el.innerHTML=`${wardSelHtml()?`<div>${wardSelHtml()}</div>`:''}<div class="card"><h2 style="margin:0 0 4px">${tr('Attendance')}${roleKind()==='parent'?': '+esc(S.name):''}</h2>
    <div class="kpi"><div><b style="color:${a.pct!=null&&a.pct<75?'var(--bad)':'inherit'}">${a.pct==null?'–':a.pct.toFixed(0)+'%'}</b><span>since the start</span></div><div><b>${mx?Math.round(100*(mc.P+mc.L)/mx)+'%':'–'}</b><span>${tr('This month')}</span></div><div><b>${a.A}</b><span>${tr('Absent')}</span></div><div><b>${a.L}</b><span>${tr('Late')}</span></div></div>
    <div class="dots">${a.list.slice(0,20).reverse().map(x=>stChip(x.st)).join('')}</div>
    <p class="note">${stChip('P')} ${tr('Present')} &nbsp; ${stChip('A')} ${tr('Absent')} &nbsp; ${stChip('L')} ${tr('Late')} (counts as present) &nbsp; ${stChip('N')} ${tr('Not attending')} (not counted)</p></div>
    <div class="card">${a.list.length?`<div class="tw"><table class="list"><tr><th>Date</th><th>Period</th><th>Subject</th><th></th></tr>${a.list.slice(0,40).map(x=>`<tr><td>${fmtD(x.iso)}</td><td>${x.pn}</td><td>${esc(x.sub)}</td><td>${stChip(x.st)} <span class="note">${esc(tr(ST_LABEL[x.st]))}</span></td></tr>`).join('')}</table></div>`:'<p class="muted">No attendance recorded yet.</p>'}
    <p class="note">Below 75% is marked red. Ask the centre if a mark looks wrong.</p></div>`;
  bindWard(renderAtt);}
