/* ======================= home: what each person needs today ======================= */
/* the lectures of a real date (calendar and one-day changes included, see daily/day.js) */
const withTopic=L=>({...L,who:tName(L.t),with:L.cgName,batch:L.cg?L.cgName:L.bname,c:L.centre,tp:L.tkey&&visOn('Topics')?DATA.topics[L.tkey]:null});
function dayLessons(bid,iso){return batchLessonsOn(bid,iso).map(withTopic);}
function teacherDay(tid,iso){return teacherLessonsOn(tid,iso).map(withTopic);}
function lessonState(l){if(l.iso!==addDays(0)||!liveLesson(l))return'';const n=nowM();return l.b<=n?'<span class="tag">done</span>':l.a<=n?'<span class="tag t-ok">now</span>':'';}
function nextDayWith(fn){for(let k=1;k<=14;k++){const iso=addDays(k);if(fn(iso).length)return iso;}return null;}
function lessonRows(ls,teacher){return`<table class="list">${ls.map(l=>`<tr${liveLesson(l)?'':' style="opacity:.6"'}><td style="white-space:nowrap"><b>${hm(l.a)}</b>–${hm(l.b)}<br>${lessonState(l)}</td><td><span class="chip" style="background:${subColor(l.sub)}"></span><b${liveLesson(l)?'':' style="text-decoration:line-through"'}>${esc(l.sub)}</b> · ${esc(teacher?l.batch:l.who)} ${lessonTag(l,teacher?myT():null)}<br><span class="note">${esc(l.cent)}${l.room&&l.st!=='online'?' · '+esc(l.room):''}${l.with&&!teacher?' · combined: '+esc(l.with):''}</span>${l.tp?`<br><span class="note">Topic: ${esc(l.tp.ch)} – ${esc(l.tp.topic)}</span>`:''}</td></tr>`).join('')}</table>`;}
function homeDay(fn,teacher){const today=addDays(0),ls=fn(today);
  if(ls.length)return lessonRows(ls,teacher);const nd=nextDayWith(fn);
  return`<p class="muted">No classes today${wdOf(today)>=DATA.days.length?' (Sunday)':''}.</p>${nd?`<p class="note">Next: <b>${fmtD(nd)}</b></p>${lessonRows(fn(nd),teacher)}`:''}`;}
/* calendar entries in the next two weeks for this person */
function comingUp(){const t=addDays(0),e=addDays(14);return(DATA.cal||[]).filter(c=>(c.to||c.from)>=t&&c.from<=e&&calRelevant(c)).sort((a,b)=>a.from.localeCompare(b.from));}
/* one short, kind line about the latest result, in the person's own terms (only when the batch comparison is shown) */
function cheerLine(last,k,first){if(!last||last.me.ab||!visOn('ClassAvg')||(k==='parent'&&!visOn('Marks')))return'';const b=bandOf(last.res,last.me);if(!b)return'';
  const you=k==='student',msg=b.t==='Top 25% of batch'?(you?'🔥 Top 25% in your last test. Keep it up!':`🔥 ${first} is in the top 25% of the batch.`)
    :b.t==='Above batch average'?(you?'👍 Above your batch average in the last test.':`👍 ${first} is above the batch average.`)
    :(you?'💪 A little below the batch average. Ask for a backup class if a chapter is hard.':`💪 ${first} is a little below the batch average. A backup class can help.`);
  return`<p style="margin:10px 0 0;font-weight:600">${esc(msg)}${!you||b.t!=='Below batch average'?'':` <button class="btn ghost sm" data-go="req">Ask</button>`}</p>`;}
/* small score line (latest tests), best point in gold */
function sparkLine(p){const W=300,H=70,pad=8,n=p.length,x=i=>pad+(n===1?(W-2*pad)/2:i*(W-2*pad)/(n-1)),y=v=>H-pad-v/100*(H-2*pad),best=Math.max(...p);
  return`<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="Score trend" style="margin-top:6px"><line x1="${pad}" x2="${W-pad}" y1="${y(50)}" y2="${y(50)}" stroke="var(--line)"/>
    <polyline points="${p.map((v,i)=>x(i)+','+y(v)).join(' ')}" fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linejoin="round"/>${p.map((v,i)=>`<circle cx="${x(i)}" cy="${y(v)}" r="${v===best?5:3.2}" fill="${v===best?'var(--gold)':'var(--surface)'}" stroke="var(--primary)" stroke-width="2"/>`).join('')}</svg>`;}
