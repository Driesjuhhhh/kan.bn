import { t } from "@lingui/core/macro";
import { useEffect, useState } from "react";

import { useCreatePushSubscription } from "@kan/api-client/hooks";

import Button from "~/components/Button";
import { usePushNotifications } from "~/hooks/usePushNotifications";
import { useModal } from "~/providers/modal";
import { usePopup } from "~/providers/popup";
import { getPushSubscription, isPushSupported } from "~/utils/push";

const DISMISSED_KEY = "push-prompt-dismissed";

/** Offers push after login; browsers only ask for permission on a click. */
export function PushPrompt() {
  const { showPopup } = usePopup();
  const { isOpen: isModalOpen } = useModal();
  const { settings, enable } = usePushNotifications();
  const { mutate: saveSubscription } = useCreatePushSubscription();
  const [isDismissed, setIsDismissed] = useState(true);

  useEffect(() => {
    setIsDismissed(!!localStorage.getItem(DISMISSED_KEY));
  }, []);

  // Re-registers this browser, in case the endpoint changed or was dropped.
  const isPushEnabled = settings?.push;
  useEffect(() => {
    if (!isPushEnabled || !isPushSupported()) return;
    if (Notification.permission !== "granted") return;
    void getPushSubscription().then((subscription) => {
      const data = subscription?.toJSON();
      if (data?.endpoint && data.keys?.p256dh && data.keys.auth) {
        saveSubscription({
          data: {
            endpoint: data.endpoint,
            keys: { p256dh: data.keys.p256dh, auth: data.keys.auth },
          },
        });
      }
    });
  }, [isPushEnabled, saveSubscription]);

  // A modal blocks clicks outside it, e.g. the new-workspace one on first login.
  if (
    isModalOpen ||
    isDismissed ||
    !settings?.vapidPublicKey ||
    !isPushSupported() ||
    Notification.permission !== "default"
  )
    return null;

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, "1");
    setIsDismissed(true);
  };

  return (
    <div
      role="region"
      aria-label={t`Push notifications`}
      className="fixed right-4 bottom-4 left-4 z-50 rounded-lg border border-light-300 bg-light-50 p-4 shadow-lg sm:left-auto sm:w-80 dark:border-dark-300 dark:bg-dark-100"
    >
      <p className="mb-3 text-sm text-light-1000 dark:text-dark-1000">
        {t`Get due date reminders on this device.`}
      </p>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={dismiss}>
          {t`Not now`}
        </Button>
        <Button
          size="sm"
          onClick={() => {
            dismiss();
            enable().catch(() =>
              showPopup({
                header: t`Unable to update notification settings`,
                message: t`Please try again later, or contact customer support.`,
                icon: "error",
              }),
            );
          }}
        >
          {t`Enable`}
        </Button>
      </div>
    </div>
  );
}
