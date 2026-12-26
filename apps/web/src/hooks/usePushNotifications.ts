import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  getGetNotificationSettingsQueryKey,
  useCreatePushSubscription,
  useDeletePushSubscription,
  useGetNotificationSettings,
  useUpdateNotificationSettings,
} from "@kan/api-client/hooks";

import {
  getPushSubscription,
  isPushSupported,
  PUSH_OFF_KEY,
  subscribeToPush,
} from "~/utils/push";

type SubscriptionInput = Parameters<
  ReturnType<typeof useCreatePushSubscription>["mutateAsync"]
>[0]["data"];

export function usePushNotifications() {
  const queryClient = useQueryClient();
  const { data: settings } = useGetNotificationSettings({
    query: { select: (res) => res.data },
  });
  const update = useUpdateNotificationSettings({
    mutation: {
      onSettled: () =>
        queryClient.invalidateQueries({
          queryKey: getGetNotificationSettingsQueryKey(),
        }),
    },
  });
  const createSubscription = useCreatePushSubscription();
  const deleteSubscription = useDeletePushSubscription();
  // This browser's state, as opposed to the account setting. Undefined during
  // prerender, and shared so the login prompt updates the settings toggle.
  const { data: device, refetch: refetchDevice } = useQuery({
    queryKey: ["push-device"],
    queryFn: async () => {
      const isSupported = isPushSupported();
      const subscription = isSupported ? await getPushSubscription() : null;
      return {
        isSupported,
        isDenied: isSupported && Notification.permission === "denied",
        isSubscribed: !!subscription && Notification.permission === "granted",
      };
    },
  });

  const enable = async () => {
    if (!settings?.vapidPublicKey) return;
    const subscription = await subscribeToPush(settings.vapidPublicKey);
    if (!subscription) {
      await refetchDevice(); // permission may be denied now
      return;
    }
    localStorage.removeItem(PUSH_OFF_KEY);
    await createSubscription.mutateAsync({
      data: subscription.toJSON() as SubscriptionInput,
    });
    await update.mutateAsync({ data: { push: true } });
    await refetchDevice();
  };

  // Only this device: other devices keep receiving.
  const disable = async () => {
    localStorage.setItem(PUSH_OFF_KEY, "1");
    const subscription = await getPushSubscription();
    if (subscription) {
      await deleteSubscription.mutateAsync({
        data: { endpoint: subscription.endpoint },
      });
      await subscription.unsubscribe();
    }
    await refetchDevice();
  };

  return { settings, device, update, enable, disable };
}
