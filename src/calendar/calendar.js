/* ======================= term calendar: holidays, closures, test days, events, online classes, extra lectures ======================= */
let CFORM=null,CMSG='';
const newCal=()=>({type:'test',from:addDays(1),to:addDays(1),centre:'',batches:[],pFrom:'',pTo:'',title:'',sub:'',t:''});
/* the entries a person needs: admins all; teachers their centres and batches; students and parents their batches */
function calRelevant(c){if(canEdit())return true;const me=myT();
  if(me){const T=DATA.teachers.find(x=>x.id===me)||{centres:[]},bs=new Set(teacherSubs(me).map(x=>x.b));
    return c.type==='extra'?c.t===me||(c.batches||[]).some(b=>bs.has(b)):(!c.centre||T.centres.includes(c.centre))&&(!(c.batches||[]).length||c.batches.some(b=>bs.has(b)));}
  const bs=myStudentBatches()||[];return bs.some(b=>{const B=DATA.batches.find(x=>x.id===b);return B&&(!c.centre||c.centre===B.centre)&&(!(c.batches||[]).length||c.batches.includes(b));});}
function calWhen(c){return`${fmtD(c.from)}${c.to&&c.to!==c.from?' – '+fmtD(c.to):''}${c.pFrom?` · ${c.pFrom}${c.pTo&&c.pTo!==c.pFrom?'–'+c.pTo:''}`:c.type==='extra'?'':' · whole day'}`;}
function calWho(c){return c.type==='extra'?`${esc(bName((c.batches||[])[0]))} · ${esc(c.sub)} · ${esc(tName(c.t))}`:`${c.centre?esc(cName(c.centre)):'All centres'}${(c.batches||[]).length?' · '+c.batches.map(bName).map(esc).join(', '):''}`;}
function renderCal(){const el=$('#calView'),ed=canEdit(),today=addDays(0),list=(DATA.cal||[]).filter(calRelevant).sort((a,b)=>a.from.localeCompare(b.from));
  const up=list.filter(c=>(c.to||c.from)>=today),past=list.filter(c=>(c.to||c.from)<today).slice(-10).reverse();
  const row=c=>`<tr><td style="white-space:nowrap"><b>${calWhen(c)}</b><br><span class="note">${inDays(dayDiff(c.from))}</span></td><td><span class="tag ${CAL_TYPES[c.type]&&CAL_TYPES[c.type].stop?'t-bad':c.type==='extra'?'t-warn':'t-ok'}">${esc(CAL_TYPES[c.type]?CAL_TYPES[c.type].n:c.type)}</span>${c.title?`<br>${esc(c.title)}`:''}</td><td>${calWho(c)}</td>${ed?`<td><button class="btn ghost" data-cdel="${c.id}">Delete</button></td>`:''}</tr>`;
  el.innerHTML=`${ed?calFormHtml():''}<div class="card"><h2>Coming up</h2>${up.length?`<div class="tw"><table class="list"><tr><th>When</th><th>What</th><th>Who</th>${ed?'<th></th>':''}</tr>${up.map(row).join('')}</table></div>`:'<p class="muted">Nothing planned.</p>'}
    ${past.length?`<details style="margin-top:8px"><summary class="note">Earlier (${past.length})</summary><table class="list">${past.map(row).join('')}</table></details>`:''}
    <p class="note">Holidays, closures, test days and events take those lectures off the day (they show as "no class"). Online classes keep the teacher but drop the room and travel rules. Extra lectures are added to that day only. Everyone affected gets a notice.</p></div>`;
  if(ed)bindCalForm();
  document.querySelectorAll('[data-cdel]').forEach(b=>b.onclick=()=>{const c=DATA.cal.find(x=>x.id===b.dataset.cdel);if(!c)return;if(c.type==='holiday'&&ROLE!=='sa'){CMSG='Only the Super Admin removes a holiday.';renderCal();return;}
    DATA.cal=DATA.cal.filter(x=>x!==c);save();CMSG=`Removed: ${calLabel(c)} (${calWhen(c)}).`;renderCal();noticeCount();});}
