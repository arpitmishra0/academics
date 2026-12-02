/* ======================= solver state ======================= */
function newState(M){
  const nb=M.B.length,nt=M.T.length;
  const st={grid:new Int16Array(nb*M.S).fill(-2),rem:M.B.map(b=>b.J.map(j=>j.n)),tBusy:new Int16Array(nt*M.S).fill(-1),
    tDay:new Int16Array(nt*M.D),rooms:new Int16Array(M.C.length*M.S),sub:M.B.map(b=>new Int16Array(b.nS*M.D)),unf:new Int16Array(nb),lock:new Uint8Array(nb*M.S)};
  M.B.forEach((b,bi)=>{for(let s=0;s<M.S;s++){if(b.allowed[s])st.unf[bi]++;else st.grid[bi*M.S+s]=-1;}});
  return st;
}
/* why a lecture cannot go here (null = it can). A combined class is checked for every member batch. */
function blocker(M,st,b,s,j){
  const bb=M.B[b],J=bb.J[j],t=J.t,d=Math.floor(s/M.P),T=M.T[t],cg=J.cg?M.CG[J.cg]:null,mem=cg?cg.members:[[b,j]];
  for(const [mb,mj] of mem){if(mb!==b&&st.grid[mb*M.S+s]!==-2)return M.B[mb].allowed[s]?'H2':'H5';if(R.perDayOn&&st.sub[mb][M.B[mb].J[mj].si*M.D+d]>=R.perDay)return'H9';}
  const o=st.tBusy[t*M.S+s];if(o>=0&&o!==b)return'H1';
  if(R.off&&T.offS.has(M.key(s)))return'H4';
  if(R.maxDay&&st.tDay[t*M.D+d]>=T.maxDay)return'H7';
  if(R.rooms){const strs=groupsAt(M,st,bb.c,s).map(g=>g.str);strs.push(cg?cg.str:bb.str);if(!roomsFit(M,bb.c,strs))return'H6';}
  if(R.travel&&R.travelMode!=='warn'){const p=s%M.P;
    for(let q=0;q<M.P;q++){if(q===p)continue;const ob=st.tBusy[t*M.S+d*M.P+q];if(ob<0)continue;const c2=M.B[ob].c;if(c2===bb.c)continue;
      const endA=q>p?M.pr[p].b:M.pr[q].b,startB=q>p?M.pr[q].a:M.pr[p].a;
      if(startB-endA<travelMin(M,bb.c,c2,t,endA,startB))return'H8';}}
  return null;
}
const can=(M,st,b,s,j)=>blocker(M,st,b,s,j)===null;
function put(M,st,b,s,v){
  if(v<0){st.grid[b*M.S+s]=v;st.unf[b]--;return;}
  const J=M.B[b].J[v],d=Math.floor(s/M.P),mem=J.cg?M.CG[J.cg].members:[[b,v]];
  for(const [mb,mj] of mem){st.grid[mb*M.S+s]=mj;st.unf[mb]--;st.rem[mb][mj]--;st.sub[mb][M.B[mb].J[mj].si*M.D+d]++;}
  st.tBusy[J.t*M.S+s]=mem[0][0];st.tDay[J.t*M.D+d]++;st.rooms[M.B[b].c*M.S+s]++;
}
function take(M,st,b,s){
  const v=st.grid[b*M.S+s];
  if(v<0){st.grid[b*M.S+s]=-2;st.unf[b]++;return;}
  const J=M.B[b].J[v],d=Math.floor(s/M.P),mem=J.cg?M.CG[J.cg].members:[[b,v]];
  for(const [mb,mj] of mem){st.grid[mb*M.S+s]=-2;st.unf[mb]++;st.rem[mb][mj]++;st.sub[mb][M.B[mb].J[mj].si*M.D+d]--;}
  st.tBusy[J.t*M.S+s]=-1;st.tDay[J.t*M.D+d]--;st.rooms[M.B[b].c*M.S+s]--;
}
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

