/* ======================= live mode: data on the institute's Supabase server ======================= */
/* Every change goes to the server table it belongs to; the server's security rules decide what each person may read
   and write (backend/supabase/academics_schema.sql). Logins are made on the office PC (backend/admin/academics_admin.py). */
let SB=null,ME=null,SNAP={},STATS={},SAVE_T=null,SAVING=false,DIRTY=false;
const LV_TABLES=[['settings','key'],['centres','id'],['teachers','id'],['teacher_off','teacher_id'],['batches','id'],['combos','id'],['students','id'],
  ['parents','id'],['parent_wards','parent_id,student_id'],['timetable','id'],['leaves','id'],['topics','key'],['exams','id'],
  ['marks','exam_id,student_id,subject'],['answer_keys','exam_id'],['responses','exam_id,student_id'],['hw_plans','student_id'],
  ['calendar','id'],['daily','id'],['attendance','id'],['notes','id'],['requests','id'],['followups','id'],['consents','parent_id']];
const LV_NEW=['requests','followups','consents'];   /* added 2026-12-01: until the schema is re-run on the server they are read as empty */
const LV_WRITE={teacher:['leaves','topics','marks','answer_keys','attendance','daily'],student:['hw_plans','requests'],parent:['requests','consents']};   /* admins: everything except the students' own trackers and parents' consent */
const LV_FK={student_id:'students',parent_id:'parents',exam_id:'exams'},LV_FK_T=Object.values(LV_FK);   /* "on delete cascade" in the schema */
const strip=(o,keys)=>{const c={...o};keys.forEach(k=>delete c[k]);return c;};
const pkOf=(r,pk)=>pk.split(',').map(c=>r[c]).join('\u0001');
const matchOf=(k,pk)=>{const cols=pk.split(','),v=k.split('\u0001');return Object.fromEntries(cols.map((c,i)=>[c,v[i]]));};
function toRows(){const D=DATA,o={};
  o.settings=[['days',D.days],['periods',D.periods],['travel',D.travel||{}],['colors',D.colors||{}],['subs',D.subs||{}],['rules',R],['locks',[...LOCKS]]].map(([key,value])=>({key,value}));
  o.centres=D.centres.map(c=>({id:c.id,data:strip(c,['id'])}));
  o.teachers=D.teachers.map(t=>({id:t.id,data:strip(t,['id','off','offWhy'])}));
  o.teacher_off=D.teachers.map(t=>({teacher_id:t.id,off:t.off||[],off_why:t.offWhy||{}}));
  o.batches=D.batches.map(b=>({id:b.id,centre:b.centre,data:strip(b,['id'])}));
  o.combos=(D.combos||[]).map(c=>({id:c.id,centre:(D.batches.find(b=>b.id===(c.batches||[])[0])||{}).centre||null,data:strip(c,['id'])}));
  o.students=D.students.map(s=>({id:s.id,batch:s.batch,data:strip(s,['id','pw'])}));
  o.parents=D.parents.map(p=>({id:p.id,data:strip(p,['id','wards'])}));
  o.parent_wards=D.parents.flatMap(p=>(p.wards||[]).map(w=>({parent_id:p.id,student_id:w})));
  o.timetable=[...(D.tt?[{id:'live',data:D.tt}]:[]),...(D.ttDraft?[{id:'draft',data:D.ttDraft}]:[]),...((D.ttVer||[]).length?[{id:'versions',data:D.ttVer}]:[])];
  o.calendar=(D.cal||[]).map(c=>({id:c.id,centre:c.centre||null,data:strip(c,['id'])}));
  o.daily=Object.entries(D.daily||{}).map(([id,v])=>({id,day:id.slice(0,10),batch:id.split('|')[1],sub_teacher:v.sub||null,data:v}));
  o.attendance=Object.entries(D.att||{}).filter(([,a])=>!a.mine).map(([id,a])=>({id,day:id.slice(0,10),batch:id.split('|')[1],subject:a.sub||'',absent:a.absent||[],data:strip(a,['absent'])}));
  o.notes=(D.notes||[]).map(n=>({id:n.id,who:(n.aud||{}).who||'all',centre:(n.aud||{}).centre||null,batches:(n.aud||{}).batches||[],data:strip(n,['id'])}));
  o.leaves=(D.leaves||[]).map(l=>({id:l.id,teacher_id:l.t,status:l.status,data:l}));
  o.topics=Object.entries(D.topics||{}).map(([key,v])=>{const p=key.split('|');return{key,batch:p[0],subject:String(p[2]||'').split('+')[0],data:v};});
  o.exams=(D.exams||[]).map(e=>({id:e.id,batches:e.batches,published:!!e.published,data:strip(e,['id'])}));
  o.marks=Object.entries(D.marks||{}).flatMap(([e,m])=>Object.entries(m).flatMap(([s,x])=>Object.entries(x).filter(([,v])=>v!==''&&v!=null).map(([sub,v])=>({exam_id:e,student_id:s,subject:sub,value:String(v)}))));
  o.answer_keys=Object.entries(D.keys||{}).map(([e,k])=>({exam_id:e,data:k}));
  o.responses=Object.entries(D.resp||{}).flatMap(([e,m])=>Object.entries(m).map(([s,a])=>({exam_id:e,student_id:s,data:a})));
  o.hw_plans=Object.entries(D.plan||{}).map(([s,p])=>({student_id:s,data:p}));
  const cOf=sid=>(D.batches.find(b=>b.id===(D.students.find(s=>s.id===sid)||{}).batch)||{}).centre||null;
  o.requests=(D.reqs||[]).map(r=>({id:r.id,student_id:r.sid,centre:cOf(r.sid),status:r.status,data:strip(r,['id','sid','status'])}));
  o.followups=Object.entries(D.follow||{}).map(([id,v])=>({id,centre:v.centre||null,data:v}));
  o.consents=Object.entries(D.consent||{}).map(([p,v])=>({parent_id:p,data:v}));
  return o;}
