/* ======================= one real day: the published week + the term calendar + that day's changes =======================
   The timetable is a weekly pattern. What actually happens on a date comes from three things:
   - the board (weekly pattern),
   - the term calendar DATA.cal: holiday, centre closed, test day, event (no lectures for those batches/periods),
     online classes, and extra lectures, each for a date range, a centre (or all) and batches (or all),
   - one-day changes DATA.daily[lessonId]: {sub:'T2', ok:'pending'|'accepted'|'declined'} substitute,
     {cancel:'reason'} cancelled, {online:true} online. lessonId = 'YYYY-MM-DD|batchId|P4'.
   Home, attendance, the Today board and notices all read lessonsOn(date). */
const isoAdd=(iso,k)=>{const d=new Date(iso+'T12:00');d.setDate(d.getDate()+k);return isoOf(d);};
const wdOf=iso=>(new Date(iso+'T12:00').getDay()+6)%7;
const weekDate=d=>addDays(d-todayIdx());   /* weekday d (Mon=0) of this week */
const CAL_TYPES={holiday:{n:'Holiday',stop:true,who:'sa'},closed:{n:'Centre closed',stop:true},test:{n:'Test',stop:true},event:{n:'Event / seminar',stop:true},online:{n:'Online classes'},extra:{n:'Extra lecture'}};
const pIdx=n=>DATA.periods.findIndex(p=>p.n===n);
const calOn=iso=>(DATA.cal||[]).filter(c=>c.from<=iso&&iso<=(c.to||c.from));
const calHits=(c,bid,centre,p)=>(!c.centre||c.centre===centre)&&(!(c.batches||[]).length||c.batches.includes(bid))&&(!c.pFrom||(p>=pIdx(c.pFrom)&&p<=pIdx(c.pTo||c.pFrom)));
const calLabel=c=>`${CAL_TYPES[c.type]?CAL_TYPES[c.type].n:c.type}${c.title?': '+c.title:''}`;
function lessonsOn(iso){const out=[];if(!SOL||!SOL.ok||!iso)return out;const {M,st}=SOL,d=wdOf(iso),cal=calOn(iso),dl=DATA.daily||{};
  if(d<M.D)M.B.forEach((b,bi)=>{for(let p=0;p<M.P;p++){const s=d*M.P+p,J=lessonAt(M,st,bi,s);if(!J)continue;const r=roomOf(M,st,bi,s),pn=DATA.periods[p].n;
    const L={id:`${iso}|${b.id}|${pn}`,iso,bid:b.id,bname:b.name,bi,p,pn,s,sub:J.sub,jk:jKey(J),cg:J.cg||null,cgName:J.cg?M.CG[J.cg].name:'',t0:M.T[J.t].id,t:M.T[J.t].id,
      centre:b.centre,cent:M.C[b.c].name,room:r?r.name:'',a:M.pr[p].a,b:M.pr[p].b,st:'ok',why:'',tkey:`${b.id}|${M.key(s)}|${jKey(J)}`};
    const stop=cal.find(c=>CAL_TYPES[c.type]&&CAL_TYPES[c.type].stop&&calHits(c,b.id,b.centre,p)),onl=cal.find(c=>c.type==='online'&&calHits(c,b.id,b.centre,p)),o=dl[L.id];
    if(stop){L.st='off';L.why=calLabel(stop);L.cal=stop.id;}
    else{if(onl){L.st='online';L.why=calLabel(onl);}applyDaily(L,o);}
    out.push(L);}});
  cal.filter(c=>c.type==='extra').forEach(c=>{const b=DATA.batches.find(x=>x.id===(c.batches||[])[0]),p=pIdx(c.pFrom);if(!b||p<0)return;
    const pr=DATA.periods[p],ci=DATA.centres.find(x=>x.id===b.centre);
    const L={id:`${iso}|${b.id}|${pr.n}|x${c.id}`,iso,bid:b.id,bname:b.name,bi:-1,p,pn:pr.n,s:-1,sub:c.sub,jk:c.sub,cg:null,cgName:'',t0:c.t,t:c.t,centre:b.centre,cent:ci?ci.name:b.centre,room:c.room||'',
      a:mins(pr.s),b:mins(pr.e),st:'extra',why:calLabel(c),cal:c.id,tkey:null,extra:true};
    applyDaily(L,dl[L.id]);out.push(L);});
  return out.sort((x,y)=>x.p-y.p||x.bname.localeCompare(y.bname));}
