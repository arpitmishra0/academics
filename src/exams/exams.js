/* ======================= exams and results ======================= */
const MODES=['Written','OMR','Online'];
function demoExams(){const w=todayIdx(),last=-(w+1),next=6-w||7;
  DATA.exams=[
    {id:'E1',name:'Unit test 2 (JEE)',mode:'Written',date:addDays(last-14),from:'10:00',to:'13:00',batches:['XI-JA','XI-JB'],subjects:[['Physics',40],['Chemistry',40],['Maths',40]],syl:'Units and measurement; Atomic structure; Sets and relations',published:true},
    {id:'E2',name:'Unit test 3 (JEE)',mode:'Written',date:addDays(last-7),from:'10:00',to:'13:00',batches:['XI-JA','XI-JB'],subjects:[['Physics',40],['Chemistry',40],['Maths',40]],syl:'Kinematics; Mole concept; Quadratic equations',published:true},
    {id:'E3',name:'Foundation weekly test 6',mode:'OMR',date:addDays(last),from:'10:00',to:'11:30',batches:['F-IX'],subjects:[['Maths',50],['Science',50]],syl:'Number systems; Matter; Atoms and molecules',published:false},
    {id:'E4',name:'NEET minor test 2',mode:'Online',date:addDays(last),from:'09:00',to:'12:00',batches:['XII-N'],subjects:[['Physics',60],['Chemistry',60],['Biology',60]],syl:'Electrostatics; Solutions; Reproduction',published:true},
    {id:'E5',name:'Unit test 4 (JEE)',mode:'Written',date:addDays(next),from:'10:00',to:'13:00',batches:['XI-JA','XI-JB'],subjects:[['Physics',40],['Chemistry',40],['Maths',40]],syl:'Laws of motion; Chemical bonding; Sequences and series',published:false},
    {id:'E6',name:'NEET minor test 3',mode:'Online',date:addDays(next),from:'09:00',to:'12:00',batches:['XI-N','XII-N'],subjects:[['Physics',60],['Chemistry',60],['Biology',60]],syl:'Current electricity; Electrochemistry; Genetics',published:false},
    {id:'E7',name:'Foundation weekly test 7',mode:'OMR',date:addDays(next+7),from:'10:00',to:'11:30',batches:['F-IX','F-X'],subjects:[['Maths',50],['Science',50]],syl:'Polynomials; Motion',published:false},
    {id:'E8',name:'JEE Main mock 1',mode:'OMR',date:addDays(next+14),from:'09:00',to:'12:00',batches:['XII-JA','DROP','XII-AN'],subjects:[['Physics',100],['Chemistry',100],['Maths',100]],syl:'Full JEE Main syllabus',published:false}];
  DATA.marks={E1:{S1:{Physics:28,Chemistry:25,Maths:30},S2:{Physics:22,Chemistry:31,Maths:27},S3:{Physics:33,Chemistry:26,Maths:20}},
    E2:{S1:{Physics:31,Chemistry:27,Maths:35},S2:{Physics:24,Chemistry:33,Maths:29},S3:{Physics:36,Chemistry:30,Maths:22}},
    E3:{S4:{Maths:41},S5:{Maths:37}},
    E4:{S6:{Physics:44,Chemistry:51,Biology:55},S7:{Physics:38,Chemistry:40,Biology:'AB'}}};
}
const isAB=v=>v==='AB';
const blank=v=>v==null||v==='';
/* worked out once per exam until the data changes (the admin's lists call this for every student) */
function examResults(e){return memo('ex|'+e.id+'|'+(e.published?1:0)+'|'+(typeof ME!=='undefined'&&ME?ME.role:ROLE),()=>examResults0(e));}
function examResults0(e){const max=e.subjects.reduce((a,[,m])=>a+ +m,0),mk=(DATA.marks||{})[e.id]||{};
  const rows=activeStudents().filter(s=>e.batches.includes(s.batch)).map(s=>{const m=mk[s.id]||{};
    const missing=e.subjects.filter(([sub])=>blank(m[sub])).length,ab=!missing&&e.subjects.every(([sub])=>isAB(m[sub]));
    const tot=e.subjects.reduce((a,[sub])=>a+(isAB(m[sub])||blank(m[sub])?0:+m[sub]),0);return{s,m,tot,ab,missing,pct:max?tot*100/max:0};});
  const ranked=rows.filter(r=>!r.ab&&!r.missing).sort((a,b)=>b.tot-a.tot);
  ranked.forEach((r,i)=>r.rank=i&&r.tot===ranked[i-1].tot?ranked[i-1].rank:i+1);
  const sub={};e.subjects.forEach(([s])=>{const v=rows.map(r=>r.m[s]).filter(x=>!blank(x)&&!isAB(x)).map(Number);sub[s]={avg:v.length?v.reduce((a,x)=>a+x,0)/v.length:0,top:v.length?Math.max(...v):0};});
  const q75=ranked.length?ranked[Math.max(0,Math.ceil(ranked.length/4)-1)].tot:null;
  return liveStats(e,{rows,byId:new Map(rows.map(r=>[r.s.id,r])),max,ranked,sub,n:ranked.length,q75,avg:ranked.length?ranked.reduce((a,r)=>a+r.tot,0)/ranked.length:0,missing:rows.reduce((a,r)=>a+r.missing,0)});}
