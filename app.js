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
setInterval(() => { if (!selectedUser) return; if (!onlineUsersList.includes(selectedUser.username)) { document.getElementById('chatStatus').innerText = 'Offline ⚪ • Last seen ' + timeAgo(lastSeenMap[selectedUser.username]); }else { document.getElementById('chatStatus').innerText = 'Online'; } }, 10000);
let lastAIBio='', lastAIStatus='';
const EMOJIS=['😍','🔥','😂','💜','✨','🥰','😎','👋','❤️','😭','🤣','😘','😜','🤔','😇','😈','🙏','👑','🎉','🎂','🌹','💔','😴','🤯','🥳','👀','💪','🙌','😊','😢','😡','🤗','😋','🍕','🎮','🎵','⚽','🚀','💎','🌈','⭐','💯','👍','🙈','🐶','🐱'];
function saveFollows(){ localStorage.setItem('vaiper_follows',JSON.stringify(follows)); }
socket.on('online-users', (list) => { onlineUsersList.forEach(u => { if(!list.map(x=>x.username||x).includes(u)) lastSeenMap[u] = Date.now(); }); onlineUsersList = list.map(u => u.username || u); document.getElementById('onlineCount').innerText = list.length; if(currentUser) loadUsers(); fillVaiperUsers(); });
socket.on('old-messages', (old) => { if(!Array.isArray(old)) return; old.forEach(o=>{ let nm = normalizeMsg(o); let exists = msgs.some(m => String(m.time)===String(nm.time) && String(m.text||'')===String(nm.text||'') && String(m.from||'')===String(nm.from||'')); if(!exists) msgs.push(nm); }); saveMsgs(); if(selectedUser) loadMsgs(); });

// ===== ✅ NIJAM SEEN - FIXED =====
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
  // ✅ NIJAM SEEN - Nuvvu ee chat lo unte matrame Seen pampu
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
  try{
    const res = await fetch('/api/my-chats/' + currentUser.id);
    allUsers = await res.json();
  }catch(e){}

  const q = (document.getElementById('searchUser')?.value || '').toLowerCase().trim();

  // ✅ CASE 1 - Search cheyakapothe - Chat chesina vallu MATRAMAE
  let list = [];
  if(!q){
    list = allUsers.filter(u => String(u.id) !== String(currentUser.id) && String(u.username) !== String(currentUser.username));
  }
  // ✅ CASE 2 - Search chesthe - Andharilo vethuku - Kotha vallu kuda vastharu
  else {
    try{
      const sr = await fetch('/api/users');
      const su = await sr.json();
      searchCache = su;
      list = su.filter(u => {
        if(String(u.id) === String(currentUser.id) || String(u.username) === String(currentUser.username)) return false;
        return (u.name || '').toLowerCase().includes(q) || (u.username || '').toLowerCase().includes(q);
      });
    }catch(e){}
  }

  if(list.length === 0){
    if(!q){
      document.getElementById('userList').innerHTML = '<p style="text-align:center;color:#aaa;padding:15px;">Chat chesina vallu evaru leru!<br>Paina Search lo friend name type chey! 🔍</p>';
    } else {
      document.getElementById('userList').innerHTML = '<p style="text-align:center;color:#aaa;padding:15px;">Evaru dorakaledu!</p>';
    }
  } else {
    document.getElementById('userList').innerHTML = list.map(u => `<div onclick="openChatUser('${u.id}')" style="padding:14px;cursor:pointer;border-bottom:1px solid #eee;display:flex;align-items:center;gap:10px"><div style="width:40px;height:40px;border-radius:50%;background:#a855f7;color:white;display:flex;align-items:center;justify-content:center;font-weight:bold;overflow:hidden;flex-shrink:0">${(u.profilePic||u.profile_pic||u.avatar)?`<img src="${u.profilePic||u.profile_pic||u.avatar}" style="width:100%;height:100%;object-fit:cover">`:u.name[0].toUpperCase()}</div><div style="flex:1"><b>${u.name}</b><br><small>@${u.username}</small></div><span style="color:${onlineUsersList.includes(u.username)?'#22c55e':'#999'}">${onlineUsersList.includes(u.username)?'• Online':'• Offline'}</span></div>`).join('');
  }

  let savedId = localStorage.getItem('vaiper_selected');
  if(savedId && !selectedUser){
    let u = allUsers.find(x => String(x.id) === String(savedId) || String(x.username) === String(savedId));
    if(u) openChatUser(u.id);
  }
}

