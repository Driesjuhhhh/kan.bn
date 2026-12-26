import { describe, expect, it } from "vitest";

import { hasTime, isOverdue, keepTime, withTime } from "./dueDate";

describe("due date helpers", () => {
  const day = new Date(2026, 4, 10);

  it("sets and clears a time", () => {
    expect(withTime(day, "14:30")).toEqual(new Date(2026, 4, 10, 14, 30));
    expect(hasTime(withTime(withTime(day, "14:30"), ""))).toBe(false);
  });

  it("keeps the time when moving to another day", () => {
    const from = new Date(2026, 4, 1, 9, 15).toISOString();
    expect(keepTime(day, from)).toEqual(new Date(2026, 4, 10, 9, 15));
    expect(keepTime(day, null)).toEqual(day);
  });

  it("is overdue after the time, or after the day without one", () => {
    const now = new Date(2026, 4, 10, 12);
    expect(isOverdue(day, now)).toBe(false);
    expect(isOverdue(new Date(2026, 4, 9), now)).toBe(true);
    expect(isOverdue(new Date(2026, 4, 10, 11), now)).toBe(true);
    expect(isOverdue(new Date(2026, 4, 10, 13), now)).toBe(false);
  });
});
