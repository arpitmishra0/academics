/* ======================= upload the timetable from Excel (admins) ======================= */
/* Two sheet layouts are read (first sheet of .xlsx / .xls / .ods, or a CSV):
   list: one row per lecture: Batch, Day, Period, Subject, Teacher (optional). Export CSV and the template use this layout.
   grid: one row per batch: a Batch column, then one column per slot named like "Mon P1"; a cell holds "Physics" or
         "Physics (Rao)". Empty cells are free periods.
   Every lecture must exist in the batch's weekly plan (Batches & students). Nothing changes until "Use this timetable". */
const normT=v=>String(v??'').toLowerCase().replace(/[^a-z0-9]/g,'');
const dayOf=v=>{const x=String(v??'').trim().toLowerCase().slice(0,3);return x.length<3?-1:DATA.days.findIndex(d=>d.toLowerCase().slice(0,3)===x);};
function periodOf(v){const raw=String(v??'').trim(),x=raw.toLowerCase().replace(/^(period|p)\s*/,'');if(!x)return -1;
  let i=DATA.periods.findIndex(p=>p.n.toLowerCase()===raw.toLowerCase()||p.n.replace(/^\D+/,'')===x.replace(/^0+(?=\d)/,''));
  if(i<0){const m=x.match(/^(\d{1,2})[:.](\d{2})/);if(m){const t=m[1].padStart(2,'0')+':'+m[2];i=DATA.periods.findIndex(p=>p.s===t);}}
  return i;}
function slotHead(c){const m=String(c??'').trim().match(/^([A-Za-z]{3,})[\s\-_\/.]*(?:p(?:eriod)?\s*)?(\d{1,2})$/i);if(!m)return -1;
  const d=dayOf(m[1]),p=periodOf(m[2]);return d<0||p<0?-1:d*DATA.periods.length+p;}
function teacherIs(T,v){const x=normT(v);if(!x)return true;const n=normT(T.name),bare=normT(T.name.replace(/^(mr|mrs|ms|dr|prof)\.?\s+/i,''));
  return n===x||bare===x||normT(T.id)===x||(x.length>=3&&(n.includes(x)||bare.startsWith(x)));}
const batchOf=(M,v)=>{const x=normT(v);return x?M.B.findIndex(b=>normT(b.name)===x||normT(b.id)===x):-1;};
function cellLesson(c){const t=String(c??'').trim();if(!t||/^(-|free|—)$/i.test(t))return null;
  const m=t.match(/^([^()\-\/,]+?)\s*(?:[(\-\/,]\s*([^)]*)\)?)?$/);return m?{sub:m[1].trim(),teacher:(m[2]||'').trim()}:{sub:t,teacher:''};}

/* the sheet's rows -> [{row, bi, s, sub, teacher}] or {err} */
function ttReadRows(M,rows){rows=rows.map(r=>(r||[]).map(c=>String(c??'').trim()));
  const hi=rows.findIndex(r=>r.some(c=>/^batch/i.test(c)));
  if(hi<0)return{err:'No header row with a "Batch" column found. Use the template, or a sheet with Batch, Day, Period, Subject columns, or Batch plus one column per slot (Mon P1, Mon P2 …).'};
  const H=rows[hi],col=re=>H.findIndex(c=>re.test(c)),bc=col(/^batch/i),dc=col(/^day/i),pc=col(/^(period|slot|p)$/i),sc=col(/^subject/i),tc=col(/^(teacher|faculty)/i);
  const slots=H.map(slotHead),out=[],skip=[];
  const bOf=(r,row)=>{const bi=batchOf(M,r[bc]);if(bi<0)skip.push(`row ${row}: no batch named "${r[bc]}"`);return bi;};
  if(dc>=0&&pc>=0&&sc>=0){
    rows.slice(hi+1).forEach((r,i)=>{const row=hi+i+2;if(!r.some(Boolean)||!r[sc])return;
      if(!r[dc]&&!r[pc])return;   /* a template line not given a day yet */
      const bi=bOf(r,row);if(bi<0)return;const d=dayOf(r[dc]),p=periodOf(r[pc]);
      if(d<0||p<0){skip.push(`row ${row}: day "${r[dc]}" / period "${r[pc]}" not recognised (days ${DATA.days.join(', ')}; periods ${DATA.periods.map(x=>x.n).join(', ')})`);return;}
      out.push({row,bi,s:d*M.P+p,sub:r[sc],teacher:tc>=0?r[tc]:''});});
  }else if(slots.some(s=>s>=0)){
    rows.slice(hi+1).forEach((r,i)=>{const row=hi+i+2;if(!r.some(Boolean)||!r[bc])return;const bi=bOf(r,row);if(bi<0)return;
      slots.forEach((s,ci)=>{if(s<0)return;const L=cellLesson(r[ci]);if(L)out.push({row,bi,s,...L});});});
  }else return{err:'The header row has a Batch column but no Day + Period + Subject columns and no slot columns like "Mon P1".'};
  return{list:out,skip};}