const comingUpHtml=()=>{const c=comingUp();return c.length?`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Coming up</h2><button class="btn ghost" data-go="cal">Calendar</button></div><table class="list">${c.slice(0,5).map(x=>`<tr><td style="white-space:nowrap"><b>${fmtD(x.from)}</b><br><span class="note">${inDays(dayDiff(x.from))}</span></td><td>${esc(calLabel(x))}<br><span class="note">${calWho(x)}</span></td></tr>`).join('')}</table></div>`:'';};

function renderHome(){const k=roleKind(),el=$('#homeView');if(k==='admin'){el.innerHTML='';return;}
  if(!SOL||!SOL.ok){el.innerHTML='<div class="card"><p class="muted">The timetable is not ready yet.</p></div>';return;}
  if(k==='teacher')return teacherHome(el);
  const sid=curWard(),S=DATA.students.find(x=>x.id===sid);if(!S){el.innerHTML='<div class="card"><p class="muted">No ward linked.</p></div>';return;}
  const B=DATA.batches.find(b=>b.id===S.batch)||{},first=S.name.split(' ')[0],t=todayIdx(),today=dayLessons(S.batch,addDays(0)).filter(liveLesson),att=studentAtt(sid);
  const up=examsForRole().filter(e=>dayDiff(e.date)>=0),rs=learnerResults(sid),last=rs.at(-1),prev=rs.at(-2);
  const showHw=k==='student'||R.parentHw!==false,PL=showHw?planOf(sid):null,open=PL?PL.items.filter(i=>i.status!=='done'):[],dueT=open.filter(i=>i.due===t),over=open.filter(i=>i.due<t&&t<6);
  const trend=last&&prev&&!last.me.ab&&!prev.me.ab?last.me.pct-prev.me.pct:null,marksOn=visOn('Marks'),now=nowM();
  /* status line: what the latest attendance says (today first) */
  const latestDay=att.list[0]?att.list[0].iso:null,dayRec=latestDay?att.list.filter(x=>x.iso===latestDay):[],dayA=dayRec.filter(x=>x.st==='A').length,dayL=dayRec.filter(x=>x.st==='L').length;
  const dSt=!dayRec.length?'':dayA===dayRec.length?'A':dayA?'A':dayL?'L':'P',todayRec=latestDay===addDays(0);
  const statusTxt=dayRec.length?`${fmtD(latestDay)}: ${dayA===dayRec.length?tr('Absent'):dayA?`absent in ${dayA} of ${dayRec.length} lecture(s)`:dayL?`${tr('Present')} (late in ${dayL})`:tr('Present')}`:'No attendance recorded yet';
  const nextL=today.find(L=>L.b>now)||(()=>{const nd=nextDayWith(iso=>dayLessons(S.batch,iso).filter(liveLesson));return nd?dayLessons(S.batch,nd).filter(liveLesson)[0]:null;})();
  const mo=addDays(0).slice(0,7),mL=att.list.filter(x=>x.iso.startsWith(mo)&&x.st!=='N'),mPct=mL.length?Math.round(100*mL.filter(x=>x.st!=='A').length/mL.length):null;
  const avgOn=visOn('ClassAvg'),pts=rs.filter(x=>!x.me.ab).slice(-8).map(x=>x.me.pct);
  el.innerHTML=`${wardSelHtml()?`<div>${wardSelHtml()}</div>`:''}
  <div class="card"><div class="row"><span class="av lg">${esc(initials(S.name))}</span><div><h2 style="margin:0">${greet()}, ${esc(k==='student'?first:firstName((DATA.parents.find(p=>p.id===myParent())||{}).name)||'')}</h2><span class="muted">${k==='parent'?`${esc(first)} · `:''}${esc(B.name||'')} · ${esc(cName(B.centre))} · ${esc(S.roll)}</span></div></div>
    ${cheerLine(last,k,first)}
    <div class="statusline ${dSt}" style="margin-top:12px"><b>${esc(statusTxt)}</b><div class="muted">${todayRec?'':`${tr('Today')}: ${today.length?`${today.length} class(es) from ${hm(today[0].a)}`:'no classes'}.${today.some(L=>L.a<=now)?' Attendance not marked yet.':''}`}</div></div></div>
  <div class="cols">
    ${nextL?`<div class="card nowcard"><span class="nowpill">${nextL.iso===addDays(0)&&nextL.a<=now?'● Now':tr('Next class')} · ${nextL.iso===addDays(0)?'':esc(fmtD(nextL.iso))+' · '}${hm(nextL.a)}–${hm(nextL.b)}</span>
      <h2 style="margin:8px 0 2px;font-size:22px"><span class="chip" style="background:${subColor(nextL.sub)}"></span>${esc(nextL.sub)}</h2><div class="muted">${esc(tName(nextL.t))} · ${esc(nextL.cent)}${nextL.room&&nextL.st!=='online'?' · '+esc(nextL.room):''} ${lessonTag(nextL)}</div></div>`:''}
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${tr('Attendance')} · ${tr('This month')}</h2><b class="big" style="font-size:22px;color:${mPct!=null&&mPct<75?'var(--bad)':'inherit'}">${mPct==null?'–':mPct+'%'}</b></div>
      <div class="dots">${att.list.slice(0,10).reverse().map(x=>stChip(x.st)).join('')||'<span class="muted">No lectures recorded yet.</span>'}</div><button class="btn ghost sm" data-go="att">${tr('View all')}</button></div>
    ${marksOn?`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${tr('Latest test')}</h2>${last?`<span class="muted">${fmtD(last.e.date)}</span>`:''}</div>
      ${last?`<div class="row" style="margin:6px 0"><span class="big">${last.me.ab?tr('Absent'):pctS(last.me.pct)}</span><span class="muted">${esc(last.e.name)}${last.me.ab?'':` · ${last.me.tot}/${last.res.max}`}${trend!=null?`<br><b style="color:${trend>=0?'var(--ok)':'var(--bad)'}">${trend>=0?'▲ +':'▼ −'}${Math.abs(trend).toFixed(0)}</b> since last test`:''}</span></div>
        ${avgOn?bandTag(bandOf(last.res,last.me)):''}${pts.length>1?sparkLine(pts):''}<p style="margin:8px 0 0"><button class="btn ghost sm" data-go="exams">All results</button></p>`:'<p class="muted">No results published yet.</p>'}</div>`:''}
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">${tr('Today')}</h2><button class="btn ghost sm" data-go="tt">Full week</button></div>${homeDay(iso=>dayLessons(S.batch,iso),false)}</div>
    ${comingUpHtml()}
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Upcoming exams</h2><button class="btn ghost" data-go="exams">All exams</button></div>
      ${up.length?`<table class="list">${up.slice(0,3).map(e=>`<tr><td style="white-space:nowrap"><b>${fmtD(e.date)}</b><br><span class="note">${e.from}–${e.to}</span></td><td><b>${esc(e.name)}</b> ${modeTag(e.mode)}<br><span class="note">${inDays(dayDiff(e.date))} · ${e.subjects.map(s=>s[0]).join(', ')}</span>${e.syl?`<br><span class="note">Syllabus: ${esc(e.syl)}</span>`:''}</td></tr>`).join('')}</table>`:'<p class="muted">No exams planned.</p>'}</div>
    ${showHw?`<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Homework</h2><button class="btn ghost" data-go="hw">${k==='student'?'Open tracker':'View tracker'}</button></div>
      ${[...over,...dueT].length?`<table class="list">${[...over,...dueT].map(i=>`<tr><td><span class="chip" style="background:${subColor(i.sub)}"></span>${esc(i.sub)}</td><td>${esc(i.title)}</td><td>${i.due<t?'<span class="tag t-bad">overdue</span>':'<span class="tag t-warn">today</span>'}</td></tr>`).join('')}</table>`:'<p class="muted">Nothing due today.</p>'}
      <p class="note">${open.length} item(s) to do in all.</p></div>`:''}
  </div>`;
  bindWard(renderHome);}

