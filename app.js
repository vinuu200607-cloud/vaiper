// ===== VAIPER app.js - FULL + LOGIN FIX + PROFILE FIX =====
// 1. SAFE HELPERS - Mundhe define chestham, error rakunda
function updateBadge(n){ let b=document.getElementById('notifBadge'); if(b) b.innerText = n>0?n:''; }
function showVaiperNotify(title, body, icon){ try{ if("Notification" in window && Notification.permission==="granted"){ new Notification(title,{body, icon}); } }catch(e){} }
function safeId(id){ return document.getElementById(id); }

// 2. SOCKET - Safe ga - io lekapothe kuda app aagadhu
let socket = null;
try{
  if(typeof io !== 'undefined'){ socket = io(); }
  else { console.log('socket.io ledu - chat offline mode'); socket = { on(){}, emit(){}, }; }
}catch(e){ console.log('Socket fail', e); socket = { on(){}, emit(){}, }; }

let currentUser = null;
try{ currentUser = JSON.parse(localStorage.getItem('vaiper_user')||'null'); }catch(e){ currentUser=null; }
let allUsers = []; let searchCache = [];
let msgs = []; try{ msgs = JSON.parse(localStorage.getItem('vaiper_msgs') || '[]'); }catch(e){ msgs=[]; }
function saveMsgs(){ localStorage.setItem('vaiper_msgs', JSON.stringify(msgs)); }
let follows = []; try{ follows = JSON.parse(localStorage.getItem('vaiper_follows')||'[]'); }catch(e){ follows=[]; }
let posts = []; let selectedUser=null, isFollowing=false, isAIChat=false;
let selectedMsgs = new Set(); let selectMode = false; let replyToMsg = null;
let onlineUsersList=[]; let lastSeenMap = {};
let disappearSettings = {}; try{ disappearSettings = JSON.parse(localStorage.getItem('vaiper_disappear') || '{}'); }catch(e){}
let lastSeenStatus = "Sent ✓";
let lastAIBio='', lastAIStatus='';
const EMOJIS=['😍','🔥','😂','💜','✨','🥰','😎','👋','❤️','😭','🤣','😘'];

// 3. NOTIFICATION - Safe
if("Notification" in window && Notification.permission !== "granted"){ try{ Notification.requestPermission(); }catch(e){} }
function phoneNotify(title, msg, chatUser){
  try{
    if("Notification" in window && Notification.permission === "granted"){
      let n = new Notification(title, { body: msg }); updateBadge(1);
      n.onclick = function(){ window.focus(); if(chatUser && typeof openChatUser==='function') openChatUser(chatUser); n.close(); };
    }
  }catch(e){}
}
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64); const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i); return outputArray;
}
async function subscribePush() {
  try{
    if(!('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array('BEMcDLrwniEg_hY0_xN1xs5iZzZmUMJ0_iZs2SiuYfWl7HeZ-lJPrGDqWDJhOJV8pZpAOmvVh1RnQ5h1Vqjf1tI') });
    await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub, username: localStorage.getItem('username') || 'user' }) });
  }catch(e){ console.log("Push fail - parledu",e); }
}
try{
  if ('serviceWorker' in navigator && 'PushManager' in window) {
    navigator.serviceWorker.register('/sw.js').then(async (reg) => {
      try{ let perm = await Notification.requestPermission(); if (perm === "granted") console.log("Notification Allowed!"); }catch(e){}
    }).catch(err => console.log("SW Fail - parledu:", err));
  }
}catch(e){}
subscribePush();

