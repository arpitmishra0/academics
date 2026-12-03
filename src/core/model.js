/* ======================= model ======================= */
const mins=t=>+t.slice(0,2)*60+ +t.slice(3,5);
function model(){
  const D=DATA.days.length,P=DATA.periods.length,S=D*P;
  const cIdx=Object.fromEntries(DATA.centres.map((c,i)=>[c.id,i])),tIdx=Object.fromEntries(DATA.teachers.map((t,i)=>[t.id,i]));
  const pr=DATA.periods.map(p=>({...p,a:mins(p.s),b:mins(p.e)}));
  const key=s=>DATA.days[Math.floor(s/P)]+'-'+DATA.periods[s%P].n;
  const errs=[];
  const T=DATA.teachers.map(t=>({...t,offS:new Set(t.off||[]),maxDay:t.maxDay||P}));
  const B=DATA.batches.map(b=>{
    if(cIdx[b.centre]==null)errs.push(`${b.name}: unknown centre ${b.centre}`);
    const J=b.needs.map(([sub,n,t])=>{const ti=tIdx[t];
      if(ti==null)errs.push(`${b.name} ${sub}: unknown teacher ${t}`);
      else{const tt=DATA.teachers[ti];if(!tt.subjects.includes(sub))errs.push(`${b.name}: ${tt.name} does not teach ${sub}`);if(!tt.centres.includes(b.centre))errs.push(`${b.name}: ${tt.name} does not teach at ${b.centre}`);}
      return{sub,n:+n,t:ti};});
    /* a batch meets only in its time window AND on its days: every day, Mon-Wed-Fri or Tue-Thu-Sat (Arpit 2026-12-03) */
    const allowed=Array.from({length:S},(_,s)=>(!R.window||b.periods.includes(DATA.periods[s%P].n))&&batchDayOk(b,DATA.days[Math.floor(s/P)]));
    return{...b,c:cIdx[b.centre],J,allowed,str:+b.strength||0};
  });
  /* combined classes: one lecture that sits in every member batch's row at the same time */
  const CG={};
  (DATA.combos||[]).forEach(cg=>{const members=cg.batches.map(id=>B.findIndex(b=>b.id===id)),ti=tIdx[cg.t];
    if(members.some(i=>i<0)){errs.push(`${cg.name}: unknown batch`);return;}
    if(ti==null){errs.push(`${cg.name}: unknown teacher ${cg.t}`);return;}
    const c0=B[members[0]].c;if(members.some(i=>B[i].c!==c0)){errs.push(`${cg.name}: combined batches must be at the same centre`);return;}
    if(new Set(members.map(i=>daySetOf(B[i]))).size>1){errs.push(`${cg.name}: combined batches must meet on the same days (all Mon-Wed-Fri or all Tue-Thu-Sat)`);return;}
    const tt=DATA.teachers[ti];if(!tt.subjects.includes(cg.sub))errs.push(`${cg.name}: ${tt.name} does not teach ${cg.sub}`);
    const mem=members.map((bi,k)=>{B[bi].J.push({sub:cg.sub,n:+cg.n,t:ti,cg:cg.id,lead:k===0});return[bi,B[bi].J.length-1];});
    CG[cg.id]={...cg,members:mem,t:ti,c:c0,str:members.reduce((a,i)=>a+B[i].str,0)};});
  B.forEach(b=>{const names=[...new Set(b.J.map(j=>j.sub))];b.J.forEach(j=>j.si=names.indexOf(j.sub));b.nS=names.length;});
  const C=DATA.centres.map(c=>({...c,caps:(c.roomList||[]).map(r=>+r.cap).sort((a,b)=>b-a)}));
  return{D,P,S,pr,B,T,C,CG,key,errs};
}
/* travel time: per pair of centres (normal / peak), set by the Super Admin; + extra for teachers on public transport */
const jKey=J=>J.cg?J.sub+'+'+J.cg:J.sub;
const pairKey=(a,b)=>[a,b].sort().join('|');
const defTravel=(a,b)=>a.city===b.city?{n:30,p:45}:{n:75,p:100};
const travelOf=(a,b)=>(DATA.travel||{})[pairKey(a.id,b.id)]||defTravel(a,b);
function travelMin(M,c1,c2,ti,endA,startB){
  if(c1===c2)return 0;const e=travelOf(M.C[c1],M.C[c2]);
  const peak=R.peakOn&&endA<mins(R.peakEnd)&&startB>mins(R.peakStart);
  let v=peak?e.p:e.n;if(ti!=null&&M.T[ti]&&M.T[ti].transport==='public')v+=+R.publicExtra||0;return v;
}

