/* ======================= settings and choices ======================= */
const MIN_OPTS=[0,10,15,20,30,40,45,60,75,90,100,120,150];
function renderSettings(){
  const sa=ROLE==='sa',ca=ROLE==='ca',tdis=canEditTravel()?'':'disabled',adis=sa?'':'disabled',C=DATA.centres;
  $('#setWho').innerHTML=(canEditTravel()?`<b>You can change these.</b> `:'')+(R.travelEdit==='both'?'Travel times are set by the Super Admin and Centre Admins (chosen in Choices below).':'Travel times link centres, so the Super Admin sets them once for the whole institute (this can be changed in Choices below).')+' A change applies at once, and any lecture that no longer fits is marked as a clash on the board.';
  $('#travelMode').innerHTML=`<b>Travel rule:</b> ${[['enforce','Enforce: never plan without enough travel time'],['warn','Warn only: plan it, mark it orange'],['off','Off']].map(([v,l])=>`<label><input type="radio" name="tm" value="${v}" ${(!R.travel&&v==='off')||(R.travel&&R.travelMode===v)?'checked':''} ${tdis}> ${l}</label>`).join(' ')}`;
  const sel=(k,f,v)=>`<select data-tv="${k}|${f}" ${tdis}>${[...new Set([...MIN_OPTS,v])].sort((a,b)=>a-b).map(o=>`<option value="${o}" ${o===v?'selected':''}>${o} min</option>`).join('')}</select>`;
  $('#travelMatrix').innerHTML=`<table class="list mx"><tr><th></th>${C.map(c=>`<th>${esc(c.name)}<br><span class="note">${esc(c.city)}</span></th>`).join('')}</tr>${C.map((a,i)=>`<tr><th>${esc(a.name)}</th>${C.map((b,j)=>{if(i===j)return'<td class="note">–</td>';const e=travelOf(a,b),k=pairKey(a.id,b.id);
    return j>i?`<td><div class="row" style="gap:4px;justify-content:center">normal ${sel(k,'n',e.n)}</div><div class="row" style="gap:4px;justify-content:center;margin-top:4px">peak ${sel(k,'p',e.p)}</div></td>`:`<td>${e.n} min<small>peak ${e.p} min</small></td>`;}).join('')}</tr>`).join('')}</table>`;
  $('#travelExtra').innerHTML=`<label class="row" style="gap:6px"><input type="checkbox" id="pkOn" ${R.peakOn?'checked':''} ${tdis}> Peak hours from <input type="time" id="pkS" value="${R.peakStart}" ${tdis}> to <input type="time" id="pkE" value="${R.peakEnd}" ${tdis}></label>
    <label class="row" style="gap:6px">Extra for public transport <select id="pubX" ${tdis}>${[0,10,15,20,30,45].map(o=>`<option value="${o}" ${o==R.publicExtra?'selected':''}>${o} min</option>`).join('')}</select></label>`;
  const ted=sa||ca?'':'disabled';
  $('#transportList').innerHTML=`<table class="list"><tr><th>Teacher</th><th>Centres</th><th>Travels by</th></tr>${DATA.teachers.map(t=>`<tr><td>${esc(t.name)}</td><td>${t.centres.join(', ')}</td><td>${t.centres.length<2?'<span class="note">one centre only</span>':`<select data-tr="${t.id}" ${ted}><option value="own" ${t.transport!=='public'?'selected':''}>Own vehicle</option><option value="public" ${t.transport==='public'?'selected':''}>Public transport (+${R.publicExtra} min)</option></select>`}</td></tr>`).join('')}</table>`;
  const subs=[...new Set(DATA.batches.flatMap(b=>b.needs.map(n=>n[0])))];
  const lum=h=>{const n=parseInt(h.slice(1),16);return(0.2126*(n>>16)+0.7152*(n>>8&255)+0.0722*(n&255))/255;};
  const dup=c=>subs.filter(s=>subColor(s).toLowerCase()===c.toLowerCase()).length>1;
  $('#colourList').innerHTML=`<table class="list"><tr><th>Subject</th><th>Colour</th><th>Looks like</th><th></th></tr>${subs.map(s=>{const c=subColor(s);return`<tr><td>${s}</td><td><input type="color" class="sw" data-col="${s}" value="${c}" ${adis}></td><td><span style="display:inline-block;background:${c};color:#fff;border-radius:6px;padding:4px 10px;font-weight:700">${s[0]} · ${s}</span></td><td>${dup(c)?'<span class="tag t-bad">same as another subject</span>':lum(c)>0.6?'<span class="tag t-warn">too light for white text</span>':''}</td></tr>`;}).join('')}</table>`;
  renderRoomsCard();renderCombosCard();renderChoices();
  document.querySelectorAll('input[name=tm]').forEach(i=>i.onchange=()=>{if(i.value==='off')R.travel=false;else{R.travel=true;R.travelMode=i.value;}settingsChanged('Travel rule set to '+i.value);});
  document.querySelectorAll('[data-tv]').forEach(s=>s.onchange=()=>{const [a,b,f]=s.dataset.tv.split('|'),k=a+'|'+b;DATA.travel[k]={...travelOf(DATA.centres.find(c=>c.id===a),DATA.centres.find(c=>c.id===b)),[f]:+s.value};settingsChanged('Travel time changed');});
  $('#pkOn').onchange=()=>{R.peakOn=$('#pkOn').checked;settingsChanged('Peak hours '+(R.peakOn?'on':'off'));};
  $('#pkS').onchange=()=>{R.peakStart=$('#pkS').value;settingsChanged('Peak hours changed');};$('#pkE').onchange=()=>{R.peakEnd=$('#pkE').value;settingsChanged('Peak hours changed');};
  $('#pubX').onchange=()=>{R.publicExtra=+$('#pubX').value;settingsChanged('Public transport extra changed');};
  document.querySelectorAll('[data-tr]').forEach(s=>s.onchange=()=>{const t=DATA.teachers.find(x=>x.id===s.dataset.tr);t.transport=s.value;settingsChanged(`${t.name} now travels by ${s.value==='public'?'public transport':'own vehicle'}`);});
  document.querySelectorAll('[data-col]').forEach(i=>i.onchange=()=>{DATA.colors[i.dataset.col]=i.value;save();renderSettings();renderRules();if(SOL&&SOL.ok)renderAll();});
}
function settingsChanged(what){save();renderSettings();renderRules();renderData();
  if(SOL&&SOL.ok){SOL.M=model();renderAll();const n=[...clashCells(SOL.M,SOL.st).values()].filter(l=>l.some(x=>x.sev==='bad')).length;
    $('#setMsg').innerHTML=`${esc(what)}. ${n?`<b style="color:var(--bad)">${n} lecture(s) now clash.</b> Open the Timetable tab to see the red marks, then correct the Excel file and upload it again.`:'The current timetable still fits every rule.'}`;$('#msg').textContent=$('#setMsg').textContent;}
  else $('#setMsg').textContent=what+'.';}