// 4. MSG HELPERS
function normalizeMsg(m){
  if(!m) return m;
  let from = m.from ?? m.sender ?? m.sender_id ?? m.from_id ?? m.fromName ?? '';
  let to = m.to ?? m.receiver ?? m.receiver_id ?? m.to_id ?? '';
  let text = m.text ?? m.message ?? m.msg ?? m.content ?? '';
  let time = m.time ?? m.timestamp ?? m.created_at ?? m.createdAt ?? Date.now();
  let numTime = Number(time);
  if(!numTime || isNaN(numTime)){ if(!m.time && !m.timestamp && !m.created_at) time = Date.now(); else time = String(time); } else time = numTime;
  let replyTo = m.reply_to || m.replyTo || null;
  if(typeof replyTo === 'string' && replyTo){ replyTo = { from: m.fromName || 'User', text: replyTo }; }
  else if(replyTo && typeof replyTo === 'object'){ replyTo = { from: replyTo.from || replyTo.sender || replyTo.fromName || replyTo.name || 'User', text: replyTo.text || replyTo.message || replyTo.msg || '' }; }
  else replyTo = null;
  return { from: from, to: to, text: text, time: time, image: m.image || m.photo || null, voice: m.voice || m.audio || null, fromName: m.fromName || m.name || '', reply_to: replyTo };
}
msgs = msgs.map(normalizeMsg);
function isMine(m){ if(!currentUser) return false; let f = String(m.from || m.sender || ''); return f === String(currentUser.id) || f === String(currentUser.username||'') || f === String(currentUser.name||''); }
function timeAgo(t){ if(!t) return 'recently'; let s=Math.floor((Date.now()-Number(t))/1000); if(s<60) return 'just now'; if(s<3600) return Math.floor(s/60)+' min ago'; if(s<86400) return Math.floor(s/3600)+' hr ago'; return Math.floor(s/86400)+' days ago'; }
function saveFollows(){ localStorage.setItem('vaiper_follows',JSON.stringify(follows)); }
function setDisappear(days){ if(!selectedUser) return; let key = String(currentUser.id) + '_' + String(selectedUser.id); disappearSettings[key] = Number(days); localStorage.setItem('vaiper_disappear', JSON.stringify(disappearSettings)); alert(days == 0 ? 'Disappearing OFF chesav mawa!' : days + ' Days tarwatha msgs disappear avuthayi!'); loadMsgs(); }
function isExpired(m){ if(!selectedUser) return false; let key = String(currentUser.id) + '_' + String(selectedUser.id); let days = disappearSettings[key] || 0; if(!days) return false; let t = Number(m.time) || 0; if(!t) return false; return (Date.now() - t) > (days * 24 * 60 * 60 * 1000); }
function deleteMySentMsgs(){ if(!selectedUser) return; if(!confirm('Nuvvu pampina msgs anni delete cheyala mawa?')) return; msgs = msgs.filter(m => { if(!isMine(m)) return true; let t = String(m.to || m.receiver || ''); let otherList = [String(selectedUser.id), String(selectedUser.username||''), String(selectedUser.name||'')]; return !otherList.includes(t); }); saveMsgs(); loadMsgs(); alert('Delete ayipoyayi mawa! ✅'); }
function updateSeenUI(text){ lastSeenStatus = text; let el = document.getElementById("seenText"); if(el) el.innerText = text; }
function onMyMsgSent(){ updateSeenUI("Sent ✓"); }
function sendSeenSignal(){
  if(!socket || !selectedUser || !currentUser || isAIChat) return;
  let hasIncoming = msgs.some(m => {
    let f = String(m.from||m.sender||''); let t = String(m.to||m.receiver||'');
    let meList = [String(currentUser.id), String(currentUser.username||'')];
    let otherList = [String(selectedUser.id), String(selectedUser.username||'')];
    return otherList.includes(f) && meList.includes(t);
  });
  if(hasIncoming){ try{ socket.emit('markSeen', { from: currentUser.id, to: selectedUser.id, time: Date.now() }); }catch(e){} }
}