function fromRows(T){const S=Object.fromEntries(T.settings.map(r=>[r.key,r.value])),off=Object.fromEntries(T.teacher_off.map(r=>[r.teacher_id,r])),wards={};
  T.parent_wards.forEach(r=>(wards[r.parent_id]=wards[r.parent_id]||[]).push(r.student_id));
  const D={days:S.days||DEMO.days,periods:S.periods||DEMO.periods,travel:S.travel||{},colors:S.colors||{},subs:S.subs||{},
    centres:T.centres.map(r=>({id:r.id,...r.data})),
    teachers:T.teachers.map(r=>({id:r.id,...r.data,off:off[r.id]?off[r.id].off:[],offWhy:off[r.id]?off[r.id].off_why:{}})),
    batches:T.batches.map(r=>({id:r.id,...r.data,centre:r.centre})),combos:T.combos.map(r=>({id:r.id,...r.data})),
    students:T.students.map(r=>({id:r.id,...r.data,batch:r.batch})),parents:T.parents.map(r=>({id:r.id,...r.data,wards:wards[r.id]||[]})),
    tt:(T.timetable.find(r=>r.id==='live')||{}).data||null,ttDraft:(T.timetable.find(r=>r.id==='draft')||{}).data||null,ttVer:(T.timetable.find(r=>r.id==='versions')||{}).data||[],
    cal:T.calendar.map(r=>({id:r.id,...r.data,centre:r.centre||''})),daily:Object.fromEntries(T.daily.map(r=>[r.id,r.data])),
    att:Object.fromEntries(T.attendance.map(r=>[r.id,{...r.data,absent:r.absent||[],sub:r.subject}])),
    notes:T.notes.map(r=>({id:r.id,...r.data,aud:{who:r.who,centre:r.centre||'',batches:r.batches||[]}})),leaves:T.leaves.map(r=>({...r.data,id:r.id,t:r.teacher_id,status:r.status})),
    topics:Object.fromEntries(T.topics.map(r=>[r.key,r.data])),exams:T.exams.map(r=>({id:r.id,...r.data,batches:r.batches,published:r.published})),
    marks:{},keys:Object.fromEntries(T.answer_keys.map(r=>[r.exam_id,r.data])),resp:{},plan:Object.fromEntries(T.hw_plans.map(r=>[r.student_id,r.data])),staff:[],
    reqs:(T.requests||[]).map(r=>({...r.data,id:r.id,sid:r.student_id,status:r.status})),follow:Object.fromEntries((T.followups||[]).map(r=>[r.id,r.data])),
    consent:Object.fromEntries((T.consents||[]).map(r=>[r.parent_id,r.data]))};
  T.marks.forEach(r=>{const e=D.marks[r.exam_id]=D.marks[r.exam_id]||{},s=e[r.student_id]=e[r.student_id]||{};s[r.subject]=r.value==='AB'?'AB':+r.value;});
  T.responses.forEach(r=>{(D.resp[r.exam_id]=D.resp[r.exam_id]||{})[r.student_id]=r.data;});
  R={...DEF_R,...(S.rules||{})};LOCKS=new Set(S.locks||[]);
  return D;}
