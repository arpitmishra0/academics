/* ======================= clashes ======================= */
function clashCells(M,st){
  const out=new Map(),add=(b,s,m,sev='bad')=>{const k=b*M.S+s;if(!out.has(k))out.set(k,[]);if(!out.get(k).some(x=>x.m===m))out.get(k).push({m,sev});};
  const at=teacherAt(M,st),tDay=new Map(),subDay=new Map(),cs=new Set();
  M.B.forEach((b,bi)=>{for(let s=0;s<M.S;s++){const x=st.grid[bi*M.S+s];if(x<0)continue;const J=b.J[x],T=M.T[J.t],d=Math.floor(s/M.P),k=M.key(s);
    if(R.off&&T.offS.has(k))add(bi,s,`${T.name} is unavailable: ${(T.offWhy||{})[k]||'marked off'} (H4)`);
    if(R.window&&!b.periods.includes(DATA.periods[s%M.P].n))add(bi,s,`Outside ${b.name}'s time window (H5)`);
    cs.add(b.c+'|'+s);
    const dk=J.t+'|'+d;if(!tDay.has(dk))tDay.set(dk,new Map());tDay.get(dk).set(s,(tDay.get(dk).get(s)||[]).concat([bi]));
    const sk=bi+'|'+J.sub+'|'+d;subDay.set(sk,(subDay.get(sk)||[]).concat([s]));}});
  at.forEach((bs,k)=>{const t=Math.floor(k/M.S),s=k%M.S,grp=new Map();bs.forEach(bi=>{const J=M.B[bi].J[st.grid[bi*M.S+s]],g=J.cg||('b'+bi);if(!grp.has(g))grp.set(g,[]);grp.get(g).push(bi);});
    if(grp.size>1)bs.forEach(bi=>add(bi,s,`${M.T[t].name} is booked in two places: ${[...grp.values()].map(l=>l.map(x=>M.B[x].name).join('+')).join(' and ')} (H1)`));});
  if(R.rooms)cs.forEach(k=>{const [c,s]=k.split('|').map(Number),gs=groupsAt(M,st,c,s);if(!roomsFit(M,c,gs.map(g=>g.str))){
    const m=gs.length>M.C[c].caps.length?`${gs.length} classes at ${M.C[c].name}, only ${M.C[c].caps.length} rooms (H6)`:`No room at ${M.C[c].name} big enough: classes of ${gs.map(g=>g.str).sort((a,b)=>b-a).join(', ')} for rooms of ${M.C[c].caps.join(', ')} (H6)`;
    gs.forEach(g=>g.bs.forEach(bi=>add(bi,s,m)));}});
  if(R.maxDay)tDay.forEach((L,k)=>{const t=+k.split('|')[0];if(L.size>M.T[t].maxDay)L.forEach((bs,s)=>bs.forEach(bi=>add(bi,s,`${M.T[t].name} has ${L.size} lectures this day, limit ${M.T[t].maxDay} (H7)`)));});
  if(R.perDayOn)subDay.forEach((L,k)=>{const [bi,sub]=k.split('|');if(L.length>R.perDay)L.forEach(s=>add(+bi,s,`${sub} ${L.length} times this day (H9)`));});
  if(R.travel){const sev=R.travelMode==='enforce'?'bad':'warn';
    M.T.forEach((T,ti)=>{for(let d=0;d<M.D;d++){const L=[];for(let p=0;p<M.P;p++){const bs=at.get(ti*M.S+d*M.P+p);if(bs)bs.forEach(bi=>L.push([p,bi]));}
      for(let a=0;a<L.length;a++)for(let c=a+1;c<L.length;c++){const [pa,ba]=L[a],[pc,bc]=L[c],ca=M.B[ba].c,cc=M.B[bc].c;if(ca===cc||pa===pc)continue;
        const endA=M.pr[pa].b,startB=M.pr[pc].a,gap=startB-endA,need=travelMin(M,ca,cc,ti,endA,startB);
        if(gap<need){const m=`${T.name}: ${gap} min to get from ${M.C[ca].name} to ${M.C[cc].name}, needs ${need} (H8)`;add(ba,d*M.P+pa,m,sev);add(bc,d*M.P+pc,m,sev);}}}});}
  return out;
}
function renderClashBar(M,CL){
  const all=[...CL],bad=all.filter(([,l])=>l.some(x=>x.sev==='bad')),warn=all.filter(([,l])=>l.every(x=>x.sev==='warn'));
  const fmt=([k,l])=>{const b=Math.floor(k/M.S),s=k%M.S;return`<li><b>${esc(M.B[b].name)} · ${M.key(s)}</b>: ${l.map(x=>esc(x.m)).join('; ')}</li>`;};
  let h='';
  if(!bad.length&&!warn.length)h='<div class="bar ok">✓ No clashes: every hard rule holds for every lecture.</div>';
  else{if(bad.length)h+=`<div class="bar bad"><b>⚠ ${bad.length} lecture(s) clash.</b> They are marked red on the board.<ul>${bad.slice(0,8).map(fmt).join('')}${bad.length>8?'<li>…</li>':''}</ul></div>`;
    if(warn.length)h+=`<div class="bar warn"><b>${warn.length} lecture(s) with tight travel</b> (the travel rule is set to warn only).<ul>${warn.slice(0,6).map(fmt).join('')}</ul></div>`;}
  $('#clashBar').innerHTML=h;$('#fixClash').hidden=!bad.length||!canEdit();
}
function cellClick(b,s){
  if(!SOL||!SOL.ok||ROLE!=='sa')return;   /* locking / moving by hand belongs to the Timetable maker (Super Admin, under development) */const {M,st}=SOL,J=lessonAt(M,st,b,s);
  if($('#clickMode').value==='lock'){if(!J)return;const k=`${M.B[b].id}|${M.key(s)}|${jKey(J)}`;LOCKS.has(k)?LOCKS.delete(k):LOCKS.add(k);save();renderGrid();return;}
  if(!SELCELL){if(!J)return;SELCELL={b,s};renderGrid();$('#msg').textContent=`Selected ${M.B[b].name} ${J.sub} on ${M.key(s)}. Click the new slot in the same row.`;return;}
  if(SELCELL.b!==b){SELCELL=J?{b,s}:null;renderGrid();return;}
  if(SELCELL.s===s){SELCELL=null;renderGrid();$('#msg').textContent='';return;}
  const s1=SELCELL.s;SELCELL=null;manualMove(b,s1,s);
}
function rebuild(M,st){
  st.rem=M.B.map(b=>b.J.map(j=>j.n));st.tBusy.fill(-1);st.tDay.fill(0);st.rooms.fill(0);st.sub.forEach(a=>a.fill(0));const seen=new Set();
  M.B.forEach((b,bi)=>{for(let s=0;s<M.S;s++){const v=st.grid[bi*M.S+s];if(v<0)continue;const J=b.J[v],d=Math.floor(s/M.P);st.rem[bi][v]--;st.sub[bi][J.si*M.D+d]++;
    const g=(J.cg||('b'+bi))+'|'+s;if(seen.has(g))continue;seen.add(g);st.tBusy[J.t*M.S+s]=bi;st.tDay[J.t*M.D+d]++;st.rooms[b.c*M.S+s]++;}});
}
function manualMove(b,s1,s2){
  const {M,st}=SOL,v1=st.grid[b*M.S+s1],J1=M.B[b].J[v1];
  /* a combined lecture moves in every batch of the group */
  const rows=J1.cg?M.CG[J1.cg].members.map(x=>x[0]):[b];
  const bad=rows.find(r=>!M.B[r].allowed[s2]);if(bad!=null){const B=M.B[bad],day=DATA.days[Math.floor(s2/M.P)];$('#msg').textContent=batchDayOk(B,day)?`${B.name} has no lectures at ${M.key(s2)} (time window).`:`${B.name} meets only ${DAY_SETS[daySetOf(B)].n}.`;renderGrid();return;}
  rows.forEach(r=>{const a=st.grid[r*M.S+s1],c=st.grid[r*M.S+s2];
    const ka=a>=0?`${M.B[r].id}|${M.key(s1)}|${jKey(M.B[r].J[a])}`:null,kc=c>=0?`${M.B[r].id}|${M.key(s2)}|${jKey(M.B[r].J[c])}`:null;
    const la=ka&&LOCKS.delete(ka),lc=kc&&LOCKS.delete(kc);
    st.grid[r*M.S+s1]=c;st.grid[r*M.S+s2]=a;
    if(la)LOCKS.add(`${M.B[r].id}|${M.key(s2)}|${jKey(M.B[r].J[a])}`);if(lc)LOCKS.add(`${M.B[r].id}|${M.key(s1)}|${jKey(M.B[r].J[c])}`);});
  rebuild(M,st);save();
  const n=[...clashCells(M,st).values()].filter(l=>l.some(x=>x.sev==='bad')).length;
  renderAll(`Moved ${rows.map(r=>M.B[r].name).join(' + ')} ${J1.sub} from ${M.key(s1)} to ${M.key(s2)}. ${n?n+' lecture(s) now clash: see the red marks, or press Fix clashes.':'No clash.'}`);
}
$('#fixClash').onclick=()=>{
  const {M,st}=SOL,CL=clashCells(M,st),badK=new Set([...CL].filter(([,l])=>l.some(x=>x.sev==='bad')).map(([k])=>k));
  const before=new Set(lessonsOf(M,st,()=>true).map(x=>x.k));
  badK.forEach(k=>{const b=Math.floor(k/M.S),s=k%M.S,J=lessonAt(M,st,b,s);if(J)LOCKS.delete(`${M.B[b].id}|${M.key(s)}|${jKey(J)}`);});
  const keep=lessonsOf(M,st,(bi,s)=>!badK.has(bi*M.S+s));
  let res=solveR({seed:SEED,keep,iters:0},1500),scope='only the clashing lectures';
  if(!res.ok){res=solveR({seed:SEED});scope='the full timetable';}
  if(res.ok){SOL=res;const moved=lessonsOf(res.M,res.st,()=>true).map(x=>x.k).filter(x=>!before.has(x)).length;renderAll(`Clashes fixed by re-planning ${scope}: ${moved} lecture(s) moved.`);flashChanged(before);}
  else renderAll('Could not fix the clashes: '+res.why);
};

