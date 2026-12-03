/* ======================= needs attention: the admin's to-do list (rules from the IIT Ashram demo) =======================
   Built from the data each time, so it is never out of date. Rules:
   1 leave waiting for a decision, or approved but lectures not covered yet
   2 a substitute said no, or has not answered for a lecture today / tomorrow
   3 attendance not taken for a lecture that has started (today) or ended (yesterday)
   4 a student absent 3–9 lectures in a row: call the parent; 10+ in a row: confirm whether they have left (grouped)
   5 a score drop of 20+ points from one published test to the next (latest test in the last 45 days): 4 shown, the rest grouped
   6 requests (backup class, leave early) waiting
   7 marks missing for an exam that is over
   8 attendance below 75% over at least 8 lectures (grouped)
   "Done" items (call logged, reminder sent, reviewed) are kept in DATA.follow with who and when; Undo brings them back. */
let AQ_CEN='',AQ_SHOWDONE=false;
const aqCentre=()=>adminCentre()||AQ_CEN;
const aqStu=s=>!aqCentre()||(DATA.batches.find(b=>b.id===s.batch)||{}).centre===aqCentre();
const aqLes=L=>!aqCentre()||L.centre===aqCentre();
function buildQueue(){const Q=[],today=addDays(0),now=nowM(),add=x=>Q.push(x);if(!SOL||!SOL.ok)return Q;
  const stu=activeStudents().filter(aqStu);
  /* 1. leave */
  (DATA.leaves||[]).forEach(l=>{const T=DATA.teachers.find(t=>t.id===l.t);if(!T||(aqCentre()&&!T.centres.includes(aqCentre())))return;if((l.dTo||l.dFrom||'9999')<today)return;
    if(l.status==='pending'&&canApprove(l))add({id:'lv'+l.id,sev:'bad',icon:'plane',title:`${T.name} asks for leave: ${leaveWhen(l)}`,sub:`${reasonOf(l.reason).name} · ${leaveLessons(l).length} lecture(s) affected`,acts:[['Decide','#leave']]});
    else if(l.status==='approved'&&l.applied===false)add({id:'lc'+l.id,sev:'bad',icon:'plane',title:`${T.name} on leave ${leaveWhen(l)}: lectures need cover`,sub:`${leaveLessons(l).length} lecture(s) · approve with substitutes or re-plan the week`,acts:[['Arrange cover','#leave']]});});
  /* 2. substitutes */
  [today,addDays(1)].forEach(iso=>lessonsOn(iso).filter(aqLes).forEach(L=>{if(!L.subReq||(L.cg&&L.bid!==lessonGroup(L,lessonsOn(iso))[0].bid))return;const when=`${iso===today?'Today':'Tomorrow'} ${L.pn} ${hm(L.a)}`;
    if(L.subOk==='declined')add({id:'sd'+L.id,sev:'bad',icon:'swap',title:`${tName(L.subReq)} can't take ${L.cg?L.cgName:L.bname} ${L.sub}`,sub:`${when} · ${L.cent} · pick someone else or cancel`,acts:[['Pick',`#today`]]});
    else if(L.subOk==='pending')add({id:'sp'+L.id,sev:'warn',icon:'swap',title:`No answer yet from ${tName(L.subReq)}`,sub:`${L.cg?L.cgName:L.bname} ${L.sub} · ${when} · for ${tName(L.t0)}`,acts:[['Remind','done:Reminder sent to '+tName(L.subReq)],['Open','#today']]});}));
  /* 3. attendance not taken */
  const nt={};[[addDays(-1),1e9],[today,now]].forEach(([iso,lim])=>lessonsOn(iso).filter(L=>aqLes(L)&&liveLesson(L)&&L.a<=lim-5&&!attOf(L.id)).forEach(L=>{const g=L.cg?L.cg+L.p:L.id,k=iso+'|'+L.t;(nt[k]=nt[k]||{iso,t:L.t,ls:new Map()}).ls.set(g,L);}));
  /* more than 4 teachers behind on one day: one grouped line for that day instead of a line per teacher */
  [addDays(-1),today].forEach(iso=>{const g=Object.values(nt).filter(x=>x.iso===iso);if(g.length<=4)return;const n=g.reduce((a,x)=>a+x.ls.size,0);
    add({id:'atg'+iso+g.length,sev:'warn',icon:'checksq',title:`${n} lecture(s) without attendance ${iso===today?'today':'yesterday'} (${g.length} teachers)`,sub:g.slice(0,5).map(x=>tName(x.t)).join(' · ')+(g.length>5?' …':''),acts:[['Remind all','done:Reminder sent to '+g.length+' teachers'],['Open','#att']]});
    g.forEach(x=>delete nt[x.iso+'|'+x.t]);});
  Object.values(nt).forEach(x=>{const ls=[...x.ls.values()];add({id:'at'+x.iso+x.t,sev:'warn',icon:'checksq',title:`${ls.length} lecture(s) without attendance: ${tName(x.t)}`,sub:`${x.iso===today?'Today':'Yesterday'} · ${ls.slice(0,3).map(L=>`${L.pn} ${L.cg?L.cgName:L.bname} ${L.sub}`).join(' · ')}${ls.length>3?' …':''}`,acts:[['Remind',`done:Reminder sent to ${tName(x.t)}`],['Take it','#att']]});});
  /* 4. absent in a row */
  const streaks=stu.map(s=>({s,n:absentStreak(s.id)})).filter(x=>x.n>=3).sort((a,b)=>b.n-a.n);
  streaks.filter(x=>x.n<10).forEach(({s,n})=>{const lp=lastPresent(s.id);add({id:'ab'+s.id+(lp||''),sev:'bad',icon:'phone',title:`${s.name} absent ${n} lectures in a row`,sub:`${bName(s.batch)} · last present ${lp?fmtD(lp):'never recorded'}${parentLine(s)}`,acts:[['Call parent','call:'+s.id],['Profile','stu:'+s.id]]});});
  const gone=streaks.filter(x=>x.n>=10);if(gone.length)add({id:'gone'+gone.map(x=>x.s.id).join(''),sev:'',icon:'users',title:`${gone.length} student(s) absent 10+ lectures in a row: confirm whether they have left`,sub:gone.slice(0,4).map(x=>`${x.s.name} (since ${lastPresent(x.s.id)?fmtD(lastPresent(x.s.id)):'start'})`).join(' · '),acts:[['Review','list:'+gone.map(x=>x.s.id).join(',')]]});
  /* 5. score drops */
  const cut=addDays(-45),drops=stu.map(s=>{const rs=learnerResults(s.id).filter(x=>!x.me.ab&&!x.me.missing);if(rs.length<2)return null;const a=rs.at(-2),c=rs.at(-1);
    return a.me.pct-c.me.pct>=20&&c.e.date>=cut?{s,a,c,d:Math.round(a.me.pct-c.me.pct)}:null;}).filter(Boolean).sort((x,y)=>y.d-x.d);
  drops.slice(0,4).forEach(({s,a,c,d})=>add({id:'dr'+s.id+c.e.id,sev:'warn',icon:'chart',title:`${s.name} dropped ${d} points`,sub:`${bName(s.batch)} · ${a.e.name} ${Math.round(a.me.pct)}% → ${c.e.name} ${Math.round(c.me.pct)}%`,acts:[['Profile','stu:'+s.id],['Talked to them','done:Follow-up noted']]}));
  if(drops.length>4)add({id:'drs'+drops.slice(4).map(x=>x.s.id).join(''),sev:'warn',icon:'chart',title:`${drops.length-4} more student(s) dropped 20+ points in their latest test`,sub:drops.slice(4,9).map(x=>`${x.s.name} −${x.d}`).join(' · ')+(drops.length>9?' …':''),acts:[['Review','list:'+drops.slice(4).map(x=>x.s.id).join(',')]]});
  /* 5b. batches without their alternate days (MWF or TTS) */
  const nod=DATA.batches.filter(b=>daySetOf(b)==='all'&&(!aqCentre()||b.centre===aqCentre()));
  if(nod.length)add({id:'days'+nod.map(b=>b.id).join(''),sev:'warn',icon:'cal',noDone:true,title:`${nod.length} batch(es) have no days chosen: Mon-Wed-Fri or Tue-Thu-Sat`,sub:nod.slice(0,5).map(b=>b.name).join(' · ')+(nod.length>5?' …':''),acts:[['Choose','#people']]});
  /* 6. requests */
  const rq=(DATA.reqs||[]).filter(r=>r.status==='pending'&&reqInScope(r));if(rq.length)add({id:'rq',sev:'',icon:'inbox',noDone:true,title:`${rq.length} request(s) waiting`,sub:rq.slice(0,3).map(r=>`${stuName(r.sid)}: ${reqTitle(r)}`).join(' · '),acts:[['Review','#req']]});
  /* 7. marks missing */
  (DATA.exams||[]).filter(e=>!e.published&&e.date<today&&(!aqCentre()||e.batches.some(b=>(DATA.batches.find(x=>x.id===b)||{}).centre===aqCentre()))).forEach(e=>{const r=examResults(e);if(r.missing)add({id:'mk'+e.id+r.missing,sev:'warn',icon:'edit',title:`${e.name}: ${r.missing} mark(s) missing`,sub:`Held ${fmtD(e.date)} · publish once every mark is in`,acts:[['Open','#exams']]});});
  /* 8. low attendance */
  const low=stu.map(s=>({s,a:studentAtt(s.id)})).filter(x=>x.a.n>=8&&x.a.pct<75).sort((x,y)=>x.a.pct-y.a.pct);
  if(low.length)add({id:'lo'+low.map(x=>x.s.id).join(''),sev:'',icon:'checksq',title:`${low.length} student(s) below 75% attendance`,sub:low.slice(0,4).map(x=>`${x.s.name} ${Math.round(x.a.pct)}%`).join(' · ')+(low.length>4?' …':''),acts:[['Review','list:'+low.map(x=>x.s.id).join(',')]]});
  const ord={bad:0,warn:1,'':2};return Q.sort((a,b)=>ord[a.sev]-ord[b.sev]);}
