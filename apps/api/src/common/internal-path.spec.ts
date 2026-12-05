import { describe, expect, it } from "vitest";

import { isInternalPath } from "./internal-path";

describe("isInternalPath", () => {
  it.each(["/", "/help/shipping", "/product/farta-tee", "/category/ao-thun/"])(
    "accepts %s",
    (path) => expect(isInternalPath(path)).toBe(true),
  );

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil",
    "/help?x=1",
    "/help#x",
    "/help/../admin",
    "/help/%2e%2e",
    "/help/\u0000",
    "/help shipping",
    "help",
    `/${"a".repeat(500)}`,
  ])("rejects %j", (path) => expect(isInternalPath(path)).toBe(false));
});
