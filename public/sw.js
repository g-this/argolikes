// Service worker for push notifications. Pushes carry no data: we ask the site which message to show,
// based on the topics this browser chose (/api/push/latest). Older pages used /api/alert/latest.
// Take over right away, so an update reaches readers without closing every tab.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(clients.claim()));

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let n = { title: "argolikes.gr", body: "Νέα ενημέρωση για την Αργολίδα", url: "/", tag: "argolikes" };
    try {
      const sub = await self.registration.pushManager.getSubscription();
      const r = await fetch("/api/push/latest", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" },
        body: JSON.stringify({ endpoint: sub ? sub.endpoint : "" }) });
      if (r.ok) n = await r.json();
    } catch (e) { /* offline: show the generic text */ }
    await self.registration.showNotification(n.title, {
      body: n.body, icon: "/icon-192.png", badge: "/icon-192.png", tag: n.tag || "argolikes", renotify: true, data: { url: n.url },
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
