/* ======================= leave ======================= */
/* Leave is for DATES (dFrom–dTo, periods from–to). On approval the admin chooses:
   - "substitutes" (default for short leave): each affected lecture on those dates is offered to a free teacher who teaches
     the subject at that centre, or cancelled when nobody is free; the admin adjusts on the Today board;
   - "re-plan the week" (long leave): the teacher's weekly slots are blocked and the timetable is re-planned and published.
   Older leave saved as weekdays (no dates) keeps working as before. */
const REASONS=[
  {id:'planned',name:'Planned leave',notice:'3 days before',appr:'ca'},
  {id:'sick',name:'Sick leave',notice:'same day, before 07:00 / 12:00',appr:'auto'},
  {id:'emergency',name:'Emergency',notice:'any time',appr:'auto'},
  {id:'half',name:'Half day / early leave',notice:'2 hours before',appr:'ca'},
  {id:'school',name:'School or college duty',notice:'1 week',appr:'ca'},
  {id:'exam',name:'Exam or invigilation duty',notice:'2 weeks',appr:'sa'},
  {id:'training',name:'Training or workshop',notice:'2 weeks',appr:'sa'},
  {id:'paper',name:'Paper setting or checking',notice:'1 week',appr:'ca'},
  {id:'other',name:'Other (note required)',notice:'3 days before',appr:'ca'}];
const reasonOf=id=>REASONS.find(r=>r.id===id)||REASONS[0];
const apprOf=id=>(R.appr&&R.appr[id])||reasonOf(id).appr;
/* the teaching dates of a leave (at most 60) */
function leaveDates(lv){if(!lv.dFrom)return[];const out=[];for(let d=lv.dFrom,i=0;d<=(lv.dTo||lv.dFrom)&&i<60;d=isoAdd(d,1),i++)if(wdOf(d)<DATA.days.length)out.push(d);return out;}
const leaveLen=lv=>lv.dFrom?leaveDates(lv).length:lv.days.length;
const needsSA=lv=>apprOf(lv.reason)==='sa'||leaveLen(lv)>(+R.longLeave||3);
const canApprove=lv=>ROLE==='sa'||(ROLE==='ca'&&!needsSA(lv));
const apprLabel=a=>a==='auto'?'Applies at once, Centre Admin reviews':a==='sa'?'Super Admin':'Centre Admin';
const nowStr=()=>new Date().toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
const leaveWhen=lv=>lv.dFrom?`${fmtD(lv.dFrom)}${lv.dTo&&lv.dTo!==lv.dFrom?' – '+fmtD(lv.dTo):''}`:lv.days.join(', ');
const pRange=lv=>{const a=pIdx(lv.from),b=pIdx(lv.to);return[Math.min(a,b),Math.max(a,b)];};
/* is this teacher on approved, dated leave at that date and period? (substitutes skip them) */
function onLeave(tid,iso,p){return(DATA.leaves||[]).some(l=>l.t===tid&&l.status==='approved'&&l.dFrom&&l.dFrom<=iso&&iso<=(l.dTo||l.dFrom)&&(([a,b])=>p>=a&&p<=b)(pRange(l)));}
function slotsOfLeave(lv,M){const [a,b]=pRange(lv),out=[];
  lv.days.forEach(d=>{const di=DATA.days.indexOf(d);if(di<0)return;for(let p=a;p<=b;p++)out.push(di*M.P+p);});return out;}
/* the lectures a leave touches */
function leaveLessons(lv){const [a,b]=pRange(lv),seen=new Set(),out=[];
  leaveDates(lv).forEach(iso=>lessonsOn(iso).forEach(L=>{if(L.t0!==lv.t||L.p<a||L.p>b||!liveLesson(L)&&!(L.st==='cancel'))return;const g=L.cg?iso+L.cg+L.p:L.id;if(seen.has(g))return;seen.add(g);out.push(L);}));return out;}
function affectedOf(lv){if(!SOL||!SOL.ok)return null;
  if(lv.dFrom)return leaveLessons(lv).filter(liveLesson).map(L=>`${fmtD(L.iso)} ${L.pn} ${L.cg?L.cgName:L.bname}`);
  const {M,st}=SOL,ti=DATA.teachers.findIndex(t=>t.id===lv.t);
  return slotsOfLeave(lv,M).filter(s=>st.tBusy[ti*M.S+s]>=0).map(s=>{const b=st.tBusy[ti*M.S+s],J=M.B[b].J[st.grid[b*M.S+s]];return`${M.key(s)} ${J.cg?M.CG[J.cg].name:M.B[b].name}`;});}