/* the demo's rule: learners see a band, not a rank (rank only if the institute switches it on) */
function bandOf(res,me){if(!me||me.ab||me.missing||!res.n)return null;
  if(res.q75!=null&&me.tot>=res.q75&&res.n>=4)return{t:'Top 25% of batch',c:'t-ok'};return me.tot>=res.avg?{t:'Above batch average',c:'t-info'}:{t:'Below batch average',c:'t-warn'};}
const bandTag=b=>b?`<span class="tag ${b.c}">${esc(tr(b.t))}</span>`:'';
const canMark=(e,bid,sub)=>canEdit()||(!!myT()&&teacherSubs(myT()).some(x=>x.b===bid&&x.sub===sub));
function examsForRole(){const k=roleKind(),me=myT();let list=(DATA.exams||[]).slice().sort((a,b)=>a.date.localeCompare(b.date)||a.from.localeCompare(b.from));
  if(k==='teacher'){const ts=teacherSubs(me);list=list.filter(e=>ts.some(x=>e.batches.includes(x.b)&&e.subjects.some(([s])=>s===x.sub)));}
  if(k==='student'||k==='parent'){const S=DATA.students.find(x=>x.id===curWard());list=S?list.filter(e=>e.batches.includes(S.batch)):[];}
  return list;}
function examOverlap(e){const d=(new Date(e.date+'T12:00').getDay()+6)%7;if(d>=DATA.days.length)return[];const a=mins(e.from),b=mins(e.to);
  return e.batches.flatMap(bid=>batchLectures(bid,d).filter(l=>l.a<b&&a<l.b).map(l=>`${bName(bid)} ${l.sub} ${hm(l.a)}`));}
function marksTodo(tid){const ts=teacherSubs(tid),out=[];
  (DATA.exams||[]).filter(e=>!e.published&&dayDiff(e.date)<=0).forEach(e=>{const mk=(DATA.marks||{})[e.id]||{};
    ts.filter(x=>e.batches.includes(x.b)&&e.subjects.some(([s])=>s===x.sub)).forEach(x=>{const n=activeStudents().filter(s=>s.batch===x.b&&blank((mk[s.id]||{})[x.sub])).length;if(n)out.push({e,b:x.b,sub:x.sub,n});});});return out;}
/* a student's published results; in live mode an admin/teacher has older tests' marks only after opening them (examLoaded) */
function learnerResults(sid){return memo('lr|'+sid,()=>{const S=stuById(sid);if(!S)return[];
  return(DATA.exams||[]).filter(e=>e.published&&e.batches.includes(S.batch)&&examLoaded(e)).sort((a,b)=>a.date.localeCompare(b.date)).map(e=>{const res=examResults(e);return{e,res,me:res.byId.get(sid)};}).filter(x=>x.me);});}
