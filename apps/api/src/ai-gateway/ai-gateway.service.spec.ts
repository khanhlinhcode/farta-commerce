import type { ConfigService } from "@nestjs/config";
import type { Request, Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AiToolsService } from "../ai-tools/ai-tools.service";
import type { Environment } from "../config/environment";
import type { RagCitationResolverService } from "../rag/retrieval/rag-citation-resolver.service";
import type { AiConversationCredentialService } from "./ai-conversation-credential.service";
import type { AiConversationService } from "./ai-conversation.service";
import { AiGatewayService } from "./ai-gateway.service";

const conversationId = "00000000-0000-4000-8000-000000000001";
const citationId = `citation:ragchunk_${"a".repeat(64)}`;

const defaults = () => ({
  turns: [] as Array<{ role: "user" | "assistant"; content: string }>,
  selectedProductSlugs: [] as string[],
});

function service(
  resolveActive: ReturnType<typeof vi.fn>,
  options: {
    details?: ReturnType<typeof vi.fn>;
    save?: ReturnType<typeof vi.fn>;
    selectedProductSlugs?: string[];
  } = {},
): AiGatewayService {
  const values = {
    AI_ENABLED: true,
    AI_SERVICE_URL: "http://ai.local",
    AI_GATEWAY_SHARED_SECRET: "g".repeat(32),
    AI_REQUEST_TIMEOUT_MS: 1_000,
  };
  const config = {
    get: vi.fn((key: keyof typeof values) => values[key]),
  } as unknown as ConfigService<Environment, true>;
  const credentials = {
    ownerReference: vi.fn().mockReturnValue("guest:test"),
  } as unknown as AiConversationCredentialService;
  const conversations = {
    loadOrCreate: vi.fn().mockResolvedValue({
      id: conversationId,
      owner: "a".repeat(64),
      ...defaults(),
      selectedProductSlugs: options.selectedProductSlugs ?? [],
    }),
    save: options.save ?? vi.fn().mockResolvedValue(undefined),
  } as unknown as AiConversationService;
  const tools = {
    details:
      options.details ??
      vi.fn(async (slug: string) => ({
        products: [{ slug, name: `Authoritative ${slug}` }],
      })),
  } as unknown as AiToolsService;
  const citations = { resolveActive } as unknown as RagCitationResolverService;
  return new AiGatewayService(
    config,
    credentials,
    conversations,
    tools,
    citations,
  );
}

describe("AiGatewayService citation boundary", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("replaces all model-supplied citation metadata with active API records", async () => {
    const resolveActive = vi.fn().mockResolvedValue([
      {
        citationId,
        sourceType: "SHIPPING_POLICY",
        sourceId: "shipping-authoritative",
        title: "Chính sách giao hàng đã xác thực",
        canonicalPath: "/policies/shipping",
        chunkId: `ragchunk_${"a".repeat(64)}`,
        chunkOrdinal: 0,
        excerpt: "Nội dung lấy lại từ bản ghi ACTIVE/PUBLIC.",
        sourceVersion: "shipping-v2",
        sourceUpdatedAt: "2026-10-25T00:00:00.000Z",
        contentTrust: "UNTRUSTED_PUBLIC_CONTENT",
      },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            requestId: "request-12345678",
            conversationId,
            status: "completed",
            route: "agent",
            message: "Xem nguồn tham khảo.",
            products: [],
            citations: [
              {
                citationId,
                title: "MODEL FABRICATED TITLE",
                canonicalPath: "https://unsafe.example",
              },
            ],
            error: null,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    const result = await service(resolveActive).chat(
      "Chính sách giao hàng?",
      conversationId,
      { id: "request-12345678" } as Request,
      {} as Response,
    );

    expect(resolveActive).toHaveBeenCalledWith("farta", [citationId]);
    expect(result.citations).toEqual([
      {
        citationId,
        sourceType: "SHIPPING_POLICY",
        sourceId: "shipping-authoritative",
        title: "Chính sách giao hàng đã xác thực",
        canonicalPath: "/policies/shipping",
        excerpt: "Nội dung lấy lại từ bản ghi ACTIVE/PUBLIC.",
        sourceVersion: "shipping-v2",
        sourceUpdatedAt: "2026-10-25T00:00:00.000Z",
      },
    ]);
  });

  it("fails closed when a citation is no longer ACTIVE/PUBLIC", async () => {
    const resolveActive = vi.fn().mockResolvedValue([]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            requestId: "request-12345678",
            conversationId,
            status: "completed",
            route: "agent",
            message: "Xem nguồn tham khảo.",
            products: [],
            citations: [{ citationId }],
            error: null,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      ),
    );

    await expect(
      service(resolveActive).chat(
        "Chính sách giao hàng?",
        conversationId,
        { id: "request-12345678" } as Request,
        {} as Response,
      ),
    ).rejects.toMatchObject({
      response: { code: "AI_CITATION_STALE" },
    });
  });
});