/* ---- pre-checks: is the puzzle solvable at all? ---- */
function prechecks(M){
  const out=[...M.errs.map(e=>({bad:true,t:e}))];
  M.B.forEach(b=>{const cells=b.allowed.filter(Boolean).length,need=b.J.reduce((a,j)=>a+j.n,0);
    /* the days the batch meets (all, Mon-Wed-Fri or Tue-Thu-Sat) */
    const nd=[...Array(M.D).keys()].filter(d=>[...Array(M.P).keys()].some(p=>b.allowed[d*M.P+p])).length;
    out.push({bad:need>cells,t:`${b.name}: needs ${need} lectures, ${nd} day(s) × window = ${cells} slots`});
    if(R.perDayOn)b.J.forEach(j=>{if(j.n>nd*R.perDay)out.push({bad:true,t:`${b.name} ${j.sub}: ${j.n} lectures but only ${R.perDay} a day × ${nd} days allowed`});});});
  M.T.forEach((t,ti)=>{
    const mine=M.B.flatMap(b=>b.J.filter(j=>j.t===ti&&(!j.cg||j.lead)).map(j=>({b,j})));if(!mine.length)return;
    const load=mine.reduce((a,x)=>a+x.j.n,0);
    const avail=new Set();mine.forEach(({b})=>b.allowed.forEach((ok,s)=>{if(ok&&!(R.off&&t.offS.has(M.key(s))))avail.add(s);}));
    const cap=Math.min(avail.size,R.maxDay?t.maxDay*M.D:1e9);
    out.push({bad:load>cap,t:`${t.name}: ${load} lectures a week, room for ${cap}`});
  });
  M.C.forEach((c,ci)=>{const bs=M.B.filter(b=>b.c===ci);if(!bs.length)return;
    for(let s=0;s<M.S;s++){const n=bs.filter(b=>b.allowed[s]).length;if(n>c.rooms&&R.rooms){const need=bs.reduce((a,b)=>a+b.J.reduce((x,j)=>x+j.n,0),0);const slots=new Set();bs.forEach(b=>b.allowed.forEach((ok,q)=>ok&&slots.add(q)));
      out.push({bad:need>slots.size*c.rooms,t:`${c.name}: ${need} lectures for ${c.rooms} rooms × ${slots.size} slots`});break;}}});
  if(R.rooms&&R.roomCap){M.B.forEach(b=>{const big=M.C[b.c].caps[0]||0;if(b.str>big)out.push({bad:true,t:`${b.name}: ${b.str} students, biggest room at ${M.C[b.c].name} has ${big} seats`});});
    Object.values(M.CG).forEach(g=>{const big=M.C[g.c].caps[0]||0;out.push({bad:g.str>big,t:`${g.name}: ${g.str} students together, biggest room ${big} seats`});});}
  return out;
}

