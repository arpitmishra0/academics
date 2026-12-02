/* ======================= dates ======================= */
const isoOf=d=>{const x=new Date(d);x.setMinutes(x.getMinutes()-x.getTimezoneOffset());return x.toISOString().slice(0,10);};
const addDays=k=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()+k);return isoOf(d);};
const dayDiff=iso=>Math.round((new Date(iso+'T12:00')-new Date(addDays(0)+'T12:00'))/864e5);
const fmtD=iso=>new Date(iso+'T12:00').toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short'});
const inDays=n=>n===0?'today':n===1?'tomorrow':n===-1?'yesterday':n<0?`${-n} days ago`:`in ${n} days`;
const nowM=()=>{const n=new Date();return n.getHours()*60+n.getMinutes();};