function takeSnap(){const r=toRows();SNAP={};for(const [t,pk] of LV_TABLES)SNAP[t]=new Map(r[t].map(x=>[pkOf(x,pk),JSON.stringify(x)]));}
function syncNote(m,bad){const n=$('#syncNote');if(n){n.textContent=m;n.style.color=bad?'var(--danger)':'var(--muted)';}}
function liveSave(){if(!SB||!ME||!SNAP.settings)return;DIRTY=true;clearTimeout(SAVE_T);SAVE_T=setTimeout(flushSave,500);syncNote('Saving…');}
async function flushSave(){
  if(SAVING){SAVE_T=setTimeout(flushSave,300);return;}SAVING=true;DIRTY=false;
  const rows=toRows(),allow=LV_WRITE[ME.role],admin=ME.role==='sa'||ME.role==='ca',errs=[],gone={};
  for(const [t,pk] of LV_TABLES){const cur=new Map(rows[t].map(r=>[pkOf(r,pk),JSON.stringify(r)])),old=SNAP[t]||new Map();
    if((allow&&!allow.includes(t))||(admin&&t==='hw_plans')){SNAP[t]=cur;continue;}   /* not this person's to write */
    const ins=[],upd=[],del=[];
    for(const [k,v] of cur){if(!old.has(k))ins.push(JSON.parse(v));else if(old.get(k)!==v)upd.push([k,JSON.parse(v)]);}
    for(const k of old.keys())if(!cur.has(k))del.push(k);
    if(!ins.length&&!upd.length&&!del.length)continue;
    try{
      for(let i=0;i<ins.length;i+=500){const {error}=await SB.from(t).insert(ins.slice(i,i+500));if(error)throw error;}
      if(admin&&upd.length>20){   /* many changes (an import, a new term): 500 rows a request; admins may insert as well as update */
        for(let i=0;i<upd.length;i+=500){const part=upd.slice(i,i+500).map(x=>x[1]),{data,error}=await SB.from(t).upsert(part,{onConflict:pk}).select(pk);
          if(error)throw error;if(data.length<part.length)throw new Error('not allowed to change some '+t);}}
      else for(const [k,r] of upd){const {data,error}=await SB.from(t).update(r).match(matchOf(k,pk)).select(pk);if(error)throw error;if(!data.length)throw new Error('not allowed to change '+k.split('\u0001').join(' / '));}
      /* rows of a student, parent or exam removed just above are already gone (the server deletes them with it) */
      const left=del.filter(k=>{const m=matchOf(k,pk);return!Object.entries(LV_FK).some(([c,ft])=>m[c]!=null&&gone[ft]&&gone[ft].has(m[c]));});
      await delRows(t,pk,left);if(LV_FK_T.includes(t))gone[t]=new Set(del);
      SNAP[t]=cur;}
    catch(e){errs.push(`${t}: ${e.message||e}`);}}
  SAVING=false;
  if(errs.length){syncNote('Not saved: '+errs[0],true);console.warn('save errors',errs);}else if(!DIRTY)syncNote('Saved');
  return errs;}
/* deletes in groups: rows that share every key column but one go in one request, up to 100 at a time; for a two- or
   three-column key the column that gives the fewest requests is chosen (an import used to send 5,000 separate requests) */
async function delRows(t,pk,keys){if(!keys.length)return;const cols=pk.split(','),rows=keys.map(k=>k.split('\u0001'));let best=null;
  cols.forEach((c,j)=>{const groups=new Map();rows.forEach(v=>{const g=v.filter((_,i)=>i!==j).join('\u0001');if(!groups.has(g))groups.set(g,[]);groups.get(g).push(v[j]);});
    if(!best||groups.size<best.groups.size)best={j,groups};});
  const j=best.j,rest=cols.filter((_,i)=>i!==j);
  for(const [g,vals] of best.groups){const head=rest.length?Object.fromEntries(rest.map((c,i)=>[c,g.split('\u0001')[i]])):null;
    for(let i=0;i<vals.length;i+=100){let q=SB.from(t).delete();if(head)q=q.match(head);const {error}=await q.in(cols[j],vals.slice(i,i+100));if(error)throw error;}}}
