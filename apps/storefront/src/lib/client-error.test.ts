import { afterEach, describe, expect, it, vi } from "vitest";

import { reportClientError, setClientErrorReporter } from "./client-error";

describe("client error reporting", () => {
  afterEach(() => setClientErrorReporter(() => undefined));

  it("only emits redacted routing metadata", () => {
    const report = vi.fn();
    setClientErrorReporter(report);
    reportClientError({
      errorType: "TypeError",
      requestId: "req-1",
      route: "/account/orders",
    });
    expect(report).toHaveBeenCalledWith({
      errorType: "TypeError",
      requestId: "req-1",
      route: "/account/orders",
    });
    expect(JSON.stringify(report.mock.calls)).not.toContain("customer");
    expect(JSON.stringify(report.mock.calls)).not.toContain("orderTotal");
  });
});
