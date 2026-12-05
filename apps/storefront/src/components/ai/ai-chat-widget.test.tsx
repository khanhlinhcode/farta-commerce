import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiClientError } from "@/lib/api-client";

import { AiChatWidget } from "./ai-chat-widget";

const mocks = vi.hoisted(() => ({
  pathname: "/shop",
  sendAiMessage: vi.fn(),
}));

vi.mock("next/navigation", () => ({ usePathname: () => mocks.pathname }));
vi.mock("@/lib/ai-client", () => ({ sendAiMessage: mocks.sendAiMessage }));

describe("AiChatWidget", () => {
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    });
    mocks.pathname = "/shop";
    mocks.sendAiMessage.mockReset();
  });

  afterEach(cleanup);

  it("does not cover transactional routes", () => {
    mocks.pathname = "/checkout";
    render(<AiChatWidget />);
    expect(
      screen.queryByRole("button", { name: "Mở FARTA Product Advisor" }),
    ).not.toBeInTheDocument();
  });

  it("sends a suggested public-product query and renders the safe response", async () => {
    mocks.sendAiMessage.mockResolvedValue({
      requestId: "request-123",
      conversationId: "00000000-0000-4000-8000-000000000001",
      status: "completed",
      route: "agent",
      message: "FARTA tìm thấy 1 sản phẩm phù hợp.",
      products: [],
      citations: [
        {
          citationId: `citation:ragchunk_${"a".repeat(64)}`,
          sourceType: "PRODUCT",
          sourceId: "farta-essential-tee",
          title: "FARTA Essential Tee",
          canonicalPath: "/product/farta-essential-tee",
          excerpt: "Áo cotton phom relaxed từ catalog công khai.",
          sourceVersion: "v1",
          sourceUpdatedAt: "2026-10-25T00:00:00.000Z",
        },
      ],
      error: null,
    });
    render(<AiChatWidget />);
    fireEvent.click(
      screen.getByRole("button", { name: "Mở FARTA Product Advisor" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Tìm áo màu đen size M" }),
    );

    await waitFor(() =>
      expect(
        screen.getByText("FARTA tìm thấy 1 sản phẩm phù hợp."),
      ).toBeVisible(),
    );
    expect(mocks.sendAiMessage).toHaveBeenCalledWith(
      {
        message: "Tìm áo màu đen size M",
        conversationId: null,
      },
      expect.any(AbortSignal),
    );
    expect(
      screen.getByText("Trợ lý FARTA · dữ liệu đã xác minh"),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "FARTA Essential Tee" }),
    ).toHaveAttribute("href", "/product/farta-essential-tee");
    expect(
      screen.getByText("Áo cotton phom relaxed từ catalog công khai."),
    ).toBeVisible();
  });

  it("labels live generated advice and renders authoritative catalog results", async () => {
    mocks.sendAiMessage.mockResolvedValue({
      requestId: "request-123",
      conversationId: "00000000-0000-4000-8000-000000000001",
      status: "completed",
      route: "agent",
      message: "Một gợi ý phối đồ đã được xác minh theo catalog.",
      products: [],
      citations: [],
      error: null,
    });
    render(<AiChatWidget />);
    fireEvent.click(
      screen.getByRole("button", { name: "Mở FARTA Product Advisor" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Tìm sản phẩm màu kem" }),
    );
    expect(
      await screen.findByText("Trợ lý FARTA · dữ liệu đã xác minh"),
    ).toBeVisible();
  });

  it("offers one explicit retry control after a network failure", async () => {
    mocks.sendAiMessage
      .mockRejectedValueOnce(new TypeError("network failed"))
      .mockResolvedValueOnce({
        requestId: "request-123",
        conversationId: "00000000-0000-4000-8000-000000000001",
        status: "clarification",
        route: "clarification",
        message: "Bạn muốn ưu tiên màu nào?",
        products: [],
        citations: [],
        error: null,
      });
    render(<AiChatWidget />);
    fireEvent.click(
      screen.getByRole("button", { name: "Mở FARTA Product Advisor" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Tìm áo màu đen size M" }),
    );
    const retry = await screen.findByRole("button", {
      name: "Thử lại yêu cầu gần nhất",
    });
    fireEvent.click(retry);
    expect(await screen.findByText("Bạn muốn ưu tiên màu nào?")).toBeVisible();
    expect(mocks.sendAiMessage).toHaveBeenCalledTimes(2);
    expect(
      screen.queryByRole("button", { name: "Thử lại yêu cầu gần nhất" }),
    ).not.toBeInTheDocument();
  });

  it("does not offer a retry for a policy refusal", async () => {
    mocks.sendAiMessage.mockResolvedValue({
      requestId: "request-123",
      conversationId: "00000000-0000-4000-8000-000000000001",
      status: "unavailable",
      route: "unsupported",
      message: "Trợ lý chỉ hỗ trợ tư vấn sản phẩm công khai.",
      products: [],
      citations: [],
      error: {
        code: "AI_SCOPE_UNSUPPORTED",
        message: "Yêu cầu nằm ngoài phạm vi chỉ đọc.",
      },
    });
    render(<AiChatWidget />);
    fireEvent.click(
      screen.getByRole("button", { name: "Mở FARTA Product Advisor" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Tìm áo màu đen size M" }),
    );
    expect(
      await screen.findByText("Trợ lý chỉ hỗ trợ tư vấn sản phẩm công khai."),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Thử lại yêu cầu gần nhất" }),
    ).not.toBeInTheDocument();
  });

  it("restores focus to the trigger after keyboard dismissal", async () => {
    render(<AiChatWidget />);
    const trigger = screen.getByRole("button", {
      name: "Mở FARTA Product Advisor",
    });
    fireEvent.click(trigger);
    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { bubbles: true, cancelable: true }),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  const reply = (overrides: Record<string, unknown> = {}) => ({
    requestId: "request-123",
    conversationId: "00000000-0000-4000-8000-000000000001",
    status: "completed",
    route: "agent",
    message: "Gợi ý phối đồ:\n• Quần/chân váy: FARTA Trousers",
    products: [
      {
        id: "p-1",
        slug: "trousers",
        name: "FARTA Trousers",
        shortDescription: null,
        imageUrl: null,
        priceVnd: 699_000,
        maxPriceVnd: 699_000,
        availability: "IN_STOCK",
        variants: [],
      },
    ],
    citations: [],
    outfit: [
      {
        productSlug: "trousers",
        slot: "BOTTOM",
        reasonCodes: ["AVAILABLE", "OCCASION_MATCH"],
      },
    ],
    error: null,
    ...overrides,
  });

  const open = () =>
    fireEvent.click(
      screen.getByRole("button", { name: "Mở FARTA Product Advisor" }),
    );

  it("styles the product being viewed and labels each outfit slot", async () => {
    mocks.pathname = "/product/farta-essential-tee";
    mocks.sendAiMessage.mockResolvedValue(reply());
    render(<AiChatWidget />);
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Phối đồ với mẫu này" }),
    );

    expect(
      await screen.findByText("Quần/chân váy · hợp dịp mặc"),
    ).toBeVisible();
    expect(mocks.sendAiMessage).toHaveBeenCalledWith(
      {
        message: "Phối đồ với mẫu này",
        conversationId: null,
        productSlug: "farta-essential-tee",
      },
      expect.any(AbortSignal),
    );
  });

  it("starts a new conversation when the stored one has expired", async () => {
    mocks.sendAiMessage
      .mockResolvedValueOnce(reply())
      .mockRejectedValueOnce(
        new ApiClientError({ error: { message: "gone" } } as never, 404),
      )
      .mockResolvedValueOnce(reply({ message: "Cuộc trò chuyện mới." }));
    render(<AiChatWidget />);
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Phối đồ đi làm dưới 2 triệu" }),
    );
    await screen.findByText("Quần/chân váy · hợp dịp mặc");
    const input = screen.getByLabelText("Câu hỏi về sản phẩm");
    fireEvent.change(input, { target: { value: "còn hàng không" } });
    fireEvent.submit(input.closest("form")!);

    expect(await screen.findByText("Cuộc trò chuyện mới.")).toBeVisible();
    expect(mocks.sendAiMessage.mock.calls[2]?.[0]).toEqual({
      message: "còn hàng không",
      conversationId: null,
    });
  });

  it("explains a rate limit without offering an immediate retry", async () => {
    mocks.sendAiMessage.mockRejectedValue(
      new ApiClientError({ error: { message: "slow down" } } as never, 429),
    );
    render(<AiChatWidget />);
    open();
    fireEvent.click(
      screen.getByRole("button", { name: "Tìm áo màu đen size M" }),
    );

    expect(await screen.findByText(/gửi hơi nhanh/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Thử lại yêu cầu gần nhất" }),
    ).not.toBeInTheDocument();
  });
});