const examLoaded=e=>typeof LV_MARKS==='undefined'||!LV_MARKS||LV_MARKS.has(e.id)||!LV_ALLEX.has(e.id);   /* made after loading = nothing on the server yet */
const pctS=x=>x.toFixed(0)+'%';
const subjList=e=>e.subjects.map(([s,m])=>`<span class="chip" style="background:${subColor(s)}"></span>${s} <span class="note">(${m})</span>`).join(' &nbsp;');
const modeTag=m=>`<span class="tag ${m==='Online'?'t-ok':m==='OMR'?'t-warn':''}">${m}</span>`;
function scheduleTable(list,admin){const up=list.filter(e=>dayDiff(e.date)>=0);
  if(!up.length)return'<p class="muted">No exams planned.</p>';
  return`<table class="list"><tr><th>When</th><th>Exam</th><th>Batches</th><th>Subjects (max marks)</th><th>Syllabus</th>${admin?'<th></th>':''}</tr>${up.map(e=>{const ov=admin?examOverlap(e):[],n=dayDiff(e.date);
    return`<tr><td><b>${fmtD(e.date)}</b><br><span class="note">${e.from}–${e.to} · ${inDays(n)}</span></td><td>${esc(e.name)}<br>${modeTag(e.mode)}</td><td>${e.batches.map(b=>esc(bName(b))).join(', ')}${ov.length?`<br><span class="tag t-warn">Overlaps class: ${ov.map(esc).join(', ')}</span>`:''}</td><td>${subjList(e)}</td><td>${esc(e.syl||'–')}</td>${admin?`<td><button class="btn ghost" data-ee="${e.id}">Edit</button> <button class="btn ghost" data-ed="${e.id}">Delete</button></td>`:''}</tr>`;}).join('')}</table>`;}

let EFORM=null,EXSEL=null,EMSG='';
function newExamForm(e){EFORM=e?{id:e.id,name:e.name,mode:e.mode,date:e.date,from:e.from,to:e.to,batches:[...e.batches],subs:Object.fromEntries(e.subjects),syl:e.syl||'',msg:''}
  :{id:null,name:'',mode:'Written',date:nextSunday(),from:'10:00',to:'13:00',batches:[],subs:{},syl:'',msg:''};renderExams();}
/* tests are on Sundays (no classes that day) */
const nextSunday=()=>{for(let k=1;k<=7;k++){const iso=addDays(k);if(new Date(iso+'T12:00').getDay()===0)return iso;}return addDays(7);};
function examFormHtml(){const f=EFORM,subs=[...new Set(DATA.batches.filter(b=>f.batches.includes(b.id)).flatMap(b=>b.needs.map(n=>n[0])))];
  return`<div class="card"><h2>${f.id?'Edit exam':'Plan an exam'}</h2>
  <div class="row" style="margin-bottom:8px"><input type="text" id="efName" placeholder="Exam name, e.g. Unit test 4" value="${esc(f.name)}"><label>Mode <select id="efMode">${MODES.map(m=>`<option ${m===f.mode?'selected':''}>${m}</option>`).join('')}</select></label>
    <label>Date <input type="date" id="efDate" value="${f.date}"></label>${f.date&&new Date(f.date+'T12:00').getDay()!==0?'<span class="tag t-warn">Not a Sunday: classes run that day</span>':''}<label>From <input type="time" id="efFrom" value="${f.from}"></label><label>to <input type="time" id="efTo" value="${f.to}"></label></div>
  <div class="note">Batches (one exam can cover several batches, also across centres)</div><div class="days" style="margin:4px 0 8px">${DATA.centres.map(c=>{const bs=DATA.batches.filter(b=>b.centre===c.id);return bs.length?`<div><b class="note">${esc(c.name)}:</b> ${bs.map(b=>`<label><input type="checkbox" data-eb="${b.id}" ${f.batches.includes(b.id)?'checked':''}> ${esc(b.name)}</label>`).join('')}</div>`:'';}).join('')}</div>
  <div class="note">Subjects and maximum marks</div><div class="row" style="margin:4px 0 8px">${subs.length?subs.map(s=>{const on=f.subs[s]!=null;return`<label class="row" style="gap:4px"><input type="checkbox" data-es="${s}" ${on?'checked':''}><span class="chip" style="background:${subColor(s)}"></span>${s} <input type="number" data-em="${s}" value="${on?f.subs[s]:40}" min="1" max="300" ${on?'':'disabled'}></label>`;}).join(''):'<span class="muted">Pick batches first.</span>'}</div>
  <div class="row" style="margin-bottom:8px"><input type="text" id="efSyl" placeholder="Syllabus, e.g. Kinematics; Mole concept; Quadratic equations" value="${esc(f.syl)}" style="flex:1"></div>
  <div class="row"><button class="btn" id="efSave">Save exam</button><button class="btn ghost" id="efCancel">Cancel</button><span class="note" id="efMsg" style="color:var(--bad)">${esc(f.msg||'')}</span></div></div>`;}
