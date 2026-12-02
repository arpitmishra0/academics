/* ---- students ---- */
function nextRoll(bid){const b=DATA.batches.find(x=>x.id===bid),pre=(b?b.centre:'ST')+'26-';let n=1;DATA.students.forEach(s=>{if((s.roll||'').startsWith(pre))n=Math.max(n,+(s.roll.slice(pre.length))+1);});return pre+String(n).padStart(4,'0');}
function linkParent(sid,name,mobile,rel){if(!mobile)return;let p=DATA.parents.find(x=>x.mobile===mobile);
  if(!p){p={id:'G'+(Math.max(0,...DATA.parents.map(x=>+x.id.slice(1)||0))+1),name:name||'Parent',mobile,rel,wards:[]};DATA.parents.push(p);}
  else if(name&&(!p.name||p.name==='Parent'))p.name=name;
  if(!p.wards.includes(sid))p.wards.push(sid);}
function unlinkParents(sid){DATA.parents.forEach(p=>p.wards=p.wards.filter(w=>w!==sid));DATA.parents=DATA.parents.filter(p=>p.wards.length);}
function renderStudents(){
  const ed=canEdit(),cur=$('#stBatch').value||'all',q=($('#stSearch').value||'').trim().toLowerCase();
  $('#stBatch').innerHTML=`<option value="all">All batches (${activeStudents().length})</option>`+DATA.batches.map(b=>`<option value="${b.id}">${esc(b.name)} (${enrolled(b.id)})</option>`).join('')+`<option value="left">Left the institute</option>`;
  $('#stBatch').value=[...$('#stBatch').options].some(o=>o.value===cur)?cur:'all';const fb=$('#stBatch').value;
  let L=DATA.students.filter(s=>fb==='left'?s.status==='left':s.status!=='left'&&(fb==='all'||s.batch===fb));
  /* 5,000 students: parents looked up once, and at most SHOW_MAX rows drawn (pick a batch or search for the rest) */
  const pIdx=memo('parIdx',()=>{const m=new Map();(DATA.parents||[]).forEach(p=>(p.wards||[]).forEach(w=>(m.get(w)||m.set(w,[]).get(w)).push(p)));return m;}),par=s=>pIdx.get(s.id)||[];
  if(q)L=L.filter(s=>[s.name,s.roll,s.phone,...par(s).map(p=>p.mobile+' '+p.name)].join(' ').toLowerCase().includes(q));
  const SHOW_MAX=100,total=L.length;L=L.slice(0,SHOW_MAX);
  const moveOpts=ed?DATA.batches.map(b=>`<option value="${b.id}">${esc(b.name)}</option>`).join(''):'';
  $('#studentList').innerHTML=(total>SHOW_MAX?`<p class="note">Showing ${SHOW_MAX} of ${total}. Pick a batch above or search by name, roll number or parent's mobile.</p>`:'')+(L.length?`<table class="list"><tr><th>Roll</th><th>Student</th><th>Batch</th><th>Born · school</th><th>Parents (login by mobile)</th><th>${ed?'Actions':''}</th></tr>${L.map(s=>`<tr>
    <td class="note" style="white-space:nowrap">${esc(s.roll||'')}</td><td><b>${esc(s.name)}</b>${s.phone?`<br><span class="note">${esc(s.phone)}</span>`:''}${s.status==='left'?'<br><span class="tag t-bad">left</span>':''}</td>
    <td>${esc(bName(s.batch))}${(s.history||[]).length?`<br><span class="note">moved from ${s.history.map(h=>esc(bName(h.from))).join(', ')}</span>`:''}</td>
    <td>${esc(s.dob||'–')}<br><span class="note">${esc(s.school||'')}</span></td>
    <td>${par(s).map(p=>`${esc(p.name)} <span class="note">${esc(p.rel||'')} · ${esc(p.mobile||'')}${p.wards.length>1?' · '+p.wards.length+' wards':''}</span>`).join('<br>')||'<span class="note">none linked</span>'}</td>
    <td>${ed?(s.status==='left'?`<button class="btn ghost" data-sr="${s.id}">Re-admit</button>`:`<button class="btn ghost" data-se="${s.id}">Edit</button> <select data-sm="${s.id}"><option value="">Move to…</option>${moveOpts}</select> <button class="btn ghost" data-sl="${s.id}">Mark left</button>`):''}</td></tr>`).join('')}</table>`:'<p class="muted">No students here yet.</p>');
  document.querySelectorAll('[data-se]').forEach(b=>b.onclick=()=>openStudent(b.dataset.se));
  document.querySelectorAll('[data-sm]').forEach(sel=>sel.onchange=()=>{if(!sel.value)return;const s=DATA.students.find(x=>x.id===sel.dataset.sm),from=s.batch;if(sel.value===from){sel.value='';return;}
    (s.history=s.history||[]).push({from,to:sel.value,on:nowStr()});s.batch=sel.value;save();renderPeople();renderRoles();$('#peopleMsg').textContent=`${s.name} moved from ${bName(from)} to ${bName(sel.value)}. Old homework stays in the record; new homework comes from the new batch.`;});
  document.querySelectorAll('[data-sl]').forEach(b=>b.onclick=()=>{const s=DATA.students.find(x=>x.id===b.dataset.sl);s.status='left';s.leftOn=nowStr();save();renderPeople();renderRoles();$('#peopleMsg').textContent=`${s.name} marked as left; kept in the record, hidden from batch lists.`;});
  document.querySelectorAll('[data-sr]').forEach(b=>b.onclick=()=>{const s=DATA.students.find(x=>x.id===b.dataset.sr);s.status='active';save();renderPeople();renderRoles();$('#peopleMsg').textContent=`${s.name} re-admitted to ${bName(s.batch)}.`;});
  renderStudentForm();
}
function openStudent(id){const s=id?DATA.students.find(x=>x.id===id):null,ps=s?DATA.parents.filter(p=>p.wards.includes(s.id)):[];
  const fb=$('#stBatch').value;const bid=s?s.batch:(DATA.batches.some(b=>b.id===fb)?fb:DATA.batches[0].id);
  SFORM={_mode:'one',id:s?s.id:'',name:s?s.name:'',roll:s?s.roll:nextRoll(bid),batch:bid,dob:s?s.dob||'':'',gender:s?s.gender||'':'',school:s?s.school||'':'',phone:s?s.phone||'':'',
    p1:{name:(ps[0]||{}).name||'',mobile:(ps[0]||{}).mobile||'',rel:(ps[0]||{}).rel||'Mother'},p2:{name:(ps[1]||{}).name||'',mobile:(ps[1]||{}).mobile||'',rel:(ps[1]||{}).rel||'Father'}};
  renderStudentForm();}