/* try the lectures on an empty board; nothing is changed */
function ttPlace(M,list){const st=newState(M),probs=[],keys=[];let n=0,clash=0;
  for(const x of list){const b=M.B[x.bi],s=x.s,at=`row ${x.row}: ${b.name} ${M.key(s)}`;
    if(!b.allowed[s]){const day=DATA.days[Math.floor(s/M.P)];probs.push(batchDayOk(b,day)?`${at} is outside the batch's time window`:`${at}: ${b.name} meets only ${DAY_SETS[daySetOf(b)].n}`);continue;}
    const cands=b.J.map((J,v)=>({J,v})).filter(({J})=>subMatch(x.sub,J.sub));
    if(!cands.length){probs.push(`${at}: no ${x.sub} in this batch's weekly plan`);continue;}
    const tm=cands.filter(({J})=>teacherIs(M.T[J.t],x.teacher));
    if(!tm.length){probs.push(`${at}: ${cands[0].J.sub} is taught by ${[...new Set(cands.map(c=>M.T[c.J.t].name))].join(' / ')} in the weekly plan, not "${x.teacher}"`);continue;}
    const cur=st.grid[x.bi*M.S+s];
    if(cur>=0){if(!tm.some(c=>c.v===cur))probs.push(`${at} already has ${b.J[cur].sub} (two lectures in one slot)`);continue;}   /* same = the other batch of a combined class */
    const pick=tm.find(c=>st.rem[x.bi][c.v]>0);
    if(!pick){probs.push(`${at}: more ${tm[0].J.sub} lectures than the weekly plan has (${tm[0].J.n} a week)`);continue;}
    const J=pick.J;
    if(J.cg){const busy=M.CG[J.cg].members.find(([mb])=>mb!==x.bi&&st.grid[mb*M.S+s]!==-2);
      if(busy){probs.push(`${at}: ${J.sub} is a combined class with ${M.B[busy[0]].name}, which is not free then`);continue;}}
    if(st.tBusy[J.t*M.S+s]>=0)clash++;
    put(M,st,x.bi,s,pick.v);n++;keys.push(`${b.id}|${M.key(s)}|${jKey(J)}`);}
  const left=M.B.reduce((a,b,bi)=>a+b.J.reduce((x,J,j)=>x+(!J.cg||J.lead?st.rem[bi][j]:0),0),0);
  return{st,n,probs,keys,clash,left};}

