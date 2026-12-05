const CATALOG_STATUSES = ["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"] as const;
type CatalogStatus = (typeof CATALOG_STATUSES)[number];

function enumValue<T extends string>(
  value: string | null,
  values: readonly T[],
): T | "" {
  return value && values.includes(value as T) ? (value as T) : "";
}

export type AdminListState = {
  page: number;
  q: string;
  status: CatalogStatus | "";
  category: string;
};

export function parseAdminListState(
  parameters: URLSearchParams,
): AdminListState {
  const pageValue = Number(parameters.get("page") ?? "1");
  return {
    page: Number.isSafeInteger(pageValue) && pageValue >= 1 ? pageValue : 1,
    q: parameters.get("q")?.trim().slice(0, 100) ?? "",
    status: enumValue(parameters.get("status"), CATALOG_STATUSES),
    category: parameters.get("category")?.trim().slice(0, 120) ?? "",
  };
}

export function parseMediaFilter(
  value: string | null,
): "all" | "image" | "video" {
  return value === "image" || value === "video" ? value : "all";
}

export function updateAdminListState(
  parameters: URLSearchParams,
  key: string,
  value: string,
): URLSearchParams {
  const next = new URLSearchParams(parameters);
  if (value) next.set(key, value);
  else next.delete(key);
  if (key !== "page") next.set("page", "1");
  return next;
}
