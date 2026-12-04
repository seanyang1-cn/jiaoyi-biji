import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useLocation } from "react-router-dom"
import { Bookmark, BookmarkX, Loader2 } from "lucide-react"
import { cn } from "cn"

import {
  FavoritesContext,
  favoriteId,
  fetchFavorites,
  mutateFavorite,
  normalizeFavoriteKey,
  type FavoriteKind,
  type FavoriteRecord,
  type FavoriteWriteError,
  type FavoritesStatus,
  useFavorites,
} from "@/data/favorites"
import { isNotesPath, normalizePathname } from "@/data/notes"

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<FavoriteRecord[]>([])
  const [status, setStatus] = useState<FavoritesStatus>("loading")
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set())
  const [writeError, setWriteError] = useState<FavoriteWriteError | null>(null)

  const pendingRef = useRef<Set<string>>(new Set())
  const seqRef = useRef(0)
  const latestReadSeqRef = useRef(0)
  const lastAppliedSeqRef = useRef(0)
  const inFlightWritesRef = useRef(0)
  const needsReconcileRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const applyServerItems = useCallback((seq: number, next: FavoriteRecord[]) => {
    if (!mountedRef.current || seq < lastAppliedSeqRef.current) return false
    lastAppliedSeqRef.current = seq
    setItems(next)
    setStatus("ready")
    return true
  }, [])

  const fetchLatest = useCallback(
    async ({ showLoading }: { showLoading: boolean }) => {
      if (inFlightWritesRef.current > 0) {
        needsReconcileRef.current = true
        return
      }
      const seq = ++seqRef.current
      latestReadSeqRef.current = seq
      if (showLoading && mountedRef.current) setStatus("loading")
      try {
        const next = await fetchFavorites()
        if (!mountedRef.current || seq !== latestReadSeqRef.current || seq < lastAppliedSeqRef.current) {
          return
        }
        if (inFlightWritesRef.current > 0) {
          needsReconcileRef.current = true
          return
        }
        applyServerItems(seq, next)
      } catch {
        if (!mountedRef.current || seq !== latestReadSeqRef.current || seq < lastAppliedSeqRef.current) {
          return
        }
        if (inFlightWritesRef.current > 0) return
        lastAppliedSeqRef.current = seq
        setStatus("unavailable")
      }
    },
    [applyServerItems],
  )

  useEffect(() => {
    void fetchLatest({ showLoading: false })
  }, [fetchLatest])

  const reload = useCallback(() => fetchLatest({ showLoading: true }), [fetchLatest])
  const refresh = useCallback(() => fetchLatest({ showLoading: true }), [fetchLatest])

  const favoritedSet = useMemo(
    () => new Set(items.map((item) => favoriteId(item.kind, item.key))),
    [items],
  )

  const isFavorited = useCallback(
    (kind: FavoriteKind, key: string) => favoritedSet.has(favoriteId(kind, key)),
    [favoritedSet],
  )

  const isPending = useCallback(
    (kind: FavoriteKind, key: string) => pendingIds.has(favoriteId(kind, key)),
    [pendingIds],
  )

  const setFavorited = useCallback(
    async (kind: FavoriteKind, rawKey: string, nextFavorited: boolean, title: string) => {
      const key = normalizeFavoriteKey(kind, rawKey)
      const id = favoriteId(kind, key)
      if (pendingRef.current.has(id)) return false
      pendingRef.current.add(id)
      setPendingIds(new Set(pendingRef.current))
      inFlightWritesRef.current += 1
      if (inFlightWritesRef.current > 1) needsReconcileRef.current = true
      const seq = ++seqRef.current
      let succeeded = false
      try {
        const next = await mutateFavorite(kind, key, nextFavorited)
        if (!mountedRef.current) return false
        applyServerItems(seq, next)
        setWriteError((current) =>
          current && current.kind === kind && current.key === key ? null : current,
        )
        succeeded = true
      } catch (error) {
        if (mountedRef.current) {
          const message = error instanceof Error ? error.message : String(error)
          setWriteError({
            kind,
            key,
            title,
            nextFavorited,
            message: message || "收藏保存失败",
          })
        }
      } finally {
        pendingRef.current.delete(id)
        inFlightWritesRef.current = Math.max(0, inFlightWritesRef.current - 1)
        if (mountedRef.current) setPendingIds(new Set(pendingRef.current))
        if (inFlightWritesRef.current === 0 && needsReconcileRef.current) {
          needsReconcileRef.current = false
          void fetchLatest({ showLoading: false })
        }
      }
      return succeeded
    },
    [applyServerItems, fetchLatest],
  )

  const retryWrite = useCallback(async () => {
    if (!writeError) return
    await setFavorited(
      writeError.kind,
      writeError.key,
      writeError.nextFavorited,
      writeError.title,
    )
  }, [writeError, setFavorited])

  const dismissWriteError = useCallback(() => {
    setWriteError(null)
  }, [])

  const value = useMemo(
    () => ({
      items,
      status,
      writeError,
      isFavorited,
      isPending,
      setFavorited,
      reload,
      refresh,
      retryWrite,
      dismissWriteError,
    }),
    [items, status, writeError, isFavorited, isPending, setFavorited, reload, refresh, retryWrite, dismissWriteError],
  )

  return <FavoritesContext value={value}>{children}</FavoritesContext>
}

