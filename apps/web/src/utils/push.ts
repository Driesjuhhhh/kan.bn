export const isPushSupported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

export const getPushSubscription = async () => {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
};

/** Must run from a user gesture. Returns null when permission isn't granted. */
export const subscribeToPush = async (vapidPublicKey: string) => {
  if ((await Notification.requestPermission()) !== "granted") return null;

  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  // shortcut: an existing subscription is reused, so after rotating the VAPID
  // keys users have to toggle push off and on again.
  return (
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: vapidPublicKey,
    }))
  );
};
