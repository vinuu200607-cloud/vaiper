// ===== VAIPER app.js - FULL + SEEN FIX =====
updateBadge(0);
if("Notification" in window && Notification.permission !== "granted"){ Notification.requestPermission(); }
function phoneNotify(title, msg, chatUser){
  if("Notification" in window && Notification.permission === "granted"){
    let n = new Notification(title, { body: msg }); updateBadge(1);
    n.onclick = function(){ window.focus(); if(chatUser) openChat(chatUser); n.close(); };
  }
}
if ('serviceWorker' in navigator && 'PushManager' in window) {
  navigator.serviceWorker.register('/sw.js').then(async (reg) => {
    let perm = await Notification.requestPermission();
    if (perm === "granted") console.log("Notification Allowed!");
  }).catch(err => console.log("SW Fail:", err));
}
async function subscribePush() {
  try{
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array('BEMcDLrwniEg_hY0_xN1xs5iZzZmUMJ0_iZs2SiuYfWl7HeZ-lJPrGDqWDJhOJV8pZpAOmvVh1RnQ5h1Vqjf1tI') });
    await fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sub, username: localStorage.getItem('username') || 'user' }) });
  }catch(e){ console.log("Push fail",e); }
}
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64); const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i); return outputArray;
}
subscribePush();
const socket = io();
let currentUser = JSON.parse(localStorage.getItem('vaiper_user')||'null');
let allUsers = []; let searchCache = [];
async function fillVaiperUsers(){ let dl = document.getElementById('vaiperUsers'); if(dl){ const res = await fetch('/api/users'); const users = await res.json(); dl.innerHTML = users.map(u => `<option value="${u.username}">`).join(''); } }
let msgs = JSON.parse(localStorage.getItem('vaiper_msgs') || '[]');
function saveMsgs(){ localStorage.setItem('vaiper_msgs', JSON.stringify(msgs)); }
let follows = JSON.parse(localStorage.getItem('vaiper_follows')||'[]');
let posts = []; let selectedUser=null, isFollowing=false, isAIChat=false;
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
let disappearSettings = JSON.parse(localStorage.getItem('vaiper_disappear') || '{}');
function setDisappear(days){ if(!selectedUser) return; let key = String(currentUser.id) + '_' + String(selectedUser.id); disappearSettings[key] = Number(days); localStorage.setItem('vaiper_disappear', JSON.stringify(disappearSettings)); alert(days == 0 ? 'Disappearing OFF chesav mawa!' : days + ' Days tarwatha msgs disappear avuthayi!'); loadMsgs(); }
function isExpired(m){ if(!selectedUser) return false; let key = String(currentUser.id) + '_' + String(selectedUser.id); let days = disappearSettings[key] || 0; if(!days) return false; let t = Number(m.time) || 0; if(!t) return false; return (Date.now() - t) > (days * 24 * 60 * 60 * 1000); }
function deleteMySentMsgs(){ if(!selectedUser) return; if(!confirm('Nuvvu pampina msgs anni delete cheyala mawa?')) return; msgs = msgs.filter(m => { if(!isMine(m)) return true; let t = String(m.to || m.receiver || ''); let otherList = [String(selectedUser.id), String(selectedUser.username||''), String(selectedUser.name||'')]; return !otherList.includes(t); }); saveMsgs(); loadMsgs(); alert('Delete ayipoyayi mawa! ✅'); }
let onlineUsersList=[]; let lastSeenMap = {};
function timeAgo(t){ if(!t) return 'recently'; let s=Math.floor((Date.now()-Number(t))/1000); if(s<60) return 'just now'; if(s<3600) return Math.floor(s/60)+' min ago'; if(s<86400) return Math.floor(s/3600)+' hr ago'; return Math.floor(s/86400)+' days ago'; }
socket.on('all-last-seen', (d) => { lastSeenMap = d; });
socket.on('user-last-seen', (d) => { lastSeenMap[d.username] = d.lastSeen; });
setInterval(() => {
  if (!selectedUser) return;
  if (!onlineUsersList.includes(selectedUser.username)) {
    document.getElementById('chatStatus').innerText = '@' + selectedUser.username + ' • Offline ⚪';
    var ls = document.getElementById('chatLastSeen');
    if(ls) ls.innerText = 'Last seen ' + timeAgo(lastSeenMap[selectedUser.username]);
  } else {
    document.getElementById('chatStatus').innerText = '@' + selectedUser.username + ' • Online 💚';
    var ls2 = document.getElementById('chatLastSeen');
    if(ls2) ls2.innerText = 'Last seen just now';
  }
}, 10000);
let lastAIBio='', lastAIStatus='';
const EMOJIS=['😍','🔥','😂','💜','✨','🥰','😎','👋','❤️','😭','🤣','😘','😜','🤔','😇','😈','🙏','👑','🎉','🎂','🌹','💔','😴','🤯','🥳','👀','💪','🙌','😊','😢','😡','🤗','😋','🍕','🎮','🎵','⚽','🚀','💎','🌈','⭐','💯','👍','🙈','🐶','🐱'];
function saveFollows(){ localStorage.setItem('vaiper_follows',JSON.stringify(follows)); }
socket.on('online-users', (list) => { onlineUsersList.forEach(u => { if(!list.map(x=>x.username||x).includes(u)) lastSeenMap[u] = Date.now(); }); onlineUsersList = list.map(u => u.username || u); document.getElementById('onlineCount').innerText = list.length; if(currentUser) loadUsers(); fillVaiperUsers(); });
socket.on('old-messages', (old) => { if(!Array.isArray(old)) return; old.forEach(o=>{ let nm = normalizeMsg(o); let exists = msgs.some(m => String(m.time)===String(nm.time) && String(m.text||'')===String(nm.text||'') && String(m.from||'')===String(nm.from||'')); if(!exists) msgs.push(nm); }); saveMsgs(); if(selectedUser) loadMsgs(); });
let lastSeenStatus = "Sent ✓";
function updateSeenUI(text){ lastSeenStatus = text; let el = document.getElementById("seenText"); if(el) el.innerText = text; }
function onMyMsgSent(){ updateSeenUI("Sent ✓"); }
socket.on('seenUpdate', (data) => {
  if(!currentUser) return;
  if(String(data.to) === String(currentUser.id) || String(data.to) === String(currentUser.username)){
    if(selectedUser && (String(selectedUser.id) === String(data.from) || String(selectedUser.username) === String(data.from))){
      let t = data.time ? new Date(data.time) : new Date();
      updateSeenUI("Seen - " + t.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}));
    }
  }
});
function sendSeenSignal(){
  if(!socket || !selectedUser || !currentUser || isAIChat) return;
  let hasIncoming = msgs.some(m => {
    let f = String(m.from||m.sender||''); let t = String(m.to||m.receiver||'');
    let meList = [String(currentUser.id), String(currentUser.username||'')];
    let otherList = [String(selectedUser.id), String(selectedUser.username||'')];
    return otherList.includes(f) && meList.includes(t);
  });
  if(hasIncoming){ socket.emit('markSeen', { from: currentUser.id, to: selectedUser.id, time: Date.now() }); }
}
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
socket.on('user-typing', (data) => { if(selectedUser && (String(data.from)===String(selectedUser.id) || String(data.from)===String(selectedUser.username))){ document.getElementById('typingText').innerText = data.name+' Typing... ✍️'; setTimeout(()=>{document.getElementById('typingText').innerText='';},1500); } });
async function signup(){ const name=document.getElementById('fullName').value.trim(); const username=document.getElementById('username').value.trim().toLowerCase(); const password=document.getElementById('password').value.trim(); if(!name||!username||!password){document.getElementById('authMsg').style.color='red';document.getElementById('authMsg').innerText='Anni fill chey mawa!';return;} if(password.length<4){document.getElementById('authMsg').style.color='red';document.getElementById('authMsg').innerText='Password min 4 letters!';return;} const res = await fetch('/api/signup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,username,password})}); const d = await res.json(); if(!d.ok){document.getElementById('authMsg').style.color='red';document.getElementById('authMsg').innerText=d.msg;return;} alert('Welcome to Vaiper REAL! 🎉 Signup Success! Ippudu Login avvu!'); showLoginMode(); }
async function login(){ const username=document.getElementById('username').value.trim().toLowerCase(); const password=document.getElementById('password').value.trim(); if(!username||!password){document.getElementById('authMsg').style.color='red';document.getElementById('authMsg').innerText='Username + Password ivvu!';return;} const res = await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})}); const d = await res.json(); if(!d.ok){document.getElementById('authMsg').style.color='red';document.getElementById('authMsg').innerText=d.msg;return;} currentUser=d.user; localStorage.setItem('vaiper_user',JSON.stringify(currentUser)); socket.emit('user-login', currentUser); showApp(); }
function showLoginMode(){ document.getElementById('fullName').style.display='none'; document.getElementById('username').value=''; document.getElementById('password').value=''; document.getElementById('username').placeholder='Username'; document.getElementById('authMsg').style.color='#16a34a'; document.getElementById('authMsg').innerText='Welcome to Vaiper REAL! Login avvu 💜'; document.getElementById('signupBtn').style.display='none'; document.getElementById('loginBtn').innerText='Login to Vaiper 🚀'; document.getElementById('loginBtn').className='btn-3d'; }
function showSignupMode(){ document.getElementById('fullName').style.display='block'; document.getElementById('username').placeholder='Username - Ex: vinu_07'; document.getElementById('signupBtn').style.display='block'; document.getElementById('loginBtn').innerText='Login 🚀'; document.getElementById('loginBtn').className='btn-3d-white'; document.getElementById('authMsg').innerText=''; }
function logout(){localStorage.removeItem('vaiper_user');localStorage.removeItem('vaiper_selected');location.reload();}
function showApp(){ document.getElementById('auth').style.display='none'; document.getElementById('main').style.display='block'; document.getElementById('myName').innerText=currentUser.name; document.getElementById('profName').innerText=currentUser.name+' @'+currentUser.username; document.getElementById('profBio').innerText=currentUser.bio; socket.emit('user-login', currentUser); loadUsers(); loadPosts(); loadProfile(); }
function showTab(t){ ['home','ai','profile'].forEach(x=>{document.getElementById('tab-'+x).style.display=(x===t?'block':'none');}); if(t==='profile') loadProfile(); if(t==='home') loadPosts(); }
async function loadUsers(){
  try{ const res = await fetch('/api/my-chats/' + currentUser.id); allUsers = await res.json(); }catch(e){}
  const q = (document.getElementById('searchUser')?.value || '').toLowerCase().trim();
  let list = [];
  if(!q){ list = allUsers.filter(u => String(u.id) !== String(currentUser.id) && String(u.username) !== String(currentUser.username)); }
  else {
    try{ const sr = await fetch('/api/users'); const su = await sr.json(); searchCache = su; list = su.filter(u => { if(String(u.id) === String(currentUser.id) || String(u.username) === String(currentUser.username)) return false; return (u.name || '').toLowerCase().includes(q) || (u.username || '').toLowerCase().includes(q); }); }catch(e){}
  }
  if(list.length === 0){
    if(!q){ document.getElementById('userList').innerHTML = '<p style="text-align:center;color:#aaa;padding:15px;">Chat chesina vallu evaru leru!<br>Paina Search lo friend name type chey! 🔍</p>'; } else { document.getElementById('userList').innerHTML = '<p style="text-align:center;color:#aaa;padding:15px;">Evaru dorakaledu!</p>'; }
  } else {
    document.getElementById('userList').innerHTML = list.map(u => `<div onclick="openChatUser('${u.id}')" style="padding:14px;cursor:pointer;border-bottom:1px solid #eee;display:flex;align-items:center;gap:10px"><div style="width:40px;height:40px;border-radius:50%;background:#a855f7;color:white;display:flex;align-items:center;justify-content:center;font-weight:bold;overflow:hidden;flex-shrink:0">${(u.profilePic||u.profile_pic||u.avatar)?`<img src="${u.profilePic||u.profile_pic||u.avatar}" style="width:100%;height:100%;object-fit:cover">`:u.name[0].toUpperCase()}</div><div style="flex:1"><b>${u.name}</b><br><small>@${u.username}</small></div><span style="color:${onlineUsersList.includes(u.username)?'#22c55e':'#999'}">${onlineUsersList.includes(u.username)?'• Online':'• Offline'}</span></div>`).join('');
  }
  let savedId = localStorage.getItem('vaiper_selected');
  if(savedId && !selectedUser){ let u = allUsers.find(x => String(x.id) === String(savedId) || String(x.username) === String(savedId)); if(u) openChatUser(u.id); }
}
document.getElementById('searchUser')?.addEventListener('input', ()=>{ loadUsers(); });
function openChatUser(id){
  isAIChat=false; selectedUser=allUsers.find(u=>String(u.id)===String(id) || String(u.username)===String(id)) || searchCache.find(u=>String(u.id)===String(id) || String(u.username)===String(id));
  if(selectedUser && !allUsers.find(u=>String(u.id)===String(selectedUser.id))) allUsers.push(selectedUser);
  if(!selectedUser) return alert('User dorakaledu - Refresh chey!');
  localStorage.setItem('vaiper_selected', String(selectedUser.id));
  isFollowing=follows.some(f=>String(f.from)===String(currentUser.id) && String(f.to)===String(id));
  document.getElementById('chatEmpty').style.display='none'; document.getElementById('chatActive').style.display='block';
  // ✅ FIXED - Name / Username / Last Seen - Veru Veru
  document.getElementById('chatName').innerText = selectedUser.name;
  document.getElementById('chatStatus').innerText = '@' + selectedUser.username + ' • ' + (onlineUsersList.includes(selectedUser.username) ? 'Online 💚' : 'Offline ⚪');
  var lsEl = document.getElementById('chatLastSeen');
  if(lsEl) lsEl.innerText = 'Last seen ' + timeAgo(lastSeenMap[selectedUser.username]);
  document.getElementById('chatAvatar').src = selectedUser.profile_pic || 'logo10.png.jpeg';
  document.getElementById('followBtn').style.display='block'; updateFollowUI(); loadMsgs();
  updateSeenUI("Sent ✓"); setTimeout(()=>{ sendSeenSignal(); }, 800);
  let dKey = String(currentUser.id) + '_' + String(selectedUser.id); let dSel = document.getElementById('disappearSelect'); if(dSel) dSel.value = disappearSettings[dKey] || 0;
  document.getElementById('chatAvatar').onclick = function(){ document.getElementById('profilePopup').style.display='flex'; document.getElementById('popupPic').src = selectedUser.profile_pic || document.getElementById('chatAvatar').src || 'logo10.png.jpeg'; document.getElementById('popupName').innerText = selectedUser.name; document.getElementById('popupUsername').innerText = '@' + selectedUser.username; document.getElementById('popupBio').innerText = selectedUser.about || selectedUser.bio || 'No bio'; };
}
function openAIChat(){ isAIChat=true; selectedUser={id:0,name:'Vaiper AI',username:'vaiper_ai'}; localStorage.setItem('vaiper_selected', '0'); document.getElementById('chatEmpty').style.display='none'; document.getElementById('chatActive').style.display='block'; document.getElementById('chatName').innerText='Vaiper AI 🤖'; document.getElementById('chatStatus').innerText='@vaiper_ai • Online 🤖'; var lsA = document.getElementById('chatLastSeen'); if(lsA) lsA.innerText='Always Replies!'; document.getElementById('followBtn').style.display='none'; showTab('home'); loadMsgs(); }
function updateFollowUI(){ document.getElementById('followBtn').innerText=isFollowing?'Following ✅':'Follow'; }
function toggleFollow(){ if(!selectedUser) return alert('Mundhu person ni select chey!'); if(isFollowing){ follows=follows.filter(f=>!(String(f.from)===String(currentUser.id)&&String(f.to)===String(selectedUser.id))); isFollowing=false; } else{ follows.push({from:currentUser.id,to:selectedUser.id}); isFollowing=true; alert(selectedUser.name+' ni Follow chesav! 💜'); } saveFollows(); updateFollowUI(); loadProfile(); }
function loadMsgs(){
  if(!selectedUser) return;
  let list;
  if(isAIChat) list=msgs.filter(m=>(String(m.from)===String(currentUser.id)&&String(m.to)==="9999")||(String(m.from)==="0"&&String(m.to)==="9999"));
  else list=msgs.filter(m=>{ let f=String(m.from||m.sender||''); let t=String(m.to||m.receiver||''); let meList=[String(currentUser.id), String(currentUser.username||''), String(currentUser.name||'')]; let otherList=[String(selectedUser.id), String(selectedUser.username||''), String(selectedUser.name||'')]; return (meList.includes(f) && otherList.includes(t)) || (meList.includes(t) && otherList.includes(f)); });
  list=list.filter(m=>!isExpired(m));
  document.getElementById('messages').innerHTML=list.map(m=>{
    let isSel = selectedMsgs.has(String(m.time));
    let checkBox = selectMode ? `<input type="checkbox" ${isSel?'checked':''} onclick="event.stopPropagation(); toggleSelectMsg('${m.time}')" style="width:20px;height:20px;accent-color:#EC4899;cursor:pointer">` : '';
    let mine = isMine(m); let timeStr = ''; let nt = Number(m.time); if(nt && !isNaN(nt)) timeStr = new Date(nt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); else time
                                                                                                                                                                                                                                                                                                                                                                                                                                                                      