// 5. SOCKET EVENTS - Safe
try{
socket.on('all-last-seen', (d) => { lastSeenMap = d; });
socket.on('user-last-seen', (d) => { lastSeenMap[d.username] = d.lastSeen; });
socket.on('online-users', (list) => { onlineUsersList.forEach(u => { if(!list.map(x=>x.username||x).includes(u)) lastSeenMap[u] = Date.now(); }); onlineUsersList = list.map(u => u.username || u); let oc=document.getElementById('onlineCount'); if(oc) oc.innerText = list.length; if(currentUser) loadUsers(); fillVaiperUsers(); });
socket.on('old-messages', (old) => { if(!Array.isArray(old)) return; old.forEach(o=>{ let nm = normalizeMsg(o); let exists = msgs.some(m => String(m.time)===String(nm.time) && String(m.text||'')===String(nm.text||'') && String(m.from||'')===String(nm.from||'')); if(!exists) msgs.push(nm); }); saveMsgs(); if(selectedUser) loadMsgs(); });
socket.on('seenUpdate', (data) => {
  if(!currentUser) return;
  if(String(data.to) === String(currentUser.id) || String(data.to) === String(currentUser.username)){
    if(selectedUser && (String(selectedUser.id) === String(data.from) || String(selectedUser.username) === String(data.from))){
      let t = data.time ? new Date(data.time) : new Date();
      updateSeenUI("Seen - " + t.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}));
    }
  }
});
socket.on('receive-message', (data) => {
  let nm = normalizeMsg(data);
  let sender = allUsers.find(u => String(u.username)===String(nm.from) || String(u.id)===String(nm.from));
  let isCurrentChat = selectedUser && (String(selectedUser.username)===String(nm.from) || String(selectedUser.id)===String(nm.from));
  if(!isCurrentChat){ showVaiperNotify(nm.fromName||nm.from, nm.image ? '📷 Photo pampadu!' : nm.voice ? '🎤 Voice Message' : nm.text, sender?.pic || sender?.avatar || 'logo10.png.jpeg'); phoneNotify("Vaiper - Reply", nm.text || 'New Message', nm.from); }
  let exists = msgs.some(m => String(m.time)===String(nm.time) && String(m.text||'')===String(nm.text||'') && String(m.from||'')===String(nm.from||''));
  if(!exists) msgs.push(nm); saveMsgs();
  if(selectedUser && !isAIChat){
    let f = String(nm.from||''); let t = String(nm.to||'');
    let meList=[String(currentUser.id), String(currentUser.username||''), String(currentUser.name||'')];
    let otherList=[String(selectedUser.id), String(selectedUser.username||''), String(selectedUser.name||'')];
    if((meList.includes(f) && otherList.includes(t)) || (meList.includes(t) && otherList.includes(f))) loadMsgs();
  } else if(isAIChat) loadMsgs();
  let isMyChat = selectedUser && (String(selectedUser.id) === String(nm.from) || String(selectedUser.username) === String(nm.from));
  if(isMyChat){ setTimeout(()=>{ sendSeenSignal(); }, 800); }
});
socket.on('user-typing', (data) => { if(selectedUser && (String(data.from)===String(selectedUser.id) || String(data.from)===String(selectedUser.username))){ let tt=document.getElementById('typingText'); if(tt) tt.innerText = data.name+' Typing... ✍️'; setTimeout(()=>{let t2=document.getElementById('typingText'); if(t2) t2.innerText='';},1500); } });
}catch(e){ console.log('Socket events fail', e); }

setInterval(() => {
  if (!selectedUser) return;
  let cs = document.getElementById('chatStatus'); if(!cs) return;
  if (!onlineUsersList.includes(selectedUser.username)) {
    cs.innerText = '@' + selectedUser.username + ' • Offline ⚪';
    var ls = document.getElementById('chatLastSeen'); if(ls) ls.innerText = 'Last seen ' + timeAgo(lastSeenMap[selectedUser.username]);
  } else {
    cs.innerText = '@' + selectedUser.username + ' • Online 💚';
    var ls2 = document.getElementById('chatLastSeen'); if(ls2) ls2.innerText = 'Last seen just now';
  }
}, 10000);