function bindExamForm(){const f=EFORM;
  $('#efName').oninput=()=>f.name=$('#efName').value;$('#efSyl').oninput=()=>f.syl=$('#efSyl').value;$('#efMode').onchange=()=>f.mode=$('#efMode').value;
  $('#efDate').onchange=()=>{f.date=$('#efDate').value;renderExams();};$('#efFrom').onchange=()=>f.from=$('#efFrom').value;$('#efTo').onchange=()=>f.to=$('#efTo').value;
  document.querySelectorAll('[data-eb]').forEach(i=>i.onchange=()=>{const id=i.dataset.eb;f.batches=i.checked?[...f.batches,id]:f.batches.filter(x=>x!==id);
    const subs=new Set(DATA.batches.filter(b=>f.batches.includes(b.id)).flatMap(b=>b.needs.map(n=>n[0])));
    Object.keys(f.subs).forEach(s=>{if(!subs.has(s))delete f.subs[s];});if(i.checked)DATA.batches.find(b=>b.id===id).needs.forEach(([s])=>{if(f.subs[s]==null)f.subs[s]=40;});renderExams();});
  document.querySelectorAll('[data-es]').forEach(i=>i.onchange=()=>{const s=i.dataset.es;if(i.checked)f.subs[s]=40;else delete f.subs[s];renderExams();});
  document.querySelectorAll('[data-em]').forEach(i=>i.oninput=()=>{f.subs[i.dataset.em]=i.value;});
  $('#efCancel').onclick=()=>{EFORM=null;renderExams();};
  $('#efSave').onclick=()=>{const err=m=>{f.msg=m;renderExams();};
    if(f.name.trim().length<3)return err('Give the exam a name.');
    if(!f.date)return err('Pick a date.');if(dayDiff(f.date)<0)return err('The date is in the past.');
    if(!f.from||!f.to||mins(f.to)<=mins(f.from))return err('The end time must be after the start time.');
    if(!f.batches.length)return err('Pick at least one batch.');
    const subj=Object.entries(f.subs);if(!subj.length)return err('Pick at least one subject.');
    if(subj.some(([,m])=>!(+m>=1&&+m<=300)))return err('Maximum marks must be from 1 to 300.');
    const cl=(DATA.exams||[]).find(e=>e.id!==f.id&&e.date===f.date&&e.batches.some(b=>f.batches.includes(b))&&mins(e.from)<mins(f.to)&&mins(f.from)<mins(e.to));
    if(cl)return err(`${bName(cl.batches.find(b=>f.batches.includes(b)))} already has "${cl.name}" at that time.`);
    const rec={name:f.name.trim(),mode:f.mode,date:f.date,from:f.from,to:f.to,batches:[...f.batches],subjects:subj.map(([s,m])=>[s,+m]),syl:f.syl.trim()};
    let e;if(f.id){e=DATA.exams.find(x=>x.id===f.id);Object.assign(e,rec);}else{e={id:'E'+(Math.max(0,...DATA.exams.map(x=>+x.id.slice(1)||0))+1),...rec,published:false};DATA.exams.push(e);}
    const ov=examOverlap(e);EFORM=null;save();EMSG=`"${e.name}" saved for ${fmtD(e.date)}. Students and parents of ${e.batches.length} batch(es) see it in their exam schedule.${ov.length?` Note: it overlaps class(es): ${ov.join(', ')}. Move the exam or those lectures.`:''}`;renderExams();};}

