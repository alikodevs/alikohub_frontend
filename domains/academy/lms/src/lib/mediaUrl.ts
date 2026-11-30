export const getApiOrigin = (): string => {
  const raw =
    import.meta.env.VITE_API_URL || "https://api.consultancy.alikohub.com";
  return raw.replace(/\/api\/v1\/?$/, "").replace(/\/+$/, "");
};

export const getStoredAccessToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return (
    localStorage.getItem("accessToken") ||
    sessionStorage.getItem("accessToken")
  );
};

/**
 * Normalizes stored or relative media URLs against the configured API origin
 * (including rewriting internal localhost storage URLs emitted when HOST_URL is unset).
 */
export const normalizeStorageUrl = (url?: string | null): string => {
  if (!url) return "";
  const trimmed = String(url).trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
    return trimmed;
  }

  const apiOrigin = getApiOrigin();
  const localhostMatch = trimmed.match(
    /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/.*)$/i,
  );
  if (localhostMatch) {
    return `${apiOrigin}${localhostMatch[1]}`;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }

  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${apiOrigin}${cleanPath}`;
};

export const isProtectedUploadUrl = (resolvedUrl: string): boolean => {
  if (!resolvedUrl) return false;
  const apiOrigin = getApiOrigin();
  const isApiHost =
    resolvedUrl.startsWith(apiOrigin) || resolvedUrl.startsWith("/");
  if (!isApiHost) return false;

  const isUploadRoute =
    /\/(?:api\/v1\/)?uploads?\//i.test(resolvedUrl);
  const isPublicImage =
    resolvedUrl.includes("/alikohub/images/") ||
    resolvedUrl.includes("/uploads/images/");

  return isUploadRoute && !isPublicImage;
};

/**
 * Resolves a course asset/video/PDF URL and optionally appends `?token=` for
 * protected storage routes so `<video>`, `<iframe>`, and `<a>` tags authenticate cleanly.
 */
export const resolveMediaUrl = (
  url?: string | null,
  options?: { withAuth?: boolean },
): string => {
  const normalized = normalizeStorageUrl(url);
  if (!normalized || normalized.startsWith("blob:") || normalized.startsWith("data:")) {
    return normalized;
  }

  if (options?.withAuth && isProtectedUploadUrl(normalized)) {
    const token = getStoredAccessToken();
    if (token && !/[?&]token=/.test(normalized)) {
      const [base, hash] = normalized.split("#");
      const separator = base.includes("?") ? "&" : "?";
      const withToken = `${base}${separator}token=${encodeURIComponent(token)}`;
      return hash !== undefined ? `${withToken}#${hash}` : withToken;
    }
  }

  return normalized;
};

/**
 * Builds the `file` prop for `react-pdf`'s `<Document>` component, attaching
 * Bearer auth headers only when `?token=` is not already in the query string.
 */
export const getReactPdfFileProp = (
  url?: string | null,
):
  | string
  | { url: string; httpHeaders?: Record<string, string> } => {
  const resolved = resolveMediaUrl(url, { withAuth: true });
  if (!resolved) return "";
  if (/[?&]token=/.test(resolved)) {
    return resolved;
  }
  const token = getStoredAccessToken();
  if (token && isProtectedUploadUrl(resolved)) {
    return {
      url: resolved,
      httpHeaders: { Authorization: `Bearer ${token}` },
    };
  }
  return resolved;
};

