/* ======================= online test import (CSV from the test platform) ======================= */
let OLMSG='';
function onlineImport(e,rows){rows=rows.map(r=>r.map(c=>String(c??'').trim())).filter(r=>r.some(c=>c!==''));const hi=rows.findIndex(r=>r.some(c=>/student id|roll|^id$/i.test(c)));
  if(hi<0)return'No header row with "Student ID" or "Roll" found.';
  const H=rows[hi],ci=H.findIndex(c=>/student id|roll|^id$/i.test(c)),ni=H.findIndex(c=>/name/i.test(c)),si=H.findIndex(c=>/^(score|total|marks)$/i.test(c));
  const subCols=e.subjects.map(([s])=>[s,H.findIndex(c=>subMatch(c,s))]).filter(([,i])=>i>=0),qCols=H.map((c,i)=>/^q\d+$/i.test(c)?i:-1).filter(i=>i>=0);
  let mode;if(subCols.length)mode='subjects';else if(si>=0&&e.subjects.length===1)mode='single';
  else return si>=0?`The file has only a total score, but this exam has ${e.subjects.length} subjects. Export the result with one column per subject (${e.subjects.map(s=>s[0]).join(', ')}).`:'No score columns found.';
  const mk=DATA.marks[e.id]=DATA.marks[e.id]||{},rs=(DATA.resp=DATA.resp||{})[e.id]=DATA.resp[e.id]||{},miss=[],bad=[];let n=0;
  rows.slice(hi+1).forEach(r=>{const st=matchStudent(e,r[ci],ni>=0?r[ni]:'');if(!st){miss.push(r[ni>=0?ni:ci]||r[ci]);return;}
    const m=mk[st.id]=mk[st.id]||{},put=(sub,v)=>{if(v===''||!canMark(e,st.batch,sub))return;if(/^ab(sent)?$/i.test(v)){m[sub]='AB';return;}const x=+v,max=+e.subjects.find(s=>s[0]===sub)[1];if(!isFinite(x)||x>max||x<-max){bad.push(`${st.name} ${sub} "${v}"`);return;}m[sub]=x;};
    if(mode==='subjects')subCols.forEach(([s,i])=>put(s,r[i]));else put(e.subjects[0][0],r[si]);
    if(qCols.length)rs[st.id]=qCols.map(i=>{const a=String(r[i]||'').toUpperCase().replace(/[^A-D0-9.\-\/]/g,'');return a==='-'?'':a;});n++;});
  save();return`Imported ${n} student(s).${miss.length?` Not matched (roll or name not in these batches): ${miss.slice(0,6).map(String).join(', ')}${miss.length>6?'…':''}.`:''}${bad.length?` Not saved: ${bad.slice(0,6).join(', ')}.`:''}`;}
/* marks from Excel (.xlsx / .xls), CSV, or rows copied straight from Excel; works for every exam mode */
let XLSX_P=null;
const loadXlsx=()=>XLSX_P||(XLSX_P=new Promise((ok,no)=>{if(window.XLSX)return ok(window.XLSX);const sc=document.createElement('script');sc.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';sc.onload=()=>ok(window.XLSX);sc.onerror=()=>{XLSX_P=null;no(new Error('Could not load the Excel reader (needs internet). Save the sheet as CSV, or copy the rows from Excel and paste them.'));};document.head.appendChild(sc);}));
const textRows=t=>t.includes('\t')?t.replace(/\r/g,'').split('\n').map(l=>l.split('\t')):parseCSV(t);
async function fileRows(f){if(/\.(xlsx|xls|ods)$/i.test(f.name)){const X=await loadXlsx(),wb=X.read(await f.arrayBuffer(),{type:'array'}),ws=wb.Sheets[wb.SheetNames[0]];return X.utils.sheet_to_json(ws,{header:1,defval:'',raw:false});}return textRows(await f.text());}
let OLROWS=null,OLNAME='';
function onlineCard(e){if(e.published||!(canEdit()||(myT()&&e.subjects.some(([s])=>e.batches.some(b=>canMark(e,b,s))))))return'';
  const subs=e.subjects.map(s=>s[0]).join(', ');
  return`<div class="card"><h2>Upload marks from Excel: ${esc(e.name)}</h2><p class="muted">${e.mode==='Online'?'Use the result file exported from the online test platform, or any sheet. ':''}Pick an Excel file (.xlsx, .xls), a CSV, or copy the rows in Excel and paste them below. The sheet needs a <b>Roll</b> (or Student ID) column, and one column per subject (${esc(subs)}); a single Score column works for a one-subject test. Write AB for absent; empty cells are left as they are. Answer columns Q1, Q2… are kept for the answer key.${myT()?' You can upload only the subjects you teach in your batches; other columns are ignored.':''}</p>
    <div class="row" style="margin-bottom:8px"><button class="btn ghost" id="olTpl">Download the template for this exam</button><input type="file" id="olFile" accept=".xlsx,.xls,.ods,.csv,.txt"><span class="note">${OLROWS?`${esc(OLNAME)}: ${Math.max(0,OLROWS.length-1)} row(s) ready`:''}</span></div>
    <textarea id="olText" style="min-height:110px" placeholder="Roll	Name	${subs.replace(/, /g,'	')}  (paste from Excel)"></textarea>
    <div class="row" style="margin-top:8px"><button class="btn" id="olGo">Upload marks</button><span class="note">${esc(OLMSG)}</span></div></div>`;}
function bindOnline(e){if(!$('#olGo'))return;
  $('#olFile').onchange=async()=>{const f=$('#olFile').files[0];if(!f)return;try{OLROWS=await fileRows(f);OLNAME=f.name;OLMSG='';}catch(err){OLROWS=null;OLMSG=err.message;}renderExams();};
  $('#olTpl').onclick=()=>{const studs=activeStudents().filter(s=>e.batches.includes(s.batch)),q=v=>/[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v;
    const csv=[['Roll','Name','Batch',...e.subjects.map(([s,m])=>s)],...studs.map(s=>[s.roll,s.name,bName(s.batch),...e.subjects.map(([sub])=>{const v=((DATA.marks[e.id]||{})[s.id]||{})[sub];return v==null?'':String(v);})])].map(r=>r.map(c=>q(String(c))).join(',')).join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+csv],{type:'text/csv'}));a.download=e.name.replace(/[^\w]+/g,'_')+'_marks.csv';document.body.appendChild(a);a.click();a.remove();};
  $('#olGo').onclick=()=>{const t=$('#olText').value.trim(),rows=t?textRows(t):OLROWS;OLMSG=rows&&rows.length?onlineImport(e,rows):'Pick a file or paste the rows first.';if(!t&&OLROWS){OLROWS=null;}renderExams();};}