/* a one-day change on top of the plan (an extra lecture stays marked as extra) */
function applyDaily(L,o){if(!o)return;
  if(o.cancel){L.st='cancel';L.why=o.cancel;}
  else if(o.online){L.st='online';L.why='Online today';}
  else if(o.sub){L.subReq=o.sub;L.subOk=o.ok||'pending';if(L.subOk!=='declined'){L.t=o.sub;if(L.st==='ok')L.st='sub';L.why=`Substitute for ${tName(L.t0)}`;}}}
const liveLesson=L=>L.st!=='off'&&L.st!=='cancel';
/* a combined lecture appears once per member batch: the same lecture for the teacher */
const lessonGroup=(L,all)=>L.cg?all.filter(x=>x.cg===L.cg&&x.p===L.p):[L];
function teacherLessonsOn(tid,iso){const seen=new Set();return lessonsOn(iso).filter(L=>L.t===tid||(L.t0===tid&&L.t!==tid)).filter(L=>{const g=L.cg?L.cg+'|'+L.p:L.id;if(seen.has(g))return false;seen.add(g);return true;});}
const batchLessonsOn=(bid,iso)=>lessonsOn(iso).filter(L=>L.bid===bid);
function lessonTag(L,forTeacher){
  if(L.st==='off')return`<span class="tag t-bad">no class</span> <span class="note">${esc(L.why)}</span>`;
  if(L.st==='cancel')return'<span class="tag t-bad">cancelled</span>';
  const parts=[];if(L.st==='online')parts.push('<span class="tag t-ok">online</span>');if(L.st==='extra')parts.push('<span class="tag t-warn">extra lecture</span>');
  if(L.subReq&&L.subOk!=='declined')parts.push(forTeacher&&L.t0===forTeacher?`<span class="tag t-warn">taken by ${esc(tName(L.t))}</span>`:`<span class="tag t-warn">substitute${L.subOk==='pending'?' (asked)':''}</span>`);
  return parts.join(' ');}

/* who can take a lecture instead: teaches the subject at that centre, free then, not unavailable, under the daily limit,
   and has time to travel from / to their other lectures that day */
function subCandidates(L,dayLs){const day=DATA.days[wdOf(L.iso)],key=`${day}-${L.pn}`,M=SOL.M;
  return DATA.teachers.filter(T=>{if(T.id===L.t0||!T.subjects.includes(L.sub)||!T.centres.includes(L.centre)||(T.off||[]).includes(key)||onLeave(T.id,L.iso,L.p))return false;
    const mine=dayLs.filter(x=>x.t===T.id&&liveLesson(x)&&!(x.cg&&x.cg===L.cg&&x.p===L.p));
    if(mine.some(x=>x.p===L.p))return false;
    if(R.maxDay&&new Set(mine.map(x=>x.cg?x.cg+x.p:x.id)).size>=(+T.maxDay||M.P))return false;
    return mine.every(x=>{if(x.centre===L.centre)return true;const tr=travelOf(DATA.centres.find(c=>c.id===x.centre),DATA.centres.find(c=>c.id===L.centre)),gap=x.p<L.p?L.a-x.b:x.a-L.b;return gap>=(tr.n||0)+(T.transport==='public'?+R.publicExtra||0:0);});});}
function setDaily(L,all,val){DATA.daily=DATA.daily||{};lessonGroup(L,all).forEach(x=>{if(val)DATA.daily[x.id]={...val,at:new Date().toISOString(),by:roleName()};else delete DATA.daily[x.id];});save();}
/* old one-day changes are dropped after 60 days to keep the data small */
function pruneDaily(){const cut=addDays(-60);Object.keys(DATA.daily||{}).forEach(k=>{if(k.slice(0,10)<cut)delete DATA.daily[k];});}
