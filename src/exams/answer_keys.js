/* ======================= answer key and solutions ======================= */
let KEYMSG='',KEYEX=null,LKEYEX=null;
function parseKey(text){const rows=parseCSV(text);if(!rows.length)return{err:'Nothing pasted.'};const H=rows[0].map(c=>c.toLowerCase());
  const col=n=>H.findIndex(c=>c.replace(/[^a-z]/g,'')===n);const iq=col('question'),ia=col('answer');if(iq<0||ia<0)return{err:'The first row must be the header: subject,question,option_a,option_b,option_c,option_d,answer,solution'};
  const is=col('subject'),io=['optiona','optionb','optionc','optiond'].map(col),isol=col('solution');
  return{rows:rows.slice(1).map(r=>({sub:is>=0?r[is]:'',q:r[iq],o:io.map(i=>i>=0?r[i]:''),a:String(r[ia]||'').toUpperCase(),sol:isol>=0?r[isol]:''})).filter(x=>x.q)};}
function keyAdminCard(list){const past=list;if(!past.length)return'';if(!past.some(e=>e.id===KEYEX))KEYEX=past[0].id;
  const e=DATA.exams.find(x=>x.id===KEYEX),K=(DATA.keys||{})[e.id]||[];
  return`<div class="card"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 style="margin:0">Answer key &amp; solutions</h2><select id="keyEx">${past.map(x=>`<option value="${x.id}" ${x.id===e.id?'selected':''}>${esc(x.name)} · ${fmtD(x.date)}${((DATA.keys||{})[x.id]||[]).length?' · key added':''}</option>`).join('')}</select></div>
    <p class="muted">Paste or pick a file in the answer key template (subject, question, options A–D, answer, solution; steps separated by |). Students and parents see it only after the result is published, next to the student's own answers when the sheet or online test recorded them.</p>
    <div class="row" style="margin-bottom:8px"><input type="file" id="keyFile" accept=".xlsx,.xls,.ods,.csv"><span class="note">${K.length?`${K.length} question(s) saved for this exam.`:'No key yet for this exam.'}</span></div>
    <textarea id="keyText" style="min-height:110px" placeholder="subject,question,option_a,option_b,option_c,option_d,answer,solution"></textarea>
    <div class="row" style="margin-top:8px"><button class="btn" id="keySave">Save key</button>${K.length?'<button class="btn ghost" id="keyDel">Remove key</button>':''}<span class="note">${esc(KEYMSG)}</span></div></div>`;}