const parentLine=s=>{const p=(DATA.parents||[]).find(p=>(p.wards||[]).includes(s.id));return p?` · parent ${p.name}${p.mobile?' '+p.mobile:''}`:'';};
const aqDone=id=>!!(DATA.follow||{})[id];
function attnCount(){if(roleKind()!=='admin'){setCount('attn',0);return;}try{setCount('attn',buildQueue().filter(i=>!aqDone(i.id)).length);}catch(e){console.warn(e);}}

function renderAttn(){const el=$('#attnView');if(roleKind()!=='admin'){el.innerHTML='';return;}demoSeed2();
  if(!SOL||!SOL.ok){el.innerHTML='<div class="card"><p class="muted">The timetable is not ready yet: generate and publish it on the Timetable tab.</p></div>';return;}
  const Q=buildQueue(),open=Q.filter(i=>!aqDone(i.id)),done=Q.filter(i=>aqDone(i.id)),today=addDays(0),now=nowM();
  const ls=lessonsOn(today).filter(L=>aqLes(L)&&liveLesson(L)),groups=new Map();ls.forEach(L=>groups.set(L.cg?L.cg+L.p:L.id,L));const lec=[...groups.values()];
  /* present % over the last 7 days: (present + late) / (everyone recorded − not attending) */
  const from7=addDays(-7),n=activeStudents().filter(aqStu).length,size={};activeStudents().forEach(s=>size[s.batch]=(size[s.batch]||0)+1);let A=0,exp=0;
  Object.entries(DATA.att||{}).forEach(([id,a])=>{const [iso,bid]=id.split('|');if(iso<from7||iso>=today)return;if(aqCentre()&&(DATA.batches.find(b=>b.id===bid)||{}).centre!==aqCentre())return;
    A+=(a.absent||[]).length;exp+=(size[bid]||0)-(a.na||[]).length;});
  const pct7=exp>0?Math.round(100*(exp-A)/exp):null,onLv=DATA.teachers.filter(t=>(!aqCentre()||t.centres.includes(aqCentre()))&&(DATA.leaves||[]).some(l=>l.t===t.id&&l.status==='approved'&&l.dFrom&&l.dFrom<=today&&today<=(l.dTo||l.dFrom)));
  const next=lec.filter(L=>L.b>now).sort((a,b)=>a.a-b.a).slice(0,6),sev={bad:'bad',warn:'warn','':''};
  const who=firstName((typeof ME!=='undefined'&&ME&&ME.name)||'');
  el.innerHTML=`<div class="pghead"><div><h1>${greet()}${who&&!/admin/i.test(who)?', '+esc(who):''}</h1><div class="muted">${fmtD(today)} · ${open.length?`${open.length} thing${open.length>1?'s':''} need${open.length>1?'':'s'} you today`:'all clear'}</div></div>
    ${adminCentre()?`<span class="tag t-info">${esc(cName(adminCentre()))}</span>`:`<label class="row" style="gap:6px">${ic('building')}<select id="aqCen"><option value="">All centres</option>${DATA.centres.map(c=>`<option value="${c.id}" ${AQ_CEN===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>`}</div>
  <div class="cols" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))">
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Today's list</h2><span class="muted">${done.length} of ${Q.length} cleared</span></div>
      <div class="progress" style="margin:10px 0 4px"><i style="width:${Q.length?Math.round(100*done.length/Q.length):100}%"></i></div>
      ${open.length?`<div class="queue">${open.map(i=>`<div class="qi"><span class="ic ${sev[i.sev]}">${ic(i.icon)}</span><div><div class="ttl">${esc(i.title)}</div><div class="muted">${esc(i.sub)}</div></div>
        <div class="acts">${i.acts.map(([l,a],j)=>`<button class="btn ${j?'ghost':''} sm" data-aq="${esc(i.id)}" data-act="${esc(a)}">${esc(l)}</button>`).join('')}</div></div>`).join('')}</div>`
      :`<p style="margin-top:14px;font-weight:600">✓ All clear. Nothing needs you right now.</p>`}
      ${done.length?`<p style="margin-top:10px"><button class="btn ghost sm" id="aqShow">${AQ_SHOWDONE?'Hide':'Show'} cleared (${done.length})</button></p>${AQ_SHOWDONE?`<div class="queue">${done.map(i=>{const f=DATA.follow[i.id];return`<div class="qi" style="opacity:.75"><span class="ic">${ic('checksq')}</span><div><div class="ttl">${esc(i.title)}</div><div class="note">${esc(f.what||'Done')} · ${esc(f.by||'')} · ${esc(fmtAt(f.at))}${f.note?' · '+esc(f.note):''}</div></div><div class="acts"><button class="btn ghost sm" data-aqu="${esc(i.id)}">Undo</button></div></div>`;}).join('')}</div>`:''}`:''}</div>
    <div style="display:flex;flex-direction:column;gap:16px">
      <div class="card"><h2>Today${aqCentre()?' at '+esc(cName(aqCentre())):''}</h2><div class="kpi"><div><b>${lec.length}</b><span>lectures today</span></div><div><b>${pct7==null?'–':pct7+'%'}</b><span>present, last 7 days</span></div><div><b>${n}</b><span>students</span></div><div><b>${onLv.length}</b><span>teacher(s) on leave</span></div></div>
        ${onLv.length?`<p class="note">${onLv.map(t=>esc(t.name)).join(', ')}</p>`:''}</div>
      <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Next up</h2><button class="btn ghost sm" data-go="today">Today board</button></div>
        ${next.length?`<table class="list">${next.map(L=>`<tr><td style="white-space:nowrap"><b>${hm(L.a)}</b></td><td>${esc(L.cg?L.cgName:L.bname)} · ${esc(L.sub)} · ${esc(tName(L.t))} ${lessonTag(L)}</td><td class="note">${esc(L.room||'')}</td></tr>`).join('')}</table>`:'<p class="muted">No more lectures today.</p>'}</div></div></div>`;
  if($('#aqCen'))$('#aqCen').onchange=()=>{AQ_CEN=$('#aqCen').value;renderAttn();};
  if($('#aqShow'))$('#aqShow').onclick=()=>{AQ_SHOWDONE=!AQ_SHOWDONE;renderAttn();};
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>showTab(b.dataset.go));
  document.querySelectorAll('[data-aqu]').forEach(b=>b.onclick=()=>{delete DATA.follow[b.dataset.aqu];save();renderAttn();attnCount();});
  document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>aqAct(b.dataset.aq,b.dataset.act,Q.find(i=>i.id===b.dataset.aq)));}
function aqMark(id,what,note){DATA.follow[id]={what,note:note||'',by:roleName(),at:new Date().toISOString(),centre:aqCentre()||null};save();renderAttn();attnCount();
  toast(esc(what)+' · cleared from the list',()=>{delete DATA.follow[id];save();renderAttn();attnCount();});}
function aqAct(id,a,item){
  if(a.startsWith('#'))return showTab(a.slice(1));
  if(a.startsWith('done:'))return aqMark(id,a.slice(5));
  if(a.startsWith('stu:'))return studentSheet(a.slice(4));
  if(a.startsWith('list:'))return listSheet(a.slice(5).split(','),item?item.title:'Students');
  if(a.startsWith('call:')){const s=DATA.students.find(x=>x.id===a.slice(5)),p=(DATA.parents||[]).find(p=>(p.wards||[]).includes(s.id));
    const sh=sheet(`<h2>Call ${esc(p?p.name:'the parent')}</h2><p class="muted">${esc(s.name)} · ${esc(bName(s.batch))} · absent ${absentStreak(s.id)} lectures in a row</p>
      ${p&&p.mobile?`<p><a class="btn" href="tel:${esc(p.mobile)}">${ic('phone')} ${esc(p.mobile)}</a></p>`:'<p class="muted">No parent mobile on record.</p>'}
      <p><label class="note">What did they say?<br><input type="text" id="aqNote" style="width:100%" placeholder="e.g. ill, back on Monday"></label></p>
      <div class="row"><button class="btn" id="aqLog">Log the call</button><button class="btn ghost" id="aqNo">No answer</button></div>`);
    sh.querySelector('#aqLog').onclick=()=>{const n=sh.querySelector('#aqNote').value.trim();closeSheet();aqMark(id,`Called ${p?p.name:'parent'}`,n);};
    sh.querySelector('#aqNo').onclick=()=>{closeSheet();toast('Kept on the list: try again later.');};}}
/* a student's record in a side sheet: attendance and results */
function studentSheet(sid){const s=DATA.students.find(x=>x.id===sid);if(!s)return;const a=studentAtt(sid),rs=learnerResults(sid),p=(DATA.parents||[]).find(p=>(p.wards||[]).includes(sid));
  sheet(`<div class="row"><span class="av lg">${esc(initials(s.name))}</span><div><h2 style="margin:0">${esc(s.name)}</h2><div class="muted">${esc(bName(s.batch))} · Roll ${esc(s.roll||'')}${s.mobile?' · '+esc(s.mobile):''}</div></div></div>
    ${p?`<p class="note" style="margin-top:8px">Parent: ${esc(p.name)} ${p.mobile?`<a href="tel:${esc(p.mobile)}">${esc(p.mobile)}</a>`:''}</p>`:''}
    <h3 style="margin-top:14px">Attendance</h3><div class="kpi"><div><b>${a.pct==null?'–':Math.round(a.pct)+'%'}</b><span>of ${a.n}</span></div><div><b>${a.A}</b><span>absent</span></div><div><b>${a.L}</b><span>late</span></div><div><b>${absentStreak(sid)}</b><span>absent in a row</span></div></div>
    <div class="dots">${a.list.slice(0,20).reverse().map(x=>stChip(x.st)).join('')}</div>
    <h3 style="margin-top:14px">Results</h3>${rs.length?`<table class="list">${rs.slice().reverse().slice(0,8).map(x=>`<tr><td>${esc(x.e.name)}<br><span class="note">${fmtD(x.e.date)}</span></td><td>${x.me.ab?'Absent':pctS(x.me.pct)}</td><td>${bandTag(bandOf(x.res,x.me))}</td></tr>`).join('')}</table>`:'<p class="muted">No published results.</p>'}
    ${progressCard(rs).replace('class="card"','')}`);}
function listSheet(ids,title){const sh=sheet(`<h2>${esc(title)}</h2><table class="list">${ids.map(id=>{const s=DATA.students.find(x=>x.id===id);if(!s)return'';const a=studentAtt(id);
    return`<tr><td><b>${esc(s.name)}</b><br><span class="note">${esc(bName(s.batch))} · ${a.pct==null?'–':Math.round(a.pct)+'%'} attendance</span></td><td><button class="btn ghost sm" data-ls="${id}">Open</button></td></tr>`;}).join('')}</table>`);
  sh.querySelectorAll('[data-ls]').forEach(b=>b.onclick=()=>studentSheet(b.dataset.ls));}

/* demo only: some attendance history, so the list and the reports show something; and two requests */
function demoSeed2(){if(LIVE||DATA.demo4||!SOL||!SOL.ok)return;DATA.demo4=true;let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  /* one student absent the last 2 teaching days (call the parent), one absent the last 8 (confirm whether left) */
  const st=activeStudents(),streak=st[3]?st[3].id:null,gone=st.length>5?st[st.length-1].id:null,tdays=[];
  for(let d=0;d>=-20&&tdays.length<12;d--)if(wdOf(addDays(d))<DATA.days.length)tdays.push(d);
  let skip=0;tdays.slice().reverse().forEach(d=>{const iso=addDays(d),back=tdays.indexOf(d);lessonsOn(iso).filter(liveLesson).forEach(L=>{if(DATA.att[L.id])return;
    if(d===0&&(L.b>nowM()||skip++%5===0))return;   /* today: only finished lectures, and leave a few "not taken" */
    const ros=activeStudents().filter(s=>s.batch===L.bid),A=[],Lt=[],N=[];
    ros.forEach(s=>{if(s.id===gone&&back<8){A.push(s.id);return;}if(s.id===streak&&back<3){A.push(s.id);return;}const r=rnd();if(r<.05)A.push(s.id);else if(r<.08)Lt.push(s.id);else if(r<.09)N.push(s.id);});
    DATA.att[L.id]={absent:A,late:Lt,na:N,by:tName(L.t),at:iso+'T'+hm(L.b)+':00',sub:L.sub};});});
  const s1=st[0],s2=st.find(s=>s!==s1&&(DATA.parents||[]).some(p=>(p.wards||[]).includes(s.id)))||st[1];if(s1&&!DATA.reqs.some(r=>r.id==='RQd1'))DATA.reqs.push({id:'RQd1',sid:s1.id,kind:'backup',sub:((DATA.batches.find(b=>b.id===s1.batch)||{}).needs||[['Physics']])[0][0],what:'Missed the lecture on Laws of Motion',date:addDays(1),status:'pending',by:s1.name,byRole:'student',at:new Date(Date.now()-36e5).toISOString()});
  const P=s2&&(DATA.parents||[]).find(p=>(p.wards||[]).includes(s2.id));if(s2&&!DATA.reqs.some(r=>r.id==='RQd2'))DATA.reqs.push({id:'RQd2',sid:s2.id,kind:'early',date:addDays(0),time:'17:30',note:'Family function',status:'pending',by:P?P.name:'Parent',byRole:'parent',at:new Date(Date.now()-72e5).toISOString()});
  save();}
