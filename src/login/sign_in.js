/* ======================= sign in (demo mode; the real check happens on the server, see backend/) ======================= */
const DEMO_DOB=['2009-03-14','2008-11-02','2009-07-25','2011-05-09','2011-01-30','2008-09-18','2008-12-06'];
const ss={get(k){try{return JSON.parse(localStorage.getItem(k)||sessionStorage.getItem(k));}catch(e){return null;}},
  set(k,v,keep){try{(keep?localStorage:sessionStorage).setItem(k,JSON.stringify(v));(keep?sessionStorage:localStorage).removeItem(k);}catch(e){}},
  del(k){try{localStorage.removeItem(k);sessionStorage.removeItem(k);}catch(e){}}};
function ensureLogins(){
  DATA.students.forEach((s,i)=>{if(!s.dob&&i<DEMO_DOB.length&&+s.id.slice(1)<=7)s.dob=DEMO_DOB[+s.id.slice(1)-1];});
  if(!DATA.staff)DATA.staff=[{login:'ADM001',pw:'admin@123',role:'sa',name:'Super Admin'},{login:'CA001',pw:'centre@123',role:'ca',name:'Centre Admin'}];
  DATA.teachers.forEach(t=>{if(!DATA.staff.some(x=>x.role==='t:'+t.id))DATA.staff.push({login:'TCH'+String(+t.id.slice(1)).padStart(3,'0'),pw:'teach@123',role:'t:'+t.id,name:t.name});});}
const dobPw=s=>s.dob?s.dob.slice(8,10)+s.dob.slice(5,7)+s.dob.slice(0,4):'';
const LOCK_MAX=5,LOCK_MIN=5;
function lockState(k){const L=store.get('acLock')||{},x=L[k];if(x&&x.until&&x.until>Date.now())return{locked:true,mins:Math.ceil((x.until-Date.now())/60000)};return{locked:false,left:LOCK_MAX-((x&&!x.until)?x.n:0)};}
function failed(k){const L=store.get('acLock')||{},x=L[k]&&!L[k].until?L[k]:{n:0};x.n++;if(x.n>=LOCK_MAX){x.until=Date.now()+LOCK_MIN*60000;}L[k]=x;store.set('acLock',L);return lockState(k);}
function cleared(k){const L=store.get('acLock')||{};delete L[k];store.set('acLock',L);}
let SESSION=ss.get('acSession'),LMODE='student',OTP=null,LMSG='';
function startSession(role,keep,viaDob){SESSION={role,at:Date.now(),dob:!!viaDob};ss.set('acSession',SESSION,keep);ROLE=role;store.set('acRole',ROLE);LMSG='';OTP=null;
  document.body.classList.remove('out');$('#login').hidden=true;renderRoles();applyRole(true);renderWho();}
function signOutNow(){if(LIVE&&SB){flushNow().finally(()=>SB.auth.signOut().finally(()=>location.reload()));return;}ss.del('acSession');SESSION=null;EFORM=null;showLogin();}
function renderWho(){if(!SESSION)return;const sa=SESSION.role==='sa',me=SESSION.role===ROLE;
  $('#whoName').textContent=sa&&!me?`Super Admin · viewing as ${roleName()}`:roleName();$('#viewAs').hidden=!sa||LIVE;   /* "View as" is for the demo only: in the live app everyone sees just their own role */$('#pwBtn').hidden=!LIVE&&SESSION.role.startsWith('p:');
  const s=myStudent();$('#pwBar').hidden=!(me&&SESSION.dob&&(LIVE||s));}
