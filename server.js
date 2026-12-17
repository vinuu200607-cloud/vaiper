// ===== VAIPER SERVER.JS - FULL + SEEN FIX + PROFILE FIX + IST TIME FIX + VAIPER TITLE FIX =====
const webpush = require('web-push');
webpush.setVapidDetails('mailto:vinu@vaiper.com', process.env.VAPID_PUBLIC || 'BEMcDLrwniEg_hY0_xN1xs5iZzZmUMJ0_iZs2SiuYfWl7HeZ-lJPrGDqWDJhOJV8pZpAOmvVh1RnQ5h1Vqjf1tI', process.env.VAPID_PRIVATE || '5xDs_hbRHe7A1ktk7QApzUCki9aqBnzGokoOsOAIIRc');
// ✅ SUBS FIX - Ikkada Pettali!
let subs = [];

function sendPushToAll(title, body) {
  try{
    if(!subs || subs.length === 0) return;
    subs.forEach(s => {
      if(!s || !s.endpoint) return;
      webpush.sendNotification(s, JSON.stringify({ title, body })).catch(e => {
        if(e.statusCode === 410 || e.statusCode === 404) subs = subs.filter(x => x.endpoint !== s.endpoint);
      });
    });
  }catch(e){ console.log('Push Error - Parledu:', e.message); }
}
const express = require('express'); const path = require('path'); const http = require('http'); const mysql = require('mysql2/promise'); const { Server } = require('socket.io');
const app = express(); const multer = require('multer');
const storage = multer.diskStorage({ destination: 'uploads/', filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname) });
const upload = multer({ storage }); app.use('/uploads', express.static('uploads'));
const server = http.createServer(app); const io = new Server(server, { maxHttpBufferSize: 1e8 });
app.use(express.json({ limit: '50mb' })); app.use(express.urlencoded({ limit: '50mb', extended: true })); app.use(express.static(path.join(__dirname)));
const db = mysql.createPool({ host: process.env.DB_HOST || 'mysql-3376badd-vaiper.g.aivencloud.com', port: process.env.DB_PORT || 20428, user: process.env.DB_USER || 'avnadmin', password: process.env.DB_PASS || 'AVNS_4AE-oqpyrBC7nNcAbJv', database: process.env.DB_NAME || 'defaultdb', ssl: { rejectUnauthorized: false }, waitForConnections: true, connectionLimit: 10, queueLimit: 0 });
// ✅ AUTO FIX
async function ensureColumn(table, column, type){
  try{
    const [rows] = await db.query(`SHOW COLUMNS FROM ${table} LIKE ?`, [column]);
    if(rows.length === 0){
      await db.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
      console.log(`Column Added ✅ ${column}`);
    }
  }catch(e){ console.log('Column check:', e.message); }
}

