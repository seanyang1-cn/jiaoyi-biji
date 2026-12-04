import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { UIEvent } from "react"
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom"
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

import { ArticleBody, articleHeadings } from "@/components/article-body"
import { ArticleLinkScope, ArticleToc, type ArticleTocVariant } from "@/components/article-toc"
import { FavoriteButton } from "@/components/favorites-ui"
import { AstryxScope } from "@/components/notes/astryx-scope"
import { pickNeighborFavorite, useFavorites, type FavoriteRecord } from "@/data/favorites"
import {
  DEFAULT_SECTION_TAB,
  SECTION_TABS,
  getNoteByPath,
  latestSectionNote,
  normalizePathname,
  notesInSection,
  sectionNotes,
  sectionOfNote,
  sectionTabById,
  sectionTabByPath,
  type Note,
  type SectionTab,
} from "@/data/notes"
import { cn } from "cn"

const FAVORITES_TAB_ID = "favorites"

function searchWithView(search: string, favorites: boolean) {
  const params = new URLSearchParams(search)
  if (favorites) params.set("view", "favorites")
  else params.delete("view")
  const qs = params.toString()
  return qs ? `?${qs}` : ""
}

function resolveFavoriteNotes(items: FavoriteRecord[]): Note[] {
  const resolved: Note[] = []
  for (const item of items) {
    if (item.kind !== "note") continue
    const note = getNoteByPath(item.key)
    if (note) resolved.push(note)
  }
  return resolved
}

/** 笔记区域不宽于此宽度时改为单栏（先列表，点选后全文）。 */
const SINGLE_SURFACE_MAX = 768

/** 左栏窄于此宽度时，行内日期排到标题下方。 */
const STACK_DATE_BELOW = 360

/** 左栏默认宽度 / 最小宽度；右栏至少保留的宽度。 */
const LIST_DEFAULT_WIDTH = 380
const LIST_MIN_WIDTH = 280
const PANE_MIN_WIDTH = 440

function useSurfaceWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) setWidth(entry.contentRect.width)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}

/**
 * 本次浏览中每个栏目的上一次选文与列表滚动位置。
 * 组件实例在栏目/文章路由间复用，这里用 ref 保证跨路由有效。
 */
type SectionMemory = { path: string; scrollTop: number; order?: string[] }
const sectionMemory = new Map<string, SectionMemory>()

