import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MediaFrame } from "./media-frame";

vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => <img {...props} />,
}));

describe("MediaFrame", () => {
  it("marks decorative fallback as hidden from assistive technology", () => {
    render(<MediaFrame media={null} fallbackLabel="Sản phẩm" decorative />);
    expect(screen.getByText("FARTA").parentElement).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("gives a meaningful fallback an accessible name", () => {
    render(<MediaFrame media={null} fallbackLabel="Sản phẩm" />);
    expect(screen.getByRole("img", { name: /Sản phẩm/ })).toBeInTheDocument();
  });
});
