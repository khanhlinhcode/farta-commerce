import {
  HttpStatus,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type {
  AiChatResponse,
  AiCitation,
  AiProductReference,
} from "@farta/types";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { z } from "zod";

import { AiToolsService } from "../ai-tools/ai-tools.service";
import { ApiException } from "../common/api-exception";
import { isInternalPath } from "../common/internal-path";
import type { Environment } from "../config/environment";
import { RagCitationResolverService } from "../rag/retrieval/rag-citation-resolver.service";
import { AiConversationCredentialService } from "./ai-conversation-credential.service";
import { AiConversationService } from "./ai-conversation.service";

const outfitSchema = z
  .object({
    productSlug: z.string().max(120),
    slot: z.enum(["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "SHOES", "ACCESSORY"]),
    reasonCodes: z
      .array(
        z.enum([
          "CATEGORY_MATCH",
          "OCCASION_MATCH",
          "PALETTE_MATCH",
          "MATERIAL_MATCH",
          "BUDGET_MATCH",
          "AVAILABLE",
        ]),
      )
      .max(8),
  })
  .strict();

const unique = (values: readonly string[]) =>
  new Set(values).size === values.length;

const aiResponseSchema = z
  .object({
    requestId: z.string().min(8).max(128),
    conversationId: z.string().uuid(),
    status: z.enum(["completed", "clarification", "unavailable"]),
    route: z.enum(["agent", "clarification", "unsupported"]),
    message: z.string().min(1).max(2_000),
    products: z
      .array(z.object({ slug: z.string().max(120) }).passthrough())
      .max(12),
    citations: z
      .array(z.object({ citationId: z.string().min(1).max(100) }).passthrough())
      .max(8),
    outfit: z.array(outfitSchema).max(6).default([]),
    error: z
      .object({ code: z.string().max(80), message: z.string().max(300) })
      .nullable(),
  })
  .strict()
  .refine(
    (value) =>
      // Only an "unavailable" reply carries an error, and only a "completed"
      // reply may carry evidence.
      (value.status === "unavailable") === (value.error !== null) &&
      (value.status === "completed" ||
        value.products.length + value.citations.length + value.outfit.length ===
          0),
  )
  .refine((value) => {
    const slugs = value.products.map((product) => product.slug);
    return (
      unique(slugs) &&
      unique(value.citations.map((citation) => citation.citationId)) &&
      unique(value.outfit.map((item) => item.productSlug)) &&
      value.outfit.every((item) => slugs.includes(item.productSlug))
    );
  });

@Injectable()
export class AiGatewayService {
  private readonly enabled: boolean;
  private readonly serviceUrl: string;
  private readonly secret: string;
  private readonly timeoutMs: number;

  constructor(
    @Inject(ConfigService)
    config: ConfigService<Environment, true>,
    @Inject(AiConversationCredentialService)
    private readonly credentials: AiConversationCredentialService,
    @Inject(AiConversationService)
    private readonly conversations: AiConversationService,
    @Inject(AiToolsService) private readonly tools: AiToolsService,
    @Inject(RagCitationResolverService)
    private readonly citationResolver: RagCitationResolverService,
  ) {
    this.enabled = config.get("AI_ENABLED", { infer: true });
    this.serviceUrl = config
      .get("AI_SERVICE_URL", { infer: true })
      .replace(/\/$/, "");
    this.secret = config.get("AI_GATEWAY_SHARED_SECRET", { infer: true });
    this.timeoutMs = config.get("AI_REQUEST_TIMEOUT_MS", { infer: true });
  }

  async chat(
    message: string,
    conversationId: string | null | undefined,
    request: Request,
    response: Response,
    productSlug?: string,
  ): Promise<AiChatResponse> {
    if (!this.enabled) {
      return this.unavailable(
        String(request.id),
        conversationId ?? randomUUID(),
        "AI_DISABLED",
        "Trợ lý sản phẩm đang tạm tắt.",
      );
    }
    const owner = this.credentials.ownerReference(request, response);
    const conversation = await this.conversations.loadOrCreate(
      conversationId,
      owner,
    );

    // The page the shopper is on wins as "this item": the router reads the last.
    const selectedProductSlugs = productSlug
      ? [
          ...conversation.selectedProductSlugs.filter(
            (slug) => slug !== productSlug,
          ),
          productSlug,
        ].slice(-6)
      : conversation.selectedProductSlugs;

    const payload = JSON.stringify({
      requestId: String(request.id),
      conversationId: conversation.id,
      message: message.trim(),
      history: conversation.turns,
      selectedProductSlugs,
    });
    const path = "/v1/chat";
    const headers = this.sign("POST", path, payload);
    let body: unknown;
    try {
      const upstream = await fetch(`${this.serviceUrl}${path}`, {
        method: "POST",
        headers,
        body: payload,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!upstream.ok) throw new Error("AI service rejected the request.");
      body = await upstream.json();
    } catch {
      throw new ServiceUnavailableException(
        "AI Product Advisor is unavailable.",
      );
    }
    const checked = aiResponseSchema.safeParse(body);
    if (!checked.success) this.invalidResponse();
    const parsed = checked.data;
    if (
      parsed.requestId !== String(request.id) ||
      parsed.conversationId !== conversation.id
    ) {
      this.invalidResponse();
    }

    const products = await this.hydrateProducts(
      parsed.products.map((product) => product.slug),
    );
    const citations = await this.hydrateCitations(
      parsed.citations.map((citation) => citation.citationId),
    );
    const result: AiChatResponse = {
      requestId: parsed.requestId,
      conversationId: parsed.conversationId,
      status: parsed.status,
      route: parsed.route,
      message: parsed.message,
      products,
      citations,
      outfit: parsed.outfit,
      error: parsed.error,
    };
    // A look is built around the current item, so it stays the context. After
    // other answers the first (top) result becomes "this item".
    const context =
      parsed.outfit.length > 0 || products.length === 0
        ? selectedProductSlugs
        : products.map((product) => product.slug).reverse();
    await this.conversations.save(
      conversation,
      message,
      result.message,
      context,
    );
    return result;
  }

  private async hydrateProducts(
    slugs: readonly string[],
  ): Promise<AiProductReference[]> {
    // All or nothing: dropping one item would leave the message describing a
    // product the shopper cannot see.
    try {
      return await Promise.all(
        slugs.map(async (slug) => {
          const product = (await this.tools.details(slug)).products[0];
          if (!product) throw new Error("missing product");
          return product;
        }),
      );
    } catch {
      throw new ApiException(
        HttpStatus.BAD_GATEWAY,
        "AI_PRODUCT_STALE",
        "AI Product Advisor referenced a product that is no longer available.",
      );
    }
  }

  private invalidResponse(): never {
    throw new ApiException(
      HttpStatus.BAD_GATEWAY,
      "AI_RESPONSE_INVALID",
      "AI Product Advisor returned an invalid response.",
    );
  }

  private async hydrateCitations(
    citationIds: readonly string[],
  ): Promise<AiCitation[]> {
    let resolved;
    try {
      resolved = await this.citationResolver.resolveActive(
        "farta",
        citationIds,
      );
    } catch {
      throw new ApiException(
        HttpStatus.BAD_GATEWAY,
        "AI_CITATION_INVALID",
        "AI Product Advisor returned an invalid citation.",
      );
    }
    if (resolved.length !== citationIds.length) {
      throw new ApiException(
        HttpStatus.BAD_GATEWAY,
        "AI_CITATION_STALE",
        "AI Product Advisor returned a stale citation.",
      );
    }
    if (resolved.some((citation) => !isInternalPath(citation.canonicalPath))) {
      throw new ApiException(
        HttpStatus.BAD_GATEWAY,
        "AI_CITATION_INVALID",
        "AI Product Advisor returned an invalid citation.",
      );
    }
    return resolved.map((citation) => ({
      citationId: citation.citationId,
      sourceType: citation.sourceType,
      sourceId: citation.sourceId,
      title: citation.title,
      canonicalPath: citation.canonicalPath,
      excerpt: citation.excerpt,
      sourceVersion: citation.sourceVersion,
      sourceUpdatedAt: citation.sourceUpdatedAt,
    }));
  }

  private sign(
    method: string,
    path: string,
    body: string,
  ): Record<string, string> {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const nonce = randomBytes(32).toString("base64url");
    const audience = "farta-ai-service";
    const payload = [timestamp, nonce, audience, method, path, body].join(".");
    const signature = createHmac("sha256", this.secret)
      .update(payload)
      .digest("base64url");
    return {
      accept: "application/json",
      "content-type": "application/json",
      "x-farta-ai-timestamp": timestamp,
      "x-farta-ai-nonce": nonce,
      "x-farta-ai-audience": audience,
      "x-farta-ai-signature": signature,
    };
  }

  private unavailable(
    requestId: string,
    conversationId: string,
    code: string,
    message: string,
  ): AiChatResponse {
    return {
      requestId,
      conversationId,
      status: "unavailable",
      route: "unsupported",
      message,
      products: [],
      citations: [],
      outfit: [],
      error: { code, message },
    };
  }
}
