export const isPushSupported = () =>
  typeof window !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

// Set by the toggle, so a later login doesn't turn this device back on.
export const PUSH_OFF_KEY = "push-off-on-this-device";

/** What to do with this browser's subscription once the settings are known. */
export const pushSyncAction = (state: {
  push: boolean;
  permission: NotificationPermission;
  isSubscribed: boolean;
  isOff: boolean;
}) => {
  if (!state.push) return state.isSubscribed ? "unsubscribe" : null;
  if (state.permission !== "granted" || state.isOff) return null;
  return state.isSubscribed ? "save" : "subscribe";
};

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