function teacherHome(el){const me=myT(),T=DATA.teachers.find(x=>x.id===me),mine=L=>L.t===me&&liveLesson(L),today=teacherDay(me,addDays(0)).filter(mine),{M,st}=SOL;
  let week=0;for(let d=0;d<M.D;d++)week+=teacherDay(me,weekDate(d)).filter(mine).length;
  const reqs=[];for(let k=0;k<=7;k++)teacherDay(me,addDays(k)).forEach(L=>{if(L.subReq===me&&L.subOk==='pending')reqs.push(L);});
  const attTodo=today.filter(L=>L.a<=nowM()&&!attOf(L.id));
  const ns=nowSlot(M),due=lectures(M,st).filter(r=>M.T[r.J.t].id===me&&r.s<ns&&!DATA.topics[r.k]),todo=marksTodo(me);
  const ts=teacherSubs(me),up=examsForRole().filter(e=>dayDiff(e.date)>=0).slice(0,4),lv=DATA.leaves.filter(l=>l.t===me).slice(0,3),tag={pending:'t-warn',approved:'t-ok',rejected:'t-bad'};
  const moves=[];today.forEach((l,i)=>{const n=today[i+1];if(n&&n.c!==l.c){const tr=DATA.travel[pairKey(l.c,n.c)]||{n:'?',p:'?'};moves.push(`${esc(l.cent)} → ${esc(n.cent)} after ${hm(l.b)}: ${tr.n} min (peak ${tr.p} min)${T.transport==='public'?` + ${R.publicExtra} min by public transport`:''}, next class ${hm(n.a)}`);}});
  const bl=[...new Map(ts.map(x=>[x.b+x.sub,x])).values()];
  const nw=nowM(),cur=today.find(L=>L.a<=nw&&L.b>nw)||today.find(L=>L.a>nw);
  const nowCard=cur?`<div class="card nowcard"><div class="row" style="justify-content:space-between"><span class="nowpill">${cur.a<=nw?'● Now':tr('Next class')} · ${hm(cur.a)}–${hm(cur.b)}</span><span class="muted">${esc(cur.room||'')}</span></div>
    <h2 style="margin:8px 0 2px;font-size:22px">${esc(cur.batch)}</h2><div class="muted">${esc(cur.sub)} · ${esc(cur.cent)} ${lessonTag(cur,me)}</div>
    ${cur.a<=nw+10?`<p style="margin:12px 0 0"><button class="btn" style="width:100%;min-height:48px" id="hmAtt">${ic('checksq')} ${attOf(cur.id)?'Change attendance':'Mark attendance'}</button></p>`:''}</div>`:'';
  el.innerHTML=`${nowCard}<div class="card"><h2 style="margin:0">${greet()}, ${esc(T.name)}</h2><span class="muted">${T.subjects.join(', ')} · ${T.centres.map(cName).join(', ')} · ${[...new Set(bl.map(x=>x.b))].length} batch(es)</span>
    <div class="kpi"><div><b>${today.length}</b><span>lecture(s) today</span></div><div><b>${week}</b><span>this week</span></div><div><b style="color:${due.length?'var(--bad)':'inherit'}">${due.length}</b><span>topic(s) to write</span></div><div><b style="color:${todo.length?'var(--bad)':'inherit'}">${todo.reduce((a,x)=>a+x.n,0)}</b><span>marks to enter</span></div><div><b style="color:${attTodo.length?'var(--bad)':'inherit'}">${attTodo.length}</b><span>attendance to take</span></div></div></div>
  ${reqs.length?`<div class="card" style="border-color:var(--warn)"><h2>Substitute request${reqs.length>1?'s':''}</h2><table class="list">${reqs.map(L=>`<tr><td style="white-space:nowrap"><b>${fmtD(L.iso)}</b><br>${L.pn} ${hm(L.a)}</td><td>${esc(L.batch)} · ${esc(L.sub)}<br><span class="note">${esc(L.cent)}${L.room?' · '+esc(L.room):''} · for ${esc(tName(L.t0))}</span></td><td><button class="btn" data-sya="${esc(L.id)}">I'll take it</button> <button class="btn ghost" data-syd="${esc(L.id)}">I can't</button></td></tr>`).join('')}</table></div>`:''}
  <div class="cols">
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Today's lectures</h2><button class="btn ghost" data-go="tt">My week</button></div>${homeDay(iso=>teacherDay(me,iso),true)}
      ${moves.length?`<p class="note" style="margin-top:8px"><b>Travel today:</b><br>${moves.join('<br>')}</p>`:''}</div>
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">To do</h2></div>
      ${attTodo.length?`<p><b>Attendance:</b> ${attTodo.map(L=>`${L.pn} ${esc(L.batch)}`).join(', ')} <button class="btn ghost" data-go="att">Take attendance</button></p>`:''}
      ${due.length?`<p><b>${due.length} topic(s) to write</b> <button class="btn ghost" data-go="topics">Write topics</button></p><p class="note">${due.slice(0,4).map(r=>`${DATA.days[Math.floor(r.s/M.P)]} ${DATA.periods[r.s%M.P].n} · ${esc(r.J.cg?M.CG[r.J.cg].name:M.B[r.bi].name)}`).join('<br>')}${due.length>4?'<br>…':''}</p>`:'<p class="muted">All topics written.</p>'}
      ${todo.length?todo.map(x=>`<p><b>Marks:</b> ${esc(x.e.name)} · ${esc(bName(x.b))} ${x.sub} · ${x.n} student(s) <button class="btn ghost" data-go="exams" data-ex="${x.e.id}">Enter marks</button></p>`).join(''):'<p class="muted">No marks waiting.</p>'}</div>
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Exams of my batches</h2><button class="btn ghost" data-go="exams">All</button></div>
      ${up.length?`<table class="list">${up.map(e=>`<tr><td style="white-space:nowrap"><b>${fmtD(e.date)}</b><br><span class="note">${e.from}–${e.to}</span></td><td>${esc(e.name)} ${modeTag(e.mode)}<br><span class="note">${e.batches.filter(b=>ts.some(x=>x.b===b)).map(bName).map(esc).join(', ')} · ${inDays(dayDiff(e.date))}</span></td></tr>`).join('')}</table>`:'<p class="muted">No exams planned.</p>'}</div>
    <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">My leave</h2><button class="btn ghost" data-go="leave">Request leave</button></div>
      ${lv.length?`<table class="list">${lv.map(l=>`<tr><td>${esc(reasonOf(l.reason).name)}<br><span class="note">${leaveWhen(l)} · ${l.from}–${l.to}</span></td><td><span class="tag ${tag[l.status]||''}">${l.status}</span></td></tr>`).join('')}</table>`:'<p class="muted">No leave requests.</p>'}</div>
    <div class="card"><h2>My batches</h2><table class="list"><tr><th>Batch</th><th>Subject</th><th>Students</th></tr>${bl.map(x=>`<tr><td>${esc(bName(x.b))}<br><span class="note">${esc(cName((DATA.batches.find(b=>b.id===x.b)||{}).centre))}</span></td><td><span class="chip" style="background:${subColor(x.sub)}"></span>${x.sub}</td><td>${(DATA.batches.find(b=>b.id===x.b)||{}).strength||'–'}</td></tr>`).join('')}</table></div>
    ${comingUpHtml()}
  </div>`;
  bindWard(renderHome);bindSubAnswers(renderHome);if($('#hmAtt'))$('#hmAtt').onclick=()=>{ATSEL=cur.id;ATDRAFT=null;showTab('att');};}

