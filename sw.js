self.addEventListener('push', function(event) {
  let data = { title: 'Vaiper 💜', body: 'New Message!' };
  try {
    if(event.data) data = event.data.json();
  } catch(e) {}
  const options = {
    body: data.body,
    icon: '/logo.png',
    badge: '/logo.png',
    vibrate: [200, 100, 200],
    data: { url: '/' }
  };
  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(clients.openWindow('/'));
});