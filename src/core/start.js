/* tabs + start */
/* what each tab draws when it is opened (a new feature adds one line here) */
const TAB_RENDER={data:()=>renderImport(),ttdev:()=>{renderData();renderRules();},people:()=>{renderPeople();renderLogins();},leave:()=>renderLeave(),topics:()=>renderTopics(),hw:()=>renderHW(),settings:()=>renderSettings(),
  home:()=>renderHome(),exams:()=>renderExams(),today:()=>renderToday(),cal:()=>renderCal(),att:()=>renderAtt(),notices:()=>renderNotices(),
  attn:()=>renderAttn(),req:()=>renderReq(),privacy:()=>renderPrivacy()};
function showTab(t){CURTAB=t;document.querySelectorAll('nav button[data-t]').forEach(b=>b.classList.toggle('on',b.dataset.t===t));markMore();closeSheet();
  document.querySelectorAll('main > section[id^="tab-"]').forEach(s=>s.hidden=s.id!=='tab-'+t);
  if(TAB_RENDER[t])TAB_RENDER[t]();window.scrollTo(0,0);}
document.querySelectorAll('nav button[data-t]').forEach(b=>b.onclick=()=>showTab(b.dataset.t));
/* Timetable maker buttons show their result on the Timetable tab */
['#gen','#another','#replay','#unlock','#fixClash'].forEach(x=>$(x).addEventListener('click',()=>showTab('tt')));
ensureData();if(!LIVE)save();renderRoles();renderRules();renderData();renderSide();$('#outBtn').onclick=signOutNow;$('#pwBtn').onclick=pwDialog;$('#pwBar2').onclick=pwDialog;
const okRole=r=>r==='sa'||r==='ca'||(r.startsWith('t:')&&DATA.teachers.some(t=>'t:'+t.id===r))||(r.startsWith('s:')&&activeStudents().some(s=>'s:'+s.id===r))||(r.startsWith('p:')&&DATA.parents.some(p=>'p:'+p.id===r));
/* live: a saved sign-in (Supabase keeps it in this browser) opens straight in, with a short "Signing you in" screen
   instead of the sign-in form while the data loads; the form shows only when there is no saved sign-in */
const savedSignIn=()=>{try{return[...Object.keys(localStorage),...Object.keys(sessionStorage)].some(k=>/^sb-.*-auth-token$/.test(k));}catch(e){return false;}};
function showBooting(){document.body.classList.add('out');const el=$('#login');el.hidden=false;
  el.innerHTML=`<div class="lgBox"><div class="lgHead"><b>Academics app</b><span>Signed-in data is kept on the institute's server</span></div><p style="margin:8px 0 4px"><b>Signing you in…</b></p><p class="muted">Loading your timetable and records.</p><div class="progress" style="margin-top:10px"><i style="width:60%;animation:bootbar 1.2s ease-in-out infinite alternate"></i></div></div>`;}
if(LIVE){ss.del('acSession');SESSION=null;if(savedSignIn())showBooting();else showLogin();liveBoot();}
else{
if(SESSION&&!okRole(SESSION.role)){ss.del('acSession');SESSION=null;}
if(SESSION){ROLE=SESSION.role;if(SESSION.role==='sa'&&okRole(store.get('acRole')||''))ROLE=store.get('acRole');}
showTab('tt');renderRoles();
if(restoreTT()){applyRole(true);renderAll(SOL.lost?`${SOL.lost} saved lecture(s) no longer fit: generate again.`:'Saved timetable loaded.');roleCard();}
else if(!DATA.tt){applyRole(true);generate(SEED,null,'First timetable generated and published (demo).','First timetable');}
else applyRole(true);
if(SESSION)renderWho();else showLogin();
}