function showLogin(){document.body.classList.add('out');const el=$('#login');el.hidden=false;const lk=lockState(LMODE+':'+($('#lgId')?.value||'').trim().toLowerCase());
  const tabs=[['student','Student'],['parent','Parent'],['staff','Teacher / admin']];
  el.innerHTML=`<div class="lgBox"><div class="lgHead"><b>Academics app</b><span>${LIVE?'Signed-in data is kept on the institute\'s server':'Prototype · dummy data'}</span></div>
    <div class="lgTabs">${tabs.map(([k,n])=>`<button data-lm="${k}" class="${k===LMODE?'on':''}">${n}</button>`).join('')}</div>
    <h2>Sign in</h2><p class="muted">${LMODE==='student'?'Use the roll number and password given by the office. The first password is your date of birth as DDMMYYYY; choose your own after signing in.':LMODE==='parent'?(LIVE?'Use the mobile number you gave the office and your password (the first time: the password the centre gave you). One login shows all your wards.':'Use the mobile number you gave the office. We send a one-time code to it. One login shows all your wards.'):'Teachers and admins sign in with the ID and password from the office.'}</p>
    <form id="lgForm" autocomplete="on">
      <label>${LMODE==='student'?'Roll number':LMODE==='parent'?'Mobile number':'Staff ID'}<input type="text" id="lgId" ${LMODE==='parent'?'inputmode="numeric" maxlength="10"':''} autocomplete="username" placeholder="${LMODE==='student'?'e.g. ALK26-0001':LMODE==='parent'?'10-digit mobile':'e.g. TCH001'}"></label>
      ${!LIVE&&LMODE==='parent'&&OTP?`<label>One-time code<input type="text" id="lgPw" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="4 digits"></label><p class="note">Demo only, no SMS is sent: the code is <b>${OTP.code}</b>.</p>`:!LIVE&&LMODE==='parent'?'':`<label>Password<span class="pwRow"><input type="password" id="lgPw" autocomplete="current-password" ${LMODE==='student'?'inputmode="numeric"':''} placeholder="${LMODE==='student'?'DDMMYYYY, or your own password':'Password'}"><button type="button" id="lgShow">Show</button></span></label>`}
      <label class="row" style="gap:6px;font-weight:400"><input type="checkbox" id="lgKeep" ${LIVE&&(()=>{try{return localStorage.getItem('acKeep')!=='0';}catch(e){return true;}})()?'checked':''}> Keep me signed in on this device <span class="note">(untick on a shared computer)</span></label>
      <button class="btn" type="submit" style="width:100%;justify-content:center;margin-top:6px">${!LIVE&&LMODE==='parent'&&!OTP?'Send code':'Sign in'}</button>
      <p class="note" id="lgMsg" style="color:var(--bad);min-height:18px">${esc(LMSG)}</p></form>
    ${LIVE?'':`<details class="lgDemo"><summary>Demo logins</summary><table class="list">${LMODE==='student'?activeStudents().filter(s=>s.dob).map(s=>`<tr><td>${esc(s.name)}</td><td>${esc(s.roll)}</td><td>${s.pw?'own password':dobPw(s)}</td><td><button type="button" class="btn ghost" data-lf="${esc(s.roll)}|${s.pw?'':dobPw(s)}">Fill</button></td></tr>`).join('')
      :LMODE==='parent'?DATA.parents.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.mobile)}</td><td>${p.wards.length} ward(s)</td><td><button type="button" class="btn ghost" data-lf="${esc(p.mobile)}|">Fill</button></td></tr>`).join('')
      :DATA.staff.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.login)}</td><td>${esc(x.pw)}</td><td><button type="button" class="btn ghost" data-lf="${esc(x.login)}|${esc(x.pw)}">Fill</button></td></tr>`).join('')}</table></details>`}</div>`;   /* demo logins: demo copy only, never in the live app */
  document.querySelectorAll('[data-lm]').forEach(b=>b.onclick=()=>{LMODE=b.dataset.lm;LMSG='';OTP=null;showLogin();});
  document.querySelectorAll('[data-lf]').forEach(b=>b.onclick=()=>{const [a,p]=b.dataset.lf.split('|');$('#lgId').value=a;if($('#lgPw'))$('#lgPw').value=p;});
  if($('#lgShow'))$('#lgShow').onclick=()=>{const i=$('#lgPw'),v=i.type==='password';i.type=v?'text':'password';$('#lgShow').textContent=v?'Hide':'Show';};
  if(OTP)$('#lgId').value=OTP.mobile;
  $('#lgForm').onsubmit=ev=>{ev.preventDefault();const id=$('#lgId').value.trim(),pw=$('#lgPw')?$('#lgPw').value.trim():'',keep=$('#lgKeep').checked,k=LMODE+':'+id.toLowerCase();
    const say=m=>{LMSG=m;$('#lgMsg').textContent=m;};
    if(!id)return say('Enter your '+(LMODE==='student'?'roll number.':LMODE==='parent'?'mobile number.':'staff ID.'));
    const L=lockState(k);if(L.locked)return say(`Too many wrong tries. Try again in ${L.mins} minute(s), or ask the office to reset it.`);
    const wrong=m=>{const s=failed(k);say(s.locked?`Too many wrong tries. This login is locked for ${LOCK_MIN} minutes.`:`${m} ${s.left} tr${s.left===1?'y':'ies'} left.`);};
    if(LMODE==='parent'){const P=DATA.parents.find(p=>p.mobile===id.replace(/\D/g,'').slice(-10));
      if(!OTP){if(!/^\d{10}$/.test(id.replace(/\D/g,'')))return say('Enter a 10-digit mobile number.');if(!P)return say('This mobile number is not linked to any student. Ask the centre to link it.');
        OTP={mobile:P.mobile,code:String(1000+Math.floor(Math.random()*9000)),until:Date.now()+5*60000};LMSG='';showLogin();$('#lgPw').focus();return;}
      if(Date.now()>OTP.until){OTP=null;LMSG='The code has expired. Send a new one.';showLogin();return;}
      if(pw!==OTP.code)return wrong('That code is not right.');cleared(k);return startSession('p:'+P.id,keep);}
    if(!pw)return say('Enter your password.');
    if(LMODE==='student'){const S=activeStudents().find(s=>s.roll.toLowerCase()===id.toLowerCase());
      if(!S||!(S.pw?pw===S.pw:pw===dobPw(S)))return wrong('Roll number or password is wrong.');cleared(k);return startSession('s:'+S.id,keep,!S.pw);}
    const X=DATA.staff.find(x=>x.login.toLowerCase()===id.toLowerCase());if(!X||X.pw!==pw)return wrong('Staff ID or password is wrong.');
    if(X.role.startsWith('t:')&&!DATA.teachers.some(t=>'t:'+t.id===X.role))return say('This teacher account is no longer active.');
    cleared(k);startSession(X.role,keep);};
  if(LIVE)$('#lgForm').onsubmit=liveSubmit;}
