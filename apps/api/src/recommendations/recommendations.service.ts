import { Inject, Injectable } from "@nestjs/common";
import type { AiAvailability, AiProductReference } from "@farta/types";

import { ProductsService } from "../products/products.service";
import { rankRecommendations } from "./recommendation-ranking";
import type {
  RecommendationCandidate,
  RecommendationContext,
  RecommendationResult,
} from "./recommendation.types";

@Injectable()
export class RecommendationsService {
  constructor(
    @Inject(ProductsService)
    private readonly products: ProductsService,
  ) {}

  async getRecommendations(
    context: RecommendationContext,
  ): Promise<RecommendationResult[]> {
    const page = await this.products.listPublic({
      ...(context.category ? { category: context.category } : {}),
      ...(context.query ? { q: context.query } : {}),
      ...(context.budgetVnd !== undefined
        ? { maxPrice: context.budgetVnd }
        : {}),
      page: 1,
      limit: Math.min(Math.max(context.limit * 3, 1), 60),
      sort: "newest",
    });
    return rankRecommendations(context, page.items.map(toCandidate));
  }
}

function toCandidate(product: Awaited<ReturnType<ProductsService["listPublic"]>>["items"][number]): RecommendationCandidate {
  const availability = overallAvailability(
    product.variants.map((variant) => variant.availability),
  );
  const reference: AiProductReference = {
    id: product.id,
    slug: product.slug,
    name: product.name,
    shortDescription: product.shortDescription,
    imageUrl: product.coverMedia?.secureUrl ?? null,
    priceVnd: product.price.min,
    maxPriceVnd: product.price.max,
    availability,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      color: variant.color,
      colorCode: variant.colorCode,
      size: variant.size,
      priceVnd: variant.price,
      compareAtPriceVnd: variant.compareAtPrice,
      availability: variant.availability,
    })),
  };
  return {
    ...reference,
    category: product.categories[0]?.slug ?? null,
    tags: product.tags,
    normalizedColor: product.variants[0]?.normalizedColor ?? null,
    occasion: product.occasion,
    material: product.material,
    cutStyle: product.cutStyle,
  };
}

function overallAvailability(
  values: ReadonlyArray<AiAvailability>,
): AiAvailability {
  if (values.includes("IN_STOCK")) return "IN_STOCK";
  if (values.includes("LOW_STOCK")) return "LOW_STOCK";
  return "OUT_OF_STOCK";
}
