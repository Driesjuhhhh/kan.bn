import { t } from "@lingui/core/macro";

/** Checkbox options; also lists offsets set through the API or MCP. */
export function reminderOptions(selected: number[]) {
  const options = [
    { value: 0, label: t`At due time` },
    { value: 5, label: t`5 minutes before` },
    { value: 10, label: t`10 minutes before` },
    { value: 15, label: t`15 minutes before` },
    { value: 30, label: t`30 minutes before` },
    { value: 60, label: t`1 hour before` },
    { value: 120, label: t`2 hours before` },
    { value: 1440, label: t`1 day before` },
    { value: 2880, label: t`2 days before` },
    { value: 10080, label: t`1 week before` },
  ];
  for (const minutes of selected)
    if (!options.some(({ value }) => value === minutes))
      options.push({ value: minutes, label: t`${minutes} minutes before` });

  return options.sort((a, b) => a.value - b.value);
}

export function toggleReminder(selected: number[], minutes: number) {
  const next = selected.includes(minutes)
    ? selected.filter((m) => m !== minutes)
    : [...selected, minutes].sort((a, b) => a - b);
  return next.length ? next : null;
}
