import { t } from "@lingui/core/macro";
import { useMutation } from "@tanstack/react-query";
import { HiMiniPlus } from "react-icons/hi2";

import CheckboxDropdown from "~/components/CheckboxDropdown";
import { reminderOptions, toggleReminder } from "~/components/reminderOptions";
import { usePopup } from "~/providers/popup";
import { useBoardCache } from "~/utils/boardCache";
import { useCardCache } from "~/utils/cardCache";
import { invalidateCard } from "~/utils/cardInvalidation";
import { updateCardFromInput } from "~/utils/cardMutations";

interface ReminderSelectorProps {
  cardPublicId: string;
  hasDueDate: boolean;
  reminderMinutes: number[] | null | undefined;
  isLoading?: boolean;
  disabled?: boolean;
}

export function ReminderSelector({
  cardPublicId,
  hasDueDate,
  reminderMinutes,
  isLoading = false,
  disabled = false,
}: ReminderSelectorProps) {
  const cardCache = useCardCache();
  const boardCache = useBoardCache();
  const { showPopup } = usePopup();
  const selected = reminderMinutes ?? [];
  const options = reminderOptions(selected);
  const isDisabled = disabled || !hasDueDate;

  const updateReminders = useMutation({
    mutationFn: updateCardFromInput,
    onMutate: async (update) => {
      await cardCache.byId.cancel();
      const previousCard = cardCache.byId.getData({ cardPublicId });
      cardCache.byId.setData({ cardPublicId }, (oldCard) =>
        oldCard
          ? { ...oldCard, reminderMinutes: update.reminderMinutes ?? null }
          : oldCard,
      );
      return { previousCard };
    },
    onError: (_error, _update, context) => {
      cardCache.byId.setData({ cardPublicId }, context?.previousCard);
      showPopup({
        header: t`Unable to update reminder`,
        message: t`Please try again later, or contact customer support.`,
        icon: "error",
      });
    },
    onSettled: async () => {
      await invalidateCard(cardCache, cardPublicId);
      await boardCache.invalidate();
    },
  });

  if (isLoading)
    return (
      <div className="flex w-full items-center pl-2.5">
        <div className="h-3 w-16 animate-pulse rounded bg-light-300 dark:bg-dark-300" />
      </div>
    );

  return (
    <CheckboxDropdown
      items={options.map(({ value, label }) => ({
        key: String(value),
        value: label,
        selected: selected.includes(value),
      }))}
      handleSelect={(_, item) =>
        updateReminders.mutate({
          cardPublicId,
          reminderMinutes: toggleReminder(selected, Number(item.key)),
        })
      }
      disabled={isDisabled}
      asChild
      ariaLabel={t`Reminder`}
    >
      <div
        className={`flex h-full w-full items-center rounded-[5px] border border-light-50 py-1 pl-2 text-left text-xs text-neutral-900 dark:border-dark-50 dark:text-dark-1000 ${isDisabled ? "cursor-not-allowed opacity-60" : "hover:border-light-300 hover:bg-light-200 dark:hover:border-dark-200 dark:hover:bg-dark-100"}`}
      >
        {!hasDueDate ? (
          <span>{t`Set a due date first`}</span>
        ) : selected.length ? (
          <span>
            {options
              .filter(({ value }) => selected.includes(value))
              .map(({ label }) => label)
              .join(", ")}
          </span>
        ) : (
          <>
            <HiMiniPlus size={22} className="pr-2" />
            {t`Add reminder`}
          </>
        )}
      </div>
    </CheckboxDropdown>
  );
}
