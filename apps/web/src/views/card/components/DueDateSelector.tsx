import { t } from "@lingui/core/macro";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { HiMiniPlus } from "react-icons/hi2";

import { DueDateFields } from "~/components/DueDateFields";
import { usePopup } from "~/providers/popup";
import { useWorkspace } from "~/providers/workspace";
import { useBoardCache } from "~/utils/boardCache";
import { useCardCache } from "~/utils/cardCache";
import { invalidateCard } from "~/utils/cardInvalidation";
import { updateCardFromInput } from "~/utils/cardMutations";
import { formatDueDate } from "~/utils/dueDate";

interface DueDateSelectorProps {
  cardPublicId: string;
  /** ISO string, as the API returns it. */
  dueDate: string | null | undefined;
  reminderMinutes: number | null | undefined;
  isLoading?: boolean;
  disabled?: boolean;
}

export function DueDateSelector({
  cardPublicId,
  dueDate: dueDateIso,
  reminderMinutes = null,
  isLoading = false,
  disabled = false,
}: DueDateSelectorProps) {
  const { showPopup } = usePopup();
  const { workspace } = useWorkspace();
  const cardCache = useCardCache();
  const boardCache = useBoardCache();
  const [isOpen, setIsOpen] = useState(false);
  // Memoised so the sync effect below only runs when the date changes.
  const dueDate = useMemo(
    () =>
      dueDateIso === undefined
        ? undefined
        : dueDateIso
          ? new Date(dueDateIso)
          : null,
    [dueDateIso],
  );
  const [pendingDate, setPendingDate] = useState<Date | null | undefined>(
    dueDate,
  );
  const [pendingReminder, setPendingReminder] = useState(reminderMinutes);

  useEffect(() => {
    if (!isOpen) {
      setPendingDate(dueDate);
      setPendingReminder(reminderMinutes);
    }
  }, [dueDate, reminderMinutes, isOpen]);

  const updateDueDate = useMutation({
    mutationFn: updateCardFromInput,
    onMutate: async (update) => {
      await cardCache.byId.cancel();

      const previousCard = cardCache.byId.getData({ cardPublicId });

      cardCache.byId.setData({ cardPublicId }, (oldCard) => {
        if (!oldCard) return oldCard;

        return {
          ...oldCard,
          dueDate:
            update.dueDate !== undefined
              ? (update.dueDate?.toISOString() ?? null)
              : oldCard.dueDate,
          reminderMinutes:
            update.reminderMinutes !== undefined
              ? update.reminderMinutes
              : oldCard.reminderMinutes,
        };
      });

      return { previousCard };
    },
    onError: (_error, _update, context) => {
      cardCache.byId.setData({ cardPublicId }, context?.previousCard);
      showPopup({
        header: t`Unable to update due date`,
        message: t`Please try again later, or contact customer support.`,
        icon: "error",
      });
    },
    onSettled: async () => {
      await invalidateCard(cardCache, cardPublicId);
      await boardCache.invalidate();
    },
  });

  const handleBackdropClick = () => {
    const pendingIsNull = pendingDate === null || pendingDate === undefined;
    const dueIsNull = dueDate === null || dueDate === undefined;

    let dateChanged = false;
    if (pendingIsNull && !dueIsNull) {
      dateChanged = true;
    } else if (!pendingIsNull && dueIsNull) {
      dateChanged = true;
    } else if (!pendingIsNull && !dueIsNull) {
      if (pendingDate instanceof Date && dueDate instanceof Date) {
        dateChanged = pendingDate.getTime() !== dueDate.getTime();
      }
    }

    setIsOpen(false);

    if (dateChanged || pendingReminder !== reminderMinutes) {
      updateDueDate.mutate({
        cardPublicId,
        dueDate: pendingDate ?? null,
        reminderMinutes: pendingReminder,
      });
    }
  };

  return (
    <div className="relative flex w-full items-center text-left">
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={isLoading || disabled}
        className={`flex h-full w-full items-center rounded-[5px] border border-light-50 py-1 pl-2 text-left text-xs text-neutral-900 dark:border-dark-50 dark:text-dark-1000 ${disabled ? "cursor-not-allowed opacity-60" : "hover:border-light-300 hover:bg-light-200 dark:hover:border-dark-200 dark:hover:bg-dark-100"}`}
      >
        {isLoading ? (
          <div className="h-3 w-20 animate-pulse rounded bg-light-300 dark:bg-dark-300" />
        ) : dueDate ? (
          <span>{formatDueDate(dueDate, "MMM d, yyyy")}</span>
        ) : (
          <>
            <HiMiniPlus size={22} className="pr-2" />
            {t`Set due date`}
          </>
        )}
      </button>
      {isOpen && !disabled && (
        <>
          <div className="fixed inset-0 z-10" onClick={handleBackdropClick} />
          <div
            className="absolute top-full -left-8 z-20 mt-2 rounded-md border border-light-200 bg-light-50 shadow-lg dark:border-dark-200 dark:bg-dark-100"
            onClick={(e) => {
              e.stopPropagation();
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
            }}
          >
            <DueDateFields
              dueDate={pendingDate ?? null}
              reminderMinutes={pendingReminder}
              weekStartsOn={workspace.weekStartDay}
              onChange={(date, reminder) => {
                setPendingDate(date);
                setPendingReminder(reminder);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