export function FavoriteButton({
  kind,
  itemKey,
  title,
  inListRow = false,
  className,
}: {
  kind: FavoriteKind
  itemKey: string
  title: string
  inListRow?: boolean
  className?: string
}) {
  const { status, isFavorited, isPending, setFavorited } = useFavorites()
  const ready = status === "ready"
  const loading = status === "loading"
  const favorited = ready && isFavorited(kind, itemKey)
  const pending = isPending(kind, itemKey)
  const disabled = !ready || pending
  const label = loading
    ? `正在加载收藏状态：${title}`
    : !ready
      ? `收藏状态不可用：${title}`
      : favorited
        ? `取消收藏：${title}`
        : `收藏：${title}`
  const tooltip = loading
    ? "正在加载收藏状态…"
    : !ready
      ? "收藏服务暂不可用"
      : favorited
        ? "取消收藏"
        : "收藏"

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={ready ? favorited : undefined}
      aria-busy={loading || pending || undefined}
      title={tooltip}
      disabled={disabled}
      data-favorite-kind={kind}
      data-favorite-key={normalizeFavoriteKey(kind, itemKey)}
      data-favorite-state={status}
      onClick={() => {
        if (!ready) return
        void setFavorited(kind, itemKey, !favorited, title)
      }}
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
        favorited && "text-foreground",
        inListRow && "inbox-row-bookmark",
        className,
      )}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" aria-hidden />
      ) : !ready ? (
        <BookmarkX className="size-4" aria-hidden />
      ) : (
        <Bookmark
          className={cn("size-4", favorited && "fill-current")}
          aria-hidden
        />
      )}
    </button>
  )
}

function isReadingRoute(pathname: string) {
  const normalized = normalizePathname(pathname)
  return (
    isNotesPath(normalized)
    || normalized === "/trading/reviews"
    || normalized.startsWith("/trading/reviews/")
  )
}

export function FavoriteWriteAlert() {
  const { pathname } = useLocation()
  const { status, writeError, reload, retryWrite, dismissWriteError } = useFavorites()
  const [dismissedUnavailablePath, setDismissedUnavailablePath] = useState<string | null>(null)

  if (writeError) {
    return (
      <div
        role="alert"
        data-favorite-alert="write"
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-destructive/10 px-4 py-2 text-sm text-destructive md:px-6"
      >
        <span className="min-w-0 flex-1">
          {writeError.nextFavorited ? "收藏" : "取消收藏"}「{writeError.title}」失败：{writeError.message}
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className="rounded-md border border-destructive/40 bg-background px-2.5 py-1 text-xs font-medium text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
            onClick={() => {
              void retryWrite()
            }}
          >
            重试
          </button>
          <button
            type="button"
            className="rounded-md px-2 py-1 text-xs text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            onClick={dismissWriteError}
          >
            关闭
          </button>
        </div>
      </div>
    )
  }

  if (status === "unavailable" && isReadingRoute(pathname) && dismissedUnavailablePath !== pathname) {
    return (
      <div
        role="alert"
        data-favorite-alert="unavailable"
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-muted/70 px-4 py-2 text-sm text-foreground md:px-6"
      >
        <span className="min-w-0 flex-1 text-muted-foreground">
          收藏服务暂不可用，当前仅可阅读；恢复服务后可重试同步收藏状态。
        </span>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            className="rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
            onClick={() => {
              setDismissedUnavailablePath(null)
              void reload()
            }}
          >
            重试
          </button>
          <button
            type="button"
            className="rounded-md px-2 py-1 text-xs text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            onClick={() => setDismissedUnavailablePath(pathname)}
          >
            关闭
          </button>
        </div>
      </div>
    )
  }

  return null
}