function renderStudentForm(){
  const f=SFORM,box=$('#studentForm');if(!f||!canEdit()){box.innerHTML='';return;}
  if(f._mode==='bulk'){box.innerHTML=`<div style="border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:12px"><h3>Paste a list of students</h3>
      <div class="row" style="margin-bottom:8px"><label>Into batch <select id="sbB">${DATA.batches.map(b=>`<option value="${b.id}" ${b.id===f.batch?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label></div>
      <p class="note">One student per line: <b>Student name, Parent name, Parent mobile</b>, then optionally date of birth (YYYY-MM-DD) and school. Copy the columns straight from Excel; tabs work too.</p>
      <textarea id="sbT" style="min-height:120px" placeholder="Aditi Rao, Sunita Rao, 9812345601, 2010-05-14, Navrachana School">${esc(f.text||'')}</textarea>
      <div class="row" style="margin-top:8px"><button class="btn" id="sbAdd">Add students</button><button class="btn ghost" id="sbCancel">Close</button></div><div class="note" id="sbMsg" style="margin-top:6px">${f.msg||''}</div></div>`;
    $('#sbCancel').onclick=()=>{SFORM=null;renderStudentForm();};
    $('#sbAdd').onclick=()=>{f.batch=$('#sbB').value;f.text=$('#sbT').value;const lines=f.text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean),bad=[];let added=0;
      lines.forEach((l,i)=>{const c=l.split(/\t|,/).map(x=>x.trim());const [name,pn,pm,dob,school]=c;const mob=(pm||'').replace(/\D/g,'').slice(-10);
        if(!name||name.length<2){bad.push(`line ${i+1}: no student name`);return;}
        if(!okMobile(mob)){bad.push(`line ${i+1} (${name}): parent mobile "${pm||''}" is not a 10-digit Indian number`);return;}
        if(dob&&!/^\d{4}-\d{2}-\d{2}$/.test(dob)){bad.push(`line ${i+1} (${name}): date of birth must be YYYY-MM-DD`);return;}
        const id='S'+(Math.max(0,...DATA.students.map(x=>+x.id.slice(1)||0))+1);
        DATA.students.push({id,name,roll:nextRoll(f.batch),batch:f.batch,dob:dob||'',school:school||'',status:'active',joined:nowStr()});linkParent(id,pn,mob,'Parent');added++;});
      f.text=bad.length?lines.filter((l,i)=>bad.some(b=>b.startsWith(`line ${i+1}`))).join('\n'):'';
      f.msg=`<b>${added} student(s) added to ${esc(bName(f.batch))}.</b>${bad.length?`<br><span style="color:var(--bad)">${bad.length} line(s) not added (left in the box to fix):</span><br>${bad.map(esc).join('<br>')}`:''}`;
      save();renderRoles();renderPeople();};
    return;}
  box.innerHTML=`<div style="border:1px solid var(--line);border-radius:10px;padding:12px;margin-bottom:12px"><h3>${f.id?'Edit student':'Add a student'}</h3>
    <div class="row" style="margin-bottom:8px"><label>Name <input type="text" id="sfN" value="${esc(f.name)}"></label><label>Roll no. <input type="text" id="sfR" value="${esc(f.roll)}" style="min-width:120px;width:130px"></label>
      <label>Batch <select id="sfB">${DATA.batches.map(b=>`<option value="${b.id}" ${b.id===f.batch?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label></div>
    <div class="row" style="margin-bottom:8px"><label>Date of birth <input type="date" id="sfD" value="${esc(f.dob)}"></label><label>Gender <select id="sfG">${['','Female','Male','Other'].map(g=>`<option ${g===f.gender?'selected':''}>${g}</option>`).join('')}</select></label>
      <label>School <input type="text" id="sfS" value="${esc(f.school)}"></label><label>Student mobile <input type="text" id="sfP" value="${esc(f.phone)}" placeholder="optional"></label></div>
    ${['p1','p2'].map((k,i)=>`<div class="row" style="margin-bottom:8px"><b style="min-width:80px">${i?'Parent 2':'Parent 1'}</b><label>Name <input type="text" data-pn="${k}" value="${esc(f[k].name)}" placeholder="${i?'optional':''}"></label>
      <label>Relation <select data-pr="${k}">${RELS.map(r=>`<option ${r===f[k].rel?'selected':''}>${r}</option>`).join('')}</select></label><label>Mobile <input type="text" data-pm="${k}" value="${esc(f[k].mobile)}" placeholder="10 digits${i?', optional':''}"></label></div>`).join('')}
    <p class="note">Each parent signs in with this mobile number. A parent with two or more children at the institute uses the same number and sees every ward.</p>
    <div class="row"><button class="btn" id="sfSave">${f.id?'Save student':'Add student'}</button><button class="btn ghost" id="sfCancel">Cancel</button><span class="note" id="sfMsg"></span></div></div>`;
  $('#sfB').onchange=()=>{if(!f.id){f.batch=$('#sfB').value;f.roll=nextRoll(f.batch);$('#sfR').value=f.roll;}};
  $('#sfCancel').onclick=()=>{SFORM=null;renderStudentForm();};
  $('#sfSave').onclick=()=>{const err=m=>{$('#sfMsg').innerHTML=`<b style="color:var(--bad)">${esc(m)}</b>`;};
    f.name=$('#sfN').value.trim();f.roll=$('#sfR').value.trim();f.batch=$('#sfB').value;f.dob=$('#sfD').value;f.gender=$('#sfG').value;f.school=$('#sfS').value.trim();f.phone=$('#sfP').value.trim();
    ['p1','p2'].forEach(k=>{f[k].name=document.querySelector(`[data-pn="${k}"]`).value.trim();f[k].rel=document.querySelector(`[data-pr="${k}"]`).value;f[k].mobile=document.querySelector(`[data-pm="${k}"]`).value.replace(/\D/g,'').slice(-10);});
    if(f.name.length<2)return err('Write the student\'s name.');
    if(!f.roll)return err('Give a roll number.');if(DATA.students.some(s=>s.roll===f.roll&&s.id!==f.id))return err('This roll number is already used.');
    if(f.phone&&!okMobile(f.phone.replace(/\D/g,'').slice(-10)))return err('Student mobile must be a 10-digit Indian number.');
    if(!f.p1.name||!okMobile(f.p1.mobile))return err('Parent 1 needs a name and a 10-digit mobile number.');
    if((f.p2.name||f.p2.mobile)&&!okMobile(f.p2.mobile))return err('Parent 2 mobile must be a 10-digit number (or leave both fields empty).');
    if(f.p2.mobile&&f.p2.mobile===f.p1.mobile)return err('The two parents need different mobile numbers.');
    let s;const rec={name:f.name,roll:f.roll,dob:f.dob,gender:f.gender,school:f.school,phone:f.phone};
    if(f.id){s=DATA.students.find(x=>x.id===f.id);if(s.batch!==f.batch)(s.history=s.history||[]).push({from:s.batch,to:f.batch,on:nowStr()});Object.assign(s,rec,{batch:f.batch});unlinkParents(s.id);}
    else{s={id:'S'+(Math.max(0,...DATA.students.map(x=>+x.id.slice(1)||0))+1),...rec,batch:f.batch,status:'active',joined:nowStr()};DATA.students.push(s);}
    linkParent(s.id,f.p1.name,f.p1.mobile,f.p1.rel);if(f.p2.mobile)linkParent(s.id,f.p2.name,f.p2.mobile,f.p2.rel);
    const p1=DATA.parents.find(p=>p.mobile===f.p1.mobile),others=p1.wards.filter(w=>w!==s.id).length;
    SFORM=null;save();renderRoles();renderPeople();$('#peopleMsg').textContent=`${s.name} ${f.id?'saved':'added to '+bName(s.batch)}.${others?` ${p1.name} now sees ${others+1} wards with one login.`:''}`;};
}
$('#bNew').onclick=()=>openBatch(null);
$('#stNew').onclick=()=>openStudent(null);
$('#stBulk').onclick=()=>{const fb=$('#stBatch').value;SFORM={_mode:'bulk',batch:DATA.batches.some(b=>b.id===fb)?fb:DATA.batches[0].id,text:'',msg:''};renderStudentForm();};
$('#stBatch').onchange=renderStudents;$('#stSearch').oninput=renderStudents;

