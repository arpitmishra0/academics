/* ======================= batches and students ======================= */
const CLASSES=['6','7','8','9','10','11','12','Dropper'],COURSES=['JEE','NEET','Foundation','Board','Olympiad'],RELS=['Mother','Father','Guardian'];
const cName=id=>(DATA.centres.find(c=>c.id===id)||{}).name||id,tName=id=>(DATA.teachers.find(t=>t.id===id)||{}).name||'–',bName=id=>(DATA.batches.find(b=>b.id===id)||{}).name||id;
const activeStudents=()=>DATA.students.filter(s=>s.status!=='left');
/* which days a batch meets (b.days). Arpit 2026-12-03: classes are on ALTERNATE days only, Mon-Wed-Fri or Tue-Thu-Sat;
   Sunday is a holiday or a test day. 'all' only means "not chosen yet" (older data): it still works, but is flagged. */
const DAY_SETS={MWF:{n:'Mon · Wed · Fri',d:['Mon','Wed','Fri']},TTS:{n:'Tue · Thu · Sat',d:['Tue','Thu','Sat']},all:{n:'Days not chosen',d:null}};
const DAY_CHOICES=['MWF','TTS'];
const daySetOf=b=>DAY_SETS[b&&b.days]?b.days:'all';
const batchDayOk=(b,day)=>{const d=DAY_SETS[daySetOf(b)].d;return!d||d.includes(day);};
/* read "MWF", "TTS", "Mon Wed Fri", "Tue/Thu/Sat" from a sheet; anything else (blank too) = null */
const parseDaySet=v=>{const t=String(v||'').toUpperCase().replace(/[^A-Z]/g,'');
  if(t==='MWF'||t==='MONWEDFRI')return'MWF';if(t==='TTS'||t==='TTHS'||t==='TUETHUSAT'||t==='TTHSAT')return'TTS';return null;};
/* a new batch takes the pattern its centre has fewer of, so the rooms are shared out */
const nextDaySet=c=>{const bs=DATA.batches.filter(b=>b.centre===c);return bs.filter(b=>daySetOf(b)==='MWF').length>bs.filter(b=>daySetOf(b)==='TTS').length?'TTS':'MWF';};
const enrolled=bid=>activeStudents().filter(s=>s.batch===bid).length;
const allSubjects=()=>[...new Set([...Object.keys(DATA.colors||{}),...DATA.teachers.flatMap(t=>t.subjects)])];
const okMobile=m=>/^[6-9]\d{9}$/.test(m);
let BFORM=null,SFORM=null,BDEL=null;
function peopleChanged(msg){SOL=null;LOCKS.clear();save();renderRoles();renderData();renderPeople();renderAll();$('#peopleMsg').textContent=msg;$('#msg').textContent=msg;}

