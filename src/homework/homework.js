/* ======================= homework tracker: the student's own list and day plan ======================= */
const EST=[15,30,45,60,90,120,180];
const todayIdx=()=>(new Date().getDay()+6)%7; /* Mon=0 … Sat=5, Sun=6 */
const hm=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(Math.round(m%60)).padStart(2,'0');
const estL=e=>e<60?e+' min':(e/60)+' h';
function planOf(sid){DATA.plan=DATA.plan||{};if(!DATA.plan[sid])DATA.plan[sid]={items:[],prefs:{school:true,schoolFrom:'07:30',schoolTo:'13:30',dayStart:'06:00',dayEnd:'22:00',travel:20,brk:10},plans:{}};return DATA.plan[sid];}
function batchLectures(bid,d){if(!SOL||!SOL.ok)return[];const M=SOL.M,st=SOL.st,bi=M.B.findIndex(b=>b.id===bid);if(bi<0||d>=M.D)return[];const out=[];
  for(let p=0;p<M.P;p++){const J=lessonAt(M,st,bi,d*M.P+p);if(J)out.push({sub:J.sub,a:M.pr[p].a,b:M.pr[p].b});}return out;}
function nextLectureDay(bid,sub,from){const D=DATA.days.length;for(let k=1;k<=D;k++){const d=(from+k)%D;if(batchLectures(bid,d).some(l=>l.sub===sub))return d;}return Math.min(from+1,D-1)%D;}
function dueBy(it,bid){const l=batchLectures(bid,it.due).find(x=>x.sub===it.sub);return l?l.a:null;}
function busyOf(sid,d){const P=planOf(sid).prefs,S=DATA.students.find(x=>x.id===sid),busy=[];
  if(P.school&&d<6)busy.push([mins(P.schoolFrom),mins(P.schoolTo),'School']);
  batchLectures(S.batch,d).forEach(l=>busy.push([l.a-(+P.travel||0),l.b+(+P.travel||0),`${l.sub} ${hm(l.a)}–${hm(l.b)}`,true]));
  busy.sort((x,y)=>x[0]-y[0]);const out=[];
  for(const b of busy){const last=out.at(-1);if(last&&b[0]<last[1]){last[1]=Math.max(last[1],b[1]);last[2]+=' · '+b[2];last[3]=last[3]||b[3];}else out.push([...b]);}
  return out.map(([a,b,l,cls])=>[a,b,cls?`Classes: ${l} (incl. travel)`:l]);}
function freeBlocks(sid,d,fromMin){const P=planOf(sid).prefs,end=mins(P.dayEnd),free=[];let cur=Math.max(mins(P.dayStart),fromMin||0);
  for(const [a,b] of busyOf(sid,d)){if(a>cur)free.push([cur,Math.min(a,end)]);cur=Math.max(cur,b);if(cur>=end)break;}
  if(cur<end)free.push([cur,end]);return free.filter(([a,b])=>b-a>=20);}
