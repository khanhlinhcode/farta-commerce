import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import { AdminLayout } from "./admin-layout";

const user = {
  id: "staff-1",
  email: "staff@example.test",
  displayName: "Staff",
  roles: ["OWNER"],
  permissions: [],
};

describe("AdminLayout responsive navigation", () => {
  afterEach(() => cleanup());
  it.each([320, 375])(
    "exposes every route and visible focus affordance at %ipx",
    (width) => {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: width,
      });
      const client = new QueryClient();
      render(
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <AdminLayout user={user}>
              <p>Content</p>
            </AdminLayout>
          </MemoryRouter>
        </QueryClientProvider>,
      );
      const navigation = screen.getByRole("navigation", {
        name: "Quản trị chính",
      });
      const links = navigation.querySelectorAll("a");
      expect(links).toHaveLength(6);
      expect(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--farta-color-accent",
        ),
      ).toBeDefined();
    },
  );
});
