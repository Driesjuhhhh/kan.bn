// Push notifications only, no caching. Payload: { title, body, url }.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    data = { body: event.data?.text() };
  }

  // A push must always show a notification, or the browser revokes permission.
  event.waitUntil(
    self.registration.showNotification(data.title || "Kan", {
      body: data.body,
      icon: "/icon-512.png",
      data: { url: data.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    event.notification.data?.url || "/",
    self.location.origin,
  );
  event.waitUntil(self.clients.openWindow(url.href));
});
