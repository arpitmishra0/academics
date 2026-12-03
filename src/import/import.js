/* ======================= institute workbook: import and export (Super Admin, Data tab) =======================
   Reads templates/Institute_Data_Templates.xlsx as the institute filled it: Days & periods, Centres, Rooms, Travel,
   Teachers, Batches, Weekly plan, Combined classes, Students (with parents). Nothing changes until "Replace the data".
   Importing starts the term fresh: the timetable, exams, marks, attendance, leave, topics and homework trackers of the
   old data are cleared (they point at the old batches and students). Export writes the current data in the same layout. */
const WB_SHEETS={days:'Days & periods',centres:'Centres',rooms:'Rooms',travel:'Travel',teachers:'Teachers',batches:'Batches',plan:'Weekly plan',combos:'Combined classes',students:'Students'};
const WB_HEAD={centres:['Centre ID','Centre name','City'],rooms:['Centre ID','Room name','Seats'],travel:['From centre','To centre','Normal minutes','Peak minutes'],
  teachers:['Teacher ID','Name','Mobile','Subjects','Centres','Max lectures a day','Transport','Unavailable times'],
  batches:['Batch ID','Batch name','Class','Course','Centre ID','Periods allowed','Students (about)','Days (MWF or TTS)'],plan:['Batch ID','Subject','Lectures a week','Teacher ID'],
  combos:['ID','Name','Batch IDs','Subject','Lectures a week','Teacher ID'],
  students:['Roll number','Student name','Batch ID','Date of birth','School','Student mobile','Parent 1 name','Parent 1 relation','Parent 1 mobile','Parent 2 name','Parent 2 relation','Parent 2 mobile']};
