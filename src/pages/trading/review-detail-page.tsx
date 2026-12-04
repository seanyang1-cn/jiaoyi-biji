import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { ArrowLeft, Inbox as InboxIcon } from "lucide-react"
import {
  Layout,
  LayoutContent,
  LayoutPanel,
} from "@astryxdesign/core/Layout"
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable"
import { Tab, TabList } from "@astryxdesign/core/TabList"
import { Badge } from "@astryxdesign/core/Badge"
import { EmptyState } from "@astryxdesign/core/EmptyState"

import { AstryxScope } from "@/components/notes/astryx-scope"
import { ArticleLinkScope, ArticleToc, type ArticleTocVariant } from "@/components/article-toc"
import { FavoriteButton } from "@/components/favorites-ui"
import { ReviewArticle } from "@/components/review-article"
import { pickNeighborFavorite, useFavorites, type FavoriteRecord } from "@/data/favorites"
import { normalizePathname } from "@/data/notes"
import {
  finalizedReviewMetas,
  getReviewMeta,
  isPublishedReviewMeta,
  type TradingReviewMeta,
} from "@/data/trading-reviews/registry"
import { getTradingReview } from "@/data/trading-reviews"
import { extractHeadings, reviewPath } from "@/lib/trading"
import { cn } from "cn"

type ReviewTabId = "all" | "favorites"

