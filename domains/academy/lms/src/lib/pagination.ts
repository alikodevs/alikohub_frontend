export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ListQueryParams {
  page?: number;
  pageSize?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
  search?: string;
}

/**
 * Unwrap standard `{ items, total, page, pageSize, totalPages }` envelopes,
 * legacy array payloads, or named wrapper arrays (`skills`, `rubrics`, `transactions`, etc.).
 */
export function extractListItems<T = unknown>(
  raw: unknown,
  ...extraKeys: string[]
): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const key of ["items", "data", "results", ...extraKeys]) {
      if (Array.isArray(obj[key])) {
        return obj[key] as T[];
      }
    }
  }
  return [];
}

/**
 * Extract items + pagination metadata while safely degrading for unpaginated arrays.
 */
export function extractPaginatedResponse<T = unknown>(
  raw: unknown,
  ...extraKeys: string[]
): PaginatedResponse<T> {
  const items = extractListItems<T>(raw, ...extraKeys);
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    const total = Number(obj.total ?? items.length) || 0;
    const page = Number(obj.page ?? 1) || 1;
    const pageSize =
      Number(obj.pageSize ?? obj.limit ?? (items.length || 20)) || 20;
    const totalPages =
      Number(obj.totalPages ?? Math.max(1, Math.ceil(total / pageSize))) || 1;
    return { items, total, page, pageSize, totalPages };
  }
  return {
    items,
    total: items.length,
    page: 1,
    pageSize: items.length || 20,
    totalPages: 1,
  };
}

