/* ======================= who sees what: tabs per role ======================= */
/* order = order in the menu; on a phone the first 4 sit in the bottom bar, the rest under "More" */
const TABS_BY_ROLE={admin:['attn','today','tt','att','leave','req','cal','topics','exams','notices','people','data','settings','privacy','ttdev'],
  teacher:['home','att','exams','leave','tt','topics','cal','notices'],
  student:['home','tt','exams','hw','att','req','topics','cal','notices'],
  parent:['home','att','exams','notices','tt','req','hw','topics','cal','privacy']};
const TAB_LABEL={admin:{tt:'Timetable',exams:'Tests & marks',topics:'Topics covered',att:'Attendance',today:'Today',leave:'Faculty & leave'},teacher:{home:'My day',tt:'My timetable',leave:'My leave',topics:'Topics I covered',exams:'Check results'},student:{home:'Home',tt:'My timetable',exams:'Results & analysis',hw:'Homework tracker',topics:'What was taught'},parent:{home:'Home',tt:'Timetable',exams:'Results & analysis',hw:'Homework tracker',topics:'What was taught',privacy:'Privacy & consent'}};
const roleKind=()=>canEdit()?'admin':myT()?'teacher':myStudent()?'student':'parent';
/* the Timetable maker (under development) and the institute workbook import are the Super Admin's only */
function allowedTabs(){const k=roleKind();return TABS_BY_ROLE[k].filter(t=>(t!=='hw'||k==='student'||R.parentHw!==false)&&(t!=='topics'||visOn('Topics'))&&((t!=='ttdev'&&t!=='data')||ROLE==='sa'));}
let WARD=null;
function myWards(){const s=myStudent(),p=myParent();if(s)return[s];if(p){const P=DATA.parents.find(x=>x.id===p);return P?P.wards.filter(w=>DATA.students.some(x=>x.id===w)):[];}return[];}
/* a parent's chosen child is remembered on this device (Arpit 2026-12-03: choose once, not again and again) */
const wardKey=()=>'acWard:'+(myParent()||'');
function curWard(){const w=myWards();if(!w.includes(WARD)){const keep=myParent()&&store.get(wardKey());WARD=w.includes(keep)?keep:w[0]||null;}return WARD;}
function setWard(id){WARD=id;if(myParent())store.set(wardKey(),id);}
/* the first time a parent with several children opens the app: whose app is this? (asked once; the pills still switch) */
function askWardOnce(){if(roleKind()!=='parent'||myWards().length<2||store.get(wardKey()))return;
  const sh=sheet(`<h2>${greet()}!</h2><p class="muted">Whose day would you like to see? You can switch any time with the names at the top.</p>
    <div class="mlist">${myWards().map(id=>{const s=DATA.students.find(x=>x.id===id);return`<button data-pick="${id}"><span class="av">${esc(initials(s.name))}</span><span><b>${esc(s.name)}</b><br><span class="note">${esc(bName(s.batch))}</span></span></button>`;}).join('')}</div>`);
  sh.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{setWard(b.dataset.pick);closeSheet();showTab(CURTAB);});}
/* a parent with several children switches with pills (one login for all wards) */
function wardSelHtml(){const w=myWards();if(w.length<2)return'';curWard();
  return`<div class="childsw" role="group" aria-label="Child">${w.map(id=>{const s=DATA.students.find(x=>x.id===id);return`<button type="button" data-ward="${id}" aria-pressed="${id===WARD}"><span class="av">${esc(initials(s.name))}</span>${esc(s.name.split(' ')[0])} · ${esc(bName(s.batch))}</button>`;}).join('')}</div>`;}
function bindWard(re){document.querySelectorAll('[data-ward]').forEach(b=>b.onclick=()=>{setWard(b.dataset.ward);re();});document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{if(b.dataset.ex)EXSEL=b.dataset.ex;showTab(b.dataset.go);});}
/* the batches and subjects a teacher is assigned to (weekly plans + combined classes) */
function teacherSubs(tid){const out=[];DATA.batches.forEach(b=>b.needs.forEach(([sub,,t])=>{if(t===tid)out.push({b:b.id,sub});}));
  (DATA.combos||[]).forEach(c=>{if(c.t===tid)c.batches.forEach(b=>{if(!out.some(x=>x.b===b&&x.sub===c.sub))out.push({b,sub:c.sub});});});return out;}
const teacherOf=(bid,sub)=>{const b=DATA.batches.find(x=>x.id===bid),n=b&&b.needs.find(x=>x[0]===sub);return n?tName(n[2]):'–';};