function searchWithView(search: string, favorites: boolean) {
  const params = new URLSearchParams(search)
  if (favorites) params.set("view", "favorites")
  else params.delete("view")
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

function resolveFavoriteReviews(items: FavoriteRecord[]): TradingReviewMeta[] {
  const resolved: TradingReviewMeta[] = []
  for (const item of items) {
    if (item.kind !== "review") continue
    const meta = getReviewMeta(item.key)
    if (meta && isPublishedReviewMeta(meta)) resolved.push(meta)
  }
  return resolved
}

const SINGLE_SURFACE_MAX = 768
const LIST_DEFAULT_WIDTH = 380
const LIST_MIN_WIDTH = 280
const PANE_MIN_WIDTH = 440

function useRegionWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const measure = () => setWidth(node.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** 本次浏览中每个复盘筛选的滚动位置与选中的复盘。 */
type ReviewMemory = { scrollTop: number; episodeKey: string | null; order?: string[] }
const listMemory = new Map<ReviewTabId, ReviewMemory>()

export function TradingReviewsInboxPage() {
  const { pathname, hash, search } = useLocation()
  const navigate = useNavigate()
  const searchParams = new URLSearchParams(search)
  const isFavoritesView = searchParams.get("view") === "favorites"
  const activeTabId: ReviewTabId = isFavoritesView ? "favorites" : "all"
  const favSearch = searchWithView(search, true)
  const normalSearch = searchWithView(search, false)
  const rowSearch = isFavoritesView ? favSearch : normalSearch
  const { items: favItems, status: favStatus, refresh, reload } = useFavorites()

  useEffect(() => {
    if (isFavoritesView) void refresh()
  }, [isFavoritesView, refresh])

  const reviews = finalizedReviewMetas()
  const favoriteReviews = useMemo(() => resolveFavoriteReviews(favItems), [favItems])
  const favoriteReviewKeys = useMemo(
    () => favoriteReviews.map((review) => review.episodeKey),
    [favoriteReviews],
  )
  const favBadge: string | number =
    favStatus === "ready"
      ? favoriteReviews.length
      : favStatus === "loading"
        ? "…"
        : "—"
  const displayedReviews = isFavoritesView
    ? favStatus === "ready"
      ? favoriteReviews
      : []
    : reviews

  const normalizedPath = normalizePathname(pathname)
  const isDetailRoute = normalizedPath.startsWith("/trading/reviews/")
  const routeKey = isDetailRoute
    ? decodeURIComponent(normalizedPath.slice("/trading/reviews/".length))
    : null
  const routeReview = routeKey ? getReviewMeta(routeKey) : null
  const published: TradingReviewMeta | null =
    routeReview && isPublishedReviewMeta(routeReview) ? routeReview : null

  const remembered = listMemory.get(activeTabId)
  const rememberedKey = remembered?.episodeKey ?? null
  const rememberedReview = rememberedKey
    ? displayedReviews.find((review) => review.episodeKey === rememberedKey) ?? null
    : null
  const neighborKeyAfterRemoval =
    isFavoritesView && favStatus === "ready" && !rememberedReview && rememberedKey
      ? pickNeighborFavorite(rememberedKey, remembered?.order ?? [], favoriteReviewKeys)
      : null
  const neighborReviewAfterRemoval = neighborKeyAfterRemoval
    ? displayedReviews.find((review) => review.episodeKey === neighborKeyAfterRemoval) ?? null
    : null
  const selected: TradingReviewMeta | null = isFavoritesView
    ? published
      ?? (favStatus === "ready"
        ? rememberedReview ?? neighborReviewAfterRemoval ?? displayedReviews[0] ?? null
        : null)
    : published ?? rememberedReview ?? reviews[0] ?? null
  const selectedFull = selected
    ? getTradingReview(selected.episodeKey)
      ?? { ...selected, body: "" }
    : null
  const headings = selectedFull ? extractHeadings(selectedFull.body) : []

  const navigateToTab = useCallback(
    (id: string) => {
      if (id === "favorites") {
        navigate({ pathname: "/trading/reviews", search: searchWithView(search, true) })
      } else {
        navigate({ pathname: "/trading/reviews", search: searchWithView(search, false) })
      }
    },
    [navigate, search],
  )

  const [regionRef, regionWidth] = useRegionWidth()
  const isSingleSurface = regionWidth > 0 && regionWidth <= SINGLE_SURFACE_MAX

  const list = useResizable({
    defaultSize: LIST_DEFAULT_WIDTH,
    minSize: LIST_MIN_WIDTH,
    maxSize:
      regionWidth > 0 ? Math.max(LIST_MIN_WIDTH, regionWidth - PANE_MIN_WIDTH) : undefined,
  })
  // 目录断点按实际正文容器测量，与 Inbox 单双栏断点分开。
  const paneRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const activeTabRef = useRef<ReviewTabId>(activeTabId)
  useEffect(() => {
    activeTabRef.current = activeTabId
  }, [activeTabId])

  const hasPublished = Boolean(published)
  const hasSelectedReview = Boolean(selectedFull)
  const [paneWidth, setPaneWidth] = useState(0)
  useEffect(() => {
    const element = paneRef.current
    if (!element) return
    const measure = () => setPaneWidth(element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [isSingleSurface, isDetailRoute, hasPublished, hasSelectedReview])
  const tocVariant: ArticleTocVariant = paneWidth > 768 ? "outline" : "selector"

  const rememberListScroll = useCallback((event: React.UIEvent<HTMLElement>) => {
    const prev = listMemory.get(activeTabRef.current)
    listMemory.set(activeTabRef.current, {
      episodeKey: prev?.episodeKey ?? null,
      scrollTop: event.currentTarget.scrollTop,
      order: prev?.order,
    })
  }, [])

  useLayoutEffect(() => {
    const element = listRef.current
    if (!element) return
    const saved = listMemory.get(activeTabId)
    const frame = requestAnimationFrame(() => {
      element.scrollTop = saved?.scrollTop ?? 0
    })
    return () => cancelAnimationFrame(frame)
  }, [activeTabId, isSingleSurface, isDetailRoute, hasPublished, favStatus])

  useEffect(() => {
    if (isFavoritesView && favStatus === "ready" && favoriteReviewKeys.length === 0) {
      listMemory.delete("favorites")
      return
    }
    if (!selected) return
    if (isFavoritesView && favStatus !== "ready") return
    // 当前正读的收藏刚被移除时，保留旧 order 交给下方切换逻辑计算相邻项。
    if (isFavoritesView && !favoriteReviewKeys.includes(selected.episodeKey)) return
    const prev = listMemory.get(activeTabId)
    listMemory.set(activeTabId, {
      episodeKey: selected.episodeKey,
      scrollTop: prev?.scrollTop ?? 0,
      order: isFavoritesView ? favoriteReviewKeys : undefined,
    })
    const row = listRef.current?.querySelector(
      `[data-review-key="${CSS.escape(selected.episodeKey)}"]`,
    )
    row?.scrollIntoView({ block: "nearest" })
  }, [activeTabId, selected, isFavoritesView, favStatus, favoriteReviewKeys])

  // ---- 收藏复盘被移除时（首次取消、失败重试或跨浏览器同步）：仅在仍停留当前收藏复盘时切换 ----
  useEffect(() => {
    if (!isFavoritesView || favStatus !== "ready" || !isDetailRoute || !published) return
    if (favoriteReviewKeys.includes(published.episodeKey)) return
    // 懒加载切往其他页面期间 React Transition 可能短暂保留旧视图，以真实浏览器地址为准。
    if (
      normalizePathname(window.location.pathname) !== normalizedPath
      || new URLSearchParams(window.location.search).get("view") !== "favorites"
    ) {
      return
    }
    const prev = listMemory.get("favorites")
    const nextKey = pickNeighborFavorite(published.episodeKey, prev?.order ?? [], favoriteReviewKeys)
    const savedScroll = prev?.scrollTop ?? 0
    if (nextKey) {
      listMemory.set("favorites", {
        episodeKey: nextKey,
        scrollTop: savedScroll,
        order: favoriteReviewKeys,
      })
    } else {
      listMemory.delete("favorites")
    }
    if (isSingleSurface) {
      navigate({ pathname: "/trading/reviews", search: favSearch }, { replace: true })
      return
    }
    if (nextKey) {
      navigate({ pathname: reviewPath(nextKey), search: favSearch }, { replace: true })
    } else {
      navigate({ pathname: "/trading/reviews", search: favSearch }, { replace: true })
    }
  }, [
    isFavoritesView,
    favStatus,
    isDetailRoute,
    published,
    normalizedPath,
    favoriteReviewKeys,
    isSingleSurface,
    navigate,
    favSearch,
  ])

  // ---- 标签栏选中项进入视野 ----
  useEffect(() => {
    const current = tabsRef.current?.querySelector('[aria-current="true"]')
    current?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [activeTabId, isSingleSurface])

  // ---- 正文滚动：锚点定位，普通选文回顶部 ----
  useEffect(() => {
    const container = paneRef.current
    if (!container) return
    if (!hash) {
      container.scrollTop = 0
      return
    }
    let id: string
    try {
      id = decodeURIComponent(hash.slice(1))
    } catch {
      return
    }
    if (!id) return
    let cancelled = false
    const align = () => {
      if (cancelled) return
      document.getElementById(id)?.scrollIntoView({ behavior: "auto", block: "start" })
    }
    const frame = requestAnimationFrame(() => requestAnimationFrame(align))
    const images = [...container.querySelectorAll("img")].filter((image) => !image.complete)
    let pending = images.length
    const settled = () => {
      pending -= 1
      if (pending === 0) requestAnimationFrame(align)
    }
    images.forEach((image) => {
      image.addEventListener("load", settled, { once: true })
      image.addEventListener("error", settled, { once: true })
    })
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      images.forEach((image) => {
        image.removeEventListener("load", settled)
        image.removeEventListener("error", settled)
      })
    }
  }, [hash, selected?.episodeKey, isSingleSurface, tocVariant])

  // ---- 文档标题：入口 / 详情 / 未找到 ----
  useEffect(() => {
    document.title = published
      ? `${published.title} · 交易复盘`
      : isDetailRoute
        ? "未找到复盘 · 交易复盘"
        : isFavoritesView
          ? "收藏 · 交易复盘"
          : "交易复盘"
  }, [published, isDetailRoute, isFavoritesView])

  // ---- 少于两个章节不创建目录 ----
  const hasToc = headings.length >= 2

  // ---- 非法 / 未发布复盘：保留原提示页（挂在测量容器内，
  //      使宽度监听在首次渲染即可建立，返回后布局正确） ----
  if (isDetailRoute && !published) {
    return (
      <AstryxScope className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-clip">
        <div ref={regionRef} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[48rem] px-4 py-6">
            <h1 className="reading-title">未找到复盘</h1>
            <p className="reading-meta">EpisodeKey「{routeKey}」没有对应的已定稿复盘。</p>
            <div className="flex flex-wrap gap-4 text-sm">
              <Link
                className="underline underline-offset-4"
                to={{ pathname: "/trading/reviews", search: rowSearch }}
              >
                返回交易复盘
              </Link>
              <Link className="text-muted-foreground underline underline-offset-4" to="/trading?tab=closed">
                查看已平仓
              </Link>
            </div>
          </div>
        </div>
      </AstryxScope>
    )
  }

  const tabStrip = (
    <div ref={tabsRef} className="w-full min-w-0 overflow-x-auto px-2">
      <TabList hasDivider value={activeTabId} onChange={navigateToTab}>
        <Tab value="all" label="全部" endContent={<Badge label={reviews.length} />} />
        <Tab value="favorites" label="收藏" endContent={<Badge label={favBadge} />} />
      </TabList>
    </div>
  )

  const listRows = (
    <ul className="border-b border-border">
      {displayedReviews.map((review) => {
        const isSelected = selected?.episodeKey === review.episodeKey
        return (
          <li
            key={review.episodeKey}
            data-selected={isSelected ? "true" : undefined}
            className="inbox-row flex items-center gap-1 border-b border-border pr-2 last:border-b-0"
          >
            <Link
              to={{ pathname: reviewPath(review.episodeKey), search: rowSearch }}
              data-review-key={review.episodeKey}
              aria-current={isSelected ? "true" : undefined}
              className="block min-w-0 flex-1 py-3 pr-1 pl-4 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h3 className="reading-list-item-title min-w-0 flex-1">
                  {review.title}
                </h3>
                <span className="reading-list-meta shrink-0">{review.exitDate}</span>
              </div>
              <p className="reading-list-meta mt-1 font-mono">{review.episodeKey}</p>
            </Link>
            <FavoriteButton
              kind="review"
              itemKey={review.episodeKey}
              title={review.title}
              inListRow
            />
          </li>
        )
      })}
    </ul>
  )

  const listContent = isFavoritesView
    ? favStatus === "loading"
      ? (
        <div className="p-8 text-center text-sm text-muted-foreground" role="status">
          正在加载收藏…
        </div>
      )
      : favStatus === "unavailable"
        ? (
          <div className="p-8">
            <EmptyState
              title="无法加载收藏"
              description="收藏服务暂不可用，请确认本机服务正常运行后重试。"
              icon={<InboxIcon className="size-6" aria-hidden />}
              actions={
                <button
                  type="button"
                  className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
                  onClick={() => {
                    void reload()
                  }}
                >
                  重试
                </button>
              }
            />
          </div>
        )
        : displayedReviews.length
          ? listRows
          : (
            <div className="p-8">
              <EmptyState
                title="暂无收藏复盘"
                description="在复盘列表或标题旁点击书签，即可收藏到这里。"
                icon={<InboxIcon className="size-6" aria-hidden />}
                actions={
                  reviews.length ? (
                    <button
                      type="button"
                      className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
                      onClick={() => navigateToTab("all")}
                    >
                      去 全部
                    </button>
                  ) : undefined
                }
              />
            </div>
          )
    : displayedReviews.length
      ? listRows
      : (
        <div className="p-8">
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <InboxIcon className="size-6 text-muted-foreground" aria-hidden />
            <p className="text-sm text-muted-foreground">暂无已定稿复盘</p>
          </div>
        </div>
      )

  const showOutline = tocVariant === "outline" && hasToc
  const reviewBasePath = selected ? `${reviewPath(selected.episodeKey)}${rowSearch}` : ""

  const reviewBody = selectedFull ? (
    <div className="px-4 py-6 md:px-6">
      <div
        data-reading-shell
        className={cn(
          "mx-auto w-full",
          showOutline ? "flex max-w-[61.5rem] items-start gap-6" : "max-w-[48rem]",
        )}
      >
        <div
          data-reading-prose
          className={showOutline ? "min-w-0 max-w-[48rem] flex-1" : "w-full min-w-0"}
        >
          <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <Link
              className="underline underline-offset-4"
              to={{ pathname: "/trading/reviews", search: rowSearch }}
            >
              ← 返回交易复盘
            </Link>
            <Link
              className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
              to="/trading?tab=closed"
            >
              查看已平仓
            </Link>
          </div>
          <ArticleLinkScope basePath={reviewBasePath}>
            <ReviewArticle
              review={selectedFull}
              bodyClassName="min-w-0"
              titleAction={
                <FavoriteButton
                  kind="review"
                  itemKey={selectedFull.episodeKey}
                  title={selectedFull.title}
                />
              }
              tocSlot={
                tocVariant === "selector" && hasToc ? (
                  <ArticleToc
                    items={headings}
                    basePath={reviewBasePath}
                    variant="selector"
                    scrollContainerRef={paneRef}
                  />
                ) : undefined
              }
            />
          </ArticleLinkScope>
        </div>
        {showOutline ? (
          <aside className="sticky top-6 w-48 shrink-0">
            <ArticleLinkScope basePath={reviewBasePath}>
              <ArticleToc
                items={headings}
                basePath={reviewBasePath}
                variant="outline"
                scrollContainerRef={paneRef}
              />
            </ArticleLinkScope>
          </aside>
        ) : null}
      </div>
    </div>
  ) : null

  const showMobileArticle = isDetailRoute && Boolean(published)

  return (
    <AstryxScope className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-clip">
      <div ref={regionRef} className="min-h-0 flex-1">
        {isSingleSurface ? (
          showMobileArticle && selectedFull ? (
            <div className="flex h-full flex-col">
              <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
                <button
                  type="button"
                  className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  onClick={() => navigate({ pathname: "/trading/reviews", search: rowSearch })}
                >
                  <ArrowLeft className="size-4" aria-hidden />
                  返回列表
                </button>
                <span className="min-w-0 truncate text-sm text-muted-foreground">
                  {selectedFull.title}
                </span>
              </div>
              <div
                ref={paneRef}
                role="region"
                aria-label="复盘正文"
                data-article-scroll
                className="min-h-0 flex-1 overflow-y-auto"
              >
                {reviewBody}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              <div className="shrink-0">{tabStrip}</div>
              <div
                ref={listRef}
                role="navigation"
                aria-label="复盘列表"
                data-notes-list-scroll
                className="min-h-0 flex-1 overflow-y-auto"
                onScroll={rememberListScroll}
              >
                {listContent}
              </div>
            </div>
          )
        ) : (
          <Layout
            height="fill"
            start={
              <>
                <LayoutPanel
                  resizable={list.props}
                  padding={0}
                  isScrollable={false}
                  role="navigation"
                  label="复盘列表"
                >
                  <div className="flex h-full min-h-0 flex-col">
                    {tabStrip}
                    <div
                      ref={listRef}
                      data-notes-list-scroll
                      className="min-h-0 flex-1 overflow-y-auto"
                      onScroll={rememberListScroll}
                    >
                      {listContent}
                    </div>
                  </div>
                </LayoutPanel>
                <ResizeHandle
                  direction="horizontal"
                  hasDivider
                  pillPlacement="end"
                  resizable={list.props}
                  label="调整复盘列表宽度"
                />
              </>
            }
            content={
              <LayoutContent
                padding={0}
                isScrollable
                role="region"
                label="复盘正文"
                data-article-scroll
                ref={paneRef}
              >
                {reviewBody ?? (
                  <div className="p-8">
                    <EmptyState
                      title={
                        isFavoritesView
                          ? favStatus === "loading"
                            ? "正在加载收藏…"
                            : favStatus === "unavailable"
                              ? "无法加载收藏"
                              : "暂无收藏复盘"
                          : "暂无已定稿复盘"
                      }
                      description={
                        isFavoritesView
                          ? favStatus === "loading"
                            ? "正在同步已收藏的复盘。"
                            : favStatus === "unavailable"
                              ? "收藏服务暂不可用，恢复后点击左侧「重试」即可同步。"
                              : "在复盘列表或标题旁点击书签，即可收藏到这里。"
                          : "定稿后的交易复盘会显示在这里。"
                      }
                      icon={<InboxIcon className="size-6" aria-hidden />}
                    />
                  </div>
                )}
              </LayoutContent>
            }
          />
        )}
      </div>
    </AstryxScope>
  )
}
