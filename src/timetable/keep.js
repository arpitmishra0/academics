/* ======================= the timetable is kept (demo: this device; live: the server) =======================
   Admins work on a DRAFT (DATA.ttDraft): generating, uploading, moving and fixing change only the draft.
   "Publish" makes it the timetable everyone sees (DATA.tt), keeps the version (DATA.ttVer) and logs what changed for each
   batch and teacher, which becomes their notices. Teachers, students and parents only ever see the published version. */
function slotOf(M,k){const [d,p]=k.split('-'),di=DATA.days.indexOf(d),pi=DATA.periods.findIndex(x=>x.n===p);return di<0||pi<0?-1:di*M.P+pi;}
function ttLessons(){if(!SOL||!SOL.ok)return null;const {M,st}=SOL,out=[];
  M.B.forEach((b,bi)=>{for(let s=0;s<M.S;s++){const v=st.grid[bi*M.S+s];if(v>=0)out.push(`${b.id}|${M.key(s)}|${jKey(b.J[v])}`);}});return out;}
const sameL=(a,b)=>!!a&&!!b&&a.length===b.length&&[...a].sort().join('\n')===[...b].sort().join('\n');
/* the lessons this person's board shows: an admin's draft, otherwise the published timetable */
const boardLessons=()=>(canEdit()&&DATA.ttDraft&&DATA.ttDraft.lessons)||(DATA.tt&&DATA.tt.lessons)||null;
function restoreTT(L){L=L||boardLessons();if(!L||!L.length)return false;const M=model();if(M.errs.length)return false;
  const st=newState(M),bi=Object.fromEntries(M.B.map((b,i)=>[b.id,i]));let lost=0;
  for(const k of L){const [bid,sk,jk]=k.split('|'),b=bi[bid],s=b==null?-1:slotOf(M,sk);if(b==null||s<0){lost++;continue;}
    const cur=st.grid[b*M.S+s];if(cur>=0)continue;   /* a combined class already placed this row */
    const v=M.B[b].J.findIndex(J=>jKey(J)===jk);if(v<0||cur===-1){lost++;continue;}put(M,st,b,s,v);}
  const sc=score(M,st);SOL={ok:true,M,st,ctx:{path:[],single:0,hidden:0,guess:0,back:0},before:sc,after:sc,swaps:0,ms:0,restarts:0,restored:true,lost};return true;}
/* switching role (demo "View as", or after sign-in): show the right board */
function boardForRole(){const want=boardLessons();if(!want){if(!canEdit())SOL=null;return;}
  const cur=SOL&&SOL.ok?ttLessons():null;if(cur&&sameL(cur,want))return;restoreTT(want);}
function persistTT(){if(!canEdit()||!SOL||!SOL.ok||(LIVE&&!ME))return;const L=ttLessons();if(!L)return;
  if(DATA.ttDraft&&sameL(DATA.ttDraft.lessons,L))return;
  if(DATA.tt&&sameL(DATA.tt.lessons,L)){if(DATA.ttDraft){DATA.ttDraft=null;save();}return;}   /* back to what is published */
  DATA.ttDraft={lessons:L,at:nowStr(),by:roleName()};save();}

/* what changed between two versions, as short lines per batch and per teacher */
function ttDiff(a,b){const A=new Set(a),B=new Set(b),M=model(),out={b:{},t:{},n:0};
  const gone=a.filter(k=>!B.has(k)),added=b.filter(k=>!A.has(k));out.n=gone.length+added.length;
  const grp={};const g=(k,side)=>{const [bid,sk,jk]=k.split('|');(grp[bid+'|'+jk]=grp[bid+'|'+jk]||{bid,jk,g:[],a:[]})[side].push(sk.replace('-',' '));};
  gone.forEach(k=>g(k,'g'));added.forEach(k=>g(k,'a'));
  const push=(o,k,m)=>{(o[k]=o[k]||[]).push(m);};
  Object.values(grp).forEach(({bid,jk,g:G,a:Ad})=>{const sub=jk.split('+')[0],bb=M.B.find(x=>x.id===bid),J=bb&&bb.J.find(j=>jKey(j)===jk),tid=J?M.T[J.t].id:null;
    const lines=[];const n=Math.min(G.length,Ad.length);for(let i=0;i<n;i++)lines.push(`${sub}: ${G[i]} → ${Ad[i]}`);
    G.slice(n).forEach(x=>lines.push(`${sub}: no longer on ${x}`));Ad.slice(n).forEach(x=>lines.push(`${sub}: new lecture on ${x}`));
    lines.forEach(l=>{push(out.b,bid,l);if(tid)push(out.t,tid,`${bb?bb.name:bid} ${l}`);});});
  return out;}
function draftChanges(){if(!DATA.ttDraft)return 0;return DATA.tt?ttDiff(DATA.tt.lessons,DATA.ttDraft.lessons).n:DATA.ttDraft.lessons.length;}
function publishTT(note,force){if(!force&&!canEdit())return'Only admins publish.';const L=SOL&&SOL.ok?ttLessons():null;if(!L||!L.length)return'Nothing to publish yet.';
  const old=DATA.tt&&DATA.tt.lessons||[],first=!old.length,ch=first?{b:{},t:{},n:L.length}:ttDiff(old,L);
  if(!first&&!ch.n){DATA.ttDraft=null;save();return'Nothing has changed since the last publish.';}
  const v=((DATA.tt&&DATA.tt.v)||0)+1,at=new Date().toISOString(),by=roleName();
  const log=[{v,at,by,note:note||'',first,b:ch.b,t:ch.t,n:ch.n},...((DATA.tt&&DATA.tt.log)||[])].slice(0,15);
  DATA.tt={lessons:L,at:nowStr(),by,v,log};DATA.ttDraft=null;
  DATA.ttVer=[{v,at,by,note:note||'',lessons:L},...(DATA.ttVer||[]).filter(x=>x.v!==v)].slice(0,10);
  save();return`Published version ${v}${first?'':`: ${ch.n} change(s)`}. Teachers, students and parents now see it${first?'':' and get a notice of what changed for them'}.`;}

function renderPub(){const w=$('#pubWrap');if(!canEdit()||!SOL||!SOL.ok){w.hidden=true;return;}w.hidden=false;
  const n=draftChanges(),pub=DATA.tt;
  $('#pubNote').innerHTML=!pub?'<span class="tag t-warn">not published yet</span>':n?`<span class="tag t-warn">${n} change(s) not published</span>`:`<span class="tag t-ok">published v${pub.v||1}</span>`;
  $('#pubBtn').disabled=!!pub&&!n;
  $('#verSel').innerHTML='<option value="">Earlier versions…</option>'+(DATA.ttVer||[]).map(x=>`<option value="${x.v}">v${x.v} · ${esc(fmtAt(x.at))} · ${esc(x.by)}${x.note?' · '+esc(x.note):''}</option>`).join('');}
const fmtAt=iso=>{const d=new Date(iso);return isNaN(d)?String(iso||''):d.toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});};
$('#pubBtn').onclick=()=>{const m=publishTT();renderAll();$('#msg').textContent=m;};
$('#verSel').onchange=()=>{const x=(DATA.ttVer||[]).find(y=>String(y.v)===$('#verSel').value);if(!x)return;
  if(restoreTT(x.lessons)){LOCKS.clear();save();renderAll(`Version ${x.v} loaded onto the board as a draft${SOL.lost?` (${SOL.lost} lecture(s) no longer fit the data)`:''}. Press Publish to make it the live timetable again.`);roleCard();}};