function renderRoomsCard(){
  const ed=ROLE==='sa'||ROLE==='ca'?'':'disabled';
  $('#roomsCard').innerHTML=`<h2>Classrooms and class strength</h2><p class="muted">Each class goes to a room big enough for it: the biggest class first, into the smallest free room that holds it. A combined class needs one room for all its batches together.</p>
    ${DATA.centres.map((c,ci)=>`<div style="margin-bottom:12px"><b>${esc(c.name)}</b>
      <div class="row" style="margin:6px 0">${c.roomList.map((r,ri)=>`<span class="pill" style="border:1px solid var(--line);border-radius:8px;padding:4px 6px"><input type="text" data-rn="${ci}|${ri}" value="${esc(r.name)}" style="min-width:70px;width:84px" ${ed}><input type="number" data-rc="${ci}|${ri}" value="${r.cap}" min="1" ${ed}> seats${ed?'':` <button class="btn ghost" data-rx="${ci}|${ri}" style="min-height:26px;padding:0 8px">×</button>`}</span>`).join('')}${ed?'':`<button class="btn ghost" data-ra="${ci}">+ room</button>`}</div>
      <div class="row">${DATA.batches.filter(b=>b.centre===c.id).map(b=>`<label class="pill">${esc(b.name)} <input type="number" data-bs="${b.id}" value="${b.strength}" min="1" ${ed}> students</label>`).join('')}</div></div>`).join('')}`;
  document.querySelectorAll('[data-rn]').forEach(i=>i.onchange=()=>{const [c,r]=i.dataset.rn.split('|').map(Number);DATA.centres[c].roomList[r].name=i.value.trim()||'Room';settingsChanged('Room renamed');});
  document.querySelectorAll('[data-rc]').forEach(i=>i.onchange=()=>{const [c,r]=i.dataset.rc.split('|').map(Number);DATA.centres[c].roomList[r].cap=Math.max(1,+i.value||1);settingsChanged(`${DATA.centres[c].roomList[r].name} at ${DATA.centres[c].name} now has ${DATA.centres[c].roomList[r].cap} seats`);});
  document.querySelectorAll('[data-rx]').forEach(b=>b.onclick=()=>{const [c,r]=b.dataset.rx.split('|').map(Number);const L=DATA.centres[c].roomList;if(L.length<2)return;L.splice(r,1);DATA.centres[c].rooms=L.length;settingsChanged('Room removed');});
  document.querySelectorAll('[data-ra]').forEach(b=>b.onclick=()=>{const c=DATA.centres[+b.dataset.ra];c.roomList.push({name:'Room '+(c.roomList.length+1),cap:40});c.rooms=c.roomList.length;settingsChanged('Room added at '+c.name);});
  document.querySelectorAll('[data-bs]').forEach(i=>i.onchange=()=>{const b=DATA.batches.find(x=>x.id===i.dataset.bs);b.strength=Math.max(1,+i.value||1);settingsChanged(`${b.name} now has ${b.strength} students`);});
}
let CGFORM={batches:[],sub:'',t:'',n:1};
function renderCombosCard(){
  const ed=ROLE==='sa'||ROLE==='ca',M=model();
  const list=(DATA.combos||[]).map(cg=>{const m=M.CG[cg.id],str=m?m.str:0,c=m?M.C[m.c]:null,fits=c&&c.caps[0]>=str;
    return`<tr><td><b>${esc(cg.name)}</b></td><td>${cg.batches.map(id=>esc((DATA.batches.find(b=>b.id===id)||{}).name||id)).join(' + ')}</td><td><span class="chip" style="background:${subColor(cg.sub)}"></span>${cg.sub}</td><td>${esc((DATA.teachers.find(t=>t.id===cg.t)||{}).name||cg.t)}</td><td>${cg.n} a week</td><td>${str} students ${fits?'':`<span class="tag t-bad">no room that big</span>`}</td><td>${ed?`<button class="btn ghost" data-cx="${cg.id}">Remove</button>`:''}</td></tr>`;}).join('');
  const centreOf=id=>(DATA.batches.find(b=>b.id===id)||{}).centre,cen=CGFORM.batches.length?centreOf(CGFORM.batches[0]):null;
  const subs=CGFORM.batches.length?[...new Set(DATA.batches.find(b=>b.id===CGFORM.batches[0]).needs.map(n=>n[0]))]:[];
  if(!subs.includes(CGFORM.sub))CGFORM.sub=subs[0]||'';
  const tch=DATA.teachers.filter(t=>t.subjects.includes(CGFORM.sub)&&(!cen||t.centres.includes(cen)));if(!tch.some(t=>t.id===CGFORM.t))CGFORM.t=(tch[0]||{}).id||'';
  $('#combosCard').innerHTML=`<h2>Combined classes</h2><p class="muted">Two or more batches of the same centre taught together: one teacher, one room big enough for all, at the same time in every batch's timetable. These lectures come on top of each batch's own weekly lectures.</p>
    ${list?`<div class="tw"><table class="list"><tr><th>Name</th><th>Batches</th><th>Subject</th><th>Teacher</th><th>Lectures</th><th>Size</th><th></th></tr>${list}</table></div>`:'<p class="note">No combined classes yet.</p>'}
    ${ed?`<div style="border-top:1px solid var(--line);padding-top:10px;margin-top:8px"><b>Add a combined class</b>
      <div class="row" style="margin:6px 0">${DATA.batches.map(b=>`<label class="pill"><input type="checkbox" data-cb="${b.id}" ${CGFORM.batches.includes(b.id)?'checked':''} ${cen&&b.centre!==cen?'disabled':''}> ${esc(b.name)}</label>`).join('')}</div>
      <div class="row"><label>Subject <select id="cgS">${subs.map(s=>`<option ${s===CGFORM.sub?'selected':''}>${s}</option>`).join('')}</select></label>
      <label>Teacher <select id="cgT">${tch.map(t=>`<option value="${t.id}" ${t.id===CGFORM.t?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label>
      <label>Lectures a week <input type="number" id="cgN" value="${CGFORM.n}" min="1" max="6"></label>
      <button class="btn" id="cgAdd">Add combined class</button><span class="note" id="cgMsg"></span></div></div>`:''}`;
  document.querySelectorAll('[data-cx]').forEach(b=>b.onclick=()=>{DATA.combos=DATA.combos.filter(c=>c.id!==b.dataset.cx);[...LOCKS].forEach(k=>{if(k.endsWith('+'+b.dataset.cx))LOCKS.delete(k);});SOL=null;save();renderAll();renderSettings();$('#setMsg').textContent='Combined class removed. Upload the timetable again.';});
  if(!ed)return;
  document.querySelectorAll('[data-cb]').forEach(i=>i.onchange=()=>{CGFORM.batches=[...document.querySelectorAll('[data-cb]')].filter(x=>x.checked).map(x=>x.dataset.cb);renderCombosCard();});
  $('#cgS').onchange=()=>{CGFORM.sub=$('#cgS').value;renderCombosCard();};$('#cgT').onchange=()=>{CGFORM.t=$('#cgT').value;};$('#cgN').onchange=()=>{CGFORM.n=+$('#cgN').value||1;};
  $('#cgAdd').onclick=()=>{CGFORM.t=$('#cgT').value;CGFORM.n=+$('#cgN').value||1;
    if(CGFORM.batches.length<2){$('#cgMsg').textContent='Pick at least two batches.';return;}
    if(!CGFORM.batches.every(id=>DATA.batches.find(b=>b.id===id).needs.some(n=>n[0]===CGFORM.sub))){$('#cgMsg').textContent='Every batch must study this subject.';return;}
    const id='C'+(Math.max(0,...(DATA.combos||[]).map(c=>+c.id.slice(1)))+1),names=CGFORM.batches.map(x=>DATA.batches.find(b=>b.id===x).name);
    DATA.combos=(DATA.combos||[]).concat([{id,name:names.join(' + ')+' · '+CGFORM.sub,batches:[...CGFORM.batches],sub:CGFORM.sub,t:CGFORM.t,n:CGFORM.n}]);
    CGFORM={batches:[],sub:'',t:'',n:1};SOL=null;save();renderAll();renderData();renderSettings();$('#setMsg').textContent='Combined class added. Put it in the Excel file and upload the timetable again.';};
}
function renderChoices(){
  const sa=ROLE==='sa',dis=sa?'':'disabled';
  $('#choicesCard').innerHTML=`<h2>Choices</h2><p class="muted">${sa?'Every option the institute may want differently is a choice here; pick what suits you.':'Only the Super Admin changes these.'}</p>
    <div class="stat"><span>Who sets travel times between centres</span><select id="chTE" ${dis}><option value="sa">Super Admin only</option><option value="both">Super Admin and Centre Admins</option></select></div>
    <div class="stat"><span>Match classrooms to class strength</span><select id="chRC" ${dis}><option value="1">Yes: a class needs a room with enough seats</option><option value="0">No: only count rooms</option></select></div>
    <div class="stat"><span>Parents can see their ward's homework tracker</span><select id="chPH" ${dis}><option value="1">Yes, read only</option><option value="0">No, only the student</option></select></div>
    <div class="stat"><span>Leave longer than this needs the Super Admin</span><select id="chLL" ${dis}>${[1,2,3,5,7].map(n=>`<option value="${n}">${n} day${n>1?'s':''}</option>`).join('')}</select></div>
    <h3 style="margin-top:12px">Who approves each kind of leave</h3>
    ${REASONS.map(r=>`<div class="stat"><span>${r.name}</span><select data-ap2="${r.id}" ${dis}><option value="auto">Applies at once, reviewed later</option><option value="ca">Centre Admin</option><option value="sa">Super Admin</option></select></div>`).join('')}`;
  $('#chTE').value=R.travelEdit||'sa';$('#chPH').value=R.parentHw===false?'0':'1';$('#chPH').onchange=()=>{R.parentHw=$('#chPH').value==='1';save();$('#setMsg').textContent=R.parentHw?'Parents can now see their ward\'s homework tracker (read only).':'The homework tracker is now visible only to the student.';};$('#chRC').value=R.roomCap?'1':'0';$('#chLL').value=String(R.longLeave||3);
  document.querySelectorAll('[data-ap2]').forEach(s=>{s.value=apprOf(s.dataset.ap2);s.onchange=()=>{R.appr={...(R.appr||{}),[s.dataset.ap2]:s.value};save();renderLeave();$('#setMsg').textContent=`${reasonOf(s.dataset.ap2).name} is now approved by: ${apprLabel(s.value)}.`;};});
  $('#chTE').onchange=()=>{R.travelEdit=$('#chTE').value;save();renderSettings();$('#setMsg').textContent=R.travelEdit==='both'?'Centre Admins can now set travel times too.':'Only the Super Admin sets travel times now.';};
  $('#chRC').onchange=()=>{R.roomCap=$('#chRC').value==='1';settingsChanged(R.roomCap?'Rooms are matched to class strength':'Rooms are only counted');};
  $('#chLL').onchange=()=>{R.longLeave=+$('#chLL').value;save();renderLeave();$('#setMsg').textContent=`Leave longer than ${R.longLeave} day(s) now needs the Super Admin.`;};
}