function pwDialog(){if(LIVE)return livePw();const real=SESSION.role,S=real.startsWith('s:')?DATA.students.find(x=>'s:'+x.id===real):null,X=S?null:DATA.staff.find(x=>x.role===real);if(!S&&!X)return;
  const d=$('#pwDlg');d.hidden=false;d.innerHTML=`<div class="lgBox"><h2>Change password</h2><p class="muted">At least 8 characters, with letters and numbers.${S?' It cannot be your date of birth.':''}</p>
    <label>Current password<input type="password" id="pw0"></label><label>New password<input type="password" id="pw1"></label><label>New password again<input type="password" id="pw2"></label>
    <div class="row" style="margin-top:8px"><button class="btn" id="pwOk">Save</button><button class="btn ghost" id="pwNo">Cancel</button></div><p class="note" id="pwMsg" style="color:var(--bad)"></p></div>`;
  $('#pwNo').onclick=()=>d.hidden=true;
  $('#pwOk').onclick=()=>{const a=$('#pw0').value,b=$('#pw1').value,c=$('#pw2').value,say=m=>$('#pwMsg').textContent=m,cur=S?(S.pw||dobPw(S)):X.pw;
    if(a!==cur)return say('The current password is wrong.');if(b.length<8||!/[a-z]/i.test(b)||!/\d/.test(b))return say('Use at least 8 characters with letters and numbers.');
    if(S&&b===dobPw(S))return say('Do not use your date of birth.');if(b!==c)return say('The two new passwords are not the same.');if(b===cur)return say('Choose a password different from the current one.');
    if(S)S.pw=b;else X.pw=b;SESSION.dob=false;ss.set('acSession',SESSION,!!localStorage.getItem('acSession'));save();d.hidden=true;renderWho();$('#msg').textContent='Password changed.';};}
