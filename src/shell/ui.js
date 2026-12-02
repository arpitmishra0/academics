/* ======================= shared look: icons, menu, theme, language, toast, side sheet =======================
   Look and rules taken from the IIT Ashram demo (reference/vercel_demo). Feature files call ic(), toast(), sheet(), tr(). */
const ICON={
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  cal:'<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  checksq:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7.5 12 3 3 6-6"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.6.8 2.6 2.6 3 5.2"/>',
  chart:'<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  inbox:'<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.5"/>',
  book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V4.5"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  bell:'<path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  out:'<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  swap:'<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  file:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6"/>',
  phone:'<path d="M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  shield:'<path d="M12 2.5 4 6v6c0 5 3.5 8.3 8 9.5 4.5-1.2 8-4.5 8-9.5V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  auto:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor"/>',
  building:'<path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-4h6v4M8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  upload:'<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
  plane:'<path d="M3 13.5 21 6l-4 14-5-5-3 4v-6z"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  cap:'<path d="M2 9 12 4l10 5-10 5z"/><path d="M6 11v5c2 2 10 2 12 0v-5"/>',
};
const ic=(n,cls='')=>`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]||''}</svg>`;
const TAB_ICON={attn:'alert',home:'home',today:'clock',tt:'cal',cal:'flag',att:'checksq',req:'inbox',notices:'bell',rules:'layers',data:'upload',
  people:'users',leave:'plane',topics:'book',exams:'chart',hw:'edit',settings:'gear',privacy:'shield',ttdev:'layers'};

/* ---------- language: English / ગુજરાતી / हिंदी (subject names, codes and digits stay as they are) ---------- */
const TR={
  gu:{'Home':'હોમ','My timetable':'મારું સમયપત્રક','Timetable':'સમયપત્રક','Attendance':'હાજરી','Exams & results':'પરીક્ષા અને પરિણામ','Results':'પરિણામ',
    'Homework tracker':'ગૃહકાર્ય','What was taught':'શું ભણાવ્યું','Calendar':'કેલેન્ડર','Notices':'સૂચનાઓ','Requests':'વિનંતીઓ','More':'વધુ',
    'My day':'મારો દિવસ','My leave':'મારી રજા','Topics I covered':'મેં ભણાવેલા વિષયો','Exams & marks':'પરીક્ષા અને ગુણ','Privacy & consent':'ગોપનીયતા અને સંમતિ',
    'Present':'હાજર','Absent':'ગેરહાજર','Late':'મોડું','Not attending':'ભાગ લેતા નથી','Today':'આજે','Upcoming':'આગામી','Latest test':'છેલ્લી ટેસ્ટ',
    'Next class':'આગલો વર્ગ','Trend':'પ્રગતિ','This month':'આ મહિને','Batch average':'બેચ સરેરાશ','Top 25% of batch':'બેચના ટોચના 25%',
    'Above batch average':'બેચ સરેરાશથી ઉપર','Below batch average':'બેચ સરેરાશથી નીચે','Sign out':'સાઇન આઉટ','Password':'પાસવર્ડ',
    'Ask for a backup class':'બેકઅપ વર્ગ માટે વિનંતી','Ask to leave early':'વહેલા જવાની વિનંતી','Send request':'વિનંતી મોકલો','Waiting':'બાકી',
    'Approved':'મંજૂર','Not approved':'નામંજૂર','Your requests':'તમારી વિનંતીઓ','Save':'સાચવો','View all':'બધું જુઓ','Results & analysis':'પરિણામ અને વિશ્લેષણ','Next test: syllabus':'આગામી ટેસ્ટ: અભ્યાસક્રમ','Syllabus':'અભ્યાસક્રમ'},
  hi:{'Home':'होम','My timetable':'मेरी समय-सारणी','Timetable':'समय-सारणी','Attendance':'उपस्थिति','Exams & results':'परीक्षा और परिणाम','Results':'परिणाम',
    'Homework tracker':'गृहकार्य','What was taught':'क्या पढ़ाया गया','Calendar':'कैलेंडर','Notices':'सूचनाएँ','Requests':'अनुरोध','More':'और',
    'My day':'मेरा दिन','My leave':'मेरी छुट्टी','Topics I covered':'मैंने पढ़ाए विषय','Exams & marks':'परीक्षा और अंक','Privacy & consent':'गोपनीयता और सहमति',
    'Present':'उपस्थित','Absent':'अनुपस्थित','Late':'देर से','Not attending':'शामिल नहीं','Today':'आज','Upcoming':'आगामी','Latest test':'पिछला टेस्ट',
    'Next class':'अगली कक्षा','Trend':'प्रगति','This month':'इस महीने','Batch average':'बैच औसत','Top 25% of batch':'बैच के शीर्ष 25%',
    'Above batch average':'बैच औसत से ऊपर','Below batch average':'बैच औसत से नीचे','Sign out':'साइन आउट','Password':'पासवर्ड',
    'Ask for a backup class':'बैकअप कक्षा का अनुरोध','Ask to leave early':'जल्दी जाने का अनुरोध','Send request':'अनुरोध भेजें','Waiting':'बाकी',
    'Approved':'स्वीकृत','Not approved':'अस्वीकृत','Your requests':'आपके अनुरोध','Save':'सहेजें','View all':'सब देखें','Results & analysis':'परिणाम और विश्लेषण','Next test: syllabus':'अगला टेस्ट: पाठ्यक्रम','Syllabus':'पाठ्यक्रम'}};
