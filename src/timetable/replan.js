/* ======================= re-plan after a teacher becomes unavailable ======================= */
function replan(ti,slots){
  const {M,st}=SOL;const hit=slots.filter(s=>st.tBusy[ti*M.S+s]>=0);
  if(!hit.length){SOL.M=model();return{msg:'no lecture was in those slots, nothing moved.'};}
  const days=new Set(hit.map(s=>Math.floor(s/M.P))),affB=new Set();
  hit.forEach(s=>M.B.forEach((b,bi)=>{const v=st.grid[bi*M.S+s];if(v>=0&&b.J[v].t===ti)affB.add(bi);}));
  const dayB=new Set();days.forEach(d=>{for(let p=0;p<M.P;p++)M.B.forEach((b,bi)=>{const v=st.grid[bi*M.S+d*M.P+p];if(v>=0&&b.J[v].t===ti)dayB.add(bi);});});
  hit.forEach(s=>affB.forEach(b=>{for(const k2 of [...LOCKS])if(k2.startsWith(M.B[b].id+'|'+M.key(s)+'|'))LOCKS.delete(k2);}));
  const before=new Set(lessonsOf(M,st,()=>true).map(x=>x.k)),dd=ss=>days.has(Math.floor(ss/M.P));
  const levels=[['the same day for the affected batch',lessonsOf(M,st,(bi,ss)=>!(affB.has(bi)&&dd(ss)))],
    ["the same day for the teacher's batches",lessonsOf(M,st,(bi,ss)=>!(dayB.has(bi)&&dd(ss)))],
    ['the whole week of the affected batch',lessonsOf(M,st,bi=>!affB.has(bi))],
    ["the whole week of the teacher's batches",lessonsOf(M,st,bi=>!M.B[bi].J.some(j=>j.t===ti))],
    ['the full timetable',[]]];
  for(const [scope,keep] of levels){const full=scope==='the full timetable';
    const res=solveR({seed:SEED,keep,iters:full?25000:0},full?5000:800);
    if(res.ok){const moved=lessonsOf(res.M,res.st,()=>true).map(x=>x.k).filter(x=>!before.has(x)).length;SOL=res;return{ok:true,msg:`re-planned ${scope}, ${moved} lecture(s) moved.`,before};}}
  SOL.M=model();return{ok:false,msg:'no timetable fits, so the affected lectures show as clashes on the board.'};
}
function toggleOff(ti,s){
  if(!SOL||!SOL.ok)return;
  const {M}=SOL,T=DATA.teachers[ti],k=M.key(s),off=new Set(T.off||[]);T.offWhy=T.offWhy||{};
  if(off.has(k)){off.delete(k);delete T.offWhy[k];T.off=[...off];save();renderData();SOL.M=model();renderAll(`${T.name} available again on ${k}. Generate to use the freed slot.`);return;}
  off.add(k);T.off=[...off];T.offWhy[k]='Marked unavailable by '+roleName();save();renderData();
  const r=replan(ti,[s]);renderAll(`${T.name} unavailable on ${k}: ${r.msg}`);if(r.before)flashChanged(r.before);
}

