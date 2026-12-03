import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function isForbiddenError(error: unknown): boolean {
  const err = error as { response?: { status?: number }; status?: number } | null | undefined;
  const status = err?.response?.status ?? err?.status;
  return status === 403;
}