let LANG=store.get('acLang')||'en';
const tr=s=>(TR[LANG]&&TR[LANG][s])||s;
function setLang(l){LANG=l;store.set('acLang',l);document.documentElement.lang=l==='gu'?'gu':l==='hi'?'hi':'en';
  document.querySelectorAll('#langSeg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===l));
  if(typeof applyRole==='function'&&typeof SESSION!=='undefined')applyRole(false);}

/* ---------- theme: auto (follow the phone) → light → dark ---------- */
let THEME=store.get('acTheme')||'auto';
function applyTheme(){const r=document.documentElement;if(THEME==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',THEME);
  const b=$('#thBtn');if(b){b.innerHTML=ic(THEME==='light'?'sun':THEME==='dark'?'moon':'auto')+`<span class="lb">${THEME==='auto'?'Auto':THEME==='light'?'Light':'Dark'}</span>`;b.title='Theme: '+(THEME==='auto'?'follows the phone':THEME)+' (click to change)';}}

/* ---------- toast with Undo, side sheet ---------- */
function toast(msg,undo){document.querySelector('.toast')?.remove();const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');
  el.innerHTML=`<span>${msg}</span>${undo?'<button type="button">Undo</button>':''}`;if(undo)el.querySelector('button').onclick=()=>{undo();el.remove();};
  document.body.appendChild(el);setTimeout(()=>el.remove(),6000);}
function sheet(html){document.querySelector('.sheet-bg')?.remove();const bg=document.createElement('div');bg.className='sheet-bg';
  bg.innerHTML=`<aside class="sheet" role="dialog" aria-modal="true"><div class="row" style="justify-content:flex-end;margin-bottom:6px"><button class="iconbtn" data-x aria-label="Close">${ic('x')}</button></div>${html}</aside>`;
  document.body.appendChild(bg);bg.querySelector('[data-x]').onclick=()=>bg.remove();bg.onclick=e=>{if(e.target===bg)bg.remove();};return bg;}
const closeSheet=()=>document.querySelector('.sheet-bg')?.remove();

/* ---------- menu: icon + label + count on every button; on a phone the first tabs sit in the bar, the rest under More ---------- */
document.querySelectorAll('nav button[data-t]').forEach(b=>{b.dataset.label=b.textContent;b.innerHTML=ic(TAB_ICON[b.dataset.t]||'grid')+`<span class="lb">${esc(b.textContent)}</span><span class="count"></span>`;});
$('#moreBtn').innerHTML=ic('grid')+'<span class="lb">More</span><span class="count"></span>';
const PHONE_BAR=4;
function navLayout(tabs){const many=tabs.length>PHONE_BAR+1;
  document.querySelectorAll('nav button[data-t]').forEach(b=>{const i=tabs.indexOf(b.dataset.t);b.classList.toggle('pri',i>=0&&(!many||i<PHONE_BAR));});
  $('#moreBtn').hidden=!many;$('#moreBtn .lb').textContent=tr('More');markMore();}
function markMore(){const extra=[...document.querySelectorAll('nav button[data-t]:not(.pri):not([hidden])')];
  $('#moreBtn').classList.toggle('on',extra.some(b=>b.classList.contains('on')));
  const n=extra.reduce((a,b)=>a+(+b.querySelector('.count').textContent||0),0);$('#moreBtn .count').textContent=n||'';}
function setCount(tab,n){const b=document.querySelector(`nav button[data-t="${tab}"] .count`);if(b)b.textContent=n>0?n:'';markMore();}
$('#moreBtn').onclick=()=>{const bs=[...document.querySelectorAll('nav button[data-t]:not(.pri):not([hidden])')];
  const sh=sheet(`<h3>${tr('More')}</h3><div class="mlist">${bs.map(b=>`<button data-go="${b.dataset.t}" class="${b.classList.contains('on')?'on':''}">${ic(TAB_ICON[b.dataset.t]||'grid')}<span>${esc(b.querySelector('.lb').textContent)}</span><span class="tag t-bad" style="margin-left:auto" ${b.querySelector('.count').textContent?'':'hidden'}>${b.querySelector('.count').textContent}</span></button>`).join('')}</div>`);
  sh.querySelectorAll('[data-go]').forEach(x=>x.onclick=()=>{closeSheet();showTab(x.dataset.go);});};

$('#brandMk').innerHTML=ic('cap');
$('#thBtn').onclick=()=>{THEME=THEME==='auto'?'light':THEME==='light'?'dark':'auto';store.set('acTheme',THEME);applyTheme();};
$('#langSeg').querySelectorAll('button').forEach(b=>b.onclick=()=>setLang(b.dataset.lang));
$('#langSeg').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===LANG));
document.documentElement.lang=LANG==='en'?'en':LANG;
$('#pwBtn').innerHTML=ic('key')+'<span class="lb">Password</span>';$('#outBtn').innerHTML=ic('out')+'<span class="lb">Sign out</span>';
applyTheme();
