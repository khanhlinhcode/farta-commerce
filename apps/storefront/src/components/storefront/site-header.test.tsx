import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import type * as ReactQuery from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SiteHeader } from "./site-header";

const mocks = vi.hoisted(() => ({ pathname: "/shop" }));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@tanstack/react-query", async () => {
  const actual = await vi.importActual<typeof ReactQuery>(
    "@tanstack/react-query",
  );
  return {
    ...actual,
    useQuery: ({ queryKey }: { queryKey: string[] }) => ({
      data: queryKey[0] === "cart" ? { itemCount: 0 } : { items: [] },
    }),
  };
});

describe("SiteHeader dialogs", () => {
  beforeEach(() => {
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    });
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function renderHeader() {
    const client = new QueryClient();
    return render(
      <QueryClientProvider client={client}>
        <SiteHeader />
      </QueryClientProvider>,
    );
  }

  it("restores menu trigger focus on Escape and wraps Tab in both directions", () => {
    renderHeader();
    const trigger = screen.getByRole("button", { name: "Mở menu" });
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Menu di động" });
    const close = screen.getByRole("button", { name: "Đóng menu" });
    close.focus();
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(screen.getByRole("link", { name: /Đăng nhập/ })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "Tab" });
    close.focus();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(trigger).toHaveFocus();
  });

  it("restores search trigger focus on close", () => {
    renderHeader();
    const trigger = screen.getByRole("button", { name: "Mở tìm kiếm" });
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Tìm trong FARTA" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(trigger).toHaveFocus();
  });
});