let LFORM=null;
const newLeave=()=>({t:'T1',reason:'planned',dFrom:addDays(1),dTo:addDays(1),from:DATA.periods[0].n,to:DATA.periods.at(-1).n,note:''});
function renderLeave(){
  const me=myT();LFORM=LFORM&&LFORM.dFrom?LFORM:newLeave();if(me)LFORM.t=me;
  const per=DATA.periods.map(p=>`<option value="${p.n}">${p.n} ${p.s}</option>`).join(''),aff=affectedOf(LFORM),ap=apprOf(LFORM.reason);
  $('#leaveForm').innerHTML=(canEdit()?`<p class="note">As an admin you can record leave for any teacher; teachers use the same form from their own login.</p>`:'')+`
    <div class="row" style="margin-bottom:8px">${me?`<b>${esc(roleName())}</b>`:`<label>Teacher <select id="lfT">${DATA.teachers.map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('')}</select></label>`}
      <label>Reason <select id="lfR">${REASONS.map(r=>`<option value="${r.id}">${r.name}</option>`).join('')}</select></label></div>
    <div class="row" style="margin-bottom:8px"><label>From <input type="date" id="lfD1" value="${LFORM.dFrom}"></label><label>to <input type="date" id="lfD2" value="${LFORM.dTo}"></label>
      <label>Periods <select id="lfF">${per}</select></label><label>to <select id="lfTo">${per}</select></label><button class="btn ghost" id="lfAll" type="button">Whole day</button></div>
    <div class="row" style="margin-bottom:8px"><input type="text" id="lfN" placeholder="Note (required for Other)" style="flex:1"></div>
    <p class="note">${aff==null?'Upload a timetable to see which lectures this affects.':aff.length?`<b>${aff.length} lecture(s) affected:</b> ${aff.slice(0,12).map(esc).join(', ')}${aff.length>12?' …':''}`:'No lectures in these dates and periods.'}</p>
    <p class="note">${ap==='auto'?'This reason applies at once; the Centre Admin arranges cover afterwards.':needsSA(LFORM)?'Needs Super Admin approval.':'Goes to the Centre Admin for approval.'} Students and parents only see the changed lectures, never the reason.</p>
    <button class="btn" id="lfSend">Send request</button> <span class="note" id="lfMsg"></span>`;
  if(!me)$('#lfT').value=LFORM.t;$('#lfR').value=LFORM.reason;$('#lfF').value=LFORM.from;$('#lfTo').value=LFORM.to;$('#lfN').value=LFORM.note;
  const upd=()=>{if(!me)LFORM.t=$('#lfT').value;LFORM.reason=$('#lfR').value;LFORM.from=$('#lfF').value;LFORM.to=$('#lfTo').value;LFORM.note=$('#lfN').value;
    LFORM.dFrom=$('#lfD1').value||addDays(0);LFORM.dTo=$('#lfD2').value||LFORM.dFrom;if(LFORM.dTo<LFORM.dFrom)LFORM.dTo=LFORM.dFrom;};
  ['#lfR','#lfF','#lfTo','#lfD1','#lfD2'].concat(me?[]:['#lfT']).forEach(s=>$(s).onchange=()=>{upd();renderLeave();});
  $('#lfN').oninput=()=>{LFORM.note=$('#lfN').value;};
  $('#lfAll').onclick=()=>{LFORM.from=DATA.periods[0].n;LFORM.to=DATA.periods.at(-1).n;renderLeave();};
  $('#lfSend').onclick=()=>{upd();const ds=leaveDates(LFORM);if(!ds.length){$('#lfMsg').textContent='Those dates have no teaching day.';return;}
    if(LFORM.dFrom<addDays(-1)){$('#lfMsg').textContent='The start date is in the past.';return;}
    if(LFORM.reason==='other'&&LFORM.note.trim().length<3){$('#lfMsg').textContent='Write a note for "Other".';return;}
    const lv={...LFORM,days:[...new Set(ds.map(d=>DATA.days[wdOf(d)]))],id:'L'+Date.now().toString(36).toUpperCase(),status:'pending',created:nowStr(),atIso:new Date().toISOString(),from0:roleName()};
    DATA.leaves.unshift(lv);LFORM={...LFORM,note:''};
    if(apprOf(lv.reason)==='auto')approveLeave(lv.id,true);else{save();renderLeave();$('#msg').textContent=`Leave sent for approval.`;}};
  $('#leaveReasons').innerHTML=`<table class="list"><tr><th>Reason</th><th>Notice</th><th>Approved by</th></tr>${REASONS.map(r=>`<tr><td>${r.name}</td><td>${r.notice}</td><td>${apprLabel(apprOf(r.id))}</td></tr>`).join('')}<tr><td colspan="3" class="note">Leave longer than ${+R.longLeave||3} teaching days needs the Super Admin. The Super Admin can change who approves each reason in Settings → Choices. Students and parents see only the changed lectures, never the reason.</td></tr></table>`;
  const list=DATA.leaves.filter(lv=>!me||lv.t===me),tag={pending:'t-warn',approved:'t-ok',rejected:'t-bad'};
  $('#leaveListTitle').textContent=me?'My leave requests':`Leave requests (${list.filter(l=>l.status==='pending'||(l.status==='approved'&&l.applied===false)).length} to act on)`;
  const choose=(lv,a1,a2)=>`<button class="btn" ${a1}="${lv.id}" title="Each lecture is offered to a free teacher of the subject at that centre; cancelled when nobody is free">${lv.dFrom?'Approve + substitutes':'Approve'}</button>${lv.dFrom?` <button class="btn ghost" ${a2}="${lv.id}" title="Block the teacher's weekly slots and re-plan the timetable (for long leave)">Approve + re-plan week</button>`:''}`;
  $('#leaveList').innerHTML=list.length?`<table class="list"><tr><th>Teacher</th><th>Reason</th><th>When</th><th>Lectures affected</th><th>Status</th><th>Action</th></tr>${list.map(lv=>{
    const T=DATA.teachers.find(t=>t.id===lv.t),af=lv.status==='pending'||(lv.status==='approved'&&lv.applied===false)?affectedOf(lv):null;let act='';
    if(lv.status==='pending'){if(canApprove(lv))act=`${choose(lv,'data-ap','data-apw')} <input type="text" data-rw="${lv.id}" placeholder="Reason to reject" style="min-width:140px"> <button class="btn ghost" data-rj="${lv.id}">Reject</button>`;
      else if(canEdit())act='<span class="note">Needs Super Admin</span>';
      if(me===lv.t)act+=` <button class="btn ghost" data-cn="${lv.id}">Cancel</button>`;}
    else if(lv.status==='approved'&&lv.applied===false&&canEdit())act=choose(lv,'data-ra','data-raw');
    else if(lv.status==='approved'&&canApprove(lv))act=`<button class="btn ghost" data-rv="${lv.id}">Revoke</button>`;
    return`<tr><td>${esc(T?T.name:lv.t)}</td><td>${esc(reasonOf(lv.reason).name)}${lv.note?`<br><span class="note">${esc(lv.note)}</span>`:''}</td><td>${esc(leaveWhen(lv))}<br><span class="note">${lv.from}–${lv.to} · sent ${esc(lv.created)}</span></td>
      <td>${af?(af.length?af.length+': '+af.slice(0,6).map(esc).join(', ')+(af.length>6?' …':''):'none'):`<span class="note">${esc(lv.result||'')}</span>`}</td>
      <td><span class="tag ${tag[lv.status]||''}">${lv.status}${lv.auto?' (auto)':''}</span>${lv.decided?`<br><span class="note">${esc(lv.decided)}</span>`:''}${lv.rejectWhy?`<br><span class="note">Why: ${esc(lv.rejectWhy)}</span>`:''}</td><td>${act}</td></tr>`;}).join('')}</table>`:'<p class="muted">No leave requests yet.</p>';
  document.querySelectorAll('[data-ap]').forEach(b=>b.onclick=()=>approveLeave(b.dataset.ap,false,'cover'));
  document.querySelectorAll('[data-apw]').forEach(b=>b.onclick=()=>approveLeave(b.dataset.apw,false,'week'));
  document.querySelectorAll('[data-rj]').forEach(b=>b.onclick=()=>{const inp=document.querySelector(`[data-rw="${b.dataset.rj}"]`),w=inp.value.trim();if(w.length<3){inp.placeholder='Write why first';inp.focus();return;}rejectLeave(b.dataset.rj,w);});
  document.querySelectorAll('[data-cn]').forEach(b=>b.onclick=()=>{const lv=DATA.leaves.find(x=>x.id===b.dataset.cn);lv.status='cancelled';lv.decided='Cancelled by the teacher · '+nowStr();save();renderLeave();});
  document.querySelectorAll('[data-rv]').forEach(b=>b.onclick=()=>revokeLeave(b.dataset.rv));
  document.querySelectorAll('[data-ra]').forEach(b=>b.onclick=()=>{const lv=DATA.leaves.find(x=>x.id===b.dataset.ra);if(lv)applyLeave(lv,'cover');});
  document.querySelectorAll('[data-raw]').forEach(b=>b.onclick=()=>{const lv=DATA.leaves.find(x=>x.id===b.dataset.raw);if(lv)applyLeave(lv,'week');});
}
function approveLeave(id,auto,mode){
  const lv=DATA.leaves.find(x=>x.id===id);if(!lv||(!auto&&!canApprove(lv)))return;
  lv.status='approved';lv.auto=!!auto;lv.dAt=new Date().toISOString();lv.decided=(auto?'Applied at once, for review':'Approved by '+roleName())+' · '+nowStr();
  /* a teacher's own sick / emergency leave: recorded at once; an admin arranges cover (only admins change lectures) */
  if(!canEdit()){lv.applied=false;lv.result='Recorded. The Centre Admin arranges cover for your lectures.';save();renderLeave();$('#msg').textContent='Leave recorded; the Centre Admin has been told.';return;}
  applyLeave(lv,mode||(lv.dFrom?'cover':'week'));}