// 6. LOGIN / SIGNUP - MAIN FIX - Ivi mundhe undali
async function signup(){
  try{
    const name=document.getElementById('fullName').value.trim();
    const username=document.getElementById('username').value.trim().toLowerCase();
    const password=document.getElementById('password').value.trim();
    let msgEl=document.getElementById('authMsg');
    if(!name||!username||!password){ if(msgEl){msgEl.style.color='red';msgEl.innerText='Anni fill chey mawa!';} return; }
    if(password.length<4){ if(msgEl){msgEl.style.color='red';msgEl.innerText='Password min 4 letters!';} return; }
    if(msgEl) msgEl.innerText='Creating... ⏳';
    const res = await fetch('/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,username,password})});
    const d = await res.json();
    if(!d.ok){ if(msgEl){msgEl.style.color='red';msgEl.innerText=d.msg;} return; }
    alert('Welcome to Vaiper REAL! 🎉 Signup Success! Ippudu Login avvu!'); showLoginMode();
  }catch(e){ let m=document.getElementById('authMsg'); if(m){m.style.color='red'; m.innerText='Server ki connect avvaledhu! Render check chey!';} alert('Server error: '+e.message); }
}
async function login(){
  try{
    const username=document.getElementById('username').value.trim().toLowerCase();
    const password=document.getElementById('password').value.trim();
    let msgEl=document.getElementById('authMsg');
    if(!username||!password){ if(msgEl){msgEl.style.color='red';msgEl.innerText='Username + Password ivvu!';} return; }
    if(msgEl) msgEl.innerText='Login avuthunnav... ⏳';
    const res = await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
    const d = await res.json();
    if(!d.ok){ if(msgEl){msgEl.style.color='red';msgEl.innerText=d.msg;} return; }
    currentUser=d.user; localStorage.setItem('vaiper_user',JSON.stringify(currentUser));
    try{ socket.emit('user-login', currentUser); }catch(e){}
    showApp();
  }catch(e){ let m=document.getElementById('authMsg'); if(m){m.style.color='red'; m.innerText='Server ki connect avvaledhu!';} }
}
function showLoginMode(){ let f=document.getElementById('fullName'); if(f) f.style.display='none'; document.getElementById('username').value=''; document.getElementById('password').value=''; document.getElementById('username').placeholder='Username'; let a=document.getElementById('authMsg'); if(a){a.style.color='#16a34a'; a.innerText='Welcome to Vaiper REAL! Login avvu 💜';} let s=document.getElementById('signupBtn'); if(s) s.style.display='none'; let l=document.getElementById('loginBtn'); if(l){l.innerText='Login to Vaiper 🚀'; l.className='btn-3d';} }
function showSignupMode(){ let f=document.getElementById('fullName'); if(f) f.style.display='block'; document.getElementById('username').placeholder='Username - Ex: vinu_07'; let s=document.getElementById('signupBtn'); if(s) s.style.display='block'; let l=document.getElementById('loginBtn'); if(l){l.innerText='Login 🚀'; l.className='btn-3d-white';} let a=document.getElementById('authMsg'); if(a) a.innerText=''; }
function logout(){localStorage.removeItem('vaiper_user');localStorage.removeItem('vaiper_selected');location.reload();}
function showApp(){ let auth=document.getElementById('auth'); if(auth) auth.style.display='none'; let main=document.getElementById('main'); if(main) main.style.display='block'; if(currentUser){ let mn=document.getElementById('myName'); if(mn) mn.innerText=currentUser.name; let pn=document.getElementById('profName'); if(pn) pn.innerText=currentUser.name+' @'+currentUser.username; let pb=document.getElementById('profBio'); if(pb) pb.innerText=currentUser.bio || 'No bio'; } try{ socket.emit('user-login', currentUser); }catch(e){} loadUsers(); loadPosts(); loadProfile(); }
function showTab(t){ ['home','ai','profile'].forEach(x=>{let el=document.getElementById('tab-'+x); if(el) el.style.display=(x===t?'block':'none');}); if(t==='profile') loadProfile(); if(t==='home') loadPosts(); }
async function fillVaiperUsers(){ let dl = document.getElementById('vaiperUsers'); if(dl){ try{ const res = await fetch('/api/users'); const users = await res.json(); dl.innerHTML = users.map(u => `<option value="${u.username}">`).join(''); }catch(e){} } }

// 7. PROFILE PIC + BIO
async function loadProfile(){
  if(!currentUser) return;
  try{ let res = await fetch('/api/profile/' + currentUser.username); let d = await res.json(); if(d && d.ok){ if(d.bio !== undefined) currentUser.bio = d.bio; if(d.profile_pic) currentUser.profile_pic = d.profile_pic; if(d.profilePic) currentUser.profile_pic = d.profilePic; localStorage.setItem('vaiper_user', JSON.stringify(currentUser)); } }catch(e){ console.log("Profile load fail", e); }
  let bioEl = document.getElementById('profBio'); if(bioEl) bioEl.innerText = currentUser.bio || 'No bio';
  let bioInput = document.getElementById('bioInput'); if(bioInput && document.activeElement !== bioInput) bioInput.value = currentUser.bio || '';
  let profPic = document.getElementById('profPic'); if(profPic && currentUser.profile_pic) profPic.src = currentUser.profile_pic;
  let myPic = document.getElementById('myPic'); if(myPic && currentUser.profile_pic) myPic.src = currentUser.profile_pic;
  let myPic2 = document.getElementById('myProfilePic'); if(myPic2 && currentUser.profile_pic) myPic2.src = currentUser.profile_pic;
  let profName = document.getElementById('profName'); if(profName) profName.innerText = currentUser.name + ' @' + currentUser.username;
  let myName = document.getElementById('myName'); if(myName) myName.innerText = currentUser.name;
}
function previewProfilePic(input){
  if(!input.files || !input.files[0]) return;
  let r = new FileReader();
  r.onload = e => { let p = document.getElementById('profPic'); if(p) p.src = e.target.result; let m = document.getElementById('myPic'); if(m) m.src = e.target.result; let m2 = document.getElementById('myProfilePic'); if(m2) m2.src = e.target.result; };
  r.readAsDataURL(input.files[0]);
}
async function saveProfile(){
  if(!currentUser) return alert('Mundhu Login avvu Buji!');
  let bioInput = document.getElementById('bioInput');
  let newBio = bioInput ? bioInput.value.trim() : (currentUser.bio || '');
  let newPic = currentUser.profile_pic || '';
  let file = document.getElementById('picInput')?.files?.[0];
  if(file){ newPic = await new Promise((resolve)=>{ let r = new FileReader(); r.onload = e => resolve(e.target.result); r.readAsDataURL(file); }); }
  try{
    let res = await fetch('/api/save_profile', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ username: currentUser.username, bio: newBio, profile_pic: newPic }) });
    let d = await res.json();
    if(d.ok){ currentUser.bio = newBio; currentUser.profile_pic = newPic; localStorage.setItem('vaiper_user', JSON.stringify(currentUser)); alert('Profile Save Ayindhi Buji! 💜'); loadProfile(); loadUsers(); }
    else { alert('Save Avvaledhu: ' + (d.msg || 'Server error')); }
  }catch(e){ alert('Server ki connect avvaledhu Buji!'); }
}
function saveBio(){ saveProfile(); }
async function uploadPic(){ saveProfile(); }

