import { Inject, Injectable } from "@nestjs/common";
import type { AiAvailability, AiProductReference } from "@farta/types";

import { ProductsService } from "../products/products.service";
import { composeOutfit } from "./outfit-ranking";
import { rankRecommendations } from "./recommendation-ranking";
import {
  SELLABLE_AVAILABILITY,
  type RecommendationCandidate,
  type RecommendationContext,
  type RecommendationResult,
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
    const anchor = context.anchorSlug
      ? toCandidate(await this.products.getPublicBySlug(context.anchorSlug))
      : undefined;
    const outfit = context.mode === "COMPLETE_LOOK";
    // An outfit spans categories, so only similar-item lookups filter by one.
    const category = outfit
      ? undefined
      : (context.category ?? anchor?.category ?? undefined);
    const page = await this.products.listPublic({
      ...(category ? { category } : {}),
      ...(context.query ? { q: context.query } : {}),
      ...(context.budgetVnd !== undefined
        ? { maxPrice: context.budgetVnd }
        : {}),
      page: 1,
      // simplified: ranks the newest 60 public products; add a precomputed
      // candidate index once the catalog outgrows that window.
      limit: 60,
      sort: "newest",
    });
    const candidates = page.items.map(toCandidate);
    if (outfit) {
      return strip(
        composeOutfit(
          { ...context, ...(anchor ? { anchor } : {}) },
          candidates,
        ),
      );
    }
    return strip(
      rankRecommendations(
        {
          ...context,
          ...(anchor ? { productId: anchor.id } : {}),
          ...(category ? { category } : {}),
        },
        candidates,
      ),
    );
  }
}

const strip = (results: RecommendationResult[]) =>
  results.map((result) => ({
    ...result,
    product: toPublicReference(result.product as RecommendationCandidate),
  }));

export function toPublicReference(
  candidate: RecommendationCandidate,
): AiProductReference {
  const {
    id,
    slug,
    name,
    shortDescription,
    imageUrl,
    priceVnd,
    maxPriceVnd,
    availability,
    variants,
  } = candidate;
  return {
    id,
    slug,
    name,
    shortDescription,
    imageUrl,
    priceVnd,
    maxPriceVnd,
    availability,
    variants,
  };
}

function toCandidate(
  product: Awaited<ReturnType<ProductsService["listPublic"]>>["items"][number],
): RecommendationCandidate {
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
    colors: [
      ...new Set(
        product.variants
          .filter((variant) => SELLABLE_AVAILABILITY.has(variant.availability))
          .flatMap((variant) =>
            variant.normalizedColor ? [variant.normalizedColor] : [],
          ),
      ),
    ],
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
