/* ======================= requests: backup class / leave early (from the IIT Ashram demo) =======================
   A student (or a parent, for any ward) asks for a backup class in a subject, or to leave early on a day.
   The Centre Admin approves (with a reply, e.g. "Saturday 4 pm with KD Sir") or says no with a reason; the requester
   can cancel while it waits. A parent's early-leave request is the parent's permission. DATA.reqs[] (server: requests). */
let RQFORM=null;
const stuName=sid=>(DATA.students.find(s=>s.id===sid)||{}).name||sid;
const stuCentre=sid=>(DATA.batches.find(b=>b.id===(DATA.students.find(s=>s.id===sid)||{}).batch)||{}).centre||'';
const reqInScope=r=>!adminCentre()||stuCentre(r.sid)===adminCentre();
const reqTitle=r=>r.kind==='backup'?`Backup class · ${r.sub}`:`Leave early · ${fmtD(r.date)}`;
const reqWhen=r=>r.kind==='backup'?`${r.what||''}${r.date?' · from '+fmtD(r.date):''}`:`${fmtD(r.date)} at ${r.time||'–'}${r.note?' · '+r.note:''}`;
const RQ_TAG={pending:['t-warn','Waiting'],approved:['t-ok','Approved'],rejected:['t-bad','Not approved'],cancelled:['t-na','Cancelled']};
const rqTag=s=>`<span class="tag ${(RQ_TAG[s]||['',''])[0]}">${esc(tr((RQ_TAG[s]||['',s])[1]))}</span>`;
function reqCount(){setCount('req',roleKind()==='admin'?(DATA.reqs||[]).filter(r=>r.status==='pending'&&reqInScope(r)).length:0);}

function renderReq(){const el=$('#reqView'),k=roleKind();if(k==='admin')return adminReq(el);if(k!=='student'&&k!=='parent'){el.innerHTML='';return;}
  const sid=curWard(),S=DATA.students.find(x=>x.id===sid);if(!S){el.innerHTML='<div class="card"><p class="muted">No ward linked.</p></div>';return;}
  const B=DATA.batches.find(b=>b.id===S.batch)||{needs:[]},subs=[...new Set((B.needs||[]).map(n=>n[0]))],mine=(DATA.reqs||[]).filter(r=>r.sid===sid).sort((a,b)=>b.at.localeCompare(a.at));
  const f=RQFORM;
  el.innerHTML=`${wardSelHtml()?`<div>${wardSelHtml()}</div>`:''}
  <div class="card"><h2 style="margin:0 0 4px">${tr('Requests')}${k==='parent'?': '+esc(S.name):''}</h2><p class="muted">Missed a class or need help with a chapter? Ask for a backup class. Need to go home early one day? Ask here instead of a note.</p>
    ${f?`<div class="cols" style="margin-top:8px"><div>
      ${f.kind==='backup'?`<label class="note">Subject<br><select id="rqSub">${subs.map(s=>`<option ${f.sub===s?'selected':''}>${esc(s)}</option>`).join('')}</select></label>
        <p><label class="note">What do you need? (chapter or the lecture missed)<br><input type="text" id="rqWhat" value="${esc(f.what||'')}" style="width:100%" maxlength="120"></label></p>
        <p><label class="note">Free from (optional)<br><input type="date" id="rqDate" value="${esc(f.date||'')}" min="${addDays(0)}"></label></p>`
      :`<p><label class="note">Day<br><input type="date" id="rqDate" value="${esc(f.date||addDays(0))}" min="${addDays(0)}"></label> <label class="note">Leave at<br><input type="time" id="rqTime" value="${esc(f.time||'')}"></label></p>
        <p><label class="note">Reason<br><input type="text" id="rqNote" value="${esc(f.note||'')}" style="width:100%" maxlength="120"></label></p>
        ${k==='parent'?'<p class="note">Sent by you, so this counts as the parent\'s permission.</p>':'<p class="note">The centre may call your parent before saying yes.</p>'}`}
      <div class="row"><button class="btn" id="rqSend">${tr('Send request')}</button><button class="btn ghost" id="rqX">Cancel</button><span class="note" id="rqMsg"></span></div></div></div>`
    :`<div class="row" style="margin-top:8px"><button class="btn" data-rqn="backup">${ic('book')}${tr('Ask for a backup class')}</button><button class="btn ghost" data-rqn="early">${ic('clock')}${tr('Ask to leave early')}</button></div>`}</div>
  <div class="card"><h2>${tr('Your requests')}</h2>${mine.length?`<div class="queue">${mine.map(r=>`<div class="qi"><span class="ic">${ic(r.kind==='backup'?'book':'clock')}</span><div><div class="ttl">${esc(reqTitle(r))} ${rqTag(r.status)}</div><div class="muted">${esc(reqWhen(r))} · asked ${esc(fmtAt(r.at))} by ${esc(r.by||'')}</div>${r.reply?`<div class="note">Centre: ${esc(r.reply)}</div>`:''}</div>
      <div class="acts">${r.status==='pending'?`<button class="btn ghost sm" data-rqc="${r.id}">Cancel</button>`:''}</div></div>`).join('')}</div>`:'<p class="muted">No requests yet.</p>'}</div>`;
  bindWard(renderReq);
  document.querySelectorAll('[data-rqn]').forEach(b=>b.onclick=()=>{RQFORM={kind:b.dataset.rqn,sub:subs[0]||''};renderReq();});
  if($('#rqX'))$('#rqX').onclick=()=>{RQFORM=null;renderReq();};
  if($('#rqSend'))$('#rqSend').onclick=()=>{const g=id=>$(id)?$(id).value.trim():'',r={kind:f.kind,sub:g('#rqSub'),what:g('#rqWhat'),date:g('#rqDate'),time:g('#rqTime'),note:g('#rqNote')};
    if(r.kind==='backup'&&r.what.length<3){$('#rqMsg').textContent='Write the chapter or the lecture you missed.';return;}
    if(r.kind==='early'&&(!r.date||!r.time)){$('#rqMsg').textContent='Pick the day and the time.';return;}
    if(r.kind==='early'&&r.note.length<3){$('#rqMsg').textContent='Write the reason.';return;}
    const id='RQ'+Date.now().toString(36);DATA.reqs.push({id,sid,...r,status:'pending',by:roleName(),byRole:k,at:new Date().toISOString()});RQFORM=null;save();renderReq();
    toast('Request sent to the centre.',()=>{DATA.reqs=DATA.reqs.filter(x=>x.id!==id);save();renderReq();});};
  document.querySelectorAll('[data-rqc]').forEach(b=>b.onclick=()=>{const r=DATA.reqs.find(x=>x.id===b.dataset.rqc);if(!r||r.status!=='pending')return;r.status='cancelled';save();renderReq();
    toast('Request cancelled.',()=>{r.status='pending';save();renderReq();});});}