function applyLeave(lv,mode){if(mode==='cover'&&lv.dFrom)return coverLeave(lv);
  const ti=DATA.teachers.findIndex(t=>t.id===lv.t),T=DATA.teachers[ti],M=model(),slots=slotsOfLeave(lv,M),rn=reasonOf(lv.reason).name;
  T.offWhy=T.offWhy||{};const off=new Set(T.off||[]);slots.forEach(s=>{const k=M.key(s);if(!off.has(k)){off.add(k);T.offWhy[k]=`${rn} · leave ${lv.id}`;}});T.off=[...off];
  lv.applied=true;lv.mode='week';
  let r={msg:'no timetable yet; the slots are blocked for the next one.'};
  if(SOL&&SOL.ok)r=replan(ti,slots);
  const pub=r.ok?' '+publishTT(`Leave approved: ${T.name}`,true):' For a short leave, revoke this and approve with substitutes instead.';
  lv.result='Timetable: '+r.msg;save();renderData();renderAll(`Leave (${T.name}, ${rn}) approved: ${r.msg}${pub}`);if(r.before)flashChanged(r.before);if(CURTAB==='leave')renderLeave();}
/* substitutes for every affected lecture on the leave dates; cancel when nobody is free */
function coverLeave(lv){let subs=0,canc=0;const ls=leaveLessons(lv),mine=ls.filter(L=>canRunCentre(L.centre)),others=ls.filter(L=>!canRunCentre(L.centre)&&!(DATA.daily||{})[L.id]);
  mine.forEach(L=>{if((DATA.daily||{})[L.id])return;const all=lessonsOn(L.iso),c=subCandidates(L,all);
    if(c.length){setDaily(L,all,{sub:c[0].id,ok:'pending',lv:lv.id});subs++;}else{setDaily(L,all,{cancel:'Teacher on leave',lv:lv.id});canc++;}});
  /* lectures at another centre are left for that centre's admin (or the Super Admin): the leave stays "to act on" for them */
  lv.applied=!others.length;lv.mode='cover';
  lv.result=`${subs} lecture(s) offered to substitutes, ${canc} cancelled (nobody free). Change any of them on the Today board.`+
    (others.length?` ${others.length} lecture(s) at ${[...new Set(others.map(L=>L.cent))].join(', ')} are left for that centre's admin.`:'');
  save();renderLeave();renderAll(`Leave (${tName(lv.t)}) approved: ${lv.result}`);noticeCount();}