function marksCard(list){const past=list.filter(e=>dayDiff(e.date)<=0).reverse(),me=myT(),admin=canEdit();
  if(!past.length)return`<div class="card"><h2>${me?'Marks':'Marks and results'}</h2><p class="muted">No exams held yet.</p></div>`;
  if(!past.some(e=>e.id===EXSEL))EXSEL=(past.find(e=>!e.published)||past[0]).id;
  const e0=DATA.exams.find(x=>x.id===EXSEL);
  if(!examLoaded(e0)){setTimeout(()=>loadExamMarks(e0.id));   /* an older test: its marks come from the server now */
    return`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${me?tr('Check results'):'Marks and results'}</h2><select id="exSel">${past.map(x=>`<option value="${x.id}" ${x.id===e0.id?'selected':''}>${esc(x.name)} · ${fmtD(x.date)}${x.published?' · published':''}</option>`).join('')}</select></div><p class="muted">Loading the marks of ${esc(e0.name)}…</p></div>`;}
  const e=e0,res=examResults(e);let rows=res.rows;
  if(me)rows=rows.filter(r=>e.subjects.some(([s])=>canMark(e,r.s.batch,s)));
  const owe={};res.rows.forEach(r=>e.subjects.forEach(([s])=>{if(blank(r.m[s])){const k=r.s.batch+'|'+s;owe[k]=(owe[k]||0)+1;}}));
  const oweL=Object.entries(owe).map(([k,n])=>{const [b,s]=k.split('|');return`${bName(b)} ${s} (${teacherOf(b,s)}): ${n}`;});
  const head=`<div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 style="margin:0">${me?tr('Check results'):'Marks and results'}</h2><select id="exSel">${past.map(x=>`<option value="${x.id}" ${x.id===e.id?'selected':''}>${esc(x.name)} · ${fmtD(x.date)}${x.published?' · published':''}</option>`).join('')}</select></div>
    <p class="muted">${modeTag(e.mode)} ${e.mode==='OMR'?'Upload the result file from the OMR machine or software below (Excel or CSV), or type the marks.':e.mode==='Online'?'Marks come from the online test.':'Teachers type the marks for the subjects they teach in their own batches.'} Type AB for absent. ${e.subjects.some(()=>true)?'Negative marks are allowed (negative marking).':''}</p>
    <div class="kpi"><div><b>${res.rows.length}</b><span>students</span></div><div><b style="color:${res.missing?'var(--bad)':'var(--ok)'}">${res.missing}</b><span>marks missing</span></div><div><b>${res.ranked.length?pctS(res.avg*100/res.max):'–'}</b><span>average</span></div><div><b>${e.published?'Yes':'No'}</b><span>published</span></div></div>
    ${me?checkSummary(e,res):''}`;
  const tbl=rows.length?`<table class="list"><tr><th>Student</th>${e.subjects.map(([s,m])=>`<th><span class="chip" style="background:${subColor(s)}"></span>${s} /${m}</th>`).join('')}<th>Total /${res.max}</th><th>%</th><th>Rank</th></tr>${rows.map(r=>`<tr><td>${esc(r.s.name)}<br><span class="note">${esc(r.s.roll)} · ${esc(bName(r.s.batch))}</span></td>${e.subjects.map(([s,m])=>{const v=r.m[s],ed=!e.published&&canMark(e,r.s.batch,s);
      return`<td>${ed?`<input type="text" data-mk="${r.s.id}|${s}" value="${blank(v)?'':esc(v)}" style="min-width:0;width:64px" placeholder="/${m}">`:blank(v)?'<span class="note">–</span>':esc(v)}</td>`;}).join('')}<td>${r.missing?'<span class="note">…</span>':r.ab?'AB':r.tot}</td><td>${r.missing||r.ab?'':pctS(r.pct)}</td><td>${r.rank?r.rank+' / '+res.ranked.length:''}</td></tr>`).join('')}</table>`:'<p class="muted">No students in these batches.</p>';
  const anyEd=rows.some(r=>e.subjects.some(([s])=>!e.published&&canMark(e,r.s.batch,s)));
  const acts=`<div class="row" style="margin-top:10px">${anyEd?'<button class="btn" id="mkSave">Save marks</button>':''}
    ${admin?(e.published?`<button class="btn ghost" id="mkUnpub">Take back to correct</button><span class="note">Published ${esc(e.pubAt||'')}; students and parents can see the result.</span>`:`<button class="btn" id="mkPub" ${res.missing?'disabled style="opacity:.5"':''}>Publish result</button><span class="note">${res.missing?`Waiting for: ${oweL.map(esc).join('; ')}`:'All marks in. Publishing shows the result to students and parents.'}</span>`):e.published?'<span class="note">Published; ask the Centre Admin to take it back to correct a mark.</span>':''}
    <span class="note" id="mkMsg">${esc(EMSG)}</span></div>`;
  return`<div class="card">${head}<div class="tw">${tbl}</div>${acts}</div>`;}
