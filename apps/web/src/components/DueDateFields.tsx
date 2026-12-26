import { t } from "@lingui/core/macro";
import { format } from "date-fns";

import DateSelector from "~/components/DateSelector";
import { hasTime, keepTime, withTime } from "~/utils/dueDate";
import { reminderOptions, toggleReminder } from "./reminderOptions";

const fieldClasses =
  "block w-full rounded-md border-0 bg-transparent py-1 text-xs text-light-1000 ring-1 ring-light-600 ring-inset focus:ring-2 focus:ring-light-700 dark:text-dark-1000 dark:ring-dark-600 dark:[color-scheme:dark] dark:focus:ring-dark-700 [&>option]:bg-light-50 dark:[&>option]:bg-dark-200";

export function DueDateFields({
  dueDate,
  reminderMinutes,
  showReminder = true,
  weekStartsOn,
  onChange,
}: {
  dueDate: Date | null;
  reminderMinutes: number[] | null;
  /** False where reminders have their own field. */
  showReminder?: boolean;
  weekStartsOn: 0 | 1 | 6;
  onChange: (dueDate: Date | null, reminderMinutes: number[] | null) => void;
}) {
  const selected = reminderMinutes ?? [];

  return (
    <div className="w-[250px]">
      <DateSelector
        selectedDate={dueDate}
        weekStartsOn={weekStartsOn}
        onDateSelect={(date) =>
          onChange(
            date ? keepTime(date, dueDate) : null,
            date ? reminderMinutes : null,
          )
        }
      />
      {dueDate && (
        <div className="space-y-2 px-4 pb-4 text-xs text-light-900 dark:text-dark-900">
          <label className="block space-y-1">
            <span>{t`Time`}</span>
            {/* Uncontrolled: a half-typed time must not be overwritten. */}
            <input
              key={format(dueDate, "yyyy-MM-dd")}
              type="time"
              defaultValue={hasTime(dueDate) ? format(dueDate, "HH:mm") : ""}
              onChange={(e) =>
                onChange(withTime(dueDate, e.target.value), reminderMinutes)
              }
              className={fieldClasses}
            />
          </label>
          {showReminder && (
            <fieldset className="space-y-1">
              <legend className="mb-1">{t`Reminder`}</legend>
              <div className="max-h-32 space-y-1 overflow-y-auto">
                {reminderOptions(selected).map(({ value, label }) => (
                  <label key={value} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={selected.includes(value)}
                      onChange={() =>
                        onChange(dueDate, toggleReminder(selected, value))
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {showReminder && selected.length > 0 && !hasTime(dueDate) && (
            <p>{t`Without a time, the card is due at 00:00.`}</p>
          )}
        </div>
      )}
    </div>
  );
}
