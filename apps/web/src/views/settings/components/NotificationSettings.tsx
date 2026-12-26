import { t } from "@lingui/core/macro";
import { useState } from "react";

import Toggle from "~/components/Toggle";
import { usePushNotifications } from "~/hooks/usePushNotifications";
import { usePopup } from "~/providers/popup";
import { SettingsRow } from "./SettingsRow";

export function NotificationSettings() {
  const { showPopup } = usePopup();
  const { settings, device, update, enable, disable } = usePushNotifications();
  const [isBusy, setIsBusy] = useState(false);

  const isPushOn = !!settings?.push && !!device?.isSubscribed;

  const save = async (change: () => Promise<unknown>) => {
    setIsBusy(true);
    try {
      await change();
    } catch {
      showPopup({
        header: t`Unable to update notification settings`,
        message: t`Please try again later, or contact customer support.`,
        icon: "error",
      });
    }
    setIsBusy(false);
  };

  const pushDescription =
    device && !device.isSupported
      ? t`This browser doesn't support push notifications. On iPhone and iPad, add Kan to your home screen and open it from there.`
      : settings && !settings.vapidPublicKey
        ? t`Push notifications aren't configured on this server.`
        : device?.isDenied
          ? t`Notifications are blocked. Allow them for this site in your browser settings.`
          : t`Receive due date reminders on this device.`;

  return (
    <div className="py-3">
      <SettingsRow title={t`Push notifications`} description={pushDescription}>
        <Toggle
          label={t`Push notifications`}
          showLabel={false}
          isChecked={isPushOn}
          disabled={
            isBusy ||
            !device?.isSupported ||
            !settings?.vapidPublicKey ||
            (device.isDenied && !isPushOn)
          }
          onChange={() => void save(isPushOn ? disable : enable)}
        />
      </SettingsRow>
      <SettingsRow
        title={t`Email notifications`}
        description={
          settings && !settings.emailAvailable
            ? t`Email isn't configured on this server.`
            : t`Receive due date reminders by email.`
        }
      >
        <Toggle
          label={t`Email notifications`}
          showLabel={false}
          isChecked={!!settings?.email}
          disabled={isBusy || !settings?.emailAvailable}
          onChange={() =>
            void save(() =>
              update.mutateAsync({ data: { email: !settings?.email } }),
            )
          }
        />
      </SettingsRow>
    </div>
  );
}