function upstream(body: Record<string, unknown>) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        requestId: "request-12345678",
        conversationId,
        status: "completed",
        route: "agent",
        message: "Gợi ý phối đồ.",
        products: [],
        citations: [],
        error: null,
        ...body,
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const send = (gateway: AiGatewayService, productSlug?: string) =>
  gateway.chat(
    "Phối đồ với mẫu này",
    conversationId,
    { id: "request-12345678" } as Request,
    {} as Response,
    productSlug,
  );

describe("AiGatewayService product boundary", () => {
  afterEach(() => vi.unstubAllGlobals());
  const noCitations = () => vi.fn().mockResolvedValue([]);

  it("rehydrates outfit items and keeps the anchor as conversation context", async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const fetchMock = upstream({
      products: [{ slug: "trousers", name: "MODEL NAME" }],
      outfit: [
        { productSlug: "trousers", slot: "BOTTOM", reasonCodes: ["AVAILABLE"] },
      ],
    });

    const result = await send(
      service(noCitations(), { save, selectedProductSlugs: ["older"] }),
      "tee",
    );

    const sent = JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string);
    expect(sent.selectedProductSlugs).toEqual(["older", "tee"]);
    expect(result.products).toEqual([
      { slug: "trousers", name: "Authoritative trousers" },
    ]);
    expect(result.outfit).toEqual([
      { productSlug: "trousers", slot: "BOTTOM", reasonCodes: ["AVAILABLE"] },
    ]);
    expect(save.mock.calls[0]?.[3]).toEqual(["older", "tee"]);
  });

  it("fails closed when one of several products no longer hydrates", async () => {
    upstream({ products: [{ slug: "tee" }, { slug: "gone" }] });
    const details = vi.fn(async (slug: string) => {
      if (slug === "gone") throw new Error("not found");
      return { products: [{ slug }] };
    });

    await expect(
      send(service(noCitations(), { details })),
    ).rejects.toMatchObject({ response: { code: "AI_PRODUCT_STALE" } });
  });

  it.each([
    [
      "an unavailable reply with products",
      {
        status: "unavailable",
        error: { code: "X", message: "x" },
        products: [{ slug: "tee" }],
      },
    ],
    ["an unavailable reply without an error", { status: "unavailable" }],
    [
      "a completed reply carrying an error",
      { error: { code: "X", message: "x" } },
    ],
    [
      "a clarification with products",
      { status: "clarification", products: [{ slug: "tee" }] },
    ],
    ["duplicate products", { products: [{ slug: "tee" }, { slug: "tee" }] }],
    [
      "an outfit item without a product",
      { outfit: [{ productSlug: "ghost", slot: "TOP", reasonCodes: [] }] },
    ],
  ])("rejects %s", async (_label, body) => {
    upstream(body);

    await expect(send(service(noCitations()))).rejects.toMatchObject({
      response: { code: "AI_RESPONSE_INVALID" },
    });
  });

  it("rejects a stored citation whose path is not a plain internal path", async () => {
    upstream({ citations: [{ citationId }] });
    const resolveActive = vi
      .fn()
      .mockResolvedValue([{ citationId, canonicalPath: "/help/%2e%2e/admin" }]);

    await expect(send(service(resolveActive))).rejects.toMatchObject({
      response: { code: "AI_CITATION_INVALID" },
    });
  });
});