function bindMarks(){if($('#exSel'))$('#exSel').onchange=()=>{EXSEL=$('#exSel').value;EMSG='';OLMSG='';renderExams();};
  const e=DATA.exams.find(x=>x.id===EXSEL);if(!e)return;
  if($('#mkSave'))$('#mkSave').onclick=()=>{const mk=DATA.marks[e.id]=DATA.marks[e.id]||{},bad=[];let n=0;
    document.querySelectorAll('[data-mk]').forEach(i=>{const [sid,s]=i.dataset.mk.split('|'),max=+e.subjects.find(x=>x[0]===s)[1];let v=i.value.trim().toUpperCase();
      if(v===''){if(mk[sid])delete mk[sid][s];return;}
      if(v!=='AB'){const x=+v;if(!isFinite(x)||x>max||x<-max){bad.push(`${DATA.students.find(z=>z.id===sid).name} ${s}: "${i.value}"`);return;}v=x;}
      (mk[sid]=mk[sid]||{})[s]=v;n++;});
    save();EMSG=bad.length?`Saved ${n}. Not saved (must be −max to max, or AB): ${bad.join(', ')}`:`Saved ${n} mark(s).`;renderExams();};
  if($('#mkPub'))$('#mkPub').onclick=()=>{e.published=true;e.pubAt=nowStr()+' by '+roleName();e.pubIso=new Date().toISOString();save();EMSG=`"${e.name}" published.`;renderExams();};
  if($('#mkUnpub'))$('#mkUnpub').onclick=()=>{e.published=false;save();EMSG='Taken back; students and parents no longer see it until it is published again.';renderExams();};}

/* a teacher checks the result of their own batches and subjects: how many marks are in, the average, the highest,
   and how many students are below 40% (Arpit 2026-12-03: "checking the result" instead of "marks and results") */
function checkSummary(e,res){const me=myT();const pairs=teacherSubs(me).filter(x=>e.batches.includes(x.b)&&e.subjects.some(([s])=>s===x.sub));if(!pairs.length)return'';
  return`<table class="list" style="margin-bottom:10px"><tr><th>Your batch · subject</th><th>Marks in</th><th>Average</th><th>Highest</th><th>Below 40%</th></tr>${pairs.map(({b,sub})=>{const max=+e.subjects.find(x=>x[0]===sub)[1],rows=res.rows.filter(r=>r.s.batch===b),got=rows.filter(r=>!blank(r.m[sub])),v=got.filter(r=>!isAB(r.m[sub])).map(r=>+r.m[sub]);
    const avg=v.length?v.reduce((a,x)=>a+x,0)/v.length:null,low=v.filter(x=>x<.4*max).length;
    return`<tr><td><span class="chip" style="background:${subColor(sub)}"></span>${esc(bName(b))} · ${esc(sub)}</td><td>${got.length===rows.length?'<span class="tag t-ok">all in</span>':`<span class="tag t-warn">${got.length}/${rows.length}</span>`}</td><td>${avg==null?'–':`${avg.toFixed(1)} / ${max} <span class="note">(${Math.round(100*avg/max)}%)</span>`}</td><td>${v.length?Math.max(...v):'–'}</td><td>${low?`<b style="color:var(--bad)">${low}</b>`:'0'}</td></tr>`;}).join('')}</table>`;}
