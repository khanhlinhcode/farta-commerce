import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import type { AiAvailability, AiProductReference } from "@farta/types";
import { Types, type Model } from "mongoose";

import { Order, type OrderDocument } from "../orders/schemas/order.schema";

import { ProductsService } from "../products/products.service";
import { composeOutfit } from "./outfit-ranking";
import {
  boostCoPurchased,
  rankRecommendations,
} from "./recommendation-ranking";
import {
  SELLABLE_AVAILABILITY,
  type RecommendationCandidate,
  type RecommendationContext,
  type RecommendationResult,
} from "./recommendation.types";

// A pair only counts once this many different accounts bought it, so one
// person cannot be inferred from, or steer, the public ranking.
const MINIMUM_SHARED_BUYERS = 5;
// Fulfilled orders only: unconfirmed or abandoned orders are free to fabricate.
const PURCHASED_STATUSES = ["DELIVERED", "COMPLETED"];

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);

  constructor(
    @Inject(ProductsService)
    private readonly products: ProductsService,
    @InjectModel(Order.name)
    private readonly orders: Model<OrderDocument>,
  ) {}

  /**
   * Product ids bought in the same order as the anchor by enough different
   * accounts. Account ids are only counted inside the database; guest orders
   * are ignored because their buyers cannot be told apart.
   */
  async boughtTogether(productId: string): Promise<Set<string>> {
    try {
      const anchor = new Types.ObjectId(productId);
      const rows = await this.orders.aggregate<{ _id: Types.ObjectId }>([
        {
          $match: {
            status: { $in: PURCHASED_STATUSES },
            customerId: { $ne: null },
            "items.productId": anchor,
          },
        },
        // simplified: scans the latest 500 matching orders on request;
        // precompute the counts once order volume makes this slow.
        { $sort: { createdAt: -1 } },
        { $limit: 500 },
        { $unwind: "$items" },
        {
          $group: {
            _id: { buyer: "$customerId", product: "$items.productId" },
          },
        },
        { $group: { _id: "$_id.product", buyers: { $sum: 1 } } },
        {
          $match: {
            _id: { $ne: anchor },
            buyers: { $gte: MINIMUM_SHARED_BUYERS },
          },
        },
      ]);
      return new Set(rows.map((row) => row._id.toString()));
    } catch (error) {
      this.logger.warn(
        `RECOMMENDATION_BEHAVIOR_UNAVAILABLE ${error instanceof Error ? error.name : ""}`,
      );
      return new Set();
    }
  }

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
    const ranked = rankRecommendations(
      {
        ...context,
        ...(anchor ? { productId: anchor.id } : {}),
        ...(category ? { category } : {}),
        // Rank the whole window first so a boost is not cut off by the limit.
        limit: 20,
      },
      candidates,
    );
    const together = anchor
      ? await this.boughtTogether(anchor.id)
      : new Set<string>();
    return strip(boostCoPurchased(ranked, together).slice(0, context.limit));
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
