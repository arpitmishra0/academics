/* ======================= data migration for older saved data ======================= */
function ensureData(){
  DATA.centres.forEach(c=>{if(!Array.isArray(c.roomList))c.roomList=Array.from({length:+c.rooms||1},(_,i)=>({name:'Room '+(i+1),cap:50}));c.rooms=c.roomList.length;});
  DATA.batches.forEach(b=>{if(!b.strength)b.strength=35;
    if(!b.cls){const n=b.name;b.cls=/^XII/.test(n)?'12':/^XI/.test(n)?'11':/Dropper/.test(n)?'Dropper':/ IX/.test(n)?'9':/ X\b/.test(n)?'10':'11';}
    if(!b.course)b.course=/NEET/.test(b.name)?'NEET':/Foundation/.test(b.name)?'Foundation':'JEE';});
  DATA.travel=DATA.travel||{};DATA.centres.forEach((a,i)=>DATA.centres.forEach((b,j)=>{if(j<=i)return;const k=pairKey(a.id,b.id);if(!DATA.travel[k])DATA.travel[k]=defTravel(a,b);}));
  DATA.colors={...SUBJ,...(DATA.colors||{})};
  if(!DATA.plan){DATA.plan={};const t=todayIdx()>5?0:todayIdx(),dd=k=>Math.min(5,t+k);
    DATA.plan.S1={items:[{id:'I1',sub:'Physics',title:'DPP 4: projectile motion, Q1–15',due:dd(1),est:60,prio:'high',status:'todo'},{id:'I2',sub:'Maths',title:'Exercise 3.2, odd questions',due:dd(1),est:45,prio:'normal',status:'todo'},{id:'I3',sub:'Chemistry',title:'Revise mole concept notes',due:dd(2),est:30,prio:'normal',status:'todo'},{id:'I4',sub:'School',title:'English essay',due:dd(0),est:45,prio:'normal',status:'todo'}],prefs:{school:true,schoolFrom:'07:30',schoolTo:'13:30',dayStart:'06:00',dayEnd:'22:00',travel:20,brk:10},plans:{}};}
  DATA.leaves=DATA.leaves||[];DATA.topics=DATA.topics||{};DATA.hw=DATA.hw||[];DATA.subs=DATA.subs||{};DATA.combos=DATA.combos||[];
  DATA.students=DATA.students||structuredClone(DEMO_PEOPLE.students);DATA.parents=DATA.parents||structuredClone(DEMO_PEOPLE.parents);
  DATA.students.forEach(st=>{if(!st.status)st.status='active';if(!st.roll){const b=DATA.batches.find(x=>x.id===st.batch);st.roll=(b?b.centre:'ST')+'26-'+String(+st.id.slice(1)).padStart(4,'0');}});
  DATA.parents.forEach((pp,i)=>{pp.name=String(pp.name).replace(/\s*\(.*\)\s*$/,'');if(!pp.mobile)pp.mobile='98240001'+String(i+1).padStart(2,'0');});
  DATA.teachers.forEach(t=>{if(!t.transport)t.transport=t.id==='T10'?'public':'own';t.offWhy=t.offWhy||{};(t.off||[]).forEach(k=>{if(!t.offWhy[k])t.offWhy[k]='Fixed unavailable time';});});
  /* after students and parents exist (a first visit has no saved data) */
  /* publish / calendar / one-day changes / attendance / posted notices (added 2026-11-27) */
  if(DATA.tt&&!DATA.tt.v){DATA.tt.v=1;DATA.tt.log=DATA.tt.log||[];}
  if(!DATA.cal)DATA.cal=LIVE?[]:[{id:'Kd1',type:'test',from:addDays(9-todayIdx()),to:addDays(9-todayIdx()),centre:'ALK',batches:['XI-JA','XI-JB'],pFrom:'P4',pTo:'P5',title:'Unit test 3 (demo)',by:'Super Admin',at:new Date().toISOString()},
    {id:'Kd2',type:'holiday',from:addDays(12-todayIdx()),to:addDays(12-todayIdx()),centre:'',batches:[],pFrom:'',pTo:'',title:'Festival holiday (demo)',by:'Super Admin',at:new Date().toISOString()}];
  DATA.daily=DATA.daily||{};DATA.att=DATA.att||{};DATA.notes=DATA.notes||[];pruneDaily();
  if(!LIVE)ensureLogins();DATA.staff=DATA.staff||[];if(!DATA.exams)demoExams();if(!DATA.keys)demoKeys();DATA.resp=DATA.resp||{};DATA.marks=DATA.marks||{};
  /* requests from students/parents, follow-ups on the Needs-attention list, parents' consent (added 2026-12-01) */
  DATA.reqs=DATA.reqs||[];DATA.follow=DATA.follow||{};DATA.consent=DATA.consent||{};
  /* demo only (2026-12-03): alternate days for the demo batches saved before the rule, with the lectures that fit 3 days */
  if(!LIVE&&!DATA.alt3){DATA.alt3=true;R.perDay=Math.max(+R.perDay||1,2);   /* 3 class days: up to 2 lectures of a subject a day */
    DATA.batches.forEach(b=>{const d=DEMO.batches.find(x=>x.id===b.id);if(d&&d.days){b.days=d.days;b.needs=structuredClone(d.needs);}});}
}