/* most urgent first: overdue, then by due day, important first; split across free blocks; stop before the class it is due for */
function autoPlan(sid,d){
  const PL=planOf(sid),S=DATA.students.find(x=>x.id===sid),P=PL.prefs,today=todayIdx(),n=new Date();
  const blocks=freeBlocks(sid,d,d===today?n.getHours()*60+n.getMinutes()+5:0).map(x=>[...x]),plan=[],left=[];
  const todo=PL.items.filter(it=>it.status!=='done'&&(it.due>=d||(d===today&&it.due<today))).sort((a,b)=>a.due-b.due||(b.prio==='high')-(a.prio==='high'));
  for(const it of todo){let need=+it.est||30;const limit=it.due===d?(dueBy(it,S.batch)??mins(P.dayEnd)):Infinity;
    for(const bl of blocks){if(need<=0)break;const a=bl[0],b=Math.min(bl[1],limit-(it.due===d?(+P.travel||0):0));if(b-a<15)continue;const take=Math.min(need,b-a);plan.push({id:it.id,a,b:a+take});bl[0]=a+take+(+P.brk||0);need-=take;}
    if(need>0)left.push(`${it.sub} · ${it.title} (${estL(need)} short)`);}
  PL.plans[d]=plan.sort((x,y)=>x.a-y.a);PL.lastLeft={d,list:left};save();return{plan,left};
}
let HWDAY=null,HWFORM=null,HWPREF=false;
function renderHW(){
  const sid=myStudent(),par=myParent(),wsel=$('#hwWard');let learner=sid;
  if(par){const wards=DATA.parents.find(p=>p.id===par).wards.filter(w=>(DATA.students.find(x=>x.id===w)||{}).status!=='left'),cur=wsel.value;
    wsel.hidden=false;wsel.innerHTML=wards.map(w=>`<option value="${w}">${esc(DATA.students.find(x=>x.id===w).name)}</option>`).join('');if(wards.includes(cur))wsel.value=cur;learner=wsel.value;}
  else wsel.hidden=true;
  if(!learner){$('#hwTitle').textContent='Homework tracker';$('#hwHelp').textContent='The homework tracker is each student\'s own planner; sign in as a student to use it.';$('#hwKpi').innerHTML='';$('#hwListCard').innerHTML='';$('#hwPlanCard').innerHTML='';return;}
  const S=DATA.students.find(x=>x.id===learner),PL=planOf(learner),ro=!sid,today=todayIdx(),first=S.name.split(' ')[0];
  const bsubs=[...new Set(((DATA.batches.find(b=>b.id===S.batch)||{}).needs||[]).map(n=>n[0]))].concat(['School','Other']);
  if(HWDAY==null)HWDAY=today>5?0:today;
  $('#hwTitle').textContent=sid?'My homework tracker':`${S.name}'s homework tracker`;
  $('#hwHelp').textContent=sid?'Your own list: write down each homework, how long it will take and when it is due. "Plan my day" fits it into your free time around school and classes. Only you can change it.':`You can see ${first}'s own list and day plan. Only ${first} can change it.`;
  const stt=it=>it.status==='done'?['done','t-ok']:today<6&&it.due<today?['overdue','t-bad']:it.due===today?['due today','t-warn']:['to do',''];
  const open=PL.items.filter(i=>i.status!=='done');
  $('#hwKpi').innerHTML=`<div><b>${open.length}</b><span>to do</span></div><div><b style="color:var(--warn)">${open.filter(i=>i.due===today).length}</b><span>due today</span></div><div><b style="color:var(--bad)">${today<6?open.filter(i=>i.due<today).length:0}</b><span>overdue</span></div><div><b>${PL.items.filter(i=>i.status==='done').length}</b><span>done this week</span></div><div><b>${hm(open.reduce((a,i)=>a+(+i.est||0),0))}</b><span>work left (h:min)</span></div>`;
  /* list and add form */
  const f=HWFORM;let h=`<div class="row" style="justify-content:space-between"><h2 style="margin:0">Homework</h2>${ro?'':'<button class="btn" id="hwAddBtn">+ Add homework</button>'}</div>`;
  if(f&&!ro){const nd=nextLectureDay(S.batch,f.sub,today),hasClass=batchLectures(S.batch,nd).some(l=>l.sub===f.sub);
    h+=`<div style="border:1px solid var(--line);border-radius:10px;padding:10px;margin:8px 0">
      <div class="row" style="margin-bottom:6px"><label>Subject <select id="hfS">${bsubs.map(s=>`<option ${s===f.sub?'selected':''}>${s}</option>`).join('')}</select></label>
        <label>Due <select id="hfD">${DATA.days.map((x,i)=>`<option value="${i}" ${i===f.due?'selected':''}>${x}${i===today?' (today)':''}</option>`).join('')}</select></label>
        <label>Time needed <select id="hfE">${EST.map(e=>`<option value="${e}" ${e===f.est?'selected':''}>${estL(e)}</option>`).join('')}</select></label>
        <label><input type="checkbox" id="hfP" ${f.prio==='high'?'checked':''}> Important</label></div>
      <div class="row" style="margin-bottom:6px"><input type="text" id="hfT" value="${esc(f.title)}" placeholder="What to do, e.g. DPP 4 questions 1–15" style="flex:1"></div>
      <div class="note">${hasClass?`Next ${esc(f.sub)} class: ${DATA.days[nd]}. Due is set to that day; change it if needed.`:'Pick the day it is due.'}</div>
      <div class="row" style="margin-top:6px"><button class="btn" id="hfSave">${f.id?'Save':'Add'}</button><button class="btn ghost" id="hfCancel">Cancel</button><span class="note" id="hfMsg"></span></div></div>`;}
  const items=[...PL.items].sort((a,b)=>(a.status==='done')-(b.status==='done')||a.due-b.due||(b.prio==='high')-(a.prio==='high'));
  h+=items.length?`<table class="list" style="margin-top:8px"><tr><th></th><th>Homework</th><th>Due</th><th>Time</th><th>Status</th>${ro?'':'<th></th>'}</tr>${items.map(it=>{const [s,c]=stt(it),db=dueBy(it,S.batch);
    return`<tr style="${it.status==='done'?'opacity:.6':''}"><td>${ro?(it.status==='done'?'✓':''):`<input type="checkbox" data-hd="${it.id}" ${it.status==='done'?'checked':''} title="Mark done">`}</td>
      <td><span class="chip" style="background:${subColor(it.sub)}"></span><b>${esc(it.sub)}</b> · ${esc(it.title)}${it.prio==='high'?' <span class="tag t-warn">important</span>':''}</td>
      <td>${DATA.days[it.due]}${db!=null?`<br><span class="note">before the ${hm(db)} class</span>`:''}</td><td>${estL(+it.est)}</td><td><span class="tag ${c}">${s}</span></td>
      ${ro?'':`<td style="white-space:nowrap"><button class="btn ghost" data-he="${it.id}">Edit</button> <button class="btn ghost" data-hx="${it.id}" title="Delete">×</button></td>`}</tr>`;}).join('')}</table>`:'<p class="muted" style="margin-top:8px">No homework written down yet.</p>';
  $('#hwListCard').innerHTML=h;
  /* day plan */
  const d=HWDAY,plan=PL.plans[d]||[],byId=Object.fromEntries(PL.items.map(i=>[i.id,i]));
  const rows=[...busyOf(learner,d).map(([a,b,l])=>({a,b,l,busy:true})),...plan.filter(p=>byId[p.id]).map(p=>({a:p.a,b:p.b,it:byId[p.id]}))].sort((x,y)=>x.a-y.a);
  const P=PL.prefs,studyMin=plan.reduce((a,p)=>a+p.b-p.a,0);
  $('#hwPlanCard').innerHTML=`<div class="row" style="justify-content:space-between"><h2 style="margin:0">Plan my day</h2><select id="hpD">${DATA.days.map((x,i)=>`<option value="${i}" ${i===d?'selected':''}>${x}${i===today?' (today)':''}</option>`).join('')}</select></div>
    <p class="note">Classes come from the timetable, with ${P.travel} min to reach the centre${P.school?`; school ${P.schoolFrom}–${P.schoolTo}`:''}; the day runs ${P.dayStart}–${P.dayEnd}. Study blocks fill the free time, most urgent first, with ${P.brk}-min breaks, and finish before the class a homework is due for.</p>
    ${ro?'':`<div class="row" style="margin-bottom:8px"><button class="btn" id="hpGo">Plan my day</button><button class="btn ghost" id="hpPrefs">My routine</button>${plan.length?'<button class="btn ghost" id="hpClear">Clear plan</button>':''}</div>`}
    ${HWPREF&&!ro?`<div style="border:1px solid var(--line);border-radius:10px;padding:10px;margin-bottom:10px"><div class="row" style="margin-bottom:6px"><label><input type="checkbox" id="prS" ${P.school?'checked':''}> School</label><input type="time" id="prSF" value="${P.schoolFrom}"> to <input type="time" id="prST" value="${P.schoolTo}"></div>
      <div class="row" style="margin-bottom:6px">Day from <input type="time" id="prDS" value="${P.dayStart}"> to <input type="time" id="prDE" value="${P.dayEnd}"></div>
      <div class="row" style="margin-bottom:6px"><label>Travel to the centre <select id="prTr">${[0,10,15,20,30,45,60].map(o=>`<option ${o==P.travel?'selected':''}>${o}</option>`).join('')}</select> min</label><label>Break <select id="prBr">${[0,5,10,15].map(o=>`<option ${o==P.brk?'selected':''}>${o}</option>`).join('')}</select> min</label></div>
      <button class="btn" id="prSave">Save routine</button></div>`:''}
    ${rows.length?`<table class="list">${rows.map(r=>`<tr><td style="white-space:nowrap" class="note">${hm(r.a)}–${hm(r.b)}</td><td>${r.busy?`<span class="note">${esc(r.l)}</span>`:`<span class="chip" style="background:${subColor(r.it.sub)}"></span><b>${esc(r.it.sub)}</b> · ${esc(r.it.title)}${r.it.status==='done'?' <span class="tag t-ok">done</span>':''}`}</td></tr>`).join('')}</table>`:'<p class="muted">Nothing planned for this day yet.</p>'}
    ${plan.length?`<p class="note">${hm(studyMin)} of study planned.</p>`:''}
    ${PL.lastLeft&&PL.lastLeft.d===d&&PL.lastLeft.list.length?`<p class="note" style="color:var(--bad)">Did not fit: ${PL.lastLeft.list.map(esc).join('; ')}. Start earlier in My routine, or plan it on another day.</p>`:''}`;
  $('#hpD').onchange=()=>{HWDAY=+$('#hpD').value;renderHW();};
  if(ro)return;
  $('#hwAddBtn').onclick=()=>{const sub=bsubs[0];HWFORM={id:'',sub,due:nextLectureDay(S.batch,sub,today),est:30,prio:'normal',title:''};renderHW();};
  if(f){const keep=()=>{f.title=$('#hfT').value;f.due=+$('#hfD').value;f.est=+$('#hfE').value;f.prio=$('#hfP').checked?'high':'normal';};
    $('#hfS').onchange=()=>{keep();f.sub=$('#hfS').value;f.due=nextLectureDay(S.batch,f.sub,today);renderHW();};
    $('#hfCancel').onclick=()=>{HWFORM=null;renderHW();};
    $('#hfSave').onclick=()=>{keep();if(f.title.trim().length<2){$('#hfMsg').textContent='Write what to do.';return;}
      if(f.id)Object.assign(PL.items.find(i=>i.id===f.id),{sub:f.sub,due:f.due,est:f.est,prio:f.prio,title:f.title.trim()});
      else PL.items.push({id:'I'+(Math.max(0,...PL.items.map(i=>+i.id.slice(1)||0))+1),sub:f.sub,due:f.due,est:f.est,prio:f.prio,title:f.title.trim(),status:'todo',created:nowStr()});
      HWFORM=null;save();renderHW();};}
  document.querySelectorAll('[data-hd]').forEach(c=>c.onchange=()=>{const it=PL.items.find(i=>i.id===c.dataset.hd);it.status=c.checked?'done':'todo';it.doneAt=c.checked?nowStr():null;save();renderHW();});
  document.querySelectorAll('[data-he]').forEach(b=>b.onclick=()=>{HWFORM={...PL.items.find(i=>i.id===b.dataset.he)};renderHW();});
  document.querySelectorAll('[data-hx]').forEach(b=>b.onclick=()=>{PL.items=PL.items.filter(i=>i.id!==b.dataset.hx);Object.keys(PL.plans).forEach(k=>PL.plans[k]=PL.plans[k].filter(p=>p.id!==b.dataset.hx));save();renderHW();});
  $('#hpGo').onclick=()=>{autoPlan(learner,HWDAY);renderHW();};
  $('#hpPrefs').onclick=()=>{HWPREF=!HWPREF;renderHW();};
  if($('#hpClear'))$('#hpClear').onclick=()=>{PL.plans[HWDAY]=[];PL.lastLeft=null;save();renderHW();};
  if(HWPREF)$('#prSave').onclick=()=>{Object.assign(P,{school:$('#prS').checked,schoolFrom:$('#prSF').value,schoolTo:$('#prST').value,dayStart:$('#prDS').value,dayEnd:$('#prDE').value,travel:+$('#prTr').value,brk:+$('#prBr').value});HWPREF=false;save();renderHW();};
}
$('#hwWard').onchange=renderHW;

