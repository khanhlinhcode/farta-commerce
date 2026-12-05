import type { AiOutfitItem, AiProductReference } from "@farta/types";

import { outfitCaption } from "@/lib/outfit-labels";
import { AiProductCard } from "./ai-product-card";

export function AiProductResults({
  products,
  outfit = [],
  onNavigate,
}: {
  products: readonly AiProductReference[];
  outfit?: readonly AiOutfitItem[] | undefined;
  onNavigate: () => void;
}) {
  if (!products.length) return null;
  return (
    <div className="ai-product-results" aria-label="Sản phẩm từ hệ thống FARTA">
      {products.map((product) => {
        const item = outfit.find((entry) => entry.productSlug === product.slug);
        return (
          <AiProductCard
            key={product.id}
            product={product}
            caption={item && outfitCaption(item)}
            onNavigate={onNavigate}
          />
        );
      })}
    </div>
  );
}