/* students and parents: the syllabus of the next test(s), per subject when the syllabus lists one part per subject */
function upcomingSylCard(list){const up=list.filter(e=>dayDiff(e.date)>=0).slice(0,2);if(!up.length)return'';
  return`<div class="card nowcard"><h2>${tr('Next test: syllabus')}</h2>${up.map((e,i)=>{const parts=String(e.syl||'').split(/;\s*/).map(s=>s.trim()).filter(Boolean),per=parts.length===e.subjects.length;
    return`<div${i?' style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"':''}><div class="row" style="justify-content:space-between"><div><b style="font-size:17px">${esc(e.name)}</b> ${modeTag(e.mode)}<div class="muted">${fmtD(e.date)} · ${e.from}–${e.to}</div></div><span class="nowpill">${esc(inDays(dayDiff(e.date)))}</span></div>
      <table class="list" style="margin-top:8px"><tr><th>Subject</th><th>Marks</th><th>${tr('Syllabus')}</th></tr>${e.subjects.map(([s,m],j)=>`<tr><td><span class="chip" style="background:${subColor(s)}"></span>${esc(s)}</td><td>${m}</td><td>${per?esc(parts[j]):j===0?esc(e.syl||'Not given yet'):''}</td></tr>`).join('')}</table></div>`;}).join('')}</div>`;}
function resultDetail(x){const {e,res,me}=x,avgOn=visOn('ClassAvg'),rankOn=visOn('Rank'),sv=s=>res.sub[s]||{avg:0,top:0};
  return`<div class="row" style="margin-bottom:8px"><span class="big">${me.ab?'Absent':pctS(me.pct)}</span><span class="muted">${me.ab?'':`${me.tot} / ${res.max}`}</span>${avgOn?bandTag(bandOf(res,me)):''}</div>
    <table class="list"><tr><th>Subject</th><th>Marks</th>${avgOn?`<th>${tr('Batch average')}</th><th>Highest</th>`:''}</tr>${e.subjects.map(([s,m])=>{const v=me.m[s],n=isAB(v)?null:+v;
    return`<tr><td><span class="chip" style="background:${subColor(s)}"></span>${s}</td><td><b>${isAB(v)?'Absent':n}</b> / ${m} <div style="height:6px;background:var(--chip);border-radius:3px;margin-top:4px;max-width:160px"><div style="height:6px;border-radius:3px;background:${subColor(s)};width:${n==null?0:Math.max(0,n*100/m)}%"></div></div></td>${avgOn?`<td>${sv(s).avg.toFixed(1)}</td><td>${sv(s).top}</td>`:''}</tr>`;}).join('')}
    <tr><td><b>Total</b></td><td><b>${me.ab?'Absent':me.tot}</b> / ${res.max}</td>${avgOn?`<td>${res.avg.toFixed(1)}</td><td>${res.ranked[0]?res.ranked[0].tot:'–'}</td>`:''}</tr></table>
    <p class="note" style="margin-top:6px">${rankOn&&me.rank?`Rank <b>${me.rank}</b> of ${res.n} who took the exam.`:avgOn?'Compared with the batch as a band; there are no public rank lists.':''}</p>`;}
