/* ======================= rules UI ======================= */
const HARD=[
  ['H1','One teacher, one class at a time','A teacher appears at most once in each time slot (the sudoku column rule).',null],
  ['H2','One class per batch per slot','A batch has at most one lecture in a slot.',null],
  ['H3','Exact weekly lectures','Each batch gets exactly its weekly count for every subject (the sudoku row rule).',null],
  ['H4','Teacher availability','No lecture in a slot the teacher marked unavailable (leave, school duty, other job).','off'],
  ['H5','Batch time window','Lectures only inside the batch window, e.g. school students only after 15:00.','window'],
  ['H6','Rooms by class strength','Classes running at once in a centre each get their own room with enough seats (a combined class needs one room for all its batches).','rooms'],
  ['H7','Teacher daily limit','A teacher takes at most their daily maximum (set per teacher).','maxDay'],
  ['H8','Travel time between centres','Lectures at two centres on the same day need a break ≥ the travel time. The Super Admin sets the minutes for each pair of centres (normal and peak hours) and the extra for public transport in Settings.','travel'],
  ['H9','Subject per day','A batch has at most <input type="number" data-r="perDay" min="1" max="3"> lecture(s) of the same subject a day.','perDayOn']
];
const SOFT=[
  ['S1','Few idle gaps for teachers','Empty periods between a teacher\'s lectures on the same half-day.','wGap'],
  ['S2','One centre a day per teacher','Penalty when a teacher has to visit two centres in a day.','wTwo'],
  ['S3','Even daily load for batches','Batches should not have 3 lectures one day and none the next.','wBal'],
  ['S4','Spread each subject','Light subjects (3 a week or fewer) should not fall on consecutive days.','wSpread']
];
function renderRules(){
  $('#hardRules').innerHTML=HARD.map(([id,t,d,k])=>`<div class="rule"><span class="id">${id}</span><div><b>${t}</b><span class="muted">${d}</span></div>
    ${k?`<label class="row" style="gap:6px"><input type="checkbox" data-rk="${k}" ${R[k]?'checked':''}>on</label>`:'<span class="tag t-ok">always</span>'}</div>`).join('');
  $('#softRules').innerHTML=SOFT.map(([id,t,d,k])=>`<div class="rule"><span class="id">${id}</span><div><b>${t}</b><span class="muted">${d}</span></div>
    <label class="row" style="gap:6px">weight <input type="number" min="0" max="10" data-r="${k}"></label></div>`).join('');
  document.querySelectorAll('[data-r]').forEach(i=>{i.value=R[i.dataset.r];i.oninput=()=>{R[i.dataset.r]=+i.value||0;save();renderData();};});
  document.querySelectorAll('[data-rk]').forEach(i=>i.onchange=()=>{R[i.dataset.rk]=i.checked;save();renderData();});
  const demo=['Physics','Chemistry','Maths','Physics','Chemistry','Maths'];
  $('#sudDemo').innerHTML=demo.map((s,i)=>`<div style="background:${subColor(s)}">${s[0]}<small style="font-weight:400;margin-left:2px">${['Mon','Tue','Wed','Thu','Fri','Sat'][i].slice(0,2)}</small></div>`).join('');
}

