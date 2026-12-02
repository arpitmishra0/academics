/* ======================= data UI ======================= */
function renderData(){
  const M=model();
  const tLoad=M.T.map((t,ti)=>M.B.reduce((a,b)=>a+b.J.filter(j=>j.t===ti&&(!j.cg||j.lead)).reduce((x,j)=>x+j.n,0),0));
  $('#dataSummary').innerHTML=`<h3>Centres</h3><table class="list"><tr><th>Centre</th><th>City</th><th>Rooms (seats)</th><th>Batches (students)</th></tr>${M.C.map((c,ci)=>`<tr><td>${esc(c.name)}</td><td>${esc(c.city)}</td><td>${(c.roomList||[]).map(r=>esc(r.name)+' '+r.cap).join(', ')}</td><td>${M.B.filter(b=>b.c===ci).map(b=>esc(b.name)+' ('+b.str+')').join(', ')}</td></tr>`).join('')}</table>
  <h3 style="margin-top:12px">Teachers</h3><table class="list"><tr><th>Teacher</th><th>Subjects</th><th>Centres</th><th>Max/day</th><th>Lectures/week</th><th>Unavailable</th></tr>${M.T.map((t,ti)=>`<tr><td>${esc(t.name)}</td><td>${t.subjects.join(', ')}</td><td>${t.centres.join(', ')}</td><td>${t.maxDay}</td><td>${tLoad[ti]}</td><td>${(t.off||[]).join(', ')||'–'}</td></tr>`).join('')}</table>
  <h3 style="margin-top:12px">Batches</h3><table class="list"><tr><th>Batch</th><th>Centre</th><th>Window</th><th>Weekly lectures</th></tr>${M.B.map(b=>`<tr><td>${esc(b.name)}</td><td>${esc(b.centre)}</td><td>${b.periods.join(' ')}</td><td>${b.J.map(j=>`${j.sub} ${j.n} (${esc(M.T[j.t]?.name||'?')})${j.cg?' combined':''}`).join(', ')}</td></tr>`).join('')}</table>`;
  const pc=prechecks(M);
  $('#prechecks').innerHTML=(pc.some(x=>x.bad)?'<p><span class="tag t-bad">Cannot be solved as entered</span></p>':'<p><span class="tag t-ok">All capacity checks pass</span></p>')+
    pc.map(x=>`<div class="stat"><span>${esc(x.t)}</span><span class="tag ${x.bad?'t-bad':'t-ok'}">${x.bad?'too tight':'ok'}</span></div>`).join('');
  if(document.activeElement!==$('#json'))$('#json').value=JSON.stringify(DATA,null,1);
}
$('#applyJson').onclick=()=>{try{const d=JSON.parse($('#json').value);if(!d.days||!d.periods||!d.batches||!d.teachers||!d.centres)throw new Error('needs days, periods, centres, teachers, batches');DATA=d;ensureData();save();renderRoles();renderData();renderSettings();$('#jsonMsg').textContent='Applied. Generate again on the Timetable tab.';}catch(e){$('#jsonMsg').textContent='Not applied: '+e.message;}};
if(LIVE)$('#resetData').hidden=true;   /* never in the live app: it would replace the institute's data with the demo */
$('#resetData').onclick=()=>{if(LIVE)return;DATA=structuredClone(DEMO);R={...DEF_R};LOCKS.clear();ensureData();save();SOL=null;renderRoles();renderRules();renderData();renderSettings();renderAll();$('#jsonMsg').textContent='Demo data restored.';};

