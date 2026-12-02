/* ======================= rooms by class strength ======================= */
function groupsAt(M,st,c,s){const g=new Map();M.B.forEach((b,bi)=>{if(b.c!==c)return;const v=st.grid[bi*M.S+s];if(v<0)return;const J=b.J[v],k=J.cg||('b'+bi);
  if(!g.has(k))g.set(k,{k,str:J.cg?M.CG[J.cg].str:b.str,bs:[]});g.get(k).bs.push(bi);});return[...g.values()];}
function roomsFit(M,c,strs){const caps=M.C[c].caps;if(strs.length>caps.length)return false;if(!R.roomCap)return true;const s=[...strs].sort((a,b)=>b-a);return s.every((x,i)=>x<=caps[i]);}
/* biggest class first, each into the smallest free room that holds it */
function assignRooms(M,st,c,s){const gs=groupsAt(M,st,c,s).sort((a,b)=>b.str-a.str),free=[...(M.C[c].roomList||[])].sort((a,b)=>a.cap-b.cap),out={};
  gs.forEach(g=>{let i=R.roomCap?free.findIndex(r=>r.cap>=g.str):0;if(i<0)i=free.length-1;const r=i>=0?free.splice(i,1)[0]:null;g.bs.forEach(bi=>out[bi]=r?{name:r.name,cap:r.cap,str:g.str}:null);});return out;}
function roomOf(M,st,b,s){if(st.grid[b*M.S+s]<0)return null;return assignRooms(M,st,M.B[b].c,s)[b]||null;}