export function NotesInboxPage() {
  const { pathname, hash, search } = useLocation()
  const navigate = useNavigate()
  const searchParams = new URLSearchParams(search)
  const isFavoritesView = searchParams.get("view") === "favorites"
  // 测试缝隙：`?qaEmpty=<tabId>` 让对应栏目按空栏目渲染（计数 0、空状态）。
  const qaEmpty = new Set(searchParams.getAll("qaEmpty"))
  const favSearch = searchWithView(search, true)
  const normalSearch = searchWithView(search, false)
  const { items: favItems, status: favStatus, refresh, reload } = useFavorites()

  useEffect(() => {
    if (isFavoritesView) void refresh()
  }, [isFavoritesView, refresh])

  const favoriteNotes = useMemo(() => resolveFavoriteNotes(favItems), [favItems])
  const favoriteNotePaths = useMemo(() => favoriteNotes.map((note) => note.path), [favoriteNotes])
  const favBadge: string | number =
    favStatus === "ready"
      ? favoriteNotes.length
      : favStatus === "loading"
        ? "…"
        : "—"

  // ---- 由地址解析栏目与选文 ----
  const linkedNote = getNoteByPath(pathname)
  const listTab = sectionTabByPath(pathname)
  const activeSectionTab: SectionTab =
    (linkedNote ? sectionOfNote(linkedNote) : null) ?? listTab ?? DEFAULT_SECTION_TAB
  const activeTabId = isFavoritesView ? FAVORITES_TAB_ID : activeSectionTab.id
  const notes = isFavoritesView
    ? favStatus === "ready"
      ? favoriteNotes
      : []
    : qaEmpty.has(activeSectionTab.id)
      ? []
      : sectionNotes(activeSectionTab.section)
  const remembered = sectionMemory.get(activeTabId)
  const validRememberedPath =
    remembered?.path && notes.some((note) => note.path === remembered.path)
      ? remembered.path
      : null
  const neighborAfterRemoval =
    isFavoritesView && favStatus === "ready" && !validRememberedPath && remembered?.path
      ? pickNeighborFavorite(remembered.path, remembered.order ?? [], favoriteNotePaths)
      : null
  const selectedPath = isFavoritesView
    ? linkedNote?.path
      ?? (favStatus === "ready" ? validRememberedPath ?? neighborAfterRemoval ?? notes[0]?.path ?? null : null)
    : linkedNote?.path
      ?? (notes.length ? validRememberedPath ?? latestSectionNote(activeSectionTab.section)?.path ?? null : null)
  const selectedNote: Note | null = (selectedPath ? getNoteByPath(selectedPath) : null) ?? null

  const navigateToTab = useCallback(
    (id: string) => {
      if (id === FAVORITES_TAB_ID) {
        navigate({ pathname: "/notes", search: searchWithView(search, true) })
        return
      }
      const tab = sectionTabById(id)
      // 保留当前查询（例如测试缝隙 qaEmpty），但切回普通栏目时移除收藏筛选。
      if (tab) navigate({ pathname: tab.path, search: searchWithView(search, false) })
    },
    [navigate, search],
  )

  // ---- 布局测量 ----
  const [surfaceRef, surfaceWidth] = useSurfaceWidth()
  const isSingleSurface = surfaceWidth > 0 && surfaceWidth <= SINGLE_SURFACE_MAX

  const list = useResizable({
    defaultSize: LIST_DEFAULT_WIDTH,
    minSize: LIST_MIN_WIDTH,
    maxSize:
      surfaceWidth > 0
        ? Math.max(LIST_MIN_WIDTH, surfaceWidth - PANE_MIN_WIDTH)
        : undefined,
  })
  const isDateStacked = list.size > 0 && list.size < STACK_DATE_BELOW

  // ---- 引用 ----
  const listRef = useRef<HTMLDivElement>(null)
  const paneRef = useRef<HTMLDivElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const activeTabRef = useRef(activeTabId)
  useEffect(() => {
    activeTabRef.current = activeTabId
  }, [activeTabId])

  // ---- 列表滚动记忆 ----
  const rememberListScroll = useCallback((event: UIEvent<HTMLElement>) => {
    const prev = sectionMemory.get(activeTabRef.current)
    sectionMemory.set(activeTabRef.current, {
      path: prev?.path ?? "",
      scrollTop: event.currentTarget.scrollTop,
      order: prev?.order,
    })
  }, [])

  const isArticleRoute = Boolean(linkedNote)
  const hasSelectedNote = Boolean(selectedNote)
  // 目录断点按实际正文容器测量，与 Inbox 单双栏断点分开。
  const [paneWidth, setPaneWidth] = useState(0)
  useEffect(() => {
    const element = paneRef.current
    if (!element) return
    const measure = () => setPaneWidth(element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [isSingleSurface, isArticleRoute, hasSelectedNote])
  const tocVariant: ArticleTocVariant = paneWidth > 768 ? "outline" : "selector"
  useLayoutEffect(() => {
    const element = listRef.current
    if (!element) return
    const saved = sectionMemory.get(activeTabId)
    const frame = requestAnimationFrame(() => {
      element.scrollTop = saved?.scrollTop ?? 0
    })
    return () => cancelAnimationFrame(frame)
  }, [activeTabId, isSingleSurface, isArticleRoute, favStatus])

  // ---- 选中行进入视野与列表记忆 ----
  useEffect(() => {
    if (isFavoritesView && favStatus === "ready" && favoriteNotePaths.length === 0) {
      sectionMemory.delete(FAVORITES_TAB_ID)
      return
    }
    if (!selectedPath) return
    if (isFavoritesView && favStatus !== "ready") return
    // 当前正读的收藏刚被移除时，保留旧 order 交给下方切换逻辑计算相邻项。
    if (isFavoritesView && !favoriteNotePaths.includes(selectedPath)) return
    sectionMemory.set(activeTabId, {
      path: selectedPath,
      scrollTop: sectionMemory.get(activeTabId)?.scrollTop ?? 0,
      order: isFavoritesView ? favoriteNotePaths : undefined,
    })
    const row = listRef.current?.querySelector(`[data-note-path="${CSS.escape(selectedPath)}"]`)
    row?.scrollIntoView({ block: "nearest" })
  }, [activeTabId, selectedPath, isFavoritesView, favStatus, favoriteNotePaths])

  // ---- 收藏详情被移除时（首次取消、失败重试或跨浏览器同步）：仅在仍停留当前收藏文章时切换 ----
  useEffect(() => {
    if (!isFavoritesView || favStatus !== "ready" || !linkedNote) return
    if (favoriteNotePaths.includes(linkedNote.path)) return
    // 懒加载切往其他页面期间 React Transition 可能短暂保留旧视图，以真实浏览器地址为准。
    if (
      normalizePathname(window.location.pathname) !== normalizePathname(pathname)
      || new URLSearchParams(window.location.search).get("view") !== "favorites"
    ) {
      return
    }
    const prev = sectionMemory.get(FAVORITES_TAB_ID)
    const nextPath = pickNeighborFavorite(linkedNote.path, prev?.order ?? [], favoriteNotePaths)
    const savedScroll = prev?.scrollTop ?? 0
    if (nextPath) {
      sectionMemory.set(FAVORITES_TAB_ID, {
        path: nextPath,
        scrollTop: savedScroll,
        order: favoriteNotePaths,
      })
    } else {
      sectionMemory.delete(FAVORITES_TAB_ID)
    }
    if (isSingleSurface) {
      navigate({ pathname: "/notes", search: favSearch }, { replace: true })
      return
    }
    if (nextPath) {
      navigate({ pathname: nextPath, search: favSearch }, { replace: true })
    } else {
      navigate({ pathname: "/notes", search: favSearch }, { replace: true })
    }
  }, [isFavoritesView, favStatus, linkedNote, pathname, favoriteNotePaths, isSingleSurface, navigate, favSearch])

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
    // 跨过单/双栏断点会替换正文滚动容器；此时 hash 与文章都没变，
    // 依赖里加上布局形态，让新容器挂载后恢复章节定位。
  }, [hash, selectedPath, isSingleSurface, tocVariant])

  // ---- 文档标题 ----
  useEffect(() => {
    document.title = linkedNote
      ? `${linkedNote.title} · 交易笔记`
      : isFavoritesView
        ? "收藏 · 交易笔记"
        : `${activeSectionTab.label} · 交易笔记`
  }, [linkedNote, isFavoritesView, activeSectionTab.label])

  // ---- 非法地址回退 ----
  const looksLikeArticle = /^\/(case-study|mindset|process)\//.test(pathname)
  if (!linkedNote && looksLikeArticle) {
    return <Navigate to="/notes" replace />
  }

  const headings = selectedNote ? articleHeadings(selectedNote) : []
  const sectionTitle = activeSectionTab.label
  const rowSearch = isFavoritesView ? favSearch : normalSearch
  const articleBasePath = selectedNote ? `${selectedNote.path}${rowSearch}` : ""

  const tabStrip = (
    <div ref={tabsRef} className="w-full min-w-0 overflow-x-auto px-2">
      <TabList hasDivider value={activeTabId} onChange={navigateToTab}>
        {SECTION_TABS.map((tab) => {
          const count = qaEmpty.has(tab.id) ? 0 : notesInSection(tab.section)
          return (
            <Tab
              key={tab.id}
              value={tab.id}
              label={tab.label}
              endContent={<Badge label={count} />}
            />
          )
        })}
        <Tab
          value={FAVORITES_TAB_ID}
          label="收藏"
          endContent={<Badge label={favBadge} />}
        />
      </TabList>
    </div>
  )

  const noteRows = (
    <ul className="border-b border-border">
      {notes.map((note) => {
        const isSelected = note.path === selectedPath
        return (
          <li
            key={note.path}
            data-selected={isSelected ? "true" : undefined}
            className="inbox-row flex items-center gap-1 border-b border-border pr-2 last:border-b-0"
          >
            <Link
              to={{ pathname: note.path, search: rowSearch }}
              data-note-path={note.path}
              aria-current={isSelected ? "true" : undefined}
              className="block min-w-0 flex-1 py-3 pr-1 pl-4 outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              <div
                className={cn(
                  "flex gap-x-3 gap-y-1",
                  isDateStacked ? "flex-col items-start" : "flex-wrap items-baseline justify-between",
                )}
              >
                <h3
                  className={cn(
                    "reading-list-item-title min-w-0",
                    !isDateStacked && "flex-1",
                  )}
                >
                  {note.title}
                </h3>
                <span className="reading-list-meta shrink-0">{note.shortDateLabel}</span>
              </div>
              <p className="reading-list-summary mt-1 line-clamp-1 text-muted-foreground">
                {note.summary}
              </p>
            </Link>
            <FavoriteButton
              kind="note"
              itemKey={note.path}
              title={note.title}
              inListRow
            />
          </li>
        )
      })}
    </ul>
  )

  // 空态操作指向实际有内容的栏目；所有栏目都为空时省略按钮。
  const fallbackTab = SECTION_TABS.find(
    (tab) => !qaEmpty.has(tab.id) && notesInSection(tab.section) > 0,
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
        : notes.length
          ? noteRows
          : (
            <div className="p-8">
              <EmptyState
                title="暂无收藏笔记"
                description="在笔记列表或正文标题旁点击书签，即可收藏到这里。"
                icon={<InboxIcon className="size-6" aria-hidden />}
                actions={
                  fallbackTab ? (
                    <button
                      type="button"
                      className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
                      onClick={() => navigateToTab(fallbackTab.id)}
                    >
                      去 {fallbackTab.label}
                    </button>
                  ) : undefined
                }
              />
            </div>
          )
    : notes.length
      ? noteRows
      : (
        <div className="p-8">
          <EmptyState
            title="这个栏目还没有文章"
            description={`「${sectionTitle}」当前没有任何笔记。`}
            icon={<InboxIcon className="size-6" aria-hidden />}
            actions={
              fallbackTab && fallbackTab.id !== activeSectionTab.id ? (
                <button
                  type="button"
                  className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
                  onClick={() => navigateToTab(fallbackTab.id)}
                >
                  去 {fallbackTab.label}
                </button>
              ) : undefined
            }
          />
        </div>
      )

  const showOutline = tocVariant === "outline" && headings.length >= 2

  const articleBody = selectedNote ? (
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
          <ArticleLinkScope basePath={articleBasePath}>
            <article className="reading-prose min-w-0">
              <ArticleBody
                note={selectedNote}
                titleAction={
                  <FavoriteButton
                    kind="note"
                    itemKey={selectedNote.path}
                    title={selectedNote.title}
                  />
                }
                tocSlot={
                  tocVariant === "selector" && headings.length >= 2 ? (
                    <ArticleToc
                      items={headings}
                      basePath={articleBasePath}
                      variant="selector"
                      scrollContainerRef={paneRef}
                    />
                  ) : undefined
                }
              />
            </article>
          </ArticleLinkScope>
        </div>
        {showOutline ? (
          <aside className="sticky top-6 w-48 shrink-0">
            <ArticleLinkScope basePath={articleBasePath}>
              <ArticleToc
                items={headings}
                basePath={articleBasePath}
                variant="outline"
                scrollContainerRef={paneRef}
              />
            </ArticleLinkScope>
          </aside>
        ) : null}
      </div>
    </div>
  ) : null

  const showMobileArticle = Boolean(linkedNote)

  return (
    <AstryxScope className="flex min-h-0 flex-1 flex-col">
      <div ref={surfaceRef} className="min-h-0 flex-1">
        {isSingleSurface ? (
          showMobileArticle && selectedNote ? (
            <div className="flex h-full flex-col">
              <div className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
                <button
                  type="button"
                  className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                  onClick={() => {
                    if (isFavoritesView) {
                      navigate({ pathname: "/notes", search: favSearch })
                    } else if (listTab) {
                      navigate({ pathname: listTab.path, search: normalSearch })
                    } else {
                      navigate({ pathname: activeSectionTab.path, search: normalSearch })
                    }
                  }}
                >
                  <ArrowLeft className="size-4" aria-hidden />
                  返回列表
                </button>
                <span className="min-w-0 truncate text-sm text-muted-foreground">
                  {selectedNote.title}
                </span>
              </div>
              <div
                ref={paneRef}
                role="region"
                aria-label="文章正文"
                data-article-scroll
                className="min-h-0 flex-1 overflow-y-auto"
              >
                {articleBody}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              <div className="shrink-0">{tabStrip}</div>
              <div
                ref={listRef}
                role="navigation"
                aria-label="笔记列表"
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
                  label="笔记列表"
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
                  label="调整列表宽度"
                />
              </>
            }
            content={
              <LayoutContent
                padding={0}
                isScrollable
                role="region"
                label="文章正文"
                data-article-scroll
                ref={paneRef}
              >
                {articleBody ?? (
                  <div className="p-8">
                    <EmptyState
                      title={
                        isFavoritesView
                          ? favStatus === "loading"
                            ? "正在加载收藏…"
                            : favStatus === "unavailable"
                              ? "无法加载收藏"
                              : "暂无收藏笔记"
                          : "没有选中文章"
                      }
                      description={
                        isFavoritesView
                          ? favStatus === "loading"
                            ? "正在同步已收藏的笔记。"
                            : favStatus === "unavailable"
                              ? "收藏服务暂不可用，恢复后点击左侧「重试」即可同步。"
                              : "在任意笔记列表或正文标题旁点击书签，即可收藏到这里。"
                          : "从左侧列表选择一篇笔记。"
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
