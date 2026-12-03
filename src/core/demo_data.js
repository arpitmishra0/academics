/* ======================= demo data (dummy names) ======================= */
const DEMO={
  days:['Mon','Tue','Wed','Thu','Fri','Sat'],
  periods:[{n:'P1',s:'07:30',e:'09:00'},{n:'P2',s:'09:15',e:'10:45'},{n:'P3',s:'11:00',e:'12:30'},{n:'P4',s:'15:00',e:'16:30'},{n:'P5',s:'16:45',e:'18:15'},{n:'P6',s:'18:30',e:'20:00'}],
  centres:[{id:'ALK',name:'Alkapuri',city:'Vadodara',rooms:4,roomList:[{name:'Room 1',cap:45},{name:'Room 2',cap:45},{name:'Room 3',cap:50},{name:'Hall',cap:90}]},{id:'VAS',name:'Vasna',city:'Vadodara',rooms:2,roomList:[{name:'Room A',cap:50},{name:'Room B',cap:40}]},{id:'MAN',name:'Manjalpur',city:'Vadodara',rooms:2,roomList:[{name:'Room 1',cap:35},{name:'Room 2',cap:30}]},{id:'AND',name:'Anand',city:'Anand',rooms:2,roomList:[{name:'Room 1',cap:40},{name:'Room 2',cap:36}]}],
  teachers:[
    {id:'T1',name:'R. Rao',subjects:['Physics'],centres:['ALK','VAS'],maxDay:3,off:[]},
    {id:'T2',name:'K. Mehta',subjects:['Physics'],centres:['ALK','VAS'],maxDay:4,off:[]},
    {id:'T3',name:'S. Shah',subjects:['Chemistry'],centres:['ALK','VAS'],maxDay:3,off:['Wed-P4','Wed-P5','Wed-P6']},
    {id:'T4',name:'A. Iyer',subjects:['Chemistry'],centres:['ALK','VAS'],maxDay:4,off:[]},
    {id:'T5',name:'N. Desai',subjects:['Maths'],centres:['ALK'],maxDay:3,off:[]},
    {id:'T6',name:'M. Patel',subjects:['Maths'],centres:['ALK','MAN'],maxDay:4,off:[]},
    {id:'T7',name:'P. Joshi',subjects:['Biology'],centres:['VAS'],maxDay:3,off:['Sat-P4','Sat-P5','Sat-P6']},
    {id:'T8',name:'D. Trivedi',subjects:['Science'],centres:['MAN'],maxDay:3,off:[]},
    {id:'T9',name:'H. Pandya',subjects:['Physics','Chemistry'],centres:['AND'],maxDay:3,off:[]},
    {id:'T10',name:'V. Bhatt',subjects:['Maths'],centres:['AND','MAN'],maxDay:3,off:[]},
    {id:'T11',name:'L. Vyas',subjects:['Chemistry'],centres:['VAS'],maxDay:3,off:[]}
  ],
  batches:[
    {id:'XI-JA',days:'MWF',strength:40,name:'XI JEE A',centre:'ALK',periods:['P4','P5','P6'],needs:[['Physics',2,'T1'],['Chemistry',3,'T3'],['Maths',3,'T5']]},
    {id:'XI-JB',days:'MWF',strength:38,name:'XI JEE B',centre:'ALK',periods:['P4','P5','P6'],needs:[['Physics',2,'T2'],['Chemistry',3,'T4'],['Maths',3,'T6']]},
    {id:'XII-JA',days:'TTS',strength:42,name:'XII JEE A',centre:'ALK',periods:['P4','P5','P6'],needs:[['Physics',3,'T1'],['Chemistry',3,'T3'],['Maths',3,'T5']]},
    {id:'DROP',days:'TTS',strength:55,name:'Dropper JEE',centre:'ALK',periods:['P1','P2','P3'],needs:[['Physics',3,'T2'],['Chemistry',3,'T4'],['Maths',3,'T6']]},
    {id:'XI-N',days:'MWF',strength:45,name:'XI NEET',centre:'VAS',periods:['P4','P5','P6'],needs:[['Physics',3,'T1'],['Chemistry',3,'T11'],['Biology',3,'T7']]},
    {id:'XII-N',days:'TTS',strength:38,name:'XII NEET',centre:'VAS',periods:['P4','P5','P6'],needs:[['Physics',3,'T2'],['Chemistry',3,'T11'],['Biology',3,'T7']]},
    {id:'F-IX',days:'MWF',strength:28,name:'Foundation IX',centre:'MAN',periods:['P4','P5'],needs:[['Maths',3,'T6'],['Science',3,'T8']]},
    {id:'F-X',days:'TTS',strength:32,name:'Foundation X',centre:'MAN',periods:['P4','P5','P6'],needs:[['Maths',3,'T10'],['Science',3,'T8']]},
    {id:'XI-AN',days:'TTS',strength:30,name:'XI JEE Anand',centre:'AND',periods:['P4','P5','P6'],needs:[['Physics',3,'T9'],['Chemistry',3,'T9'],['Maths',3,'T10']]},
    {id:'XII-AN',days:'MWF',strength:36,name:'XII JEE Anand',centre:'AND',periods:['P4','P5','P6'],needs:[['Physics',3,'T9'],['Chemistry',3,'T9'],['Maths',3,'T10']]}
  ],
  combos:[{id:'C1',name:'XI JEE A + B · Physics',batches:['XI-JA','XI-JB'],sub:'Physics',n:1,t:'T2'}]
};
const SUBJ={Physics:'#3E6FB5',Chemistry:'#1E8F55',Maths:'#B26A00',Biology:'#8E44AD',Science:'#0F8B8D'};
const subColor=s=>(typeof DATA!=='undefined'&&DATA.colors&&DATA.colors[s])||SUBJ[s]||'#5B6476';
const DEF_R={off:true,maxDay:true,rooms:true,window:true,perDayOn:true,perDay:2,travel:true,travelMode:'enforce',travelEdit:'sa',roomCap:true,longLeave:3,appr:{},peakOn:true,peakStart:'17:00',peakEnd:'20:00',publicExtra:15,wGap:3,wTwo:2,wBal:1,wSpread:1};
/* demo students and parents (dummy names) */
const DEMO_PEOPLE={
  students:[{id:'S1',name:'Aarav M.',batch:'XI-JA'},{id:'S2',name:'Diya K.',batch:'XI-JA'},{id:'S3',name:'Kabir S.',batch:'XI-JA'},{id:'S4',name:'Riya M.',batch:'F-IX'},{id:'S5',name:'Ishaan P.',batch:'F-IX'},{id:'S6',name:'Meera T.',batch:'XII-N'},{id:'S7',name:'Arjun D.',batch:'XII-N'}],
  parents:[{id:'G1',name:'Mrs. Mehta',rel:'Mother',mobile:'9824000101',wards:['S1','S4']},{id:'G2',name:'Mr. Trivedi',rel:'Father',mobile:'9824000102',wards:['S6']}]
};

const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const store={get(k){try{return JSON.parse(localStorage.getItem(k));}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}};
let DATA=store.get('acData')||structuredClone(DEMO);
let R={...DEF_R,...(store.get('acRules')||{})};
let LOCKS=new Set(store.get('acLocks')||[]);   // "batchId|Mon-P4|Physics"
let SOL=null;                                   // last solution
let SEED=1;
/* worked-out results (exam results, attendance per student) are kept until the data changes: every save() bumps DATA_V,
   and a new DATA object (sign-in, import, refresh) starts afresh. memo(key, fn) returns the kept value or works it out. */
let DATA_V=0;const MEMO={data:null,v:-1,m:new Map()};
function memo(key,fn){if(MEMO.data!==DATA||MEMO.v!==DATA_V){MEMO.data=DATA;MEMO.v=DATA_V;MEMO.m=new Map();}if(!MEMO.m.has(key))MEMO.m.set(key,fn());return MEMO.m.get(key);}
const stuById=id=>memo('stuIdx',()=>new Map((DATA.students||[]).map(s=>[s.id,s]))).get(id);
const save=()=>{DATA_V++;if(LIVE){liveSave();return;}store.set('acData',DATA);store.set('acRules',R);store.set('acLocks',[...LOCKS]);};

