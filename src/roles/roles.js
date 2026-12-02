/* ======================= roles ======================= */
let ROLE=store.get('acRole')||'sa',CURTAB='tt';
const myT=()=>ROLE.startsWith('t:')?ROLE.slice(2):null,myStudent=()=>ROLE.startsWith('s:')?ROLE.slice(2):null,myParent=()=>ROLE.startsWith('p:')?ROLE.slice(2):null;
const canEdit=()=>ROLE==='sa'||ROLE==='ca';
/* a Centre Admin of one centre (live mode: app_users.centre) acts only on that centre; the server enforces it too */
const adminCentre=()=>typeof ME!=='undefined'&&LIVE&&ME&&ME.role==='ca'&&ME.centre?ME.centre:null;
const canRunCentre=c=>canEdit()&&(!adminCentre()||adminCentre()===c);
const canEditTravel=()=>ROLE==='sa'||(ROLE==='ca'&&R.travelEdit==='both');
function roleName(){if(ROLE==='sa')return'Super Admin';if(ROLE==='ca')return'Centre Admin';const t=myT(),s=myStudent(),p=myParent();
  if(t)return(DATA.teachers.find(x=>x.id===t)||{}).name||t;if(s)return(DATA.students.find(x=>x.id===s)||{}).name||s;if(p)return(DATA.parents.find(x=>x.id===p)||{}).name||p;return ROLE;}
function myStudentBatches(){const s=myStudent(),p=myParent();if(s)return[DATA.students.find(x=>x.id===s).batch];if(p)return[...new Set(DATA.parents.find(x=>x.id===p).wards.map(w=>DATA.students.find(x=>x.id===w).batch))];return null;}
function renderRoles(){
  $('#roleSel').innerHTML=`<option value="sa">Super Admin</option><option value="ca">Centre Admin</option><optgroup label="Teacher">${DATA.teachers.map(t=>`<option value="t:${t.id}">${esc(t.name)}</option>`).join('')}</optgroup><optgroup label="Student">${activeStudents().map(s=>`<option value="s:${s.id}">${esc(s.name)} · ${esc((DATA.batches.find(b=>b.id===s.batch)||{}).name||'')}</option>`).join('')}</optgroup><optgroup label="Parent">${DATA.parents.map(p=>`<option value="p:${p.id}">${esc(p.name)} · ${p.wards.map(w=>esc(((DATA.students.find(x=>x.id===w)||{}).name||'').split(' ')[0])).join(', ')}</option>`).join('')}</optgroup>`;
  if(![...$('#roleSel').options].some(o=>o.value===ROLE))ROLE='sa';$('#roleSel').value=ROLE;
}
$('#roleSel').onchange=()=>{ROLE=$('#roleSel').value;store.set('acRole',ROLE);EFORM=null;EMSG='';applyRole(true);renderWho();};
function roleCard(){if(!SOL||!SOL.ok)return;const t=myT(),bs=myStudentBatches();
  const wb=myParent()?((DATA.students.find(s=>s.id===curWard())||{}).batch||bs[0]):bs&&bs[0];
  if(t)$('#cardSel').value='t'+SOL.M.T.findIndex(x=>x.id===t);else if(bs)$('#cardSel').value='b'+SOL.M.B.findIndex(b=>b.id===wb);renderCard();}
function applyRole(goHome){
  const ed=canEdit(),k=roleKind(),tabs=allowedTabs(),nav=$('nav');SELCELL=null;boardForRole();demoSeed2();
  ['#gen','#another','#unlock','#modeWrap','#replay','#ttUpWrap'].forEach(x=>$(x).hidden=!ed);if(!ed)$('#ttUpBox').hidden=true;
  document.querySelectorAll('nav button[data-t]').forEach(b=>{b.hidden=!tabs.includes(b.dataset.t);const lb=b.querySelector('.lb');lb.dataset.full=tr((TAB_LABEL[k]||{})[b.dataset.t]||b.dataset.label);lb.textContent=lb.dataset.full;});navWords();
  tabs.forEach(t=>nav.appendChild(nav.querySelector(`[data-t="${t}"]`)));nav.appendChild($('#moreBtn'));navLayout(tabs);
  document.body.dataset.role=k;$('#brandSub').textContent=k==='admin'?(adminCentre()?`${adminCentre()} centre · Centre Admin`:'All centres · '+roleName()):k==='teacher'?'Teacher':k==='student'?'Student':'Parent';
  if(goHome||!tabs.includes(CURTAB))showTab(k==='admin'?(SOL&&SOL.ok&&DATA.tt?'attn':'tt'):tabs[0]);
  renderAll();roleCard();renderSettings();attnCount();reqCount();if(goHome)setTimeout(askWardOnce,300);
}

