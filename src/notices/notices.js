/* ======================= notices: what changed for this person ======================= */
/* Built from the data itself, so nothing is sent twice and nobody sees what is not theirs:
   timetable publishes (per batch / teacher), one-day changes and the calendar, substitute requests, leave decisions,
   exams and results, absences (parents and students), the student's homework due today, and notices posted by admins.
   Students and parents never see a leave reason. Read / unread is kept on this device. */
let NFORM=null,NMSG='';
const seenKey=()=>'acSeen:'+ROLE;
const seenSet=()=>new Set(store.get(seenKey())||[]);
function noticesFor(){const k=roleKind(),me=myT(),today=addDays(0),out=[],add=(id,at,title,body,go,act)=>out.push({id,at:String(at||''),title,body,go,act});
  const wards=k==='student'||k==='parent'?myWards():[],wardB=wards.map(w=>(DATA.students.find(s=>s.id===w)||{}).batch),multi=wards.length>1;
  const wn=sid=>multi?((DATA.students.find(s=>s.id===sid)||{}).name||'').split(' ')[0]+': ':'';
  const myBs=k==='teacher'?new Set(teacherSubs(me).map(x=>x.b)):new Set(wardB);
  /* 1. timetable published */
  ((DATA.tt&&DATA.tt.log)||[]).forEach(g=>{
    if(k==='admin')add('tt'+g.v,g.at,`Timetable v${g.v} published`,`${g.by}${g.note?' · '+g.note:''}${g.first?'':` · ${g.n} change(s)`}`,'tt');
    else if(k==='teacher'){const c=(g.t||{})[me]||[];if(g.first||c.length)add('tt'+g.v,g.at,g.first?'Timetable published':'Your timetable changed',g.first?'Your week is ready.':c.join(' · '),'tt');}
    else wards.forEach(w=>{const b=(DATA.students.find(s=>s.id===w)||{}).batch,c=(g.b||{})[b]||[];if(g.first||c.length)add('tt'+g.v+w,g.at,wn(w)+(g.first?'Timetable published':'Timetable changed'),g.first?'The week is ready.':c.join(' · '),'tt');});});
  /* 2. the next week's one-day changes and calendar, plus yesterday */
  const calSeen=new Set();
  for(let d=-1;d<=7;d++){const iso=addDays(d),ls=lessonsOn(iso);
    calOn(iso).forEach(c=>{if(calSeen.has(c.id)||!calRelevant(c))return;calSeen.add(c.id);
      add('cal'+c.id,c.at||c.from,calLabel(c),`${calWhen(c)} · ${c.type==='extra'?calWho(c).replace(/<[^>]+>/g,''):c.centre?cName(c.centre):'all centres'}`,'cal');});
    ls.forEach(L=>{if(L.st==='ok'||L.st==='off'||L.st==='extra')return;const o=(DATA.daily||{})[L.id]||{},when=`${fmtD(iso)} ${L.pn} (${hm(L.a)})`;
      if(k==='admin'){if(L.subReq&&L.subOk==='declined')add('sd'+L.id,o.ans||o.at,`Substitute declined: ${L.bname} ${L.sub}`,`${tName(L.subReq)} cannot take it, ${when}. Pick someone else on Today.`,'today');
        else if(L.subReq&&L.subOk==='accepted')add('sa'+L.id,o.ans||o.at,`Substitute confirmed: ${L.bname} ${L.sub}`,`${tName(L.subReq)} takes it, ${when}.`,'today');return;}
      if(k==='teacher'){if(L.cg&&L.bid!==lessonGroup(L,ls)[0].bid)return;const nm=L.cg?L.cgName:L.bname;
        if(L.subReq===me&&L.subOk==='pending')add('sq'+L.id,o.at,`Can you take ${nm} ${L.sub}?`,`${when} at ${L.cent}${L.room?', '+L.room:''}, for ${tName(L.t0)}.`,'home',{sub:L.id});
        else if(L.subReq===me&&L.subOk==='accepted')add('sq'+L.id,o.at,`You take ${nm} ${L.sub}`,`${when} at ${L.cent}${L.room?', '+L.room:''}.`,'home');
        else if(L.t0===me){if(L.st==='cancel')add('dc'+L.id,o.at,`Your lecture is cancelled`,`${nm} ${L.sub}, ${when}.`,'home');
          else if(L.st==='sub')add('ds'+L.id,o.at,`Your lecture is covered`,`${nm} ${L.sub}, ${when}: taken by ${tName(L.t)}.`,'home');
          else if(L.st==='online'&&o.online)add('do'+L.id,o.at,`Your lecture is online`,`${nm} ${L.sub}, ${when}.`,'home');}
        return;}
      wards.forEach(w=>{if((DATA.students.find(s=>s.id===w)||{}).batch!==L.bid)return;
        const txt=L.st==='cancel'?`${L.sub} on ${when} is cancelled.`:L.st==='sub'?`${L.sub} on ${when} is taken by ${tName(L.t)}.`:`${L.sub} on ${when} is online.`;
        add('d'+L.st+L.id+w,o.at||iso,wn(w)+(L.st==='cancel'?'Lecture cancelled':L.st==='sub'?'Teacher changed':'Online lecture'),txt,'home');});});}
  /* 3. leave */
  (DATA.leaves||[]).forEach(l=>{if(k==='teacher'&&l.t===me&&(l.status==='approved'||l.status==='rejected'))add('lv'+l.id+l.status,l.dAt,`Leave ${l.status}`,`${reasonOf(l.reason).name}, ${leaveWhen(l)} ${l.from}–${l.to}${l.rejectWhy?' · '+l.rejectWhy:''}`,'leave');
    if(k==='admin'&&l.status==='pending'&&canApprove(l))add('lp'+l.id,l.atIso||'',`Leave request: ${tName(l.t)}`,`${reasonOf(l.reason).name}, ${leaveWhen(l)} ${l.from}–${l.to}`,'leave');
    if(k==='admin'&&l.status==='approved'&&l.applied===false)add('la'+l.id,l.dAt,`Re-plan needed: ${tName(l.t)}`,`${reasonOf(l.reason).name} (applied at once), ${leaveWhen(l)}. Open Leave and press Re-plan now.`,'leave');});
  /* 4. exams and results */
  if(k!=='admin')examsForRole().forEach(e=>{const rel=k==='teacher'||e.batches.some(b=>myBs.has(b));if(!rel)return;
    if(dayDiff(e.date)>=0&&dayDiff(e.date)<=14)add('ex'+e.id,e.date>today?today:e.date,`Exam: ${e.name}`,`${fmtD(e.date)} ${e.from}–${e.to} · ${e.subjects.map(s=>s[0]).join(', ')}${e.syl?' · Syllabus: '+e.syl:''}`,'exams');
    if(e.published&&k!=='teacher')add('er'+e.id,e.pubIso||e.date,`Result: ${e.name}`,'The result is out.','exams');});
  /* 5. absences, one notice per child per day */
  if(wards.length)wards.forEach(w=>{const a=studentAtt(w),byDay={};a.abs.forEach(x=>{(byDay[x.iso]=byDay[x.iso]||[]).push(`${x.sub} (${x.pn})`);});
    Object.entries(byDay).forEach(([iso,l])=>{if(dayDiff(iso)<-14)return;add('ab'+w+iso,iso+'T23',`${wn(w)}${k==='parent'?(DATA.students.find(s=>s.id===w)||{}).name.split(' ')[0]+' was absent':'Marked absent'}`,`${fmtD(iso)}: ${l.join(', ')}`,'att');});});
  /* 6. homework due today (the student's own tracker) */
  if(k==='student'){const P=planOf(wards[0]),t=todayIdx(),due=P?P.items.filter(i=>i.status!=='done'&&i.due===t):[];if(due.length)add('hw'+today,today,`${due.length} homework due today`,due.map(i=>`${i.sub}: ${i.title}`).join(' · '),'hw');}
  /* 7. posted notices */
  (DATA.notes||[]).forEach(n=>{if(noteFor(n,k,me,myBs))add('n'+n.id,n.at,n.title,n.body,null);});
  /* 8. requests (backup class, leave early): admins see new ones, learners the answer */
  (DATA.reqs||[]).forEach(r=>{if(k==='admin'){if(r.status==='pending'&&reqInScope(r))add('rq'+r.id,r.at,`New request: ${reqTitle(r)}`,`${stuName(r.sid)} · ${reqWhen(r)}`,'req');}
    else if(wards.includes(r.sid)&&(r.status==='approved'||r.status==='rejected'))add('rd'+r.id+r.status,r.dAt||r.at,`${wn(r.sid)}${tr(r.status==='approved'?'Approved':'Not approved')}: ${reqTitle(r)}`,r.reply||reqWhen(r),'req');});
  return out.sort((a,b)=>b.at.localeCompare(a.at));}
