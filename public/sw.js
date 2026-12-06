// Service worker for "Έκτακτο" push notifications. Pushes carry no data; we fetch the latest alert.
self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let n = { title: "argolikes.gr", body: "Νέα έκτακτη ενημέρωση για την Αργολίδα", url: "/" };
    try {
      const r = await fetch("/api/alert/latest", { cache: "no-store" });
      if (r.ok) n = await r.json();
    } catch (e) { /* offline: show the generic text */ }
    await self.registration.showNotification(n.title, {
      body: n.body, icon: "/icon-192.png", badge: "/icon-192.png", tag: "ektakto", renotify: true, data: { url: n.url },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const tabs = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const t of tabs) if (t.url === url && "focus" in t) return t.focus();
    return clients.openWindow(url);
  })());
});
