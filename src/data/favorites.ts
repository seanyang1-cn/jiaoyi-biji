import { createContext, useContext } from "react"
import { normalizePathname } from "@/data/notes"

export type FavoriteKind = "note" | "review"

export type FavoriteRecord = {
  kind: FavoriteKind
  key: string
  createdAt: string
}

export type FavoritesStatus = "loading" | "ready" | "unavailable"

export type FavoriteWriteError = {
  kind: FavoriteKind
  key: string
  title: string
  nextFavorited: boolean
  message: string
}

export type FavoritesContextValue = {
  items: FavoriteRecord[]
  status: FavoritesStatus
  writeError: FavoriteWriteError | null
  isFavorited: (kind: FavoriteKind, key: string) => boolean
  isPending: (kind: FavoriteKind, key: string) => boolean
  setFavorited: (
    kind: FavoriteKind,
    key: string,
    nextFavorited: boolean,
    title: string,
  ) => Promise<boolean>
  reload: () => Promise<void>
  refresh: () => Promise<void>
  retryWrite: () => Promise<void>
  dismissWriteError: () => void
}

export const FavoritesContext = createContext<FavoritesContextValue | null>(null)

export function normalizeFavoriteKey(kind: FavoriteKind, key: string) {
  return kind === "note" ? normalizePathname(key) : key.trim()
}

export function favoriteId(kind: FavoriteKind, key: string) {
  return `${kind}:${normalizeFavoriteKey(kind, key)}`
}

/** 从移除前的有序列表中，为已删除项依次选下一项、上一项，否则回退首项或空。 */
export function pickNeighborFavorite(
  removedKey: string,
  prevOrder: string[],
  nextKeys: string[],
): string | null {
  const idx = prevOrder.indexOf(removedKey)
  if (idx < 0) return nextKeys[0] ?? null
  const nextSet = new Set(nextKeys)
  for (let i = idx + 1; i < prevOrder.length; i += 1) {
    if (nextSet.has(prevOrder[i])) return prevOrder[i]
  }
  for (let i = idx - 1; i >= 0; i -= 1) {
    if (nextSet.has(prevOrder[i])) return prevOrder[i]
  }
  return nextKeys[0] ?? null
}

function parseFavoritesPayload(body: unknown): FavoriteRecord[] {
  if (!body || typeof body !== "object" || !Array.isArray((body as { items?: unknown }).items)) {
    throw new Error("收藏服务响应格式无效")
  }
  return (body as { items: unknown[] }).items
    .filter(
      (item): item is FavoriteRecord =>
        Boolean(item)
        && typeof item === "object"
        && ((item as { kind?: unknown }).kind === "note" || (item as { kind?: unknown }).kind === "review")
        && typeof (item as { key?: unknown }).key === "string"
        && typeof (item as { createdAt?: unknown }).createdAt === "string",
    )
    .map((item) => ({
      kind: item.kind,
      key: normalizeFavoriteKey(item.kind, item.key),
      createdAt: item.createdAt,
    }))
}

async function requestFavorites(init?: RequestInit): Promise<FavoriteRecord[]> {
  const response = await fetch("/api/favorites", {
    cache: "no-store",
    credentials: "same-origin",
    ...init,
  })
  const contentType = response.headers.get("content-type") || ""
  if (!contentType.includes("application/json")) {
    throw new Error("收藏服务暂不可用")
  }
  const body = (await response.json()) as Record<string, unknown>
  if (!response.ok) {
    throw new Error(String(body.error || `请求失败（HTTP ${response.status}）`))
  }
  return parseFavoritesPayload(body)
}

export function fetchFavorites() {
  return requestFavorites()
}

export function mutateFavorite(kind: FavoriteKind, key: string, nextFavorited: boolean) {
  return requestFavorites({
    method: nextFavorited ? "PUT" : "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, key: normalizeFavoriteKey(kind, key) }),
  })
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext)
  if (!ctx) throw new Error("useFavorites must be used within FavoritesProvider")
  return ctx
}