function noteFor(n,k,me,myBs){if(k==='admin')return true;const a=n.aud||{};
  if(a.who==='staff'&&k!=='teacher')return false;if(a.who==='learners'&&k==='teacher')return false;
  if(a.centre){const cs=k==='teacher'?(DATA.teachers.find(t=>t.id===me)||{centres:[]}).centres:[...myBs].map(b=>(DATA.batches.find(x=>x.id===b)||{}).centre);if(!cs.includes(a.centre))return false;}
  if((a.batches||[]).length&&!a.batches.some(b=>myBs.has(b)))return false;return true;}
function noticeCount(){const b=document.querySelector('nav button[data-t="notices"]');if(!b)return;let n=0;try{const s=seenSet();n=noticesFor().filter(x=>!s.has(x.id)).length;}catch(e){}
  setCount('notices',n);}
function renderNotices(){const el=$('#noticesView'),k=roleKind(),list=noticesFor(),seen=seenSet();
  el.innerHTML=`${k==='admin'?noteFormHtml():''}<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Notices</h2>${list.some(x=>!seen.has(x.id))?'<button class="btn ghost sm" id="ntAll">Mark all read</button>':list.length?'<button class="btn ghost sm" id="ntNone">Mark all unread</button>':''}</div>
    ${list.length?`<div class="ntc">${list.slice(0,60).map(x=>`<div class="${seen.has(x.id)?'':'new'}" data-nid="${esc(x.id)}"><b>${esc(x.title)}</b><span class="note">${esc(x.at.length>10?fmtAt(x.at):x.at?fmtD(x.at.slice(0,10)):'')}</span><div>${esc(x.body)}</div>
      <div class="row" style="gap:6px;margin-top:4px">${x.act&&x.act.sub?`<button class="btn" data-sya="${esc(x.act.sub)}">I'll take it</button><button class="btn ghost" data-syd="${esc(x.act.sub)}">I can't</button>`:''}${x.go?`<button class="btn ghost" data-go="${x.go}">Open</button>`:''}</div></div>`).join('')}</div>`:'<p class="muted">Nothing new.</p>'}
    <p class="note">${k==='parent'||k==='student'?'You see changes to your classes, exams, results and attendance. On the phone app these also arrive as alerts once the server is connected.':'Changes reach the people they affect: teachers see their own lectures, students and parents their batch, never a leave reason.'}</p></div>`;
  if(k==='admin')bindNoteForm();
  if($('#ntAll'))$('#ntAll').onclick=()=>{store.set(seenKey(),[...new Set([...seen,...list.map(x=>x.id)])].slice(-500));renderNotices();noticeCount();};
  if($('#ntNone'))$('#ntNone').onclick=()=>{const ids=new Set(list.map(x=>x.id));store.set(seenKey(),[...seen].filter(id=>!ids.has(id)));renderNotices();noticeCount();};
  document.querySelectorAll('[data-nid]').forEach(d=>d.onclick=e=>{if(e.target.closest('button'))return;const s=seenSet();s.add(d.dataset.nid);store.set(seenKey(),[...s].slice(-500));d.classList.remove('new');noticeCount();});
  bindSubAnswers(renderNotices);bindWard(renderNotices);}
