import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { OutfitRail } from "./outfit-rail";

const item = {
  product: {
    id: "p-1",
    slug: "trousers",
    name: "FARTA Trousers",
    shortDescription: null,
    imageUrl: null,
    priceVnd: 699_000,
    maxPriceVnd: 699_000,
    availability: "IN_STOCK" as const,
    variants: [],
  },
  slot: "BOTTOM" as const,
  score: 5,
  reasonCodes: ["AVAILABLE", "PALETTE_MATCH"] as const,
  evidenceCodes: [] as const,
  availability: "IN_STOCK" as const,
  source: "CONTENT" as const,
};

describe("OutfitRail", () => {
  afterEach(cleanup);

  it("lists each suggestion with its slot, reason and product link", () => {
    render(<OutfitRail title="Phối cùng mẫu này" items={[item]} />);

    expect(
      screen.getByRole("heading", { name: "Phối cùng mẫu này" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "FARTA Trousers" }),
    ).toHaveAttribute("href", "/product/trousers");
    expect(screen.getByText("Quần/chân váy · màu dễ phối")).toBeInTheDocument();
    expect(screen.getByText(/699\.000/)).toBeInTheDocument();
  });

  it("renders nothing when there is no complete suggestion", () => {
    const { container } = render(<OutfitRail title="Phối cùng" items={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});
