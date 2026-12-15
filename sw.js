// sw.js - Vaiper 💜 - FULL FIXED - IST TIME + VAIPER TITLE

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {});

self.addEventListener('push', function(event) {
  let data = { title: 'Vaiper 💜', body: 'New Message!' };
  try {
    if(event.data) data = event.data.json();
  } catch(e) {}

  // ✅ IST TIME FIX - UTC kadu, Asia/Kolkata
  const istTime = new Date().toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  // ✅ TITLE - Pakka Vaiper ani vasthundhi
  const title = data.title || 'Vaiper 💜';

  // ✅ BODY - Time lekapothe IST time kalupu, unte malli kalapaku
  let bodyText = data.body || 'New Message!';
  if(!bodyText.includes('AM') && !bodyText.includes('PM')){
    bodyText = bodyText + ' • ' + istTime;
  }

  const options = {
    body: bodyText,
    icon: '/logo10.png.jpeg',
    badge: '/logo10.png.jpeg',
    vibrate: [200, 100, 200],
    tag: 'vaiper-msg',
    renotify: true,
    data: { url: '/' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});
