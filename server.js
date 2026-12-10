// STEP 4 - PUSH SETUP
const webpush = require('web-push');
webpush.setVapidDetails(
  'mailto:vinu@vaiper.com',
  'BEMcDLrwniEg_hY0_xN1xs5iZzZmUMJ0_iZs2SiuYfWl7HeZ-lJPrGDqWDJhOJV8pZpAOmvVh1RnQ5h1Vqjf1tI',
  '5xDs_hbRHe7A1ktk7QApzUCki9aqBnzGokoOsOAIIRc'
);
const express = require('express');
const path = require('path');
const http = require('http');
const mysql = require('mysql2/promise');
const { Server } = require('socket.io');
const app = express();
const multer = require('multer');

const storage = multer.diskStorage({
  destination: 'uploads/',
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

app.use('/uploads', express.static('uploads'));
const server = http.createServer(app);
const io = new Server(server);
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const db = mysql.createPool({
  host: 'mysql-3376badd-vaiper.g.aivencloud.com',
  port: 20428,
  user: 'avnadmin',
  password: 'AVNS_4AE-oqpyrBC7nNcAbJv',
  database: 'defaultdb',
  ssl: { rejectUnauthorized: false },
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

let subs = [];
app.post('/api/subscribe', (req, res) => {
  let subData = req.body;
  if (req.body && req.body.sub) {
    subData = req.body.sub;
  }
  if(!subData || !subData.endpoint){
    console.log('BAD SUB - endpoint ledu!', JSON.stringify(req.body));
    return res.json({ok:false, msg:'endpoint ledu'});
  }
  const exists = subs.find(s => s.endpoint === subData.endpoint);
  if(!exists) subs.push(subData);
  console.log('New Sub Added, Total:', subs.length);
  res.json({ ok: true });
});

function sendPushToAll(title, body) {
  console.log('Sending Push to', subs.length, 'users');
  subs = subs.filter(s => s && s.endpoint);
  subs.forEach(s => {
    webpush.sendNotification(s, JSON.stringify({ title, body }))
    .catch(e => {
      console.log('Push failed:', e.message);
      if(e.statusCode === 410 || e.statusCode === 404){
        subs = subs.filter(x => x.endpoint !== s.endpoint);
      }
    });
  });
}

app.post('/api/signup', async (req, res) => {
  const { name, username, password } = req.body;
  try{
    const [rows] = await db.query('SELECT * FROM users WHERE username=?', [username]);
    if(rows.length>0) return res.json({ok:false, msg:'Username already undhi!'});
    const id = Date.now();
    await db.query('INSERT INTO users (id, name, username, password) VALUES (?,?,?,?)', [id, name, username, password]);
    res.json({ok:true, user:{id, name, username, password}});
  }catch(e){ res.json({ok:false, msg: e.message}); }
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  const [rows] = await db.query('SELECT * FROM users WHERE username=? AND password=?', [username, password]);
  if(rows.length===0) return res.json({ok:false, msg:'Wrong! Username / Password thappu!'});
  res.json({ok:true, user: rows[0]});
});

app.get('/api/users', async (req,res) => {
  const [rows] = await db.query('SELECT id,name,username FROM users');
  res.json(rows);
});

// ===== FIXED: my-chats - Username tho vethukuthundi - Signup ayithe empty vasthundi =====
app.get('/api/my-chats/:userId', async (req,res) => {
  try{
    const [uRows] = await db.query('SELECT username FROM users WHERE id=?', [req.params.userId]);
    if(uRows.length===0) return res.json([]);
    const me = uRows[0].username;
    const [rows] = await db.query(
      `SELECT DISTINCT u.id, u.name, u.username FROM users u 
       JOIN messages m ON (u.username = m.sender OR u.username = m.receiver)
       WHERE (m.sender = ? OR m.receiver = ?) AND u.username != ?`,
      [me, me, me]
    );
    res.json(rows);
  }catch(e){ res.json([]); }
});
app.get('/api/search-users', async (req,res) => {
  const q = '%' + (req.query.q || '') + '%';
  const [rows] = await db.query(
    'SELECT id, name, username FROM users WHERE name LIKE ? OR username LIKE ? LIMIT 10',
    [q, q]
  );
  res.json(rows);
});

app.get('/api/posts', async (req,res) => {
  const [rows] = await db.query('SELECT * FROM posts ORDER BY id DESC');
  res.json(rows);
});

app.post('/api/posts', async (req,res) => {
  await db.query('INSERT INTO posts (username, name, text, time) VALUES (?,?,?,?)', [req.body.username, req.body.name, req.body.text, req.body.time]);
  res.json({ok:true});
});

function parseReplyTo(val){
  if(!val) return null;
  if(typeof val === 'object') return val;
  if(typeof val !== 'string') return null;
  if(val === '[object Object]') return null;
  let s = val.trim();
  if(s.startsWith('{')){
    try{ return JSON.parse(s); }catch(e){ return null; }
  }
  return { from: 'User', text: val };
}

let online = {};
let lastSeen = {};
io.on('connection', (socket) => {
  socket.on('user-login', async (user) => {
    online[socket.id] = user;
    socket.user = user;
    io.emit('online-users', Object.values(online));
    socket.emit('all-last-seen', lastSeen);
    const [rows] = await db.query('SELECT * FROM messages ORDER BY id ASC');
    socket.emit('old-messages', rows.map(m=>({id:m.id, from:m.sender, to:m.receiver, sender:m.sender, receiver:m.receiver, text:m.text, time:m.time, reply_to: parseReplyTo(m.reply_to) })));
  });
    // REAL SEEN - Mark Seen
  socket.on('markSeen', (data) => {
    // data.to = Nuvvu, data.from = Avathala person
    let target = Object.values(online).find(u => String(u.username) === String(data.to) || String(u.id) === String(data.to));
    // Sender ki Seen cheppu - andariki pampisthunna simple ga
    io.emit('seenUpdate', { from: data.from, to: data.to, time: new Date() });
  });


  socket.on('send-message', async (data) => {
    const senderUser = online[socket.id];
    const senderName = senderUser ? senderUser.username : (data.sender || data.from);
    const receiverUser = Object.values(online).find(u => String(u.id) === String(data.to));
    const receiverName = receiverUser ? receiverUser.username : (data.receiver || data.to);
    console.log('MSG:', senderName, '->', receiverName, data.text);
    const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
    sendPushToAll(senderName + " 💬", data.text + " • " + time);

    let replyToObj = null;
    let replyToStr = null;
    if(data.reply_to){
      if(typeof data.reply_to === 'object'){
        let t = data.reply_to.text || data.reply_to.message || '';
        if(typeof t === 'object' && t !== null) t = t.text || t.message || '';
        replyToObj = { from: data.reply_to.from || data.reply_to.sender || data.reply_to.fromName || senderName, text: String(t) };
      } else if(typeof data.reply_to === 'string'){
        if(data.reply_to === '[object Object]'){
          replyToObj = null;
        } else if(data.reply_to.trim().startsWith('{')){
          try{ replyToObj = JSON.parse(data.reply_to); }catch(e){ replyToObj = { from: 'User', text: data.reply_to }; }
        } else {
          replyToObj = { from: 'User', text: data.reply_to };
        }
      }
      if(replyToObj) replyToStr = JSON.stringify(replyToObj);
    }

    const [result] = await db.query('INSERT INTO messages (sender, receiver, text, time, reply_to) VALUES (?,?,?,?,?)', [senderName, receiverName, data.text, data.time, replyToStr]);
    io.emit('receive-message', {...data, id: result.insertId, sender: senderName, receiver: receiverName, reply_to: replyToObj});
  });

  socket.on('delete-message', async (data) => {
    try{
      console.log('DELETE SINGLE:', data);
      if(data.id) await db.query('DELETE FROM messages WHERE id = ?', [data.id]);
      else if(data.time) await db.query('DELETE FROM messages WHERE time = ?', [data.time]);
      io.emit('msg-deleted', data);
    }catch(e){ console.log('DELETE ERROR:', e); }
  });

  socket.on('delete-messages', async (data) => {
    try{
      console.log('DELETE BULK:', data);
      if(data.ids && data.ids.length > 0){
        await db.query('DELETE FROM messages WHERE id IN (?)', [data.ids]);
      }
      if(data.times && data.times.length > 0){
        await db.query('DELETE FROM messages WHERE time IN (?)', [data.times]);
      }
      if(Array.isArray(data) && data.length > 0){
        await db.query('DELETE FROM messages WHERE id IN (?)', [data]);
      }
      io.emit('messages-deleted', data);
      console.log('DB LO DELETE AYINDHI ✅');
    }catch(e){ console.log('DELETE ERROR:', e); }
  });

  socket.on('delete-message-bulk', async (data) => {
    try{
      if(data.ids && data.ids.length) await db.query('DELETE FROM messages WHERE id IN (?)', [data.ids]);
      if(data.times && data.times.length) await db.query('DELETE FROM messages WHERE time IN (?)', [data.times]);
      io.emit('messages-deleted', data);
    }catch(e){ console.log(e); }
  });

  socket.on('typing', (data) => { socket.broadcast.emit('user-typing', data); });
  socket.on('disconnect', () => { const uname = online[socket.id]?.username || online[socket.id]; delete online[socket.id]; if(uname){ lastSeen[uname]=Date.now(); io.emit('user-last-seen', { username: uname, lastSeen: lastSeen[uname] }); } io.emit('online-users', Object.values(online)); });
});

app.get('/', (req,res) => { res.sendFile(path.join(__dirname,'index.html')); });

app.post('/upload-pic', upload.single('photo'), async (req, res) => {
  const { username } = req.body;
  const picPath = '/uploads/' + req.file.filename;
  await db.query('UPDATE users SET profile_pic = ? WHERE username = ?', [picPath, username]);
  res.json({ success: true, pic: picPath });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Vaiper Running 💜 Port:'+PORT+' | MySQL Connected ✅'));
