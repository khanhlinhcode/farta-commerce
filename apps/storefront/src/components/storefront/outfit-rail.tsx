import type { RecommendationResult } from "@farta/types";
import Link from "next/link";

import { formatVnd } from "@/lib/catalog";
import { outfitCaption } from "@/lib/outfit-labels";
import { MediaFrame } from "./media-frame";

export function OutfitRail({
  title,
  items,
}: {
  title: string;
  items: readonly RecommendationResult[];
}) {
  if (!items.length) return null;
  return (
    <section className="related-products outfit-rail" aria-label={title}>
      <div className="section-heading">
        <h2>{title}</h2>
      </div>
      <div className="product-grid">
        {items.map((item) => (
          <article className="product-card" key={item.product.id}>
            <Link
              href={`/product/${item.product.slug}`}
              prefetch={false}
              className="product-card__image"
              tabIndex={-1}
              aria-hidden="true"
            >
              <MediaFrame
                media={
                  item.product.imageUrl
                    ? {
                        id: item.product.id,
                        secureUrl: item.product.imageUrl,
                        width: 0,
                        height: 0,
                        altText: null,
                      }
                    : null
                }
                fallbackLabel={item.product.name}
                className="product-card__primary"
                decorative
              />
            </Link>
            <div className="product-card__info">
              <div>
                <p className="outfit-rail__caption">{outfitCaption(item)}</p>
                <h3>
                  <Link href={`/product/${item.product.slug}`} prefetch={false}>
                    {item.product.name}
                  </Link>
                </h3>
                <p>{formatVnd(item.product.priceVnd)}</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