/* a substitute answers a request (from Notices or My day) */
function bindSubAnswers(re){const ans=(id,ok)=>{const o=(DATA.daily||{})[id];if(!o||o.sub!==myT())return;const ls=lessonsOn(id.slice(0,10)),L=ls.find(x=>x.id===id);
    (L?lessonGroup(L,ls):[{id}]).forEach(x=>{const y=DATA.daily[x.id];if(y&&y.sub===myT()){y.ok=ok?'accepted':'declined';y.ans=new Date().toISOString();}});save();re();noticeCount();};
  document.querySelectorAll('[data-sya]').forEach(b=>b.onclick=()=>ans(b.dataset.sya,true));document.querySelectorAll('[data-syd]').forEach(b=>b.onclick=()=>ans(b.dataset.syd,false));}
function noteFormHtml(){const f=NFORM=NFORM||{title:'',body:'',who:'all',centre:'',batches:[]};
  return`<div class="card"><h2>Post a notice</h2><div class="row" style="margin-bottom:8px"><input type="text" id="nfT" value="${esc(f.title)}" placeholder="Title, e.g. Parent-teacher meeting on Sunday" style="flex:1"></div>
    <textarea id="nfB" placeholder="What people need to know" style="min-height:70px">${esc(f.body)}</textarea>
    <div class="row" style="margin:8px 0"><label>For <select id="nfW"><option value="all">Everyone</option><option value="learners" ${f.who==='learners'?'selected':''}>Students and parents</option><option value="staff" ${f.who==='staff'?'selected':''}>Teachers</option></select></label>
      <label>Centre <select id="nfC"><option value="">All centres</option>${DATA.centres.map(c=>`<option value="${c.id}" ${f.centre===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label></div>
    <div class="days row" style="margin-bottom:8px">Batches (none = all): ${DATA.batches.filter(b=>!f.centre||b.centre===f.centre).map(b=>`<label><input type="checkbox" data-nfb="${b.id}" ${f.batches.includes(b.id)?'checked':''}> ${esc(b.name)}</label>`).join('')}</div>
    <div class="row"><button class="btn" id="nfGo">Post</button><span class="note">${esc(NMSG)}</span></div>
    ${(DATA.notes||[]).length?`<details style="margin-top:8px"><summary class="note">Posted notices (${DATA.notes.length})</summary><table class="list">${DATA.notes.slice().reverse().map(n=>`<tr><td><b>${esc(n.title)}</b><br><span class="note">${esc(fmtAt(n.at))} · ${esc(n.by)}</span></td><td><button class="btn ghost" data-ndel="${n.id}">Delete</button></td></tr>`).join('')}</table></details>`:''}</div>`;}
function bindNoteForm(){const f=NFORM;$('#nfT').oninput=()=>f.title=$('#nfT').value;$('#nfB').oninput=()=>f.body=$('#nfB').value;$('#nfW').onchange=()=>f.who=$('#nfW').value;
  $('#nfC').onchange=()=>{f.centre=$('#nfC').value;f.batches=[];renderNotices();};
  document.querySelectorAll('[data-nfb]').forEach(i=>i.onchange=()=>{f.batches=[...document.querySelectorAll('[data-nfb]')].filter(x=>x.checked).map(x=>x.dataset.nfb);});
  $('#nfGo').onclick=()=>{if(f.title.trim().length<3){NMSG='Write a title.';renderNotices();return;}
    DATA.notes=[...(DATA.notes||[]),{id:Date.now().toString(36),at:new Date().toISOString(),by:roleName(),title:f.title.trim(),body:f.body.trim(),aud:{who:f.who,centre:f.centre,batches:[...f.batches]}}];
    save();NFORM=null;NMSG='Posted.';renderNotices();};
  document.querySelectorAll('[data-ndel]').forEach(b=>b.onclick=()=>{DATA.notes=DATA.notes.filter(n=>n.id!==b.dataset.ndel);save();NMSG='Deleted.';renderNotices();});}
