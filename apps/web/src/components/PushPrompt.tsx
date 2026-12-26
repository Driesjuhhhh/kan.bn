import { t } from "@lingui/core/macro";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  useCreatePushSubscription,
  useDeletePushSubscription,
} from "@kan/api-client/hooks";

import Button from "~/components/Button";
import { usePushNotifications } from "~/hooks/usePushNotifications";
import { useModal } from "~/providers/modal";
import { usePopup } from "~/providers/popup";
import {
  getPushSubscription,
  isPushSupported,
  PUSH_OFF_KEY,
  pushSyncAction,
  subscribeToPush,
} from "~/utils/push";

const DISMISSED_KEY = "push-prompt-dismissed";

/** Offers push after login; browsers only ask for permission on a click. */
export function PushPrompt() {
  const { showPopup } = usePopup();
  const { isOpen: isModalOpen } = useModal();
  const { settings, enable } = usePushNotifications();
  const queryClient = useQueryClient();
  const { mutateAsync: saveSubscription } = useCreatePushSubscription();
  const { mutateAsync: deleteSubscription } = useDeletePushSubscription();
  const [isDismissed, setIsDismissed] = useState(true);

  useEffect(() => {
    setIsDismissed(!!localStorage.getItem(DISMISSED_KEY));
  }, []);

  // Keeps this browser in line with the account: restores the subscription
  // after a logout, re-registers a changed endpoint, or drops it.
  const push = settings?.push;
  const vapidPublicKey = settings?.vapidPublicKey;
  useEffect(() => {
    if (push === undefined || !isPushSupported()) return;
    const sync = async () => {
      let subscription = await getPushSubscription();
      const action = pushSyncAction({
        push,
        permission: Notification.permission,
        isSubscribed: !!subscription,
        isOff: !!localStorage.getItem(PUSH_OFF_KEY),
      });
      if (!action) return;
      if (action === "unsubscribe" && subscription) {
        await deleteSubscription({
          data: { endpoint: subscription.endpoint },
        });
        await subscription.unsubscribe();
      } else {
        if (action === "subscribe" && vapidPublicKey)
          subscription = await subscribeToPush(vapidPublicKey);
        const data = subscription?.toJSON();
        if (data?.endpoint && data.keys?.p256dh && data.keys.auth)
          await saveSubscription({
            data: {
              endpoint: data.endpoint,
              keys: { p256dh: data.keys.p256dh, auth: data.keys.auth },
            },
          });
      }
      await queryClient.invalidateQueries({ queryKey: ["push-device"] });
    };
    sync().catch(() => undefined); // tried again on the next load
  }, [push, vapidPublicKey, saveSubscription, deleteSubscription, queryClient]);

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
