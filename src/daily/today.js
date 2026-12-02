/* ======================= Today: the morning board for admins ======================= */
let TDATE=null,TCEN='all',TMSG='';
function renderToday(){const el=$('#todayView');if(!canEdit()){el.innerHTML='';return;}TDATE=TDATE||addDays(0);if(adminCentre())TCEN=adminCentre();
  if(!SOL||!SOL.ok){el.innerHTML='<div class="card"><p class="muted">Upload and publish a timetable first (Timetable tab).</p></div>';return;}
  const all=lessonsOn(TDATE),ls=all.filter(L=>TCEN==='all'||L.centre===TCEN),past=TDATE<addDays(0),isToday=TDATE===addDays(0),now=nowM();
  const running=ls.filter(liveLesson),noClass=ls.filter(L=>!liveLesson(L)),subs=ls.filter(L=>L.subReq),asked=subs.filter(L=>L.subOk==='pending'),declined=subs.filter(L=>L.subOk==='declined');
  const due=running.filter(L=>past||(isToday&&L.b<=now)),taken=due.filter(L=>attOf(L.id)),notTaken=due.filter(L=>!attOf(L.id));
  const cal=calOn(TDATE).filter(c=>TCEN==='all'||!c.centre||c.centre===TCEN);
  const pendLv=(DATA.leaves||[]).filter(l=>l.status==='pending'||(l.status==='approved'&&l.applied===false));
  const opts=L=>{const c=subCandidates(L,all);return`<select data-dx="${esc(L.id)}"><option value="">Change…</option>${c.length?`<optgroup label="Substitute">${c.map(T=>`<option value="sub:${T.id}">${esc(T.name)}</option>`).join('')}</optgroup>`:'<option disabled>No free teacher for this subject</option>'}
    <option value="cancel:Teacher not available">Cancel: teacher not available</option><option value="cancel:Centre issue">Cancel: centre issue</option><option value="online">Make it online</option>${DATA.daily&&DATA.daily[L.id]?'<option value="undo">Undo the change</option>':''}</select>`;};
  el.innerHTML=`<div class="card"><div class="row" style="justify-content:space-between"><div class="row"><h2 style="margin:0">${isToday?'Today':fmtD(TDATE)}</h2>
      <button class="btn ghost" id="tdPrev">◀</button><input type="date" id="tdDate" value="${TDATE}"><button class="btn ghost" id="tdNext">▶</button>${isToday?'':'<button class="btn ghost" id="tdNow">Today</button>'}
      <select id="tdCen" ${adminCentre()?'disabled':''}><option value="all">All centres</option>${DATA.centres.map(c=>`<option value="${c.id}" ${TCEN===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div><span class="note">${esc(TMSG)}</span></div>
    <div class="kpi"><div><b>${running.length}</b><span>lecture(s)</span></div><div><b style="color:${noClass.length?'var(--bad)':'inherit'}">${noClass.length}</b><span>cancelled / no class</span></div>
      <div><b style="color:${asked.length+declined.length?'var(--warn)':'inherit'}">${subs.length}</b><span>substitute(s)${asked.length?`, ${asked.length} not answered`:''}${declined.length?`, ${declined.length} declined`:''}</span></div>
      <div><b style="color:${notTaken.length?'var(--bad)':'inherit'}">${taken.length}/${due.length}</b><span>attendance taken</span></div>
      <div><b style="color:${pendLv.length?'var(--warn)':'inherit'}">${pendLv.length}</b><span>leave to act on</span></div></div>
    ${cal.map(c=>`<div class="bar ${CAL_TYPES[c.type]&&CAL_TYPES[c.type].stop?'bad':'warn'}" style="margin:8px 0 0">${esc(calLabel(c))} · ${c.centre?esc(cName(c.centre)):'all centres'}${(c.batches||[]).length?' · '+c.batches.map(bName).map(esc).join(', '):''}${c.pFrom?` · ${c.pFrom}${c.pTo&&c.pTo!==c.pFrom?'–'+c.pTo:''}`:''}</div>`).join('')}
    ${pendLv.length?`<p class="note" style="margin-top:8px"><b>Leave:</b> ${pendLv.map(l=>`${esc(tName(l.t))} (${leaveWhen(l)}) ${l.status==='pending'?'waiting for approval':'needs a re-plan'}`).join(' · ')} <button class="btn ghost" data-go="leave">Open Leave</button></p>`:''}
    ${notTaken.length?`<p class="note" style="margin-top:8px;color:var(--bad)"><b>Attendance not taken:</b> ${notTaken.map(L=>`${L.pn} ${esc(L.bname)} ${L.sub} (${esc(tName(L.t))})`).join(' · ')}</p>`:''}</div>
  <div class="card"><h2>Lectures</h2>${ls.length?`<div class="tw"><table class="list"><tr><th>Time</th><th>Batch</th><th>Subject</th><th>Teacher</th><th>Room</th><th>Status</th><th>Attendance</th>${past?'':'<th>Change</th>'}</tr>${ls.map(L=>{const A=attOf(L.id);
    return`<tr><td style="white-space:nowrap"><b>${L.pn}</b> ${hm(L.a)}</td><td>${esc(L.bname)}<br><span class="note">${esc(L.cent)}${L.cg?' · combined':''}</span></td><td><span class="chip" style="background:${subColor(L.sub)}"></span>${esc(L.sub)}</td>
      <td>${esc(tName(L.t))}${L.t!==L.t0?`<br><span class="note">for ${esc(tName(L.t0))}</span>`:''}${L.subReq?`<br><span class="tag ${L.subOk==='accepted'?'t-ok':L.subOk==='declined'?'t-bad':'t-warn'}">${esc(tName(L.subReq))}: ${L.subOk}</span>`:''}</td><td>${esc(L.room||'')}</td>
      <td>${lessonTag(L)||'<span class="tag t-ok">as planned</span>'}${L.st==='cancel'?`<br><span class="note">${esc(L.why)}</span>`:''}</td>
      <td>${!liveLesson(L)?'–':A?`<span class="tag ${A.absent.length?'t-warn':'t-ok'}">${A.absent.length} absent</span>`:(past||(isToday&&L.b<=now))?'<span class="tag t-bad">not taken</span>':'<span class="note">later</span>'}</td>
      ${past?'':`<td>${L.st==='off'?'<span class="note">calendar</span>':canRunCentre(L.centre)?opts(L):'<span class="note">other centre</span>'}</td>`}</tr>`;}).join('')}</table></div>`:'<p class="muted">No lectures on this day.</p>'}
    <p class="note">A substitute must teach the subject at that centre, be free then, be under the daily limit and have time to travel. They get a request on their phone and accept or decline it. Students and parents see the change; they never see a leave reason. Holidays, closures, tests and extra lectures are set in the Calendar.</p></div>`;
  $('#tdDate').onchange=()=>{TDATE=$('#tdDate').value||addDays(0);TMSG='';renderToday();};
  $('#tdPrev').onclick=()=>{TDATE=isoAdd(TDATE,-1);TMSG='';renderToday();};$('#tdNext').onclick=()=>{TDATE=isoAdd(TDATE,1);TMSG='';renderToday();};
  if($('#tdNow'))$('#tdNow').onclick=()=>{TDATE=addDays(0);TMSG='';renderToday();};
  $('#tdCen').onchange=()=>{TCEN=$('#tdCen').value;renderToday();};
  document.querySelectorAll('[data-dx]').forEach(s=>s.onchange=()=>{const L=all.find(x=>x.id===s.dataset.dx),v=s.value;if(!L||!v)return;
    if(v==='undo'){setDaily(L,all,null);TMSG=`${L.bname} ${L.sub} ${L.pn}: back to the plan.`;}
    else if(v==='online'){setDaily(L,all,{online:true});TMSG=`${L.bname} ${L.sub} ${L.pn} is online.`;}
    else if(v.startsWith('cancel:')){setDaily(L,all,{cancel:v.slice(7)});TMSG=`${L.bname} ${L.sub} ${L.pn} cancelled. Add a make-up as an extra lecture in the Calendar.`;}
    else if(v.startsWith('sub:')){const t=v.slice(4);setDaily(L,all,{sub:t,ok:'pending'});TMSG=`Asked ${tName(t)} to take ${L.bname} ${L.sub} ${L.pn}.`;}
    renderToday();noticeCount();});
  bindWard(renderToday);}