let IMP=null,IMPMSG='';
const wbTxt=v=>v==null?'':String(v).trim();
const wbList=v=>wbTxt(v).split(/[,;]+/).map(s=>s.trim()).filter(Boolean);
const wbNum=v=>{const x=typeof v==='number'?v:parseFloat(wbTxt(v));return isFinite(x)?x:NaN;};
const wbMob=v=>{const d=(typeof v==='number'?String(Math.round(v)):wbTxt(v)).replace(/\D/g,'');return d.length>10?d.slice(-10):d;};
function wbTime(v){if(typeof v==='number'&&v>=0&&v<1){const m=Math.round(v*1440);return hm(m);}const m=wbTxt(v).match(/^(\d{1,2})[:.](\d{2})/);return m?m[1].padStart(2,'0')+':'+m[2]:'';}
function wbDate(v){if(typeof v==='number'&&v>1000){const d=XLSX.SSF.parse_date_code(v);return d?`${d.y}-${String(d.m).padStart(2,'0')}-${String(d.d).padStart(2,'0')}`:'';}
  const s=wbTxt(v);let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);if(m)return`${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m=s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/);return m?`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`:'';}
const okId=s=>/^[A-Za-z0-9][A-Za-z0-9_-]{0,19}$/.test(s);

/* the sheet's data rows below its heading row: [{row, v:[cells]}] with only the input columns, blank rows dropped */
function wbRows(wb,key,first,n,err){const ws=wb.Sheets[WB_SHEETS[key]];if(!ws){err.push(`Sheet "${WB_SHEETS[key]}" is missing.`);return[];}
  const aoa=XLSX.utils.sheet_to_json(ws,{header:1,defval:'',raw:true,blankrows:true}),start=XLSX.utils.decode_range(ws['!ref']||'A1').s.r;
  const hi=aoa.findIndex(r=>wbTxt(r[0]).toLowerCase()===first.toLowerCase());if(hi<0){err.push(`${WB_SHEETS[key]}: heading row "${first}" not found.`);return[];}
  return aoa.slice(hi+1).map((r,i)=>({row:start+hi+2+i,v:Array.from({length:n},(_,k)=>r[k]===undefined?'':r[k])})).filter(x=>x.v.some(c=>wbTxt(c)!==''));}

function readInstituteWorkbook(wb){const err=[],warn=[],E=(sheet,row,m)=>err.push(`${sheet} row ${row}: ${m}`),W=(sheet,row,m)=>warn.push(`${sheet} row ${row}: ${m}`);
  const D={centres:[],teachers:[],batches:[],combos:[],students:[],parents:[],travel:{},days:[],periods:[]};
  /* days and periods */
  const dws=wb.Sheets[WB_SHEETS.days];
  if(!dws)err.push('Sheet "Days & periods" is missing.');
  else{const aoa=XLSX.utils.sheet_to_json(dws,{header:1,defval:'',raw:true,blankrows:true}),hi=aoa.findIndex(r=>wbTxt(r[0]).toLowerCase()==='day');
    if(hi<0)err.push('Days & periods: heading row "Day" not found.');
    else aoa.slice(hi+1).forEach((r,i)=>{const row=hi+2+i,d=wbTxt(r[0]),yes=/^y/i.test(wbTxt(r[1])),pn=wbTxt(r[3]);
      if(d&&yes){const dd=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].find(x=>x.toLowerCase()===d.slice(0,3).toLowerCase());if(dd)D.days.push(dd);else E('Days & periods',row,`day "${d}" not recognised`);}
      if(pn){const s=wbTime(r[4]),e=wbTime(r[5]);if(!/^[A-Za-z0-9]{1,4}$/.test(pn))E('Days & periods',row,`period name "${pn}": use P1, P2 …`);
        else if(!s||!e)E('Days & periods',row,`${pn}: start and end as HH:MM`);else if(e<=s)E('Days & periods',row,`${pn}: ends before it starts`);
        else{if(D.periods.length&&s<D.periods.at(-1).e)E('Days & periods',row,`${pn} starts before the previous period ends`);D.periods.push({n:pn.toUpperCase(),s,e});}}});}
  if(!D.days.length)err.push('Days & periods: no teaching day marked Yes.');if(!D.periods.length)err.push('Days & periods: no periods.');
  const per=new Set(D.periods.map(p=>p.n)),dayOk=new Set(D.days);
  /* centres and rooms */
  wbRows(wb,'centres','Centre ID',3,err).forEach(({row,v})=>{const id=wbTxt(v[0]).toUpperCase();if(!okId(id))return E('Centres',row,`Centre ID "${v[0]}": letters and numbers only`);
    if(D.centres.some(c=>c.id===id))return E('Centres',row,`Centre ID ${id} used twice`);D.centres.push({id,name:wbTxt(v[1])||id,city:wbTxt(v[2])||'',roomList:[],rooms:0});});
  wbRows(wb,'rooms','Centre ID',3,err).forEach(({row,v})=>{const c=D.centres.find(x=>x.id===wbTxt(v[0]).toUpperCase()),cap=wbNum(v[2]);
    if(!c)return E('Rooms',row,`centre "${v[0]}" is not on the Centres sheet`);if(!(cap>0))return E('Rooms',row,'seats must be a number');
    c.roomList.push({name:wbTxt(v[1])||'Room '+(c.roomList.length+1),cap:Math.round(cap)});});
  D.centres.forEach(c=>{c.rooms=c.roomList.length;if(!c.rooms)err.push(`Rooms: centre ${c.id} has no rooms.`);});
  const cen=new Set(D.centres.map(c=>c.id));
  wbRows(wb,'travel','From centre',4,err).forEach(({row,v})=>{const a=wbTxt(v[0]).toUpperCase(),b=wbTxt(v[1]).toUpperCase(),n=wbNum(v[2]),p=wbNum(v[3]);
    if(!cen.has(a)||!cen.has(b))return E('Travel',row,'unknown centre ID');if(a===b)return E('Travel',row,'the same centre twice');
    if(!(n>=0))return E('Travel',row,'normal minutes must be a number');D.travel[pairKey(a,b)]={n:Math.round(n),p:Math.round(p>=0?p:n)};});
  /* teachers */
  wbRows(wb,'teachers','Teacher ID',8,err).forEach(({row,v})=>{const id=wbTxt(v[0]).toUpperCase();if(!okId(id))return E('Teachers',row,`Teacher ID "${v[0]}": letters and numbers only`);
    if(D.teachers.some(t=>t.id===id))return E('Teachers',row,`Teacher ID ${id} used twice`);
    const subjects=wbList(v[3]),centres=wbList(v[4]).map(x=>x.toUpperCase()),mx=wbNum(v[5]),mob=wbMob(v[2]),off=[],offWhy={};
    if(!wbTxt(v[1]))E('Teachers',row,'name missing');if(!subjects.length)E('Teachers',row,'no subjects');
    centres.filter(c=>!cen.has(c)).forEach(c=>E('Teachers',row,`centre ${c} is not on the Centres sheet`));if(!centres.length)E('Teachers',row,'no centres');
    if(wbTxt(v[2])&&mob.length!==10)W('Teachers',row,'mobile is not 10 digits');
    wbList(v[7]).forEach(k=>{const m=k.match(/^([A-Za-z]{3})[a-z]*\s*[-\s]\s*(P?\d{1,2})$/i);if(!m)return E('Teachers',row,`unavailable time "${k}": write like Wed-P4`);
      const d=m[1][0].toUpperCase()+m[1].slice(1,3).toLowerCase(),p=(/^p/i.test(m[2])?m[2]:'P'+m[2]).toUpperCase();
      if(!dayOk.has(d)||!per.has(p))return E('Teachers',row,`unavailable time "${k}": no such teaching day or period`);const key=`${d}-${p}`;if(!off.includes(key)){off.push(key);offWhy[key]='Fixed unavailable time';}});
    D.teachers.push({id,name:wbTxt(v[1])||id,mobile:mob,subjects,centres,maxDay:mx>0?Math.round(mx):D.periods.length,transport:/^pub/i.test(wbTxt(v[6]))?'public':'own',off,offWhy});});
  const tch=new Map(D.teachers.map(t=>[t.id,t]));
  /* batches and weekly plan */
  wbRows(wb,'batches','Batch ID',8,err).forEach(({row,v})=>{const id=wbTxt(v[0]).toUpperCase();if(!okId(id))return E('Batches',row,`Batch ID "${v[0]}": letters, numbers and - only`);
    if(D.batches.some(b=>b.id===id))return E('Batches',row,`Batch ID ${id} used twice`);const c=wbTxt(v[4]).toUpperCase();if(!cen.has(c))return E('Batches',row,`centre "${v[4]}" is not on the Centres sheet`);
    const ps=wbList(v[5]).map(x=>(/^p/i.test(x)?x:'P'+x).toUpperCase()),bad=ps.filter(p=>!per.has(p));if(bad.length)E('Batches',row,`periods ${bad.join(', ')} are not on Days & periods`);
    const cls=wbTxt(v[2]),course=wbTxt(v[3]);if(cls&&!CLASSES.includes(cls))W('Batches',row,`class "${cls}" is not in the list`);
    /* classes are on alternate days only: MWF or TTS (an older template had no Days column: column H held a number) */
    const days=parseDaySet(v[7]);if(days==null)E('Batches',row,typeof v[7]==='number'||!wbTxt(v[7])?'Days missing: write MWF or TTS in the Days column (use the latest template)':`days "${wbTxt(v[7])}": write MWF or TTS`);
    D.batches.push({id,name:wbTxt(v[1])||id,cls:cls||'11',course:course||'JEE',centre:c,days:days||'all',periods:ps.length?ps:D.periods.map(p=>p.n),strength:Math.max(1,Math.round(wbNum(v[6])||35)),needs:[]});});
  const bat=new Map(D.batches.map(b=>[b.id,b]));
  wbRows(wb,'plan','Batch ID',4,err).forEach(({row,v})=>{const b=bat.get(wbTxt(v[0]).toUpperCase()),sub=wbTxt(v[1]),n=wbNum(v[2]),t=tch.get(wbTxt(v[3]).toUpperCase());
    if(!b)return E('Weekly plan',row,`batch "${v[0]}" is not on the Batches sheet`);if(!sub)return E('Weekly plan',row,'subject missing');
    if(!(n>0))return E('Weekly plan',row,'lectures a week must be a number');if(!t)return E('Weekly plan',row,`teacher "${v[3]}" is not on the Teachers sheet`);
    const s=t.subjects.find(x=>x.toLowerCase()===sub.toLowerCase());if(!s)return E('Weekly plan',row,`${t.name} does not teach ${sub} (Teachers sheet)`);
    if(!t.centres.includes(b.centre))return E('Weekly plan',row,`${t.name} does not go to ${b.centre}`);if(b.needs.some(x=>x[0]===s))return E('Weekly plan',row,`${s} listed twice for ${b.id}`);
    b.needs.push([s,Math.round(n),t.id]);});
  D.batches.forEach(b=>{if(!b.needs.length)warn.push(`Batches: ${b.id} has no weekly plan (no lectures).`);});
  wbRows(wb,'combos','ID',6,err).forEach(({row,v})=>{const id=wbTxt(v[0]).toUpperCase(),bs=wbList(v[2]).map(x=>x.toUpperCase()),t=tch.get(wbTxt(v[5]).toUpperCase()),n=wbNum(v[4]);
    if(!okId(id))return E('Combined classes',row,'ID: letters and numbers only');if(bs.length<2)return E('Combined classes',row,'list at least two batches');
    const miss=bs.filter(b=>!bat.has(b));if(miss.length)return E('Combined classes',row,`batches ${miss.join(', ')} are not on the Batches sheet`);
    if(new Set(bs.map(b=>bat.get(b).centre)).size>1)return E('Combined classes',row,'all batches must be at the same centre');
    if(!t)return E('Combined classes',row,`teacher "${v[5]}" is not on the Teachers sheet`);if(!(n>0))return E('Combined classes',row,'lectures a week must be a number');
    D.combos.push({id,name:wbTxt(v[1])||id,batches:bs,sub:wbTxt(v[3]),n:Math.round(n),t:t.id});});
  /* students and parents (a parent is one login per mobile: two children, one mobile) */
  /* new internal IDs continue after the old ones, so a login made for an old student or parent never opens a new person */
  const rolls=new Set(),pByMob=new Map(),maxN=(arr,pre)=>Math.max(0,...arr.map(x=>String(x.id).startsWith(pre)?+String(x.id).slice(1)||0:0));
  let sn=maxN(DATA.students||[],'S'),gn=maxN(DATA.parents||[],'G');
  wbRows(wb,'students','Roll number',12,err).forEach(({row,v})=>{const name=wbTxt(v[1]);if(!name)return E('Students',row,'student name missing');
    const b=bat.get(wbTxt(v[2]).toUpperCase());if(!b)return E('Students',row,`batch "${v[2]}" is not on the Batches sheet`);
    const dob=wbDate(v[3]);if(!dob)return E('Students',row,`${name}: date of birth missing or not a date (DD-MM-YYYY)`);
    const roll=wbTxt(v[0]).toUpperCase();if(roll&&rolls.has(roll))return E('Students',row,`roll number ${roll} used twice`);if(roll)rolls.add(roll);
    const m1=wbMob(v[8]),m2=wbMob(v[11]);if(wbTxt(v[8])&&m1.length!==10)return E('Students',row,`${name}: parent 1 mobile must be 10 digits`);
    if(!m1)W('Students',row,`${name}: no parent mobile, so no parent login`);if(wbTxt(v[11])&&m2.length!==10)return E('Students',row,`${name}: parent 2 mobile must be 10 digits`);
    if(name==='Aarav M.'&&m1==='9824000101')W('Students',row,'this is the example row: delete it if it is not a real student');
    const s={id:'S'+(++sn),name,batch:b.id,dob,school:wbTxt(v[4]),mobile:wbMob(v[5]),roll,status:'active'};D.students.push(s);
    [[v[6],v[7],m1],[v[9],v[10],m2]].forEach(([pn,rel,mob])=>{if(!mob)return;let p=pByMob.get(mob);
      if(!p){p={id:'G'+(++gn),name:wbTxt(pn)||'Parent',rel:['Mother','Father','Guardian'].find(x=>x.toLowerCase()===wbTxt(rel).toLowerCase())||'Guardian',mobile:mob,wards:[]};pByMob.set(mob,p);D.parents.push(p);}
      if(!p.wards.includes(s.id))p.wards.push(s.id);});});
  /* roll numbers the app gives: centre + 26 + running number, after the ones the institute gave */
  const next={};D.students.forEach(x=>{const m=(x.roll||'').match(/^(.*-)(\d+)$/);if(m)next[m[1]]=Math.max(next[m[1]]||1,+m[2]+1);});
  D.students.filter(s=>!s.roll).forEach(s=>{const pre=bat.get(s.batch).centre+'26-',n=next[pre]||1;next[pre]=n+1;s.roll=pre+String(n).padStart(4,'0');});
  if(!D.students.length)warn.push('Students: no students (you can add them later).');
  if(D.teachers.some(t=>t.id==='T1'&&t.name==='R. Rao'))warn.push('Teachers: the example teacher R. Rao (T1) is still there: delete it if it is not real.');
  /* the timetable's own checks on the new data */
  if(!err.length){const keep=DATA;try{DATA={...structuredClone(DATA),...D};const M=model();M.errs.forEach(e=>err.push('Timetable data: '+e));
      prechecks(M).filter(x=>x.bad).forEach(x=>warn.push('Too tight for a timetable: '+x.t));}finally{DATA=keep;}}
  return{D,err,warn};}

function applyInstituteData(D){const keepCal=(DATA.cal||[]).filter(c=>!(c.batches||[]).length&&c.type!=='extra'&&(!c.centre||D.centres.some(x=>x.id===c.centre)));
  DATA={...DATA,...D,colors:DATA.colors,plan:{},exams:[],marks:{},keys:{},resp:{},leaves:[],topics:{},daily:{},att:{},hw:[],subs:{},cal:keepCal,notes:DATA.notes||[],
    reqs:[],follow:{},consent:{},   /* requests, follow-ups and consent belong to the old students and parents */
    tt:null,ttDraft:null,ttVer:[],staff:DATA.staff||[]};
  allSubjects().forEach(s=>{if(!DATA.colors[s])DATA.colors[s]=['#3E6FB5','#1E8F55','#B26A00','#8E44AD','#0F8B8D','#C0392B','#2C3E50','#D35400'][Object.keys(DATA.colors).length%8];});
  LOCKS.clear();SOL=null;ensureData();save();renderRoles();renderData();renderSettings();renderAll();}

function renderImport(){const el=$('#impCard');if(!el)return;if(ROLE!=='sa'){el.hidden=true;return;}el.hidden=false;
  let box='';if(IMP){const {D,err,warn}=IMP,n=(a,l)=>`<div><b>${a}</b><span>${l}</span></div>`;
    box=`<div style="margin-top:10px"><b>${esc(IMP.name)}</b><div class="kpi">${n(D.days.length,'teaching days')}${n(D.periods.length,'periods')}${n(D.centres.length,'centres')}${n(D.centres.reduce((a,c)=>a+c.rooms,0),'rooms')}${n(D.teachers.length,'teachers')}${n(D.batches.length,'batches')}${n(D.batches.reduce((a,b)=>a+b.needs.length,0),'weekly plan rows')}${n(D.combos.length,'combined classes')}${n(D.students.length,'students')}${n(D.parents.length,'parent logins')}</div>
      ${err.length?`<div class="bar bad" style="margin-top:8px"><b>${err.length} problem(s) to fix in the workbook first:</b><ul>${err.slice(0,60).map(x=>`<li>${esc(x)}</li>`).join('')}${err.length>60?`<li>… and ${err.length-60} more</li>`:''}</ul></div>`:''}
      ${warn.length?`<div class="bar warn" style="margin-top:8px"><b>${warn.length} warning(s):</b><ul>${warn.slice(0,40).map(x=>`<li>${esc(x)}</li>`).join('')}${warn.length>40?`<li>… and ${warn.length-40} more</li>`:''}</ul></div>`:''}
      ${err.length?'':`<p class="note" style="margin-top:8px"><b>This starts the term fresh.</b> The centres, rooms, teachers, batches, students and parents are replaced. The timetable, exams, marks, attendance, leave, topics and homework trackers of the current data are cleared, because they belong to the old batches and students. Holidays and posted notices are kept.${LIVE?' Afterwards run <b>python academics_admin.py sync-logins</b> on the office PC to make the logins.':''}</p>
        <div class="row"><label class="row" style="gap:6px"><input type="checkbox" id="impSure"> I understand, replace the data</label><button class="btn" id="impGo" disabled>Replace the data with this workbook</button><button class="btn ghost" id="impNo">Cancel</button></div>`}
      ${err.length?'<div class="row" style="margin-top:8px"><button class="btn ghost" id="impNo">Close</button></div>':''}</div>`;}
  el.innerHTML=`<h2>Institute workbook</h2><p class="muted">Fill <b>Institute_Data_Templates.xlsx</b> (from the office) with the institute's centres, rooms, travel, teachers, batches, weekly plan and students, then pick it here. You see every problem by sheet and row before anything changes. Needs internet once to load the Excel reader.</p>
    <div class="row"><input type="file" id="impFile" accept=".xlsx,.xls"><button class="btn ghost" id="impExp">Download the current data as a workbook</button><span class="note">${esc(IMPMSG)}</span></div>${box}`;
  $('#impFile').onchange=async()=>{const f=$('#impFile').files[0];if(!f)return;IMPMSG='Reading…';renderImport();
    try{const X=await loadXlsx(),wb=X.read(await f.arrayBuffer(),{type:'array'});IMP={name:f.name,...readInstituteWorkbook(wb)};IMPMSG='';}catch(e){IMP=null;IMPMSG='Could not read it: '+e.message;}renderImport();};
  $('#impExp').onclick=async()=>{try{await exportInstituteWorkbook();IMPMSG='Downloaded.';}catch(e){IMPMSG='Could not make it: '+e.message;}renderImport();};
  if($('#impNo'))$('#impNo').onclick=()=>{IMP=null;renderImport();};
  if($('#impSure'))$('#impSure').onchange=()=>{$('#impGo').disabled=!$('#impSure').checked;};
  if($('#impGo'))$('#impGo').onclick=()=>{const D=IMP.D;applyInstituteData(D);IMP=null;
    /* live: older attendance was never loaded (load less), so clear it on the server too; the new term starts empty */
    if(LIVE){LV_MARKS=null;ATT_OLD={};flushNow().then(()=>SB.from('attendance').delete().lt('day',addDays(-LV_RECENT))).then(r=>{if(r&&r.error)console.warn('old attendance not cleared',r.error);});}
    IMPMSG=`Imported ${D.centres.length} centres, ${D.teachers.length} teachers, ${D.batches.length} batches, ${D.students.length} students. Next: Timetable → Upload from Excel / CSV, check it, then Publish.`;renderImport();};}

/* the current data in the template's layout (no checks or dropdowns: for a backup, or to edit and import again) */
async function exportInstituteWorkbook(){const X=await loadXlsx(),wb=X.utils.book_new(),add=(key,note,rows)=>{const ws=X.utils.aoa_to_sheet([[note],WB_HEAD[key],...rows]);X.utils.book_append_sheet(wb,ws,WB_SHEETS[key]);};
  const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],dp=[['Teaching days and periods'],['Day','Teaching day?','','Period','Start (HH:MM)','End (HH:MM)']];
  days.forEach((d,i)=>{const p=DATA.periods[i];dp.push([d,DATA.days.includes(d)?'Yes':'No','',p?p.n:'',p?p.s:'',p?p.e:'']);});
  DATA.periods.slice(7).forEach(p=>dp.push(['','','',p.n,p.s,p.e]));
  X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(dp),WB_SHEETS.days);
  add('centres','One row per centre.',DATA.centres.map(c=>[c.id,c.name,c.city||'']));
  add('rooms','One row per room.',DATA.centres.flatMap(c=>(c.roomList||[]).map(r=>[c.id,r.name,r.cap])));
  add('travel','Minutes between centres.',Object.entries(DATA.travel||{}).map(([k,v])=>{const [a,b]=k.split('|');return[a,b,v.n,v.p];}));
  add('teachers','One row per teacher.',DATA.teachers.map(t=>[t.id,t.name,t.mobile||'',t.subjects.join(', '),t.centres.join(', '),t.maxDay||'',t.transport==='public'?'Public':'Own',(t.off||[]).filter(k=>!((t.offWhy||{})[k]||'').includes('leave ')).join(', ')]));
  add('batches','One row per batch.',DATA.batches.map(b=>[b.id,b.name,b.cls||'',b.course||'',b.centre,(b.periods||[]).join(', '),b.strength||'',DAY_CHOICES.includes(daySetOf(b))?daySetOf(b):'']));
  add('plan','One row per batch and subject.',DATA.batches.flatMap(b=>b.needs.map(([s,n,t])=>[b.id,s,n,t])));
  add('combos','Batches that sit together for a subject.',(DATA.combos||[]).map(c=>[c.id,c.name,c.batches.join(', '),c.sub,c.n,c.t]));
  add('students','One row per student.',activeStudents().map(s=>{const ps=DATA.parents.filter(p=>p.wards.includes(s.id)),dob=s.dob?s.dob.slice(8,10)+'-'+s.dob.slice(5,7)+'-'+s.dob.slice(0,4):'';
    return[s.roll||'',s.name,s.batch,dob,s.school||'',s.mobile||'',ps[0]?ps[0].name:'',ps[0]?ps[0].rel||'':'',ps[0]?ps[0].mobile:'',ps[1]?ps[1].name:'',ps[1]?ps[1].rel||'':'',ps[1]?ps[1].mobile:''];}));
  X.writeFile(wb,'institute_data_'+addDays(0)+'.xlsx');}