async function flushNow(){clearTimeout(SAVE_T);while(SAVING)await new Promise(r=>setTimeout(r,100));return flushSave();}
addEventListener('beforeunload',e=>{if(LIVE&&(DIRTY||SAVING)){e.preventDefault();e.returnValue='';}});
/* f(query) adds a filter, e.g. q=>q.gte('day', '2026-11-01') */
async function fetchAll(t,f){let out=[],from=0;for(;;){let q=SB.from(t).select('*');if(f)q=f(q);const {data,error}=await q.range(from,from+999);if(error)throw error;out=out.concat(data);if(data.length<1000)return out;from+=1000;}}
const fetchIn=async(t,col,ids)=>{let out=[];for(let i=0;i<ids.length;i+=40)out=out.concat(await fetchAll(t,q=>q.in(col,ids.slice(i,i+40))));return out;};
/* load less (2026-12-02 load test, 5,000 students): admins and teachers get the last LV_RECENT days of attendance plus a
   per-student summary of the rest of the term (ATT_OLD, from att_summary), and the marks of recent or unpublished tests
   only (LV_MARKS = the tests whose marks are here); an older test's marks load when it is opened (loadExamMarks).
   Students and parents get only their own rows anyway (the server's rules), so they load everything of theirs. */
const LV_RECENT=45;let LV_MARKS=null,LV_ALLEX=new Set(),ATT_OLD={};
async function loadAll(){const T={},staff=!!ME&&['sa','ca','teacher'].includes(ME.role),cut=addDays(-LV_RECENT),later=staff?['marks','responses']:[];
  await Promise.all(LV_TABLES.filter(([t])=>!later.includes(t)).map(async([t])=>{try{T[t]=await fetchAll(t,staff&&t==='attendance'?q=>q.gte('day',cut):null);}
  catch(e){if(!LV_NEW.includes(t))throw e;T[t]=[];console.warn(`table ${t} not on the server yet: run academics_schema.sql again`,e);}}));
  LV_MARKS=null;ATT_OLD={};
  if(staff){const ids=T.exams.filter(r=>!r.published||String((r.data||{}).date||'')>=cut).map(r=>r.id);LV_MARKS=new Set(ids);LV_ALLEX=new Set(T.exams.map(r=>r.id));
    for(const t of later)T[t]=ids.length?await fetchIn(t,'exam_id',ids):[];
    const {data,error}=await SB.rpc('att_summary',{before:cut});
    if(error)console.warn('att_summary not on the server yet (run academics_schema.sql again): term attendance shows the last weeks only',error);
    else ATT_OLD=Object.fromEntries((data||[]).map(r=>[r.student_id,{P:r.p,A:r.a,L:r.l,N:r.n}]));}
  /* students and parents cannot read the attendance table (it names everyone absent): their own rows come from my_attendance() */
  if(ME&&(ME.role==='student'||ME.role==='parent')){const {data,error}=await SB.rpc('my_attendance');if(error)throw error;const by={};
    (data||[]).forEach(r=>{const x=by[r.id]=by[r.id]||{id:r.id,day:r.day,batch:r.batch,subject:r.subject,absent:[],data:{mine:true,late:[],na:[]}};
      if(r.status==='A')x.absent.push(r.student_id);else if(r.status==='L')x.data.late.push(r.student_id);else if(r.status==='N')x.data.na.push(r.student_id);});T.attendance=Object.values(by);}
  return T;}
async function loadStats(){STATS={};if(!(ME&&(ME.role==='student'||ME.role==='parent')))return;
  await Promise.all((DATA.exams||[]).filter(e=>e.published).map(async e=>{const {data}=await SB.rpc('exam_stats',{e:e.id});if(data)STATS[e.id]=data;}));DATA_V++;}