// ✅ Search type chesthe matrame loadUsers piluvu
document.getElementById('searchUser')?.addEventListener('input', ()=>{ loadUsers(); });
function openChatUser(id){
  isAIChat=false; selectedUser=allUsers.find(u=>String(u.id)===String(id) || String(u.username)===String(id)) || searchCache.find(u=>String(u.id)===String(id) || String(u.username)===String(id));
  if(selectedUser && !allUsers.find(u=>String(u.id)===String(selectedUser.id))) allUsers.push(selectedUser);
  if(!selectedUser) return alert('User dorakaledu - Refresh chey!');
  localStorage.setItem('vaiper_selected', String(selectedUser.id));
  isFollowing=follows.some(f=>String(f.from)===String(currentUser.id) && String(f.to)===String(id));
  document.getElementById('chatEmpty').style.display='none'; document.getElementById('chatActive').style.display='block';
  document.getElementById('chatName').innerText=selectedUser.name+' @'+selectedUser.username;
  document.getElementById('chatAvatar').src = selectedUser.profile_pic || 'logo10.png.jpeg';
  document.getElementById('chatStatus').innerText = onlineUsersList.includes(selectedUser.username) ? 'Online 💚 • Real Time' : 'Offline ⚪ • Last seen ' + timeAgo(lastSeenMap[selectedUser.username]);
  document.getElementById('followBtn').style.display='block'; updateFollowUI(); loadMsgs();
  // ✅ Chat open chesinappudu - kanipisthunna msgs ki matrame Seen
  updateSeenUI("Sent ✓"); setTimeout(()=>{ sendSeenSignal(); }, 800);
  let dKey = String(currentUser.id) + '_' + String(selectedUser.id); let dSel = document.getElementById('disappearSelect'); if(dSel) dSel.value = disappearSettings[dKey] || 0;
  document.getElementById('chatAvatar').onclick = function(){ document.getElementById('profilePopup').style.display='flex'; document.getElementById('popupPic').src = selectedUser.profile_pic || document.getElementById('chatAvatar').src || 'logo10.png.jpeg'; document.getElementById('popupName').innerText = selectedUser.name; document.getElementById('popupUsername').innerText = '@' + selectedUser.username; document.getElementById('popupBio').innerText = selectedUser.about || selectedUser.bio || 'No bio'; };
}
function openAIChat(){ isAIChat=true; selectedUser={id:0,name:'Vaiper AI',username:'vaiper_ai'}; localStorage.setItem('vaiper_selected', '0'); document.getElementById('chatEmpty').style.display='none'; document.getElementById('chatActive').style.display='block'; document.getElementById('chatName').innerText='Vaiper AI 🤖 @vaiper_ai'; document.getElementById('chatStatus').innerText='AI Online 🤖 • Always Replies!'; document.getElementById('followBtn').style.display='none'; showTab('home'); loadMsgs(); }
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
    let mine = isMine(m); let timeStr = ''; let nt = Number(m.time); if(nt && !isNaN(nt)) timeStr = new Date(nt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); else timeStr = String(m.time||'');
    let replyHtml = ''; if(m.reply_to){ let rName = (typeof m.reply_to === 'string' ? 'User' : (m.reply_to.from || m.reply_to.sender || m.reply_to.fromName || 'User')); let rText = (typeof m.reply_to === 'string' ? m.reply_to : (m.reply_to.text || m.reply_to.message || '')); replyHtml = `<div style="background:rgba(0,0,0,0.25);border-left:3px solid #a855f7;padding:4px 7px;border-radius:6px;font-size:12px;margin-bottom:4px;">${rName}: ${rText}</div>`; }
    let content = ''; if(m.image) content = `<img src="${m.image}" style="width:100%;max-width:220px;border-radius:12px;display:block;">`; else if(m.voice) content = `<audio controls src="${m.voice}" style="width:200px;max-width:100%;"></audio>`; else content = replyHtml + (m.text || m.message || '');
    return `<div onclick="onMsgClick('${m.time}')" style="padding:11px 14px;margin:7px;border-radius:18px;max-width:85%;word-break:break-word;${mine?'background:linear-gradient(135deg,#7C3AED,#EC4899);color:white;margin-left:auto;text-align:right':'background:white;color:black;margin-right:auto'}">${checkBox}${content}<br><small style="font-size:10px;opacity:0.7">${timeStr}</small></div>`;
  }).join('')||'<p style="color:#aaa;text-align:center">Chat start chey mawa! 👋</p>';
  document.getElementById('messages').querySelectorAll(':scope > div').forEach((el, idx) => { let mm = list.filter(m=>!isExpired(m))[idx]; if(mm) addDragToReply(el, mm); });
  document.getElementById('messages').scrollTop=document.getElementById('messages').scrollHeight; saveMsgs();
}
let replyTo = null; let startX = 0;
function setReply(msg){ replyTo = msg; document.getElementById('replyPreview').style.display = 'block'; document.getElementById('replyPreviewText').innerHTML = '<b>Reply to ' + (msg.fromName || msg.from || msg.sender || 'User') + '</b><br>' + (msg.text || msg.message || ''); document.getElementById('msgText').focus(); }
function cancelReply(){ replyTo = null; document.getElementById('replyPreview').style.display = 'none'; }
function addDragToReply(el, msg){ el.addEventListener('touchstart', e => { startX = e.touches[0].clientX; }); el.addEventListener('touchend', e => { let endX = e.changedTouches[0].clientX; if(endX - startX > 60){ setReply(msg); } }); el.addEventListener('mousedown', e => { startX = e.clientX; }); el.addEventListener('mouseup', e => { if(e.clientX - startX > 60){ setReply(msg); } }); }
function sendMsg(){
  const inp = document.getElementById('msgText'); if(!inp.value.trim() || !selectedUser) return alert('Mundhu person ni select chey!');
  const txt = inp.value; const time = Date.now(); let savedReply = replyTo;
  let replyObj = savedReply ? { from: savedReply.fromName || savedReply.from || savedReply.sender || 'User', text: savedReply.text || savedReply.message || '' } : null;
  let newMsg = normalizeMsg({from: currentUser.id, fromName: currentUser.name, to: selectedUser.id, text: txt, reply_to: replyObj, time: time});
  msgs.push(newMsg); inp.value = ''; cancelReply(); saveMsgs(); loadMsgs();
  if(isAIChat){ setTimeout(()=>{ msgs.push(normalizeMsg({from:0, to:9999, text:getAIReply(txt), time:Date.now()})); saveMsgs(); loadMsgs(); }, 1000); }
  else { socket.emit('send-message', {from: currentUser.id, fromName: currentUser.name, to: selectedUser.id, text: txt, reply_to: replyObj, time}); onMyMsgSent(); }
}
function showTyping(){ if(selectedUser) socket.emit('typing',{from:currentUser.id,name:currentUser.name}); }
function toggleEmoji(){ const p=document.getElementById('emojiPicker'); if(p.style.display==='flex'){p.style.display='none';return;} p.style.display='flex'; p.innerHTML=EMOJIS.map(e=>`<span onclick="addEmoji('${e}')">${e}</span>`).join(''); }
function addEmoji(e){const i=document.getElementById('msgText'); i.value+=e; i.focus();}
let mediaRecorder = null; let voiceChunks = []; let isRecording = false;
async function sendVoice(){
  if(!selectedUser) return alert('Mundhu chat select chey!');
  if(isRecording && mediaRecorder){ mediaRecorder.stop(); isRecording = false; document.getElementById('voiceBtn').innerText = '🎤'; return; }
  try{
    let stream = await navigator.mediaDevices.getUserMedia({audio:true});
    mediaRecorder = new MediaRecorder(stream); voiceChunks = []; isRecording = true; document.getElementById('voiceBtn').innerText = '⏹️ Stop';
    mediaRecorder.ondataavailable = e => voiceChunks.push(e.data);
    mediaRecorder.onstop = () => { let blob = new Blob(voiceChunks, {type:'audio/webm'}); let reader = new FileReader(); reader.onload = () => { let time = Date.now(); let myMsg = normalizeMsg({from: currentUser.id, fromName: currentUser.name, to: selectedUser.id, text:'', voice: reader.result, time}); msgs.push(myMsg); saveMsgs(); loadMsgs(); socket.emit('send-message', {from: currentUser.id, fromName: currentUser.name, to: selectedUser.id, voice: reader.result, text:'', time}); onMyMsgSent(); }; reader.readAsDataURL(blob); stream.getTracks().forEach(t=>t.stop()); };
    mediaRecorder.start();
  }catch(e){ alert('Mic Allow kottu mawa!'); isRecording=false; }
}
function sendImage(file){
  if(!file || !selectedUser) return alert('Mundhu chat select chey!');
  const reader = new FileReader(); reader.onload = () => { const time = Date.now(); let myMsg = normalizeMsg({from: currentUser.id, fromName: currentUser.name, to: selectedUser.id, image: reader.result, text: '', time}); msgs.push(myMsg); saveMsgs(); loadMsgs(); socket.emit('send-message', {from: currentUser.id, fromName: currentUser.name, to: selectedUser.id, image: reader.result, text: '', time}); onMyMsgSent(); }; reader.readAsDataURL(file);
}
let camStream = null; let currentFacing = "user";
async function sendCamera(){ document.getElementById('cameraBox').style.display='block'; await startCamera(); }
async function startCamera(){ if(camStream) camStream.getTracks().forEach(t=>t.stop()); try{ camStream = await navigator.mediaDevices.getUserMedia({video:{facingMode: currentFacing}, audio:false}); document.getElementById('camVideo').srcObject = camStream; }catch(e){ alert('Camera Allow kottu mawa!'); closeCamera(); } }
function switchCamera(){ currentFacing = currentFacing === "user" ? "environment" : "user"; startCamera(); }
function closeCamera(){ if(camStream){ camStream.getTracks().forEach(t=>t.stop()); } document.getElementById('cameraBox').style.display='none'; }
function takePhoto(){ const v = document.getElementById('camVideo'); const c = document.getElementById('camCanvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v,0,0); const dataUrl = c.toDataURL('image/jpeg', 0.8); closeCamera(); const time = Date.now(); let myMsg = normalizeMsg({from: currentUser.id, fromName: currentUser.name, to: selectedUser.id, image: dataUrl, text: '', time}); msgs.push(myMsg); saveMsgs(); loadMsgs(); socket.emit('send-message', {from: currentUser.id, fromName: currentUser.name, to: selectedUser.id, image: dataUrl, time: time}); onMyMsgSent(); }
function sendGallery(){ if(!selectedUser) return alert('Mundhu chat select chey!'); const inp = document.createElement('input'); inp.type='file'; inp.accept='image/*'; inp.onchange = e => sendImage(e.target.files[0]); inp.click(); }
function sendPhoto(){ sendGallery(); }
async function createPost(){ const text=document.getElementById('postText').value.trim(); if(!text) return alert('Emi rayaledhu!'); await fetch('/api/posts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:Date.now(),user_id:currentUser.id,name:currentUser.name,username:currentUser.username,text,likes:0})}); document.getElementById('postText').value=''; loadPosts(); loadProfile(); }
async function loadPosts(){ try{ const r=await fetch('/api/posts'); posts=await r.json(); }catch(e){} const html=posts.map(p=>`<div class="post"><b>${p.name}</b> <small>@${p.username}</small><p>${p.text}</p><button onclick="likePost('${p.id}',this)">❤️ ${p.likes} Like</button><button onclick="openChatUser('${p.user_id}')">💬 Chat</button></div>`).join('')||'<p>Post ledu! Mundhu Post pettu!</p>'; document.getElementById('posts').innerHTML=html; document.getElementById('myPosts').innerHTML=posts.filter(p=>String(p.user_id)===String(currentUser.id)).map(p=>`<div class="post"><p>${p.text}</p></div>`).join(''); }
function likePost(id,btn){ const p=posts.find(x=>String(x.id)===String(id)); if(!p) return; p.likes++; btn.innerText='❤️ '+p.likes+' Liked!'; }
function loadProfile(){ document.getElementById('profFollowers').innerText=follows.filter(f=>String(f.to)===String(currentUser.id)).length; document.getElementById('profFollowing').innerText=follows.filter(f=>String(f.from)===String(currentUser.id)).length; document.getElementById('profPosts').innerText=posts.filter(p=>String(p.user_id)===String(currentUser.id)).length; }
function saveBio(){ const b=document.getElementById('bioInput').value; if(!b) return alert('Bio rayu!'); currentUser.bio=b; localStorage.setItem('vaiper_user',JSON.stringify(currentUser)); document.getElementById('profBio').innerText=b; alert('Bio Saved! ✅'); }
function getAIReply(q){ q=q.toLowerCase(); if(q.includes('hi')||q.includes('hello')||q.includes('hey')) return 'Hi '+currentUser.name+'! 👋 Ela unnav? Nenu Vaiper AI! Joke kavala? Love advice? Cheppu! 💜'; if(q.includes('joke')) return '😂 Teacher: Homework enduku cheyaledhu? Student: Vaiper lo chat chesthunna Sir! 😂'; if(q.includes('love')||q.includes('crush')) return '❤️ Love Advice: Crush ki direct cheppaku! Mundhu Friend avvu, Care chupinchu!'; if(q.includes('sad')||q.includes('tension')) return 'Tension vaddu mawa! 💪 Song vinu, Friend tho matladu! Nenu unnanu! ✨'; if(q.includes('ela unnav')) return 'Nenu super mawa! 🔥 Nuvve cheppu - Nee day ela undhi? 💜'; if(q.includes('bye')) return 'Bye mawa! 👋 Malli ra! Vaiper lo wait chesthu untanu! 💜'; return 'Ardham ayindhi mawa! 🤖 "'+q+'" - Inka clear ga cheppu - Joke? Love? Status? 💜'; }
function askAI(){ const q=document.getElementById('aiQuestion').value.trim(); if(!q) return alert('Question rayu!'); document.getElementById('aiAnswer').innerText='🤖 Thinking...'; setTimeout(()=>{ document.getElementById('aiAnswer').innerText='🤖 '+getAIReply(q); },700); }
function aiReply(){ if(!selectedUser) return alert('Mundhu chat select chey!'); const replies=['Ha mawa! Nijamga? 😍','Super mawa! 🔥','Avuna? Nenu kuda ade anukunna! 😂','💜💜 Love you mawa!','Sare mawa, tarvatha matladudham! ✨']; document.getElementById('aiReplies').innerHTML=replies.map(r=>`<button style="padding:8px 12px;border-radius:20px;border:1px solid #0EA5E9;background:#E0F2FE;cursor:pointer;font-size:13px" onclick="useReply('${r}')">${r}</button>`).join(''); }
function useReply(t){ document.getElementById('msgText').value=t; }
function aiEmoji(){ const i=document.getElementById('msgText'); if(!i.value) return alert('Mundhu message rayu!'); i.value+=' 😍🔥💜✨'; }
function aiBio(){ const name=document.getElementById('aiBioName').value||currentUser.name; const bios=[`💜 ${name} | Vaiper King 👑 | Attitude is my Style 😎`,`🔥 ${name} | Dream Big, Stay Real 💪`,`😎 ${name} | Single & Happy 💜 | Meme Lover 😂`,`✨ ${name} | Positive Vibes Only 🌈`]; lastAIBio=bios[Math.floor(Math.random()*bios.length)]; document.getElementById('aiBioOut').innerText=lastAIBio; document.getElementById('useBioBtn').style.display='block'; }
function useAIBio(){ document.getElementById('bioInput').value=lastAIBio; saveBio(); showTab('profile'); }
function aiBioProfile(){ aiBio(); }
function aiStatus(){ const s=getStatus('attitude'); document.getElementById('postText').value=s; alert('AI Status: '+s); }
function aiStatusPage(){ lastAIStatus=getStatus(document.getElementById('aiStatusType').value); document.getElementById('aiStatusOut').innerText=lastAIStatus; document.getElementById('useStatusBtn').style.display='block'; }
function getStatus(type){ const d={attitude:['😎 Nenu takkuva matladutha, kani ekkuva chupistha!','👑 King ante nene - Vaiper lo!'],love:['❤️ Nuvvu lekapothe na roju complete kadhu!','💜 Nee navve na favourite!'],funny:['😂 Nenu thintunna - Don\'t disturb!','🤣 Vaiper lo chat cheyadam easy!'],sad:['😔 Navvuthunna kani lopala badha undhi','💔 Evaru ardham chesukoru'],motiv:['🔥 Dream chudu, Work chey, Win avvu!','💪 Fail avvadam thappu kadhu - Aagipovadam thappu!']}; const a=d[type]||d.attitude; return a[Math.floor(Math.random()*a.length)]; }
function useAIStatus(){ document.getElementById('postText').value=lastAIStatus; showTab('home'); createPost(); }
function aiTranslatePage(){ const t=document.getElementById('aiTransText').value.trim(); if(!t) return alert('Text rayu!'); const map={'ela unnav':'How are you?','bagunna':'I am fine','how are you':'Ela unnav?','i love you':'Nenu ninnu premisthunna','thank you':'Dhanyavadalu'}; document.getElementById('aiTransOut').innerText='🌐 '+(map[t.toLowerCase()]||t+' (Translated by Vaiper AI 🌐)'); }
function aiLoveMsg(){ const type=document.getElementById('aiLoveType').value; const name=document.getElementById('aiLoveName').value||'Friend'; const m={love:`Hi ${name} ❤️ Nuvvu na life lo chala special!`,sorry:`Hey ${name} 🙏 Sorry mawa! Please forgive me! 💜`,birthday:`Happy Birthday ${name}! 🎂🎉`,friend:`Hey ${name} 🤝 Nuvvu na best friend!`}; document.getElementById('aiLoveOut').innerText=m[type]; }
function aiJoke(){ const j=['😂 Teacher: Homework enduku cheyaledhu? Student: Vaiper lo AI tho chat chesthunna!','😂 Boy: Nuvvu na heart lo unnav! Girl: Rent katti undali mari! 😂']; document.getElementById('aiJokeOut').innerText=j[Math.floor(Math.random()*j.length)]; }
function aiStory(){ const s=['📖 Oka roju Vinu Vaiper create chesadu... Andaru happy ga chat chesaru! 💜','📖 Oka Ammayi, Abbayi Vaiper lo kalisaru... Ippudu Best Friends! 💜']; document.getElementById('aiJokeOut').innerText=s[Math.floor(Math.random()*s.length)]; }
function logoClick(){ alert('Vaiper 💜 REAL - Made by Vinu!'); if(currentUser) showTab('home'); }
function installApp(){ alert('Install Vaiper: Browser menu -> Add to Home Screen 📱'); }
if(currentUser){ socket.emit('user-login', currentUser); showApp(); }
async function uploadPic(){ const file = document.getElementById('picInput').files[0]; if(!file) return alert('Photo select chey mawa!'); const form = new FormData(); form.append('photo', file); form.append('username', currentUser.username); const res = await fetch('/upload-pic', { method: 'POST', body: form }); const data = await res.json(); if(data.success){ document.getElementById('myPic').src = data.pic; alert('Photo Upload ayyindhi mawa! 📸'); } }
let pendingDeleteId = null; let selectMode = false; let selectedMsgs = new Set();
function toggleSelectMode(){ selectMode = !selectMode; selectedMsgs.clear(); let btn = document.getElementById('selectBtn'); if(btn) btn.innerText = selectMode ? 'Cancel ❌' : 'Select ✅'; let bar = document.getElementById('selectBar'); if(bar) bar.style.display = selectMode ? 'flex' : 'none'; loadMsgs(); }
function toggleSelectMsg(time, el){ time = String(time); if(selectedMsgs.has(time)) selectedMsgs.delete(time); else selectedMsgs.add(time); loadMsgs(); updateSelectCount(); }
function selectAllMsgs(){ if(!selectedUser) return; let list = msgs.filter(m=>{ let f=String(m.from||m.sender||''); let t=String(m.to||m.receiver||''); let meList=[String(currentUser.id), String(currentUser.username||''), String(currentUser.name||'')]; let otherList=[String(selectedUser.id), String(selectedUser.username||''), String(selectedUser.name||'')]; return (meList.includes(f) && otherList.includes(t)) || (meList.includes(t) && otherList.includes(f)); }); if(selectedMsgs.size === list.length) selectedMsgs.clear(); else list.forEach(m=> selectedMsgs.add(String(m.time))); loadMsgs(); updateSelectCount(); }
function updateSelectCount(){ let el = document.getElementById('selectCount'); if(el) el.innerText = selectedMsgs.size + ' Selected'; }
function deleteSelectedMsgs(){ if(selectedMsgs.size===0) return alert('Okati kuda select cheyaledhu mawa!'); if(!confirm(selectedMsgs.size + ' msgs delete cheyala?')) return; let times = [...selectedMsgs]; msgs = msgs.filter(m => !selectedMsgs.has(String(m.time))); saveMsgs(); socket.emit('delete-messages', { times: times, from: currentUser.id, to: selectedUser.id }); socket.emit('delete-message-bulk', { times: times, from: currentUser.id, to: selectedUser.id }); selectedMsgs.clear(); toggleSelectMode(); loadMsgs(); alert('Delete ayipoyayi mawa! ✅'); }
function onMsgClick(time){ if(selectMode){ toggleSelectMsg(time); return; } pendingDeleteId = time; let m = msgs.find(x => String(x.time) == String(time)); let isOwn = m ? isMine(m) : false; let btns = document.querySelectorAll("#deleteSheet button"); if(btns[1]) btns[1].style.display = isOwn ? 'block' : 'none'; document.getElementById('deleteSheet').style.display = 'block'; document.getElementById('sheetBg').style.display = 'block'; }
function closeDeleteSheet(){ document.getElementById('deleteSheet').style.display = 'none'; document.getElementById('sheetBg').style.display = 'none'; }
function doDeleteForMe(){ msgs = msgs.filter(m => String(m.time) != String(pendingDeleteId)); saveMsgs(); loadMsgs(); closeDeleteSheet(); }
function doDeleteForEveryone(){ msgs = msgs.filter(m => String(m.time) != String(pendingDeleteId)); saveMsgs(); loadMsgs(); closeDeleteSheet(); socket.emit('delete-message', { time: pendingDeleteId, from: currentUser.id, to: selectedUser.id }); }
function showVaiperNotify(name, msg, pic){ let time = new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}); document.getElementById('vaiperName').innerText = "VAIPER • " + name; document.getElementById('vaiperMsg').innerText = msg + " • " + time; document.getElementById('vaiperPic').src = pic || 'logo10.png.jpeg'; let box = document.getElementById('vaiperNotify'); box.style.display = "flex"; updateBadge(1); setTimeout(()=>{ box.style.display="none"; }, 4000); }
function updateBadge(count){ if('setAppBadge' in navigator){ if(count > 0) navigator.setAppBadge(count); else navigator.clearAppBadge(); } }
let vanishOn = false; function toggleVanish(){ vanishOn = !vanishOn; document.getElementById('vanishDiv').style.display = vanishOn ? 'block' : 'none'; alert(vanishOn ? '🫥 Vanish Mode ON!' : 'Vanish Mode OFF'); }
// ===== REAL CALLS =====
let peerConn = null; let localCallStream = null; let isVideoCall = false;
async function startVoiceCall(){ await startRealCall(false); }
async function startVideoCall(){ await startRealCall(true); }
async function startRealCall(isVideo){
  if(!selectedUser) return alert('Mundhu chat select chey!'); isVideoCall = isVideo; showCallUI(isVideo ? '📹 Video Calling...' : '📞 Calling...');
  try{ localCallStream = await navigator.mediaDevices.getUserMedia({audio:true, video:isVideo}); let localVideo = document.getElementById('localVideo'); if(isVideo && localVideo) localVideo.srcObject = localCallStream; peerConn = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]}); peerConn.onicecandidate = e => { if(e.candidate) socket.emit('ice-candidate', {to: selectedUser.id, from: currentUser.id, candidate: e.candidate}); }; peerConn.ontrack = e => { let rv = document.getElementById('remoteVideo'); if(isVideo && rv) rv.srcObject = e.streams[0]; let ra = document.getElementById('remoteAudio'); if(!isVideo){ if(!ra){ ra=document.createElement('audio'); ra.id='remoteAudio'; ra.autoplay=true; document.body.appendChild(ra); } ra.srcObject = e.streams[0]; } }; localCallStream.getTracks().forEach(t=>peerConn.addTrack(t, localCallStream)); let offer = await peerConn.createOffer(); await peerConn.setLocalDescription(offer); socket.emit('call-offer', {to: selectedUser.id, from: currentUser.id, fromName: currentUser.name, offer, isVideo}); }catch(e){ alert('Mic/Camera Allow kottu mawa!'); endCall(); }
}
function showCallUI(text){ let div = document.getElementById('callPopup'); if(!div){ div = document.createElement('div'); div.id = "callPopup"; div.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;background:#000;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;color:white;"; div.innerHTML = `<video id="remoteVideo" autoplay playsinline style="width:100%;max-height:60%;background:#111;"></video><video id="localVideo" autoplay muted playsinline style="width:120px;height:160px;position:absolute;top:10px;right:10px;border-radius:12px;"></video><h2>${selectedUser ? selectedUser.name : 'Vaiper'}</h2><p id="callStatus">${text}</p><div style="display:flex;gap:20px;margin-top:20px;"><button onclick="acceptCall()" style="background:green;color:white;border:none;width:60px;height:60px;border-radius:50%;font-size:24px;">📞</button><button onclick="endCall()" style="background:red;color:white;border:none;width:60px;height:60px;border-radius:50%;font-size:24px;">📞</button></div>`; document.body.appendChild(div); } else { div.style.display='flex'; document.getElementById('callStatus').innerText = text; } }
function endCall(){ if(peerConn) peerConn.close(); peerConn=null; if(localCallStream) localCallStream.getTracks().forEach(t=>t.stop()); document.getElementById('remoteAudio')?.remove(); document.getElementById('callPopup')?.remove(); if(selectedUser) socket.emit('call-ended', {to: selectedUser.id, from: currentUser.id}); }
async function acceptCall(){ document.getElementById('callStatus').innerText = 'Connected ✅'; if(window._incomingOffer){ let data = window._incomingOffer; peerConn = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]}); peerConn.onicecandidate = e => { if(e.candidate) socket.emit('ice-candidate', {to: data.from, from: currentUser.id, candidate: e.candidate}); }; peerConn.ontrack = e => { let rv = document.getElementById('remoteVideo'); if(rv) rv.srcObject = e.streams[0]; let ra = document.getElementById('remoteAudio'); if(!ra){ ra=document.createElement('audio'); ra.id='remoteAudio'; ra.autoplay=true; document.body.appendChild(ra); } ra.srcObject = e.streams[0]; }; localCallStream = await navigator.mediaDevices.getUserMedia({audio:true, video:data.isVideo}); localCallStream.getTracks().forEach(t=>peerConn.addTrack(t, localCallStream)); await peerConn.setRemoteDescription(new RTCSessionDescription(data.offer)); let answer = await peerConn.createAnswer(); await peerConn.setLocalDescription(answer); socket.emit('call-answer', {to: data.from, from: currentUser.id, answer}); } }
socket.on('call-offer', (data) => { window._incomingOffer = data; let caller = allUsers.find(u=>String(u.id)===String(data.from)); selectedUser = caller || {id: data.from, name: data.fromName || 'Friend', username: data.from}; showCallUI((data.isVideo ? '📹 Video Call - ' : '📞 Voice Call - ') + (data.fromName || 'Friend')); document.getElementById('callStatus').innerText = 'Incoming Call... Accept Chey!'; });
socket.on('call-answer', async (data) => { if(peerConn) await peerConn.setRemoteDescription(new RTCSessionDescription(data.answer)); document.getElementById('callStatus').innerText = 'Connected ✅'; });
socket.on('ice-candidate', async (data) => { if(peerConn && data.candidate) { try{ await peerConn.addIceCandidate(new RTCIceCandidate(data.candidate)); }catch(e){} } });
socket.on('call-ended', () => { endCall(); });
let typingNotified = false; let msgInput = document.getElementById("msgText"); if(msgInput){ msgInput.addEventListener("input", function(){ if(!typingNotified){ typingNotified = true; showTyping(); setTimeout(function(){ typingNotified = false; }, 5000); } }); }
function openChat(chatUser){ if(typeof openChatUser==='function' && chatUser){ let id = typeof chatUser==='object' ? (chatUser.id||chatUser.username) : chatUser; openChatUser(id); } }