function bindKeyAdmin(){if(!$('#keySave'))return;$('#keyEx').onchange=()=>{KEYEX=$('#keyEx').value;KEYMSG='';renderExams();};
  $('#keyFile').onchange=async()=>{const f=$('#keyFile').files[0];if(!f)return;try{const rows=await fileRows(f),q=v=>/[",\n]/.test(v)?`"${v.replace(/"/g,'""')}"`:v;$('#keyText').value=rows.map(r=>r.map(c=>q(String(c??''))).join(',')).join('\n');}catch(err){KEYMSG=err.message;renderExams();}};
  $('#keySave').onclick=()=>{const r=parseKey($('#keyText').value);if(r.err){KEYMSG=r.err;renderExams();return;}
    const bad=r.rows.filter(x=>!/^[ABCD]$/.test(x.a)&&!/^-?[\d.\/]+$/.test(x.a));if(bad.length){KEYMSG=`Answer must be A–D or a number: question "${bad[0].q.slice(0,40)}…"`;renderExams();return;}
    (DATA.keys=DATA.keys||{})[KEYEX]=r.rows;save();KEYMSG=`Saved ${r.rows.length} question(s).`;renderExams();};
  if($('#keyDel'))$('#keyDel').onclick=()=>{delete DATA.keys[KEYEX];save();KEYMSG='Key removed.';renderExams();};}
function keyLearnerCard(sid,rs){const withKey=rs.filter(x=>((DATA.keys||{})[x.e.id]||[]).length);if(!withKey.length)return'';
  if(!withKey.some(x=>x.e.id===LKEYEX))LKEYEX=withKey.at(-1).e.id;const x=withKey.find(y=>y.e.id===LKEYEX),K=DATA.keys[x.e.id],my=((DATA.resp||{})[x.e.id]||{})[sid];
  let r=0,w=0,b=0;if(my)K.forEach((k,i)=>{const a=my[i]||'';a===''?b++:a===k.a?r++:w++;});
  return`<div class="card"><div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 style="margin:0">Answer key &amp; solutions</h2><select id="lkEx">${withKey.map(y=>`<option value="${y.e.id}" ${y.e.id===x.e.id?'selected':''}>${esc(y.e.name)}</option>`).join('')}</select></div>
    ${my?`<div class="kpi"><div><b style="color:var(--ok)">${r}</b><span>right</span></div><div><b style="color:var(--bad)">${w}</b><span>wrong</span></div><div><b>${b}</b><span>left blank</span></div></div>`:'<p class="note">Your answers were not recorded for this exam (written paper), so only the key and solutions are shown.</p>'}
    <div class="tw"><table class="list"><tr><th>#</th><th>Question</th><th>Correct</th>${my?'<th>Your answer</th>':''}<th>Solution</th></tr>${K.map((k,i)=>{const a=my?(my[i]||''):null,ok=a===k.a;
      return`<tr><td>${i+1}</td><td>${k.sub?`<span class="chip" style="background:${subColor(k.sub)}"></span><span class="note">${esc(k.sub)}</span><br>`:''}${esc(k.q)}${k.o.some(Boolean)?`<br><span class="note">${k.o.map((o,j)=>o?`(${'ABCD'[j]}) ${esc(o)}`:'').filter(Boolean).join(' &nbsp; ')}</span>`:''}</td><td><b>${esc(k.a)}</b></td>${my?`<td>${a===''?'<span class="note">blank</span>':`<span class="tag ${ok?'t-ok':'t-bad'}">${esc(a)} ${ok?'✓':'✗'}</span>`}</td>`:''}<td>${k.sol?k.sol.split('|').map(s=>esc(s.trim())).join('<br>'):'<span class="note">–</span>'}</td></tr>`;}).join('')}</table></div></div>`;}
function bindKeyLearner(){if($('#lkEx'))$('#lkEx').onchange=()=>{LKEYEX=$('#lkEx').value;renderExams();};}
function demoKeys(){DATA.keys={E2:[
  {sub:'Physics',q:'A ball is thrown up at 20 m/s (g = 10 m/s²). Its maximum height is:',o:['10 m','20 m','40 m','80 m'],a:'B',sol:'At the top v = 0 | v² = u² − 2gh | h = 400 / 20 = 20 m'},
  {sub:'Physics',q:'A projectile has the longest range when it is thrown at:',o:['30°','45°','60°','90°'],a:'B',sol:'R = u² sin 2θ / g | sin 2θ is largest (1) at 2θ = 90° | θ = 45°'},
  {sub:'Chemistry',q:'Moles in 36 g of water (H₂O = 18 g/mol):',o:['1','2','3','0.5'],a:'B',sol:'n = mass / molar mass | 36 / 18 = 2 mol'},
  {sub:'Chemistry',q:'Number of molecules in 1 mole of any substance:',o:['6.022 × 10²³','3.011 × 10²³','6.022 × 10²²','1'],a:'A',sol:'1 mole holds Avogadro\'s number of particles | 6.022 × 10²³'},
  {sub:'Maths',q:'Roots of x² − 5x + 6 = 0 are:',o:['1, 6','2, 3','−2, −3','3, 4'],a:'B',sol:'Factorise: (x − 2)(x − 3) = 0 | x = 2 or 3'},
  {sub:'Maths',q:'If one root of x² + kx + 9 = 0 is 3, then k is:',o:['6','−6','3','−3'],a:'B',sol:'Put x = 3: 9 + 3k + 9 = 0 | k = −6'}]};
  DATA.resp={E2:{S1:['B','B','B','C','B','B'],S2:['B','A','B','A','','B'],S3:['B','B','B','A','B','A']}};}