/* an older test opened by an admin or teacher: fetch its marks and answers, and count them as already saved */
const LV_LOADING=new Set();
async function loadExamMarks(eid){if(!LIVE||!LV_MARKS||LV_MARKS.has(eid)||LV_LOADING.has(eid))return;LV_LOADING.add(eid);
  try{await flushNow();const [mk,rs]=await Promise.all([fetchIn('marks','exam_id',[eid]),fetchIn('responses','exam_id',[eid])]);
    mk.forEach(r=>{const e=DATA.marks[r.exam_id]=DATA.marks[r.exam_id]||{},s=e[r.student_id]=e[r.student_id]||{};s[r.subject]=r.value==='AB'?'AB':+r.value;});
    rs.forEach(r=>{(DATA.resp[r.exam_id]=DATA.resp[r.exam_id]||{})[r.student_id]=r.data;});
    const rows=toRows();[['marks','exam_id,student_id,subject'],['responses','exam_id,student_id']].forEach(([t,pk])=>{SNAP[t]=new Map(rows[t].map(x=>[pkOf(x,pk),JSON.stringify(x)]));});
    LV_MARKS.add(eid);DATA_V++;}
  catch(e){syncNote('Could not load the marks: '+(e.message||e),true);}finally{LV_LOADING.delete(eid);}
  renderExams();}
/* a student or parent cannot read other students' marks: averages, highest and rank come from the server's exam_stats */
function liveStats(e,res){if(!LIVE||!ME||!(ME.role==='student'||ME.role==='parent'))return res;const S=STATS[e.id];if(!S)return res;
  /* the server sends the batch average, the top-25% line and the count; every total (for a rank) only if the institute shows ranks */
  const tots=(S.totals||[]).map(Number);res.ranked=tots.length?tots.map(t=>({tot:t})):(S.top!=null?[{tot:+S.top}]:[]);res.n=+S.n||tots.length;
  res.avg=S.avg!=null?+S.avg:0;res.q75=S.q75!=null?+S.q75:null;
  e.subjects.forEach(([s])=>{const x=(S.sub||{})[s];res.sub[s]={avg:x?+x.avg:0,top:x?+x.top:0};});
  res.rows.forEach(r=>{r.rank=tots.length&&!r.ab&&!r.missing?1+tots.filter(t=>t>r.tot).length:undefined;});return res;}
const roleOf=u=>u.role==='sa'?'sa':u.role==='ca'?'ca':u.role==='teacher'?'t:'+u.ref:u.role==='student'?'s:'+u.ref:'p:'+u.ref;
function applyLoaded(T,keepTab){
  DATA=fromRows(T);ensureData();takeSnap();
  const role=roleOf(ME);SESSION={role,at:Date.now(),dob:!!ME.must_change_password};ROLE=role;
  document.body.classList.remove('out');$('#login').hidden=true;$('#pwDlg').hidden=true;
  renderRoles();renderRules();renderData();SOL=null;
  const ok=restoreTT();applyRole(!keepTab);renderWho();
  if(!ok&&canEdit())generate(SEED,null,'No saved timetable yet: generated a draft. Check it, then press Publish.');
  else if(ok&&SOL.lost&&canEdit())renderAll(`${SOL.lost} saved lecture(s) no longer fit the data: generate again.`);
  syncNote('Saved');loadStats().then(()=>{if(Object.keys(STATS).length)renderAll();});}
async function afterSignIn(){
  const {data:{user}}=await SB.auth.getUser();if(!user){showLogin();return;}
  const {data:rows,error}=await SB.from('app_users').select('*').eq('id',user.id);
  if(error||!rows.length||!rows[0].active){await SB.auth.signOut();LMSG=error?'Could not reach the server: '+error.message:'This login is not set up yet, or it has been turned off. Ask the office.';showLogin();return;}
  ME=rows[0];const T=await loadAll();
  if(!T.centres.length){if(ME.role!=='sa'){await SB.auth.signOut();ME=null;LMSG='The institute has not set up the app yet. Try again later.';showLogin();return;}return askDemo();}
  applyLoaded(T);}