(async ()=>{
  await ensureColumn('messages', 'image', 'LONGTEXT');
  await ensureColumn('messages', 'voice', 'LONGTEXT');
  await ensureColumn('messages', 'reply_to', 'LONGTEXT');
  await ensureColumn('users', 'bio', 'TEXT');
  await ensureColumn('users', 'profile_pic', 'LONGTEXT');
  await ensureColumn('users', 'about', 'TEXT');
  // ✅ PROFILE PIC NI LONGTEXT GA MARCHU - BASE64 KI
  try{ await db.query(`ALTER TABLE users MODIFY profile_pic LONGTEXT`); }catch(e){}
  try{ await db.query(`ALTER TABLE users MODIFY bio TEXT`); }catch(e){}
  console.log('DB Ready ✅');
})();
app.post('/api/subscribe', (req, res) => { let subData = req.body; if (req.body && req.body.sub) subData = req.body.sub; if(!subData || !subData.endpoint) return res.json({ok:false, msg:'endpoint ledu'}); const exists = subs.find(s => s.endpoint === subData.endpoint); if(!exists) subs.push(subData); res.json({ ok: true }); });
app.post('/api/signup', async (req, res) => { const { name, username, password } = req.body; try{ const [rows] = await db.query('SELECT * FROM users WHERE username=?', [username]); if(rows.length>0) return res.json({ok:false, msg:'Username already undhi!'}); const id = Date.now(); await db.query('INSERT INTO users (id, name, username, password) VALUES (?,?,?,?)', [id, name, username, password]); res.json({ok:true, user:{id, name, username, password}}); }catch(e){ res.json({ok:false, msg: e.message}); } });
app.post('/api/login', async (req, res) => { const { username, password } = req.body; const [rows] = await db.query('SELECT * FROM users WHERE username=? AND password=?', [username, password]); if(rows.length===0) return res.json({ok:false, msg:'Wrong! Username / Password thappu!'}); res.json({ok:true, user: rows[0]}); });
app.get('/api/users', async (req,res) => { const [rows] = await db.query('SELECT id,name,username,profile_pic FROM users'); res.json(rows); });
app.get('/api/my-chats/:userId', async (req,res) => { try{ const [uRows] = await db.query('SELECT username FROM users WHERE id=?', [req.params.userId]); if(uRows.length===0) return res.json([]); const me = uRows[0].username; const [rows] = await db.query(`SELECT DISTINCT u.id, u.name, u.username, u.profile_pic FROM users u JOIN messages m ON (u.username = m.sender OR u.username = m.receiver) WHERE (m.sender = ? OR m.receiver = ?) AND u.username != ?`, [me, me, me]);  if(rows.length===0){
  return res.json([]);
} res.json(rows); }catch(e){ res.json([]); } });
app.get('/api/search-users', async (req,res) => { const q = '%' + (req.query.q || '') + '%'; const [rows] = await db.query('SELECT id, name, username, profile_pic FROM users WHERE name LIKE ? OR username LIKE ? LIMIT 10', [q, q]); res.json(rows); });
app.get('/api/posts', async (req,res) => { const [rows] = await db.query('SELECT * FROM posts ORDER BY id DESC'); res.json(rows); });
app.post('/api/posts', async (req,res) => { try{ await db.query('INSERT INTO posts (username, name, text, time) VALUES (?,?,?,?)', [req.body.username, req.body.name, req.body.text, Date.now()]); res.json({ok:true}); }catch(e){ res.json({ok:false, msg:e.message}); } });
function parseReplyTo(val){ if(!val) return null; if(typeof val === 'object') return val; if(typeof val !== 'string') return null; if(val === '[object Object]') return null; let s = val.trim(); if(s.startsWith('{')){ try{ return JSON.parse(s); }catch(e){ return null; } } return { from: 'User', text: val }; }
let online = {}; let userSockets = {}; let lastSeen = {};
io.on('connection', (socket) => {
  socket.on('user-login', async (user) => {
    online[socket.id] = user; socket.user = user;
    if(user){ userSockets[String(user.id)] = socket.id; userSockets[String(user.username)] = socket.id; userSockets[String(user.username).toLowerCase()] = socket.id; }
    io.emit('online-users', Object.values(online)); socket.emit('all-last-seen', lastSeen);
    try{ const [rows] = await db.query('SELECT * FROM messages ORDER BY id ASC LIMIT 500'); socket.emit('old-messages', rows.map(m=>({id:m.id, from:m.sender, to:m.receiver, sender:m.sender, receiver:m.receiver, text:m.text, image:m.image||null, voice:m.voice||null, time:m.time, reply_to: parseReplyTo(m.reply_to) }))); }catch(e){ console.log('old-msg err', e.message); }
  });
  // ✅ NIJAM SEEN - SERVER FIX - Sender ki matrame, andariki kaadhu!
  socket.on('markSeen', (data) => {
    let targetSocketId = userSockets[String(data.to)];
    if(targetSocketId && io.sockets.sockets.get(targetSocketId)){
      io.to(targetSocketId).emit('seenUpdate', { from: data.from, to: data.to, time: data.time || Date.now() });
    } else {
      console.log('Seen - Receiver offline, Seen pampaledhu:', data.to);
    }
  });
  socket.on('send-message', async (data) => {
    try{
     // ✅ RECEIVER FIX
let senderName = data.from;
let senderUser = online[socket.id];
if(senderUser) senderName = senderUser.username;
else {
  try{
    const [sRows] = await db.query('SELECT username FROM users WHERE id = ? OR username = ? LIMIT 1', [data.from, data.from]);
    if(sRows.length > 0) senderName = sRows[0].username;
  }catch(e){}
}
let receiverName = data.to;
let receiverUser = Object.values(online).find(u => String(u.id) === String(data.to) || String(u.username) === String(data.to));
if(receiverUser){
  receiverName = receiverUser.username;
} else {
  try{
    const [rRows] = await db.query('SELECT username FROM users WHERE id = ? OR username = ? LIMIT 1', [data.to, data.to]);
    if(rRows.length > 0) receiverName = rRows[0].username;
  }catch(e){}
}
      // ✅ IST TIME FIX - Render UTC kadu, Asia/Kolkata IST
      const timeLabel = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
      let pushText = data.text || ''; if(data.image) pushText = '📷 Photo pampadu!'; if(data.voice) pushText = '🎤 Voice Message';
      // ✅ TITLE FIX - Title lo Vaiper, Body lo sender name - appudu vaiper-ceek.onrender.com raadu, Vaiper ani vasthundhi
      sendPushToAll('Vaiper 💜', senderName + " 💬\n" + pushText + " • " + timeLabel);
      let replyToObj = null; let replyToStr = null;
      if(data.reply_to){
        if(typeof data.reply_to === 'object'){ let t = data.reply_to.text || data.reply_to.message || ''; if(typeof t === 'object' && t !== null) t = t.text || t.message || ''; replyToObj = { from: data.reply_to.from || data.reply_to.sender || data.reply_to.fromName || senderName, text: String(t) }; }
        else if(typeof data.reply_to === 'string'){ if(data.reply_to === '[object Object]') replyToObj = null; else if(data.reply_to.trim().startsWith('{')){ try{ replyToObj = JSON.parse(data.reply_to); }catch(e){ replyToObj = { from: 'User', text: data.reply_to }; } } else replyToObj = { from: 'User', text: data.reply_to }; }
        if(replyToObj) replyToStr = JSON.stringify(replyToObj);
      }
     let fullMsg = {...data, sender: senderName, receiver: receiverName, from: senderName, to: receiverName, reply_to: replyToObj};
// ✅ MUNDHU MSG PAMPU - TARUVATHA DB
// ✅ Nee ke tirigi pampaku - vere vallaki matrame pampu!
socket.broadcast.emit('receive-message', fullMsg);
try{
  const [result] = await db.query('INSERT INTO messages (sender, receiver, text, time, reply_to, image, voice) VALUES (?,?,?,?,?,?,?)', [senderName, receiverName, data.text || '', data.time || Date.now(), replyToStr, data.image || null, data.voice || null]);
  fullMsg.id = result.insertId;
}catch(dbErr){ console.log('DB Save Fail - Kani Msg Pampincha ✅:', dbErr.message); }
    }catch(e){ console.log('MSG SAVE ERROR:', e.message); }
  });
  function sendToUser(userId, event, payload){ let sid = userSockets[String(userId)]; if(sid && io.sockets.sockets.get(sid)){ io.to(sid).emit(event, payload); } else { io.emit(event, payload); } }
  socket.on('call-offer', (data) => { sendToUser(data.to, 'call-offer', data); });
  socket.on('call-answer', (data) => { sendToUser(data.to, 'call-answer', data); });
  socket.on('ice-candidate', (data) => { sendToUser(data.to, 'ice-candidate', data); });
  socket.on('call-ended', (data) => { if(data && data.to) sendToUser(data.to, 'call-ended', data); else io.emit('call-ended', data); });
  socket.on('delete-message', async (data) => { try{ if(data.id) await db.query('DELETE FROM messages WHERE id = ?', [data.id]); else if(data.time) await db.query('DELETE FROM messages WHERE time = ?', [data.time]); io.emit('msg-deleted', data); }catch(e){ console.log('DELETE ERROR:', e); } });
  socket.on('delete-messages', async (data) => { try{ if(data.ids && data.ids.length > 0) await db.query('DELETE FROM messages WHERE id IN (?)', [data.ids]); if(data.times && data.times.length > 0) await db.query('DELETE FROM messages WHERE time IN (?)', [data.times]); io.emit('messages-deleted', data); }catch(e){ console.log('DELETE ERROR:', e); } });
  socket.on('delete-message-bulk', async (data) => { try{ if(data.ids && data.ids.length) await db.query('DELETE FROM messages WHERE id IN (?)', [data.ids]); if(data.times && data.times.length) await db.query('DELETE FROM messages WHERE time IN (?)', [data.times]); io.emit('messages-deleted', data); }catch(e){ console.log(e); } });
  socket.on('typing', (data) => { socket.broadcast.emit('user-typing', data); });
  socket.on('disconnect', () => { const u = online[socket.id]; const uname = u?.username || u; if(u){ delete userSockets[String(u.id)]; delete userSockets[String(u.username)]; } delete online[socket.id]; if(uname){ lastSeen[uname]=Date.now(); io.emit('user-last-seen', { username: uname, lastSeen: lastSeen[uname] }); } io.emit('online-users', Object.values(online)); });
});
app.get('/', (req,res) => { res.sendFile(path.join(__dirname,'index.html')); });
app.post('/upload-pic', upload.single('photo'), async (req, res) => { try{ if(!req.file) return res.json({success:false, msg:'File ledu'}); const { username } = req.body; const picPath = '/uploads/' + req.file.filename; await db.query('UPDATE users SET profile_pic = ? WHERE username = ?', [picPath, username]); res.json({ success: true, pic: picPath }); }catch(e){ res.json({success:false, msg:e.message}); } });
// ✅ PHOTO + BIO - MYSQL LO SAVE - FIXED - PROMISE VERSION
app.post('/saveProfile', async (req,res)=>{
  try{
    let { username, bio, profile_pic } = req.body;
    if(!username) return res.json({success:false, msg:'username ledu'});
    // Bio matrame vachina, pic matrame vachina - renditini vidiga save chey
    if(bio !== undefined && profile_pic !== undefined){
      await db.query('UPDATE users SET bio=?, profile_pic=? WHERE username=?', [bio, profile_pic, username]);
    } else if(bio !== undefined){
      await db.query('UPDATE users SET bio=? WHERE username=?', [bio, username]);
    } else if(profile_pic !== undefined){
      await db.query('UPDATE users SET profile_pic=? WHERE username=?', [profile_pic, username]);
    }
    res.json({success:true});
  }catch(e){ console.log('saveProfile Fail:', e.message); res.json({success:false, msg:e.message}); }
});
// ✅ PROFILE GET - Refresh chesina malli ravali
app.get('/api/profile/:username', async (req,res)=>{
  try{
    const [rows] = await db.query('SELECT id, name, username, bio, profile_pic, about FROM users WHERE username=?', [req.params.username]);
    if(rows.length===0) return res.json({ok:false});
    res.json({ok:true, user: rows[0]});
  }catch(e){ res.json({ok:false, msg:e.message}); }
});
const PORT = process.env.PORT || 3000;
app.get("/ping", (req, res) => {
  res.send("OK");
});
server.listen(PORT, () => console.log('Vaiper Running 💜 Port:'+PORT+' | MySQL Connected ✅'));