/* ---- the sudoku search ---- */
function solve(opts={}){
  const M=model(),st=newState(M),seed=opts.seed||1,rnd=rng(seed),t0=performance.now();
  const ctx={nodes:0,limit:opts.limit||60000,single:0,hidden:0,guess:0,back:0,path:[]};
  const pc=prechecks(M).filter(x=>x.bad);
  if(pc.length)return{ok:false,M,why:'Not solvable as entered:',list:pc.map(x=>x.t)};
  /* givens: locked lectures and lectures to keep */
  const giv=[...(opts.keep||[]),...[...LOCKS].map(k=>({k,lock:true}))];
  const bIdx=Object.fromEntries(M.B.map((b,i)=>[b.id,i]));const sIdx={};for(let s=0;s<M.S;s++)sIdx[M.key(s)]=s;
  const bad=[];
  for(const g of giv){const [bid,sk,sub]=g.k.split('|'),b=bIdx[bid],s=sIdx[sk];if(b==null||s==null){continue;}
    const j=M.B[b].J.findIndex(x=>jKey(x)===sub);
    if(j>=0&&st.grid[b*M.S+s]===j){if(g.lock)st.lock[b*M.S+s]=1;continue;}
    if(j<0||st.grid[b*M.S+s]!==-2||st.rem[b][j]<=0){if(g.lock)bad.push(g.k);continue;}
    const why=blocker(M,st,b,s,j);if(why){if(g.lock)bad.push(`${M.B[b].name} ${sk} ${sub} (${why})`);continue;}
    put(M,st,b,s,j);if(g.lock)st.lock[b*M.S+s]=1;ctx.path.push({b,s,v:j,why:'given'});}
  if(bad.length)return{ok:false,M,why:'Locked lectures break a rule:',list:bad};
  const nb=M.B.length,S=M.S,nt=M.T.length,avail=new Uint8Array(nt*S);
  /* which (batch, subject) pairs each teacher still owes */
  const owes=M.T.map((t,ti)=>M.B.flatMap((b,bi)=>b.J.map((j,ji)=>j.t===ti&&(!j.cg||j.lead)?[bi,ji]:null).filter(Boolean)));
  const lastS=M.B.map(b=>new Int16Array(b.J.length).fill(-1));
  const bDay=new Int16Array(nb*M.D);
  for(let b=0;b<nb;b++)for(let s=0;s<S;s++)if(st.grid[b*S+s]>=0)bDay[b*M.D+Math.floor(s/M.P)]++;
  /* Each step: for every lecture still to place, list the cells it could go in (its pencil marks).
     Fewer cells than lectures left -> dead end. Exactly as many -> forced (hidden single).
     Otherwise place the most constrained lecture first and try its cells in a sensible order. */
  function search(){
    if(++ctx.nodes>ctx.limit)throw'limit';
    avail.fill(0);let best=null;
    for(let b=0;b<nb;b++){
      const bb=M.B[b],nJ=bb.J.length;let need=0;const union=new Set();
      for(let j=0;j<nJ;j++){const r=st.rem[b][j];if(r<=0)continue;need+=r;
        const c=[];for(let s=lastS[b][j]+1;s<S;s++)if(st.grid[b*S+s]===-2&&can(M,st,b,s,j)){c.push(s);union.add(s);avail[bb.J[j].t*S+s]=1;}
        if(c.length<r)return false;
        const slack=c.length-r;
        if(bb.J[j].cg&&!bb.J[j].lead)continue; /* member rows of a combined class follow their lead */
        if(!best||slack<best.slack||(slack===best.slack&&r>best.r))best={b,j,c,r,slack};
      }
      if(union.size<need)return false;
    }
    if(!best)return true;
    for(let t=0;t<nt;t++){let need=0;for(const [b,j] of owes[t])need+=st.rem[b][j];if(!need)continue;
      let room=0;for(let d=0;d<M.D;d++){let a=0;for(let p=0;p<M.P;p++)a+=avail[t*S+d*M.P+p];room+=R.maxDay?Math.min(a,M.T[t].maxDay-st.tDay[t*M.D+d]):a;}
      if(room<need)return false;}
    const {b,j,c,slack}=best,t=M.B[b].J[j].t;
    const why=c.length===1?'single':slack===0?'hidden':'guess';
    let order=c;
    if(why==='guess'){ctx.guess++;
      order=c.map(s=>{const d=Math.floor(s/M.P);return[s,bDay[b*M.D+d]*1.2+st.tDay[t*M.D+d]*0.8+(s-c[0])*0.02+rnd()*1.2];}).sort((x,y)=>x[1]-y[1]).map(x=>x[0]);}
    else{ctx[why]++;order=[c[0]];}
    const prev=lastS[b][j];
    for(const s of order){
      put(M,st,b,s,j);lastS[b][j]=s;bDay[b*M.D+Math.floor(s/M.P)]++;ctx.path.push({b,s,v:j,why});
      if(search())return true;
      ctx.path.pop();take(M,st,b,s);lastS[b][j]=prev;bDay[b*M.D+Math.floor(s/M.P)]--;ctx.back++;
    }
    return false;
  }
  let ok=false;
  try{ok=search();}catch(e){if(e!=='limit')throw e;return{ok:false,M,why:'Gave up after '+ctx.limit+' steps. Loosen a rule or add a slot, then try again.',list:[]};}
  if(!ok)return{ok:false,M,why:'No timetable satisfies every hard rule. Loosen a rule, add a slot or a room, or free a teacher.',list:[]};
  for(let b=0;b<nb;b++)for(let s=0;s<S;s++)if(st.grid[b*S+s]===-2)put(M,st,b,s,-1);
  const pathLen=ctx.path.length,before=score(M,st);
  const imp=improve(M,st,rnd,opts.iters??25000);
  return{ok:true,M,st,ctx,before,after:score(M,st),swaps:imp,ms:performance.now()-t0,pathLen,seed};
}