function askDemo(){const d=$('#pwDlg');d.hidden=false;
  d.innerHTML=`<div class="lgBox"><h2>The database is empty</h2><p class="muted">Load the demo data (4 centres, 11 teachers, 10 batches, 7 students, 2 parents, exams) to try the app on the server. Replace it later with the centre's real data in Data and Batches &amp; students.</p>
    <div class="row"><button class="btn" id="dmY">Load demo data</button><button class="btn ghost" id="dmN">Sign out</button></div><p class="note" id="dmMsg"></p></div>`;
  $('#dmN').onclick=signOutNow;
  $('#dmY').onclick=async()=>{$('#dmMsg').textContent='Loading the demo data into the database…';
    DATA=structuredClone(DEMO);DATA.students=structuredClone(DEMO_PEOPLE.students);DATA.parents=structuredClone(DEMO_PEOPLE.parents);
    DATA.students.forEach((s,i)=>{s.dob=DEMO_DOB[i];});DATA.plan={};R={...DEF_R};LOCKS=new Set();ensureData();
    SNAP={};for(const [t] of LV_TABLES)SNAP[t]=new Map();
    const errs=await flushSave();if(errs.length){$('#dmMsg').textContent='Not loaded: '+errs[0];return;}
    applyLoaded(await loadAll());};}
async function liveSubmit(ev){ev.preventDefault();
  const id=$('#lgId').value.trim(),pw=$('#lgPw')?$('#lgPw').value:'',keep=$('#lgKeep').checked,k=LMODE+':'+id.toLowerCase(),say=m=>{LMSG=m;$('#lgMsg').textContent=m;};
  if(!SB)return say('Still connecting to the server…');if(!id||!pw)return say('Enter your login and password.');
  const L=lockState(k);if(L.locked)return say(`Too many wrong tries. Try again in ${L.mins} minute(s), or ask the office to reset it.`);
  if(!navigator.onLine)return say('No internet connection. Connect and try again.');
  const login=LMODE==='parent'?id.replace(/\D/g,'').slice(-10):id;
  try{localStorage.setItem('acKeep',keep?'1':'0');}catch(e){}
  say('Signing in…');const {error}=await SB.auth.signInWithPassword({email:login.toLowerCase()+'@'+CONFIG.loginDomain,password:pw});
  if(error){if(/invalid/i.test(error.message)){const s=failed(k);return say(s.locked?`Too many wrong tries. This login is locked for ${LOCK_MIN} minutes.`:`Login or password is wrong. ${s.left} tr${s.left===1?'y':'ies'} left.`);}
    return say(/fetch|network/i.test(error.message)?'Could not reach the server. Check the internet connection and try again.':'Could not sign in: '+error.message);}
  cleared(k);say('Loading your data…');try{await afterSignIn();}catch(e){say('Could not load the data: '+(e.message||e));}}
function livePw(){const d=$('#pwDlg');d.hidden=false;
  d.innerHTML=`<div class="lgBox"><h2>Change password</h2><p class="muted">At least 8 characters, with letters and numbers, and not your date of birth.</p>
    <label>Current password<input type="password" id="pw0"></label><label>New password<input type="password" id="pw1"></label><label>New password again<input type="password" id="pw2"></label>
    <div class="row" style="margin-top:8px"><button class="btn" id="pwOk">Save</button><button class="btn ghost" id="pwNo">Cancel</button></div><p class="note" id="pwMsg" style="color:var(--bad)"></p></div>`;
  $('#pwNo').onclick=()=>d.hidden=true;
  $('#pwOk').onclick=async()=>{const a=$('#pw0').value,b=$('#pw1').value,c=$('#pw2').value,say=m=>$('#pwMsg').textContent=m;
    if(b.length<8||!/[a-z]/i.test(b)||!/\d/.test(b))return say('Use at least 8 characters with letters and numbers.');
    const S=ME.role==='student'?DATA.students.find(x=>x.id===ME.ref):null;if(S&&b===dobPw(S))return say('Do not use your date of birth.');
    if(b!==c)return say('The two new passwords are not the same.');if(a===b)return say('Choose a password different from the current one.');
    say('Saving…');const r1=await SB.auth.signInWithPassword({email:ME.login.toLowerCase()+'@'+CONFIG.loginDomain,password:a});if(r1.error)return say('The current password is wrong.');
    const r2=await SB.auth.updateUser({password:b});if(r2.error)return say('Could not change it: '+r2.error.message);
    await SB.rpc('password_changed');ME.must_change_password=false;SESSION.dob=false;d.hidden=true;renderWho();$('#msg').textContent='Password changed.';};}
