/* ======================= CSV reading (quotes, commas inside quotes) ======================= */
function parseCSV(text){const rows=[];let row=[],cell='',q=false;text=String(text).replace(/\r/g,'');
  for(let i=0;i<text.length;i++){const ch=text[i];
    if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=ch;}
    else if(ch==='"')q=true;else if(ch===','){row.push(cell);cell='';}else if(ch==='\n'){row.push(cell);rows.push(row);row=[];cell='';}else cell+=ch;}
  if(cell!==''||row.length){row.push(cell);rows.push(row);}return rows.map(r=>r.map(c=>c.trim())).filter(r=>r.some(c=>c!==''));}
const subMatch=(h,sub)=>{const a=String(h).toLowerCase().replace(/[^a-z]/g,''),b=sub.toLowerCase();return a===b||a.startsWith(b.slice(0,4))&&b.startsWith(a.slice(0,4));};
/* a sheet's or file's roll number → a student of the exam's batches */
function matchStudent(e,roll,name){const studs=activeStudents().filter(s=>e.batches.includes(s.batch)),r=String(roll||'').trim();
  if(r){const ex=studs.find(s=>s.roll.toLowerCase()===r.toLowerCase());if(ex)return ex;
    const d=r.replace(/\D/g,'');if(d&&+d>0){const m=studs.filter(s=>{const sd=s.roll.replace(/\D/g,'');return +sd.slice(-Math.min(d.length,4))===+d.slice(-4);});if(m.length===1)return m[0];}}
  if(name){const n=studs.filter(s=>s.name.toLowerCase()===String(name).trim().toLowerCase());if(n.length===1)return n[0];}
  return null;}

