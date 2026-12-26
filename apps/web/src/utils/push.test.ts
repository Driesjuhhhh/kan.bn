import { describe, expect, it } from "vitest";

import { pushSyncAction } from "./push";

describe("pushSyncAction", () => {
  const on = {
    push: true,
    permission: "granted" as const,
    isSubscribed: false,
    isOff: false,
  };

  it("resubscribes after a logout, unless this device was turned off", () => {
    expect(pushSyncAction(on)).toBe("subscribe");
    expect(pushSyncAction({ ...on, isOff: true })).toBeNull();
    expect(pushSyncAction({ ...on, permission: "default" })).toBeNull();
    expect(pushSyncAction({ ...on, isSubscribed: true })).toBe("save");
  });

  it("drops a subscription when the user has push off", () => {
    const off = { ...on, push: false };
    expect(pushSyncAction({ ...off, isSubscribed: true })).toBe("unsubscribe");
    expect(pushSyncAction(off)).toBeNull();
  });
});