function adminReq(el){const all=(DATA.reqs||[]).filter(reqInScope).sort((a,b)=>(a.status==='pending'?0:1)-(b.status==='pending'?0:1)||b.at.localeCompare(a.at)),pend=all.filter(r=>r.status==='pending');
  el.innerHTML=`<div class="pghead"><div><h1>Requests</h1><div class="muted">${pend.length} waiting · backup classes and leaving early, from students and parents</div></div></div>
  <div class="card">${all.length?`<div class="queue">${all.slice(0,80).map(r=>{const S=DATA.students.find(s=>s.id===r.sid)||{};return`<div class="qi"><span class="ic ${r.status==='pending'?'warn':''}">${ic(r.kind==='backup'?'book':'clock')}</span>
      <div><div class="ttl">${esc(reqTitle(r))} ${rqTag(r.status)}</div><div class="muted">${esc(S.name||r.sid)} · ${esc(bName(S.batch))} · ${esc(reqWhen(r))}</div><div class="note">Asked by ${esc(r.by||'')} (${r.byRole==='parent'?'parent':'student'}) · ${esc(fmtAt(r.at))}${r.dBy?` · ${r.status} by ${esc(r.dBy)}`:''}</div>${r.reply?`<div class="note">Reply: ${esc(r.reply)}</div>`:''}
        ${r.status==='pending'?`<div class="row" style="margin-top:6px"><input type="text" data-rqr="${r.id}" placeholder="${r.kind==='backup'?'Reply, e.g. Saturday 4 pm with KD Sir':'Reply (optional)'}" style="flex:1;min-width:200px"></div>`:''}</div>
      <div class="acts">${r.status==='pending'?`<button class="btn sm" data-rqa="${r.id}">Approve</button><button class="btn ghost sm" data-rqj="${r.id}">Say no</button>`:''}${r.status==='approved'&&r.kind==='backup'?`<button class="btn ghost sm" data-go="cal">Add extra lecture</button>`:''}</div></div>`;}).join('')}</div>`:'<p class="muted">No requests yet.</p>'}</div>`;
  const decide=(id,st)=>{const r=DATA.reqs.find(x=>x.id===id),inp=document.querySelector(`[data-rqr="${id}"]`),rep=inp?inp.value.trim():'';
    if(st==='rejected'&&rep.length<3){toast('Write a reason before saying no.');inp&&inp.focus();return;}if(st==='approved'&&r.kind==='backup'&&rep.length<3){toast('Write when and with whom the backup class is.');inp&&inp.focus();return;}
    const old={...r};Object.assign(r,{status:st,reply:rep,dBy:roleName(),dAt:new Date().toISOString()});save();renderReq();reqCount();attnCount();
    toast(`${st==='approved'?'Approved':'Not approved'}: ${stuName(r.sid)} is told in the app.`,()=>{Object.keys(r).forEach(x=>delete r[x]);Object.assign(r,old);save();renderReq();reqCount();attnCount();});};
  document.querySelectorAll('[data-rqa]').forEach(b=>b.onclick=()=>decide(b.dataset.rqa,'approved'));
  document.querySelectorAll('[data-rqj]').forEach(b=>b.onclick=()=>decide(b.dataset.rqj,'rejected'));
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>showTab(b.dataset.go));}