function rejectLeave(id,why){const lv=DATA.leaves.find(x=>x.id===id);if(!lv||!canApprove(lv))return;lv.status='rejected';lv.dAt=new Date().toISOString();lv.rejectWhy=why;lv.decided='Rejected by '+roleName()+' · '+nowStr();lv.result='Timetable unchanged.';save();renderLeave();$('#msg').textContent='Leave rejected; nothing changes.';}
function revokeLeave(id){const lv=DATA.leaves.find(x=>x.id===id);if(!lv)return;const T=DATA.teachers.find(t=>t.id===lv.t);
  if(lv.mode==='cover'){Object.keys(DATA.daily||{}).forEach(k=>{if(DATA.daily[k].lv===lv.id)delete DATA.daily[k];});lv.status='revoked';lv.decided='Revoked by '+roleName()+' · '+nowStr();lv.result='Substitutes and cancellations taken back.';save();renderLeave();renderAll(`Leave revoked: ${T.name}'s lectures are back to the plan.`);return;}
  const keys=Object.keys(T.offWhy||{}).filter(k=>T.offWhy[k].endsWith('leave '+lv.id));T.off=(T.off||[]).filter(k=>!keys.includes(k));keys.forEach(k=>delete T.offWhy[k]);
  lv.status='revoked';lv.decided='Revoked by '+roleName()+' · '+nowStr();lv.result='Slots free again; generate to use them.';save();renderData();if(SOL&&SOL.ok)SOL.M=model();renderAll(`Leave revoked: ${T.name} is available again in those slots.`);}