let TTUP=null;   /* {name, M, res, skip} waiting for "Use this timetable" */
function renderTTUpload(){const box=$('#ttUpBox');if(!TTUP||!canEdit()){box.hidden=true;box.innerHTML='';return;}box.hidden=false;
  if(TTUP.err){box.innerHTML=`<div class="bar bad" style="margin:0">${esc(TTUP.name)}: ${esc(TTUP.err)}</div><div class="row" style="margin-top:8px"><button class="btn ghost" id="ttUpNo">Close</button></div>`;
    $('#ttUpNo').onclick=()=>{TTUP=null;renderTTUpload();};return;}
  const {res,skip}=TTUP,all=[...skip,...res.probs];
  box.innerHTML=`<h2 style="margin:0 0 6px">Timetable from ${esc(TTUP.name)}</h2>
    <div class="bar ${res.n?(all.length||res.clash?'warn':'ok'):'bad'}" style="margin-bottom:8px">${res.n} lecture(s) can be placed.${all.length?` ${all.length} line(s) cannot (listed below).`:''}${res.clash?` ${res.clash} teacher clash(es): they are marked red on the board.`:''}${res.left?` ${res.left} lecture(s) of the weekly plans are not in the file: those slots stay empty${$('#ttLock').checked?'; add them to the file and upload again':''}.`:''}
    ${all.length?`<ul>${all.slice(0,40).map(p=>`<li>${esc(p)}</li>`).join('')}${all.length>40?`<li>… and ${all.length-40} more</li>`:''}</ul>`:''}</div>
    <div class="row">${res.n?'<button class="btn" id="ttUpGo">Use this timetable</button>':''}<button class="btn ghost" id="ttUpNo">Cancel</button><span class="note">It replaces the timetable on the board${LIVE?' for everyone':''}.</span></div>`;
  $('#ttUpNo').onclick=()=>{TTUP=null;renderTTUpload();};
  if(res.n)$('#ttUpGo').onclick=()=>{const {M}=TTUP,{st,keys,n}=res,sc=score(M,st);
    SOL={ok:true,M,st,ctx:{path:[],single:0,hidden:0,guess:0,back:0},before:sc,after:sc,swaps:0,ms:0,restarts:0,restored:true,lost:0,uploaded:true};
    LOCKS=new Set($('#ttLock').checked?keys:[]);TTUP=null;renderTTUpload();save();
    $('#msg').textContent=`Uploaded ${n} lecture(s) from Excel${LOCKS.size?' (locked)':''}.`;renderAll();roleCard();};}

$('#ttUpBtn').onclick=()=>{$('#ttFile').value='';$('#ttFile').click();};
$('#ttFile').onchange=async()=>{const f=$('#ttFile').files[0];if(!f)return;const M=model();
  if(M.errs.length){TTUP={name:f.name,err:'Fix the data first: '+M.errs[0]};renderTTUpload();return;}
  try{const r=ttReadRows(M,await fileRows(f));TTUP=r.err?{name:f.name,err:r.err}:{name:f.name,M,skip:r.skip,res:ttPlace(M,r.list)};}
  catch(err){TTUP={name:f.name,err:err.message};}
  renderTTUpload();$('#ttUpBox').scrollIntoView({block:'nearest'});};
$('#ttLock').onchange=()=>{if(TTUP)renderTTUpload();};
/* template: the board's lectures with their day and period, then every lecture still to place with day and period empty */
$('#ttTpl').onclick=()=>{const M=model(),st=SOL&&SOL.ok?SOL.st:null,q=v=>/[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v;
  const rows=[['Batch','Centre','Day','Period','Start','End','Subject','Teacher']];
  M.B.forEach((b,bi)=>{const used=b.J.map(()=>0);
    if(st&&SOL.M.B[bi]&&SOL.M.B[bi].id===b.id)for(let s=0;s<M.S;s++){const v=st.grid[bi*M.S+s];if(v<0||!b.J[v])continue;const J=b.J[v],p=DATA.periods[s%M.P];used[v]++;
      rows.push([b.name,M.C[b.c].name,DATA.days[Math.floor(s/M.P)],p.n,p.s,p.e,J.sub,M.T[J.t].name]);}
    b.J.forEach((J,j)=>{for(let k=used[j];k<J.n;k++)rows.push([b.name,M.C[b.c].name,'','','','',J.sub,M.T[J.t].name]);});});
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(c=>q(String(c))).join(',')).join('\r\n')],{type:'text/csv'}));
  a.download='timetable_template.csv';document.body.appendChild(a);a.click();a.remove();};