let PEOPLE_VIEW='students';
function peopleView(){document.querySelectorAll('#pvSeg [data-pv]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.pv===PEOPLE_VIEW));
  document.querySelectorAll('#tab-people [data-pvc]').forEach(c=>{if(c.id==='loginsCard'&&!canEdit())return;c.style.display=c.dataset.pvc===PEOPLE_VIEW?'':'none';});
  if($('#batchForm'))$('#batchForm').style.display=PEOPLE_VIEW==='batches'?'':'none';}
document.querySelectorAll('#pvSeg [data-pv]').forEach(b=>b.onclick=()=>{PEOPLE_VIEW=b.dataset.pv;peopleView();if(PEOPLE_VIEW==='logins')renderLogins();});
function renderPeople(){
  const ed=canEdit();peopleView();
  $('#bNew').hidden=!ed;$('#stNew').hidden=!ed;$('#stBulk').hidden=!ed;
  $('#batchList').innerHTML=`<table class="list"><tr><th>Batch</th><th>Class · course</th><th>Centre</th><th>Days · time window</th><th>Students</th><th>Weekly lectures</th><th></th></tr>${DATA.batches.map(b=>{const n=enrolled(b.id),tot=b.needs.reduce((a,x)=>a+(+x[1]||0),0);
    return`<tr><td><b>${esc(b.name)}</b><br><span class="note">${esc(b.id)}</span></td><td>${esc(b.cls||'–')} · ${esc(b.course||'–')}</td><td>${esc(cName(b.centre))}</td><td>${daySetOf(b)==='all'?'<span class="tag t-warn">Days not chosen</span>':esc(DAY_SETS[daySetOf(b)].n)}<br><span class="note">${b.periods.join(' ')}</span></td>
      <td>${n} enrolled<br><span class="note">room for ${b.strength}${n>b.strength?' – <b style="color:var(--bad)">more students than planned</b>':''}</span></td>
      <td>${b.needs.map(x=>`<span class="chip" style="background:${subColor(x[0])}"></span>${esc(x[0])} ${x[1]} · ${esc(tName(x[2]))}`).join('<br>')}<br><span class="note">${tot} a week</span></td>
      <td>${ed?`<button class="btn ghost" data-be="${b.id}">Edit</button> <button class="btn ghost" data-bd="${b.id}">${BDEL===b.id?'Click again to delete':'Delete'}</button>`:''}</td></tr>`;}).join('')}</table>`;
  document.querySelectorAll('[data-be]').forEach(x=>x.onclick=()=>openBatch(x.dataset.be));
  document.querySelectorAll('[data-bd]').forEach(x=>x.onclick=()=>deleteBatch(x.dataset.bd));
  $('#teacherBatches').innerHTML=`<table class="list"><tr><th>Teacher</th><th>Subjects · centres</th><th>Assigned batches</th><th>Lectures a week</th></tr>${DATA.teachers.map(t=>{
    const own=DATA.batches.flatMap(b=>b.needs.filter(x=>x[2]===t.id).map(x=>({b:b.name,sub:x[0],n:+x[1],c:b.centre}))),cmb=(DATA.combos||[]).filter(c=>c.t===t.id).map(c=>({b:c.name,sub:c.sub,n:+c.n,c:(DATA.batches.find(b=>b.id===c.batches[0])||{}).centre,comb:true}));
    const all=own.concat(cmb),tot=all.reduce((a,x)=>a+x.n,0);
    return`<tr><td><b>${esc(t.name)}</b></td><td>${t.subjects.join(', ')}<br><span class="note">${t.centres.map(cName).join(', ')}</span></td><td>${all.length?all.map(x=>`<span class="chip" style="background:${subColor(x.sub)}"></span>${esc(x.b)}${x.comb?'':' · '+esc(x.sub)} <span class="note">${x.n} a week · ${esc(cName(x.c))}${x.comb?' · combined':''}</span>`).join('<br>'):'<span class="note">no batch assigned</span>'}</td><td>${tot}${tot>t.maxDay*DATA.days.length?' <span class="tag t-bad">over the weekly limit</span>':''}</td></tr>`;}).join('')}</table>`;
  renderBatchForm();renderStudents();
}
function openBatch(id){const b=id?DATA.batches.find(x=>x.id===id):null;
  BFORM=b?{...structuredClone(b),_edit:true}:{id:'',name:'',cls:'11',course:'JEE',centre:DATA.centres[0].id,days:nextDaySet(DATA.centres[0].id),periods:['P4','P5','P6'],strength:40,needs:[['Physics',3,'']],_edit:false};
  renderBatchForm();$('#batchForm').scrollIntoView({behavior:'smooth',block:'start'});}
function renderBatchForm(){
  const f=BFORM,box=$('#batchForm');if(!f||!canEdit()){box.hidden=true;return;}box.hidden=false;
  const tOpts=sub=>DATA.teachers.filter(t=>t.subjects.includes(sub)&&t.centres.includes(f.centre));
  f.needs.forEach(x=>{const ts=tOpts(x[0]);if(!ts.some(t=>t.id===x[2]))x[2]=(ts[0]||{}).id||'';});
  const nDays=DATA.days.filter(d=>batchDayOk(f,d)).length,slots=f.periods.length*nDays,tot=f.needs.reduce((a,x)=>a+(+x[1]||0),0);
  box.innerHTML=`<h2>${f._edit?'Edit batch: '+esc(f.name):'New batch'}</h2>
    <div class="row" style="margin-bottom:8px"><label>Name <input type="text" id="bfN" value="${esc(f.name)}" placeholder="e.g. XI JEE C"></label>
      <label>Class <select id="bfC">${CLASSES.map(c=>`<option ${c===f.cls?'selected':''}>${c}</option>`).join('')}</select></label>
      <label>Course <select id="bfCo">${COURSES.map(c=>`<option ${c===f.course?'selected':''}>${c}</option>`).join('')}</select></label>
      <label>Centre <select id="bfCe">${DATA.centres.map(c=>`<option value="${c.id}" ${c.id===f.centre?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Room for <input type="number" id="bfS" value="${f.strength}" min="1"> students</label></div>
    <div class="row" style="margin-bottom:8px">Days: <span class="seg" id="bfDays" role="group" aria-label="Days">${DAY_CHOICES.map(k=>`<button type="button" data-bd2="${k}" aria-pressed="${daySetOf(f)===k}">${DAY_SETS[k].n}</button>`).join('')}</span><span class="note">Alternate days only. Sunday: holiday or test.</span></div>
    <div class="row" style="margin-bottom:8px">Time window: ${DATA.periods.map(p=>`<label class="pill"><input type="checkbox" data-bp="${p.n}" ${f.periods.includes(p.n)?'checked':''}> ${p.n} ${p.s}</label>`).join('')}</div>
    <table class="list"><tr><th>Subject</th><th>Lectures a week</th><th>Teacher (teaches it at this centre)</th><th></th></tr>${f.needs.map((x,i)=>{const ts=tOpts(x[0]);
      return`<tr><td><span class="chip" style="background:${subColor(x[0])}"></span><select data-ns="${i}">${allSubjects().map(s=>`<option ${s===x[0]?'selected':''}>${s}</option>`).join('')}</select></td><td><input type="number" data-nn="${i}" value="${x[1]}" min="1" max="12"></td>
        <td><select data-nt="${i}">${ts.length?ts.map(t=>`<option value="${t.id}" ${t.id===x[2]?'selected':''}>${esc(t.name)}</option>`).join(''):'<option value="">No teacher teaches this here</option>'}</select></td><td><button class="btn ghost" data-nx="${i}">Remove</button></td></tr>`;}).join('')}</table>
    <div class="row" style="margin:8px 0"><button class="btn ghost" id="bfAdd">+ Subject</button><span class="note">${tot} lectures a week in ${slots} slots of the window${tot>slots?' – <b style="color:var(--bad)">too many for this window</b>':''}</span></div>
    <div class="row"><button class="btn" id="bfSave">${f._edit?'Save batch':'Create batch'}</button><button class="btn ghost" id="bfCancel">Cancel</button><span class="note" id="bfMsg"></span></div>`;
  const sync=()=>{f.name=$('#bfN').value;f.cls=$('#bfC').value;f.course=$('#bfCo').value;f.centre=$('#bfCe').value;f.strength=Math.max(1,+$('#bfS').value||1);
    f.periods=[...document.querySelectorAll('[data-bp]')].filter(i=>i.checked).map(i=>i.dataset.bp);
    document.querySelectorAll('[data-ns]').forEach(s=>f.needs[+s.dataset.ns][0]=s.value);document.querySelectorAll('[data-nn]').forEach(s=>f.needs[+s.dataset.nn][1]=Math.max(1,+s.value||1));document.querySelectorAll('[data-nt]').forEach(s=>f.needs[+s.dataset.nt][2]=s.value);};
  ['#bfCe','#bfC','#bfCo'].forEach(s=>$(s).onchange=()=>{sync();renderBatchForm();});
  ['#bfN','#bfS'].forEach(s=>$(s).onchange=sync);
  document.querySelectorAll('[data-bp],[data-ns],[data-nn],[data-nt]').forEach(i=>i.onchange=()=>{sync();renderBatchForm();});
  document.querySelectorAll('[data-nx]').forEach(b=>b.onclick=()=>{sync();f.needs.splice(+b.dataset.nx,1);renderBatchForm();});
  document.querySelectorAll('[data-bd2]').forEach(b=>b.onclick=()=>{sync();f.days=b.dataset.bd2;renderBatchForm();});
  $('#bfAdd').onclick=()=>{sync();const used=f.needs.map(x=>x[0]);f.needs.push([allSubjects().find(s=>!used.includes(s))||'Physics',3,'']);renderBatchForm();};
  $('#bfCancel').onclick=()=>{BFORM=null;renderBatchForm();};
  $('#bfSave').onclick=()=>{sync();const err=m=>{$('#bfMsg').innerHTML=`<b style="color:var(--bad)">${esc(m)}</b>`;};
    const name=f.name.trim();if(name.length<2)return err('Give the batch a name.');
    if(DATA.batches.some(b=>b.name.toLowerCase()===name.toLowerCase()&&b.id!==f.id))return err('Another batch already has this name.');
    if(!f.periods.length)return err('Pick at least one period for the time window.');
    if(!DAY_CHOICES.includes(f.days))return err('Choose the days: Mon · Wed · Fri or Tue · Thu · Sat.');
    if(!f.needs.length)return err('Add at least one subject.');
    if(new Set(f.needs.map(x=>x[0])).size<f.needs.length)return err('Each subject only once; set its lectures a week instead.');
    const noT=f.needs.find(x=>!x[2]);if(noT)return err(`No teacher teaches ${noT[0]} at ${cName(f.centre)}. Add one to a teacher first (Data tab).`);
    const nd=DATA.days.filter(d=>batchDayOk(f,d)).length,tot=f.needs.reduce((a,x)=>a+x[1],0);if(tot>f.periods.length*nd)return err(`${tot} lectures do not fit in ${f.periods.length*nd} slots (${nd} days × ${f.periods.length} periods); widen the window, choose every day, or reduce lectures.`);
    const rec={name,cls:f.cls,course:f.course,centre:f.centre,days:daySetOf(f),periods:DATA.periods.map(p=>p.n).filter(n=>f.periods.includes(n)),strength:f.strength,needs:f.needs.map(x=>[x[0],+x[1],x[2]])};
    if(f._edit){const b=DATA.batches.find(x=>x.id===f.id),moved=b.centre!==rec.centre;Object.assign(b,rec);
      const dropped=(DATA.combos||[]).filter(c=>c.batches.includes(b.id)&&(moved||!rec.needs.some(n=>n[0]===c.sub)));DATA.combos=(DATA.combos||[]).filter(c=>!dropped.includes(c));
      BFORM=null;peopleChanged(`Batch ${name} saved.${dropped.length?' Removed combined class: '+dropped.map(c=>c.name).join(', ')+'.':''} Upload the timetable again.`);}
    else{let id=name.toUpperCase().replace(/[^A-Z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,12)||'B';let k=id,i=2;while(DATA.batches.some(b=>b.id===k))k=id+'-'+i++;
      DATA.batches.push({id:k,...rec});BFORM=null;peopleChanged(`Batch ${name} created with ${tot} lectures a week. Add its students below, then generate the timetable again.`);}
  };
}
function deleteBatch(id){
  const b=DATA.batches.find(x=>x.id===id),n=enrolled(id);
  if(n){BDEL=null;$('#peopleMsg').textContent=`${b.name} still has ${n} student(s). Move them to another batch or mark them as left first.`;renderPeople();return;}
  if(BDEL!==id){BDEL=id;renderPeople();return;}
  BDEL=null;DATA.batches=DATA.batches.filter(x=>x.id!==id);DATA.combos=(DATA.combos||[]).filter(c=>!c.batches.includes(id));
  peopleChanged(`Batch ${b.name} deleted.`);
}

