/* ======================= visibility & privacy (rules from the IIT Ashram demo) =======================
   Admins decide what students and parents see: R.vis (saved with the other choices). Ranks are off by default:
   no public rank lists; learners see a band (Top 25%, above or below the batch average) instead.
   The server applies the same switches (exam_stats, marks and topics rules in academics_schema.sql).
   Parents give or withdraw consent for each use of their child's data: DATA.consent[parentId]. */
const DEF_VIS={parentMarks:true,parentClassAvg:true,parentRank:false,parentTopics:true,studentClassAvg:true,studentRank:false};
const VIS_ROWS=[['parentMarks','Parents see test marks','Marks appear only after a test is published.'],
  ['parentClassAvg','Parents see the batch comparison','Shown as a band, e.g. "Above batch average", plus the batch average and highest per subject.'],
  ['parentRank','Parents see the rank number','Off by default: rank headlines demotivate most students.'],
  ['parentTopics','Parents see topics covered','From the teacher\'s entry after each lecture.'],
  ['studentClassAvg','Students see the batch comparison','The band and the batch average.'],
  ['studentRank','Students see the rank number','Off by default; there are no public leaderboards.']];
const visAll=()=>({...DEF_VIS,...(R.vis||{})});
/* k = 'Marks' | 'ClassAvg' | 'Rank' | 'Topics': for the person signed in (staff always see everything) */
function visOn(k){const r=roleKind();if(r!=='student'&&r!=='parent')return true;const v=visAll()[(r==='parent'?'parent':'student')+k];return v!==false;}   /* a switch that does not exist for this role (e.g. studentMarks) = shown */
const CONSENT_ROWS=[['academic','Academic updates in the app','Attendance, results and notices about your child. Needed for the app to work.',true],
  ['whatsapp','WhatsApp messages to parents','Absence alerts and important notices on WhatsApp.',false],
  ['photos','Photos at events','Your child may appear in photos of institute events.',false],
  ['marketing','Results in advertisements','Name and result may be used in the institute\'s advertising.',false]];
const DEF_CONSENT={academic:true,whatsapp:true,photos:false,marketing:false};
const consentOf=pid=>({...DEF_CONSENT,...((DATA.consent||{})[pid]||{})});

function renderPrivacy(){const el=$('#privView'),k=roleKind();
  if(k==='parent')return parentConsent(el);
  if(k!=='admin'){el.innerHTML='';return;}
  const v=visAll(),sa=ROLE==='sa',P=DATA.parents||[],ans=P.filter(p=>(DATA.consent||{})[p.id]),cnt=key=>P.filter(p=>consentOf(p.id)[key]).length;
  el.innerHTML=`<div class="pghead"><div><h1>Visibility &amp; privacy</h1><div class="muted">What students and parents can see. ${sa?'':'Only the Super Admin can change these.'}</div></div></div>
  <div class="cols"><div class="card"><h2>What learners see</h2>${VIS_ROWS.map(([key,t,d])=>`<div class="setrow"><div><b>${esc(t)}</b><span class="muted">${esc(d)}</span></div>
      <label class="switch"><input type="checkbox" data-vis="${key}" ${v[key]?'checked':''} ${sa?'':'disabled'} aria-label="${esc(t)}"></label></div>`).join('')}
    <p class="note" style="margin-top:8px">The server enforces these too: a parent whose marks are hidden cannot fetch them, and ranks are never sent when they are off.</p></div>
    <div class="card"><h2>Parents' consent</h2><p class="muted">${ans.length} of ${P.length} parent(s) have answered in the app; the rest have the defaults.</p>
      <table class="list"><tr><th>Use</th><th>Yes</th><th>Default</th></tr>${CONSENT_ROWS.map(([key,t,,def])=>`<tr><td>${esc(t)}</td><td><b>${cnt(key)}</b> / ${P.length}</td><td>${def?'yes':'no'}</td></tr>`).join('')}</table>
      <p class="note">Before using a photo or a result in an advertisement, check the parent said yes.</p>
      ${P.length?`<details style="margin-top:8px"><summary class="muted" style="cursor:pointer">Each parent</summary><div class="tw"><table class="list"><tr><th>Parent</th>${CONSENT_ROWS.map(r=>`<th>${esc(r[0])}</th>`).join('')}</tr>${P.map(p=>{const c=consentOf(p.id);return`<tr><td>${esc(p.name)}</td>${CONSENT_ROWS.map(([key])=>`<td>${c[key]?'<span class="tag t-ok">yes</span>':'<span class="tag t-na">no</span>'}</td>`).join('')}</tr>`;}).join('')}</table></div></details>`:''}</div></div>`;
  document.querySelectorAll('[data-vis]').forEach(c=>c.onchange=()=>{const key=c.dataset.vis,old=visAll()[key];R.vis={...visAll(),[key]:c.checked};save();
    toast(`${VIS_ROWS.find(r=>r[0]===key)[1]}: ${c.checked?'on':'off'}.`,()=>{R.vis={...visAll(),[key]:old};save();renderPrivacy();});});}

function parentConsent(el){const pid=myParent(),c=consentOf(pid),done=(DATA.consent||{})[pid];
  el.innerHTML=`<div class="card"><h2 style="margin:0 0 4px">${tr('Privacy & consent')}</h2><p class="muted">You decide how your child's information is used. You can change this any time.</p>
    ${CONSENT_ROWS.map(([key,t,d,need])=>`<div class="setrow"><div><b>${esc(t)}</b><span class="muted">${esc(d)}</span></div><label class="switch"><input type="checkbox" data-cs="${key}" ${c[key]?'checked':''} ${need?'disabled':''} aria-label="${esc(t)}"></label></div>`).join('')}
    <p class="note">${done&&done.at?'Last changed '+esc(fmtAt(done.at)):'Not answered yet: these are the defaults.'}</p></div>
    <div class="card"><h2>What the centre shows you</h2><table class="list">${[['Marks','Test marks'],['ClassAvg','Comparison with the batch'],['Rank','Rank number'],['Topics','Topics covered']].map(([k,t])=>`<tr><td>${t}</td><td>${visOn(k)?'<span class="tag t-ok">shown</span>':'<span class="tag t-na">not shown</span>'}</td></tr>`).join('')}</table><p class="note">Set by the institute for all parents.</p></div>`;
  document.querySelectorAll('[data-cs]').forEach(x=>x.onchange=()=>{const key=x.dataset.cs,old=(DATA.consent||{})[pid]?{...DATA.consent[pid]}:null;
    DATA.consent[pid]={...consentOf(pid),[key]:x.checked,at:new Date().toISOString()};save();
    toast(tr('Save')+': '+CONSENT_ROWS.find(r=>r[0]===key)[1]+(x.checked?' – yes':' – no'),()=>{if(old)DATA.consent[pid]=old;else delete DATA.consent[pid];save();renderPrivacy();});renderPrivacy();});}
