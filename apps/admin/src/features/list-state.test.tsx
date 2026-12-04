import { describe, expect, it } from "vitest";

import { parseAdminListState, updateAdminListState } from "./list-state";

describe("admin URL list state", () => {
  it("validates defaults and preserves filters", () => {
    expect(parseAdminListState(new URLSearchParams("page=0&q=shoes&status=ACTIVE"))).toEqual({
      page: 1,
      q: "shoes",
      status: "ACTIVE",
      category: "",
    });
  });

  it("resets page when a filter changes", () => {
    const current = new URLSearchParams("page=3&q=shoes");
    const next = updateAdminListState(current, "q", "boots");
    expect(next.toString()).toBe("page=1&q=boots");
  });
});
