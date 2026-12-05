import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AccountPanel } from "./account-panel";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => mocks,
  useSearchParams: () => new URLSearchParams(),
}));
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

describe("AccountPanel orders", () => {
  afterEach(() => vi.restoreAllMocks());

  it("renders the real orders route content instead of placeholder copy", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      if (String(input).includes("/auth/customer/me")) {
        return new Response(
          JSON.stringify({
            user: {
              id: "customer-1",
              displayName: "Mai",
              email: "mai@example.test",
              onboardingCompleted: true,
            },
          }),
          { status: 200 },
        );
      }
      if (String(input).includes("/orders")) {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
      }
      return new Response(null, { status: 404 });
    });
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <AccountPanel section="orders" />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "Chưa có đơn hàng" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Khi bạn đặt hàng, lịch sử thật sẽ xuất hiện tại đây."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Phase 4/i)).not.toBeInTheDocument();
  });
});