// 8. USERS / CHAT
async function loadUsers(){
  if(!currentUser) return;
  try{ const res = await fetch('/api/my-chats/' + currentUser.id); allUsers = await res.json(); }catch(e){}
  const q = (document.getElementById('searchUser')?.value || '').toLowerCase().trim();
  let list = [];
  if(!q){ list = allUsers.filter(u => String(u.id) !== String(currentUser.id) && String(u.username) !== String(currentUser.username)); }
  else { try{ const sr = await fetch('/api/users'); const su = await sr.json(); searchCache = su; list = su.filter(u => { if(String(u.id) === String(currentUser.id) || String(u.username) === String(currentUser.username)) return false; return (u.name || '').toLowerCase().includes(q) || (u.username || '').toLowerCase().includes(q); }); }catch(e){} }
  let ul=document.getElementById('userList'); if(!ul) return;
  if(list.length === 0){
    if(!q){ ul.innerHTML = '<p style="text-align:center;color:#aaa;padding:15px;">Chat chesina vallu evaru leru!<br>Paina Search lo friend name type chey! 🔍</p>'; } else { ul.innerHTML = '<p style="text-align:center;color:#aaa;padding:15px;">Evaru dorakaledu!</p>'; }
  } else {
    ul.innerHTML = list.map(u => `<div onclick="openChatUser('${u.id}')" style="padding:14px;cursor:pointer;border-bottom:1px solid #eee;display:flex;align-items:center;gap:10px"><div style="width:40px;height:40px;border-radius:50%;background:#a855f7;color:white;display:flex;align-items:center;justify-content:center;font-weight:bold;overflow:hidden;flex-shrink:0">${(u.profilePic||u.profile_pic||u.avatar)?`<img src="${u.profilePic||u.profile_pic||u.avatar}" style="width:100%;height:100%;object-fit:cover">`: (u.name||'U')[0].toUpperCase()}</div><div style="flex:1"><b>${u.name}</b><br><small>@${u.username}</small></div><span style="color:${onlineUsersList.includes(u.username)?'#22c55e':'#999'}">${onlineUsersList.includes(u.username)?'• Online':'• Offline'}</span></div>`).join('');
  }
  let savedId = localStorage.getItem('vaiper_selected');
  if(savedId && !selectedUser){ let u = allUsers.find(x => String(x.id) === String