function resultsHistory(rs){if(!rs.length)return'<p class="muted">No results published yet.</p>';const rankOn=visOn('Rank'),avgOn=visOn('ClassAvg');
  return`<table class="list"><tr><th>Exam</th><th>Date</th><th>Total</th><th>%</th><th>${rankOn?'Rank':avgOn?'Band':''}</th></tr>${rs.slice().reverse().map((x,i,a)=>{const prev=a[i+1],d=prev&&!x.me.ab&&!prev.me.ab?x.me.pct-prev.me.pct:null;
    return`<tr><td>${esc(x.e.name)}</td><td>${fmtD(x.e.date)}</td><td>${x.me.ab?'Absent':x.me.tot+' / '+x.res.max}</td><td>${x.me.ab?'':pctS(x.me.pct)}${d!=null?` <span class="note" style="color:${d>=0?'var(--ok)':'var(--bad)'}">${d>=0?'▲':'▼'} ${Math.abs(d).toFixed(0)}</span>`:''}</td><td>${rankOn?(x.me.rank?x.me.rank+' / '+x.res.n:''):avgOn?bandTag(bandOf(x.res,x.me)):''}</td></tr>`;}).join('')}</table>`;}

function renderExams(){const k=roleKind(),el=$('#examsView'),list=examsForRole();if(!DATA.exams)return;
  if(k==='student'||k==='parent'){const sid=curWard(),S=DATA.students.find(x=>x.id===sid);if(!S){el.innerHTML='<div class="card"><p class="muted">No ward linked.</p></div>';return;}
    const rs=learnerResults(sid),last=rs.at(-1);
    if(k==='parent'&&!visOn('Marks')){el.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(S.name)}: exams</h2>${wardSelHtml()}</div><p class="muted">The centre shares test marks with parents at parent meetings, not in the app.</p></div>${upcomingSylCard(list)}<div class="card"><h2>Exam schedule</h2>${scheduleTable(list,false)}</div>`;bindWard(renderExams);return;}
    el.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${tr('Results & analysis')}${k==='parent'?': '+esc(S.name):''}</h2>${wardSelHtml()}</div><p class="muted">${esc(bName(S.batch))} · results appear here once the institute publishes them.</p></div>
      ${upcomingSylCard(list)}
      <div class="card"><h2>Exam schedule</h2>${scheduleTable(list,false)}</div>
      <div class="cols"><div class="card"><h2>${last?'Latest result: '+esc(last.e.name):'Latest result'}</h2>${last?resultDetail(last):'<p class="muted">No results published yet.</p>'}</div>
      <div class="card"><h2>All results</h2>${resultsHistory(rs)}</div></div>${progressCard(rs)}${keyLearnerCard(sid,rs)}`;
    bindWard(renderExams);bindKeyLearner();return;}
  const admin=k==='admin';
  el.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${admin?'Exam schedule':'Exams of my batches'}</h2>${admin&&!EFORM?'<button class="btn" id="exNew">+ Plan an exam</button>':''}</div>
    <p class="muted">${admin?'Online, OMR or written; for one batch, several batches of a class, or batches across centres. A warning shows if an exam overlaps a class.':'Upcoming exams of the batches you teach. After an exam, enter the marks for your subject below.'}</p>${scheduleTable(list,admin)}</div>
    ${admin&&EFORM?examFormHtml():''}${marksCard(list)}${(()=>{const x=DATA.exams.find(y=>y.id===EXSEL);return x?onlineCard(x):'';})()}${keyAdminCard(list)}`;
  if($('#exNew'))$('#exNew').onclick=()=>newExamForm(null);
  document.querySelectorAll('[data-ee]').forEach(b=>b.onclick=()=>newExamForm(DATA.exams.find(x=>x.id===b.dataset.ee)));
  document.querySelectorAll('[data-ed]').forEach(b=>b.onclick=()=>{const e=DATA.exams.find(x=>x.id===b.dataset.ed);
    if(!examLoaded(e)){EMSG='Open this exam under Marks and results first (its marks load), then delete it.';renderExams();return;}
    if(Object.keys((DATA.marks||{})[e.id]||{}).length){EMSG='This exam already has marks; it cannot be deleted.';renderExams();return;}
    DATA.exams=DATA.exams.filter(x=>x!==e);save();EMSG=`"${e.name}" deleted.`;renderExams();});
  if(admin&&EFORM)bindExamForm();bindMarks();const ee=DATA.exams.find(y=>y.id===EXSEL);if(ee)bindOnline(ee);bindKeyAdmin();}

