import { t } from "@lingui/core/macro";
import { useState } from "react";

import Button from "~/components/Button";
import { DueDateFields } from "~/components/DueDateFields";
import { useModal } from "~/providers/modal";

export function CardDueDateModal({
  dueDate,
  reminderMinutes,
  weekStartsOn,
  onSave,
}: {
  dueDate: string | null | undefined;
  reminderMinutes: number[] | null | undefined;
  weekStartsOn: 0 | 1 | 6;
  onSave: (dueDate: Date | null, reminderMinutes: number[] | null) => void;
}) {
  const { closeModal } = useModal();
  const [value, setValue] = useState(() => ({
    dueDate: dueDate ? new Date(dueDate) : null,
    reminderMinutes: reminderMinutes ?? null,
  }));

  return (
    <div className="flex flex-col items-center p-4">
      <h2 className="w-full text-sm font-semibold text-neutral-900 dark:text-dark-1000">
        {t`Set due date`}
      </h2>
      <DueDateFields
        {...value}
        weekStartsOn={weekStartsOn}
        onChange={(dueDate, reminderMinutes) =>
          setValue({ dueDate, reminderMinutes })
        }
      />
      <div className="flex w-full justify-end">
        <Button
          size="sm"
          onClick={() => {
            onSave(value.dueDate, value.reminderMinutes);
            closeModal();
          }}
        >
          {t`Save`}
        </Button>
      </div>
    </div>
  );
}
