export type AdminListState = {
  page: number;
  q: string;
  status: string;
  category: string;
};

export function parseAdminListState(parameters: URLSearchParams): AdminListState {
  const pageValue = Number(parameters.get("page") ?? "1");
  return {
    page: Number.isSafeInteger(pageValue) && pageValue >= 1 ? pageValue : 1,
    q: parameters.get("q")?.trim().slice(0, 100) ?? "",
    status: parameters.get("status") ?? "",
    category: parameters.get("category") ?? "",
  };
}

export function parseMediaFilter(value: string | null): "all" | "image" | "video" {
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