async function liveLogins(){const el=$('#loginsCard');if(!canEdit()){el.hidden=true;return;}el.hidden=false;el.innerHTML='<h2>Logins</h2><p class="muted">Loading…</p>';
  /* every login's role and ref (light, all pages), but only the staff and the first logins listed by name */
  let data=[];try{for(let from=0;;from+=1000){const r=await SB.from('app_users').select('login,role,ref,name,active,must_change_password').order('role').order('login').range(from,from+999);if(r.error)throw r.error;data=data.concat(r.data);if(r.data.length<1000)break;}}
  catch(error){el.innerHTML=`<h2>Logins</h2><p class="muted">Could not load the logins: ${esc(error.message)}</p>`;return;}
  const byRole=data.reduce((m,u)=>(m[u.role]=(m[u.role]||0)+1,m),{}),shown=[...data.filter(u=>!['student','parent'].includes(u.role)),...data.filter(u=>['student','parent'].includes(u.role)).slice(0,100)];
  const has=new Set(data.map(u=>u.role+':'+u.ref)),noS=activeStudents().filter(s=>!has.has('student:'+s.id)),noT=DATA.teachers.filter(t=>!has.has('teacher:'+t.id)),noP=DATA.parents.filter(p=>!has.has('parent:'+p.id));
  const rl={sa:'Super Admin',ca:'Centre Admin',teacher:'Teacher',student:'Student',parent:'Parent'};
  el.innerHTML=`<h2>Logins</h2><p class="muted">Logins are made and reset on the office PC with <b>backend/admin/academics_admin.py</b>, which holds the secret key (it never goes in the app): <b>sync-logins</b> after adding people, <b>reset LOGIN</b> for a forgotten password. Students sign in with their roll number (first password: date of birth DDMMYYYY), parents with their mobile number, teachers with TCH001 and so on.</p>
    ${noS.length+noT.length+noP.length?`<p><span class="tag t-warn">No login yet</span> ${noS.length} student(s), ${noT.length} teacher(s), ${noP.length} parent(s): run <b>python academics_admin.py sync-logins</b>.</p>`:'<p><span class="tag t-ok">Everyone has a login</span></p>'}
    <p class="note">${Object.entries(byRole).map(([r,n])=>`${n} ${rl[r]||r}${n>1?'s':''}`).join(' · ')}${shown.length<data.length?` · showing all staff and the first 100 students and parents`:''}</p>
    <div class="tw"><table class="list"><tr><th>Name</th><th>Login</th><th>Role</th><th>Status</th></tr>${shown.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.login)}</td><td>${rl[u.role]||u.role}</td><td>${!u.active?'<span class="tag t-bad">off</span>':u.must_change_password?'<span class="tag t-warn">first password</span>':'<span class="tag t-ok">own password</span>'}</td></tr>`).join('')}</table></div>`;}
function liveBoot(){
  const sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  sc.onload=async()=>{
    const pick=()=>{try{return localStorage.getItem('acKeep')==='1'?localStorage:sessionStorage;}catch(e){return sessionStorage;}};
    const st={getItem:k=>{try{return pick().getItem(k);}catch(e){return null;}},setItem:(k,v)=>{try{pick().setItem(k,v);}catch(e){}},removeItem:k=>{try{localStorage.removeItem(k);sessionStorage.removeItem(k);}catch(e){}}};
    SB=window.supabase.createClient(CONFIG.supabaseUrl,CONFIG.supabaseKey,{auth:{storage:st,persistSession:true,autoRefreshToken:true}});
    const {data:{session}}=await SB.auth.getSession();
    if(session){try{await afterSignIn();}catch(e){LMSG='Could not load the data: '+(e.message||e);showLogin();}}
    else if(!$('#lgForm'))showLogin();};   /* the saved sign-in had expired: show the form instead of "Signing you in" */
  sc.onerror=()=>{LMSG='Could not reach the server. Check the internet connection, then open the app again.';showLogin();};
  document.head.appendChild(sc);
  $('#rfBtn').hidden=false;$('#rfBtn').onclick=async()=>{if(!ME)return;syncNote('Refreshing…');await flushNow();try{applyLoaded(await loadAll(),true);}catch(e){syncNote('Could not refresh: '+(e.message||e),true);}};}