function calFormHtml(){const f=CFORM=CFORM||newCal();if(adminCentre())f.centre=adminCentre();const per=v=>`<option value="">${f.type==='extra'?'pick':'whole day'}</option>`+DATA.periods.map(p=>`<option value="${p.n}" ${v===p.n?'selected':''}>${p.n} ${p.s}</option>`).join('');
  const bs=DATA.batches.filter(b=>!f.centre||b.centre===f.centre),xb=DATA.batches.find(b=>b.id===f.batches[0]);
  const subs=xb?[...new Set(xb.needs.map(n=>n[0]))]:[],tch=xb&&f.sub?DATA.teachers.filter(t=>t.subjects.includes(f.sub)&&t.centres.includes(xb.centre)):[];
  const types=Object.entries(CAL_TYPES).filter(([k])=>k!=='holiday'||ROLE==='sa');
  return`<div class="card"><h2>Add to the calendar</h2>
    <div class="row" style="margin-bottom:8px"><label>Type <select id="cfType">${types.map(([k,v])=>`<option value="${k}" ${f.type===k?'selected':''}>${v.n}</option>`).join('')}</select></label>
      <label>${f.type==='extra'?'Date':'From'} <input type="date" id="cfFrom" value="${f.from}"></label>${f.type==='extra'?'':`<label>to <input type="date" id="cfTo" value="${f.to}"></label>`}
      <label>Title <input type="text" id="cfTitle" value="${esc(f.title)}" placeholder="${f.type==='holiday'?'e.g. Diwali':f.type==='closed'?'e.g. Heavy rain':f.type==='test'?'e.g. Unit test 3':f.type==='extra'?'e.g. Revision':'e.g. Career seminar'}"></label></div>
    ${f.type==='extra'?`<div class="row" style="margin-bottom:8px"><label>Batch <select id="cfXB"><option value="">pick</option>${DATA.batches.filter(b=>!adminCentre()||b.centre===adminCentre()).map(b=>`<option value="${b.id}" ${f.batches[0]===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label>
      <label>Subject <select id="cfSub"><option value="">pick</option>${subs.map(s=>`<option ${f.sub===s?'selected':''}>${esc(s)}</option>`).join('')}</select></label>
      <label>Teacher <select id="cfT"><option value="">pick</option>${tch.map(t=>`<option value="${t.id}" ${f.t===t.id?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label>
      <label>Period <select id="cfPF">${per(f.pFrom)}</select></label></div>`
    :`<div class="row" style="margin-bottom:8px"><label>Centre <select id="cfCen" ${adminCentre()?'disabled':''}><option value="">All centres</option>${DATA.centres.map(c=>`<option value="${c.id}" ${f.centre===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
      <label>Periods <select id="cfPF">${per(f.pFrom)}</select></label><label>to <select id="cfPT">${per(f.pTo)}</select></label></div>
      <div class="days row" style="margin-bottom:8px">Batches (none ticked = all${f.centre?' at this centre':''}): ${bs.map(b=>`<label><input type="checkbox" data-cfb="${b.id}" ${f.batches.includes(b.id)?'checked':''}> ${esc(b.name)}</label>`).join('')}</div>`}
    <div class="row"><button class="btn" id="cfAdd">Add</button><span class="note">${esc(CMSG)}</span></div></div>`;}
function bindCalForm(){const f=CFORM,re=()=>renderCal(),v=s=>$(s)?$(s).value:'';
  $('#cfType').onchange=()=>{f.type=v('#cfType');f.batches=[];f.pFrom=f.pTo='';f.sub=f.t='';CMSG='';re();};
  $('#cfFrom').onchange=()=>{f.from=v('#cfFrom');if(!f.to||f.to<f.from)f.to=f.from;re();};
  if($('#cfTo'))$('#cfTo').onchange=()=>{f.to=v('#cfTo');};
  $('#cfTitle').oninput=()=>{f.title=v('#cfTitle');};
  if($('#cfCen'))$('#cfCen').onchange=()=>{f.centre=v('#cfCen');f.batches=[];re();};
  $('#cfPF').onchange=()=>{f.pFrom=v('#cfPF');if(f.type!=='extra'&&(!f.pTo||pIdx(f.pTo)<pIdx(f.pFrom)))f.pTo=f.pFrom;re();};
  if($('#cfPT'))$('#cfPT').onchange=()=>{f.pTo=v('#cfPT');};
  document.querySelectorAll('[data-cfb]').forEach(i=>i.onchange=()=>{f.batches=[...document.querySelectorAll('[data-cfb]')].filter(x=>x.checked).map(x=>x.dataset.cfb);});
  if($('#cfXB'))$('#cfXB').onchange=()=>{f.batches=v('#cfXB')?[v('#cfXB')]:[];const b=DATA.batches.find(x=>x.id===f.batches[0]);f.sub='';f.t='';f.centre=b?b.centre:'';re();};
  if($('#cfSub'))$('#cfSub').onchange=()=>{f.sub=v('#cfSub');const b=DATA.batches.find(x=>x.id===f.batches[0]),n=b&&b.needs.find(x=>x[0]===f.sub);f.t=n?n[2]:'';re();};
  if($('#cfT'))$('#cfT').onchange=()=>{f.t=v('#cfT');};
  $('#cfAdd').onclick=()=>{const say=m=>{CMSG=m;re();};
    if(!f.from)return say('Pick the date.');if(f.type!=='extra'&&f.to<f.from)return say('The end date is before the start.');
    if(f.type==='holiday'&&ROLE!=='sa')return say('Only the Super Admin sets holidays.');
    if((f.type==='test'||f.type==='event')&&!f.title.trim())return say('Give it a title (students see it).');
    if(f.pFrom&&f.pTo&&pIdx(f.pTo)<pIdx(f.pFrom))return say('The periods are the wrong way round.');
    const c={id:'K'+Date.now().toString(36),type:f.type,from:f.from,to:f.type==='extra'?f.from:(f.to||f.from),centre:f.centre||'',batches:[...f.batches],pFrom:f.pFrom,pTo:f.type==='extra'?f.pFrom:(f.pTo||f.pFrom),title:f.title.trim(),by:roleName(),at:new Date().toISOString()};
    if(f.type==='extra'){if(!f.batches[0]||!f.sub||!f.t||!f.pFrom)return say('Pick the batch, subject, teacher and period.');c.sub=f.sub;c.t=f.t;
      if(wdOf(f.from)>=DATA.days.length)return say('That date is not a teaching day.');
      const ls=lessonsOn(f.from),p=pIdx(f.pFrom),bz=ls.find(L=>L.bid===f.batches[0]&&L.p===p&&liveLesson(L)),tz=ls.find(L=>L.t===f.t&&L.p===p&&liveLesson(L));
      if(bz)return say(`${bName(f.batches[0])} already has ${bz.sub} then.`);if(tz)return say(`${tName(f.t)} already teaches ${tz.bname} then.`);
      if((DATA.teachers.find(t=>t.id===f.t)||{off:[]}).off.includes(`${DATA.days[wdOf(f.from)]}-${f.pFrom}`))return say(`${tName(f.t)} is not available then.`);}
    DATA.cal=[...(DATA.cal||[]),c];save();CFORM=newCal();CMSG=`Added: ${calLabel(c)}, ${calWhen(c)}.`;re();noticeCount();};}