/* ---- comfort score (lower is better) ---- */
function score(M,st){
  let gap=0,two=0,bal=0,spread=0;
  M.T.forEach((t,ti)=>{for(let d=0;d<M.D;d++){const ps=[],cs=new Set();for(let p=0;p<M.P;p++){const b=st.tBusy[ti*M.S+d*M.P+p];if(b>=0){ps.push(p);cs.add(M.B[b].c);}}
    if(ps.length>1){for(let k=1;k<ps.length;k++){const g=ps[k]-ps[k-1]-1;if(g>0&&!(ps[k-1]<3&&ps[k]>=3))gap+=g;}}if(cs.size>1)two++;}});
  M.B.forEach((b,bi)=>{const loads=[];for(let d=0;d<M.D;d++){let n=0;for(let p=0;p<M.P;p++)if(st.grid[bi*M.S+d*M.P+p]>=0)n++;loads.push(n);}
    const m=loads.reduce((a,x)=>a+x,0)/M.D;bal+=loads.reduce((a,x)=>a+(x-m)**2,0);
    for(let si=0;si<b.nS;si++){const n=b.J.filter(j=>j.si===si).reduce((a,j)=>a+j.n,0);for(let d=1;d<M.D;d++)if(st.sub[bi][si*M.D+d]&&st.sub[bi][si*M.D+d-1]&&n<=M.D/2)spread++;}});
  return{gap,two,bal:+bal.toFixed(1),spread,total:+(R.wGap*gap+R.wTwo*two+R.wBal*bal+R.wSpread*spread).toFixed(1)};
}
function improve(M,st,rnd,iters){
  let cur=score(M,st).total,swaps=0;
  const cells=M.B.map((b,bi)=>[...Array(M.S).keys()].filter(s=>b.allowed[s]&&!st.lock[bi*M.S+s]));
  for(let it=0;it<iters;it++){
    const b=Math.floor(rnd()*M.B.length),cs=cells[b];if(cs.length<2)continue;
    const s1=cs[Math.floor(rnd()*cs.length)],s2=cs[Math.floor(rnd()*cs.length)];
    const v1=st.grid[b*M.S+s1],v2=st.grid[b*M.S+s2];if(s1===s2||v1===v2)continue;
    if((v1>=0&&M.B[b].J[v1].cg)||(v2>=0&&M.B[b].J[v2].cg))continue;
    take(M,st,b,s1);take(M,st,b,s2);
    let ok=true;
    if(v2>=0&&!can(M,st,b,s1,v2))ok=false;
    if(ok){put(M,st,b,s1,v2);if(v1>=0&&!can(M,st,b,s2,v1)){take(M,st,b,s1);ok=false;}else put(M,st,b,s2,v1);}
    if(ok){const sc=score(M,st).total;if(sc<=cur){if(sc<cur)swaps++;cur=sc;continue;}take(M,st,b,s1);take(M,st,b,s2);}
    put(M,st,b,s1,v1);put(M,st,b,s2,v2);
  }
  return swaps;
}

/* ---- independent rule check on the finished board ---- */
function check(M,st){
  const v={H1:0,H2:0,H3:0,H4:0,H5:0,H6:0,H7:0,H8:0,H9:0};
  const tAt=new Map(),tDay=new Map(),subDay=new Map(),cs=new Set();
  M.B.forEach((b,bi)=>{const cnt=b.J.map(()=>0);
    for(let s=0;s<M.S;s++){const x=st.grid[bi*M.S+s];if(x<0)continue;cnt[x]++;const J=b.J[x],T=M.T[J.t],d=Math.floor(s/M.P),g=J.cg||('b'+bi);
      if(!b.periods.includes(DATA.periods[s%M.P].n))v.H5++;
      if(T.offS.has(M.key(s)))v.H4++;
      const k=J.t+'|'+s;if(tAt.has(k)&&tAt.get(k).g!==g)v.H1++;if(!tAt.has(k))tAt.set(k,{g,bi});
      const dk=J.t+'|'+d;if(!tDay.has(dk))tDay.set(dk,new Set());tDay.get(dk).add(s);
      const sk=bi+'|'+J.sub+'|'+d;subDay.set(sk,(subDay.get(sk)||0)+1);cs.add(b.c+'|'+s);}
    b.J.forEach((j,ji)=>{if(cnt[ji]!==j.n)v.H3++;});});
  if(R.rooms)cs.forEach(k=>{const [c,s]=k.split('|').map(Number);if(!roomsFit(M,c,groupsAt(M,st,c,s).map(g=>g.str)))v.H6++;});
  tDay.forEach((ss,k)=>{if(ss.size>M.T[+k.split('|')[0]].maxDay)v.H7++;});
  subDay.forEach(n=>{if(n>R.perDay)v.H9++;});
  M.T.forEach((t,ti)=>{for(let d=0;d<M.D;d++){const L=[];for(let p=0;p<M.P;p++){const e=tAt.get(ti+'|'+(d*M.P+p));if(e)L.push([p,M.B[e.bi].c]);}
    if(R.travel&&R.travelMode!=='warn')for(let a=0;a<L.length;a++)for(let c=a+1;c<L.length;c++){const ea=M.pr[L[a][0]].b,sc=M.pr[L[c][0]].a;
      if(L[a][1]!==L[c][1]&&sc-ea<travelMin(M,L[a][1],L[c][1],ti,ea,sc))v.H8++;}}});
  return v;
}