// ✅ HTML TOUCH CHEYAKUNDA - SUPER CLEAN V2
function cleanChatHeader(){
  let header = document.getElementById('chatHeader');
  if(!header) return;

  // 1. Header - Neat Style
  header.style.display = 'flex';
  header.style.alignItems = 'center';
  header.style.justifyContent = 'space-between';
  header.style.gap = '10px';
  header.style.padding = '10px 12px';
  header.style.flexWrap = 'nowrap';
  header.style.background = 'rgba(255,255,255,0.08)';
  header.style.borderRadius = '14px';

  // 2. Avatar - Round - Peddaga
  let av = document.getElementById('chatAvatar');
  if(av){ av.style.width='42px'; av.style.height='42px'; av.style.borderRadius='50%'; av.style.objectFit='cover'; }

  // 3. Name - Peddaga
  let nm = document.getElementById('chatName');
  if(nm){ nm.style.fontSize='16px'; nm.style.fontWeight='700'; nm.style.color='#fff'; }

  // 4. Last seen / Stats - Daachu - Kani Online matrame unchu
  let stats = document.getElementById('chatStats');
  if(stats) stats.style.display = 'none';

  // 5. Vanish Bar - Daachu
  let vanish = document.getElementById('vanishBar');
  if(vanish) vanish.style.display = 'none';

  // 6. Extra buttons - Daachi - Menu lo pettali
  let follow = document.getElementById('followBtn');
  let sel = document.getElementById('selectBtn');
  let full = document.querySelector('button[onclick*="toggleFull"]');
  let del = document.querySelector('button[onclick*="deleteSelected"]');
  let emoji = document.querySelector('button[onclick*="toggleEmoji"], button[onclick*="Emoji"]');

  // Menu lekapothe - Create chey - JS tho matrame!
  let menu = document.getElementById('jsChatMenu');
  if(!menu){
    menu = document.createElement('div');
    menu.id = 'jsChatMenu';
    menu.style.cssText = 'display:none;position:absolute;right:12px;top:58px;background:#1e1e2e;border-radius:12px;padding:8px;flex-direction:column;gap:4px;z-index:99;box-shadow:0 10px 30px rgba(0,0,0,0.5);min-width:170px;';
    header.style.position = 'relative';
    header.appendChild(menu);

    // ⋮ Button - Create chey
    let dots = document.createElement('button');
    dots.textContent = '⋮';
    dots.style.cssText = 'width:38px;height:38px;border-radius:50%;border:none;background:rgba(255,255,255,0.12);font-size:20px;color:#fff;cursor:pointer;';
    dots.onclick = ()=>{ menu.style.display = (menu.style.display==='none'?'flex':'none'); };
    header.appendChild(dots);
  }

  // Follow / Select / Full / Delete - Menu loki move chey
  [follow, sel, full, del, emoji].forEach(b=>{
    if(b && b.parentNode !== menu){
      b.style.display = 'block';
      b.style.background = 'transparent';
      b.style.border = 'none';
      b.style.color = '#fff';
      b.style.textAlign = 'left';
      b.style.padding = '10px';
      b.style.borderRadius = '8px';
      b.style.fontSize = '14px';
      b.style.width = '100%';
      menu.appendChild(b);
    }
  });

  // Call button matrame bayata unchali - Green ga
  let call = document.querySelector('button[onclick*="startVoiceCall"]');
  if(call){ call.style.display='flex'; call.style.width='38px'; call.style.height='38px'; call.style.borderRadius='50%'; call.style.background='#22c55e'; call.style.alignItems='center'; call.style.justifyContent='center'; }
}
setInterval(cleanChatHeader, 500);
// ✅ Page open ayinappudu + Chat open chesinappudu - Clean chey
setInterval(cleanChatHeader, 500);
