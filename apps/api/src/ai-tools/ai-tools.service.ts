import { Inject, Injectable } from "@nestjs/common";
import type {
  AiAvailability,
  AiProductReference,
  AiToolResponse,
  CompleteLookContext,
  RecommendationResult,
} from "@farta/types";

import { ProductsService } from "../products/products.service";
import type {
  CompleteLookToolDto,
  ProductAvailabilityToolDto,
  RelatedProductsToolDto,
  SearchProductsToolDto,
} from "./dto/ai-tool.dto";
import {
  normalizeCatalogDimension,
  normalizeCatalogSize,
} from "./ai-tool-normalization";

type PublicProduct = Awaited<ReturnType<ProductsService["getPublicBySlug"]>>;

@Injectable()
export class AiToolsService {
  constructor(
    @Inject(ProductsService) private readonly products: ProductsService,
  ) {}

  async search(input: SearchProductsToolDto): Promise<AiToolResponse> {
    const result = await this.products.listPublic({
      ...(input.keyword !== undefined ? { q: input.keyword } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.color !== undefined ? { color: input.color } : {}),
      ...(input.size !== undefined ? { size: input.size } : {}),
      ...(input.minPrice !== undefined ? { minPrice: input.minPrice } : {}),
      ...(input.maxPrice !== undefined ? { maxPrice: input.maxPrice } : {}),
      ...(input.availability !== undefined ? { availability: input.availability } : {}),
      sort: "newest",
      page: 1,
      limit: input.limit,
    });
    return { tool: "search_products", products: result.items.map((product) => this.toReference(product)) };
  }

  async details(slug: string): Promise<AiToolResponse> {
    const product = await this.products.getPublicBySlug(slug);
    return { tool: "get_product_details", products: [this.toReference(product)] };
  }

  async availability(input: ProductAvailabilityToolDto): Promise<AiToolResponse> {
    const product = await this.products.getPublicBySlug(input.slug);
    const color = normalizeCatalogDimension(input.color);
    const size = normalizeCatalogSize(input.size);
    const variants = product.variants.filter(
      (variant) => (!color || normalizeCatalogDimension(variant.color) === color) &&
        (!size || normalizeCatalogSize(variant.size) === size),
    );
    const variant = variants[0];
    if (variants.length !== 1 || !variant) {
      return {
        tool: "get_product_availability", products: [],
        availabilityResolution: { status: variants.length === 0 ? "NOT_FOUND" : "AMBIGUOUS", productSlug: product.slug, color, size, availability: null },
      };
    }
    return {
      tool: "get_product_availability",
      products: [this.toReference({ ...product, variants })],
      availabilityResolution: { status: "MATCHED", productSlug: product.slug, color, size, availability: variant.availability },
    };
  }

  async related(input: RelatedProductsToolDto): Promise<AiToolResponse> {
    const anchor = await this.products.getPublicBySlug(input.slug);
    const result = await this.products.listPublic({
      ...(input.category !== undefined ? { category: input.category } : {}),
      page: 1,
      limit: Math.min(input.limit * 2, 12),
      sort: "newest",
    });
    const products = result.items.filter((item) => item.slug !== anchor.slug).slice(0, input.limit).map((item) => this.toReference(item));
    return { tool: "related_products", products, recommendations: products.map((product, index) => this.recommendation(product, index, "CATEGORY_MATCH")) };
  }

  async completeLook(input: CompleteLookToolDto): Promise<AiToolResponse> {
    const anchor = input.anchorProductSlug ? await this.products.getPublicBySlug(input.anchorProductSlug) : null;
    const result = await this.products.listPublic({
      ...(input.anchorCategory !== undefined
        ? { category: input.anchorCategory }
        : {}),
      ...(input.maxBudgetVnd !== undefined
        ? { maxPrice: input.maxBudgetVnd }
        : {}),
      page: 1,
      limit: Math.min(input.limit * 2, 12),
      sort: "newest",
    });
    const products = result.items.filter((item) => item.slug !== anchor?.slug).slice(0, input.limit).map((item) => this.toReference(item));
    const context: CompleteLookContext = input;
    return { tool: "complete_look", products, recommendations: products.map((product, index) => this.recommendation(product, index, context.occasion ? "OCCASION_MATCH" : "AVAILABLE")) };
  }

  private recommendation(product: AiProductReference, index: number, reason: RecommendationResult["reasonCodes"][number]): RecommendationResult {
    return { product, score: Math.max(1, 10 - index), reasonCodes: [reason], evidenceCodes: ["PUBLIC_ACTIVE_PRODUCT", "SEMANTIC_AVAILABILITY"], availability: product.availability, source: "CONTENT" };
  }

  private toReference(product: PublicProduct): AiProductReference {
    const availability = this.overallAvailability(product.variants.map((variant) => variant.availability));
    return { id: product.id, slug: product.slug, name: product.name, shortDescription: product.shortDescription, imageUrl: product.coverMedia?.secureUrl ?? null, priceVnd: product.price.min, maxPriceVnd: product.price.max, availability, variants: product.variants.map((variant) => ({ id: variant.id, color: variant.color, colorCode: variant.colorCode, size: variant.size, priceVnd: variant.price, compareAtPriceVnd: variant.compareAtPrice, availability: variant.availability })) };
  }

  private overallAvailability(variants: ReadonlyArray<AiAvailability>): AiAvailability {
    if (variants.includes("IN_STOCK")) return "IN_STOCK";
    if (variants.includes("LOW_STOCK")) return "LOW_STOCK";
    return "OUT_OF_STOCK";
  }
}
