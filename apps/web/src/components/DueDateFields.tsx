import { t } from "@lingui/core/macro";
import { format } from "date-fns";

import DateSelector from "~/components/DateSelector";
import { hasTime, keepTime, withTime } from "~/utils/dueDate";

const fieldClasses =
  "block w-full rounded-md border-0 bg-transparent py-1 text-xs text-light-1000 ring-1 ring-light-600 ring-inset focus:ring-2 focus:ring-light-700 dark:text-dark-1000 dark:ring-dark-600 dark:[color-scheme:dark] dark:focus:ring-dark-700 [&>option]:bg-light-50 dark:[&>option]:bg-dark-200";

export function DueDateFields({
  dueDate,
  reminderMinutes,
  weekStartsOn,
  onChange,
}: {
  dueDate: Date | null;
  reminderMinutes: number | null;
  weekStartsOn: 0 | 1 | 6;
  onChange: (dueDate: Date | null, reminderMinutes: number | null) => void;
}) {
  const options = [
    { value: 0, label: t`At due time` },
    { value: 5, label: t`5 minutes before` },
    { value: 10, label: t`10 minutes before` },
    { value: 30, label: t`30 minutes before` },
    { value: 60, label: t`1 hour before` },
    { value: 120, label: t`2 hours before` },
    { value: 1440, label: t`1 day before` },
    { value: 2880, label: t`2 days before` },
    { value: 10080, label: t`1 week before` },
  ];
  // The API and MCP accept any number of minutes.
  if (
    reminderMinutes !== null &&
    !options.some(({ value }) => value === reminderMinutes)
  ) {
    options.push({
      value: reminderMinutes,
      label: t`${reminderMinutes} minutes before`,
    });
  }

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
          <label className="flex items-center gap-2">
            <span className="w-16 shrink-0">{t`Time`}</span>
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
          <label className="flex items-center gap-2">
            <span className="w-16 shrink-0">{t`Reminder`}</span>
            <select
              value={reminderMinutes ?? ""}
              onChange={(e) =>
                onChange(
                  dueDate,
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
              className={fieldClasses}
            >
              <option value="">{t`None`}</option>
              {options.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {reminderMinutes !== null && !hasTime(dueDate) && (
            <p>{t`Without a time, the card is due at 00:00.`}</p>
          )}
        </div>
      )}
    </div>
  );
}
