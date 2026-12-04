import { useEffect, useRef, useState, type RefObject } from "react"
import { useNavigate } from "react-router-dom"
import { LinkProvider } from "@astryxdesign/core/Link"
import { Outline } from "@astryxdesign/core/Outline"
import { Selector } from "@astryxdesign/core/Selector"

import { cn } from "cn"

export type ArticleTocItem = {
  id: string
  text: string
}

export type ArticleTocVariant = "outline" | "selector"

/**
 * Astryx Outline 的锚点输出完整「文章路径＋章节 ID」：
 * 复制链接与新标签打开都拿到真实地址；普通点击由本组件拦截后走路由。
 */
export function ArticleLinkScope({
  basePath,
  children,
}: {
  basePath: string
  children: React.ReactNode
}) {
  const OutlineLink = ({ href, ...rest }: { href?: string } & Record<string, unknown>) => (
    <a href={href ? `${basePath}${href}` : undefined} {...rest} />
  )
  return <LinkProvider component={OutlineLink}>{children}</LinkProvider>
}

const SCROLL_OFFSET = 88

type SpyTarget = RefObject<HTMLElement | null> | null

/**
 * 当前章节状态：优先监听调用方给出的正文滚动容器，
 * 兜底查找最近的 `data-article-scroll`（笔记右栏），最后退回窗口滚动（复盘页）。
 */
function useActiveHeading(items: ArticleTocItem[], scroller?: SpyTarget) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "")

  useEffect(() => {
    const ids = items.map((item) => item.id)

    const update = () => {
      const element = scroller?.current ?? null
      const base = element ? element.getBoundingClientRect().top : 0
      let current = ids[0] ?? ""
      for (const id of ids) {
        const heading = document.getElementById(id)
        if (!heading) continue
        if (heading.getBoundingClientRect().top <= base + SCROLL_OFFSET + 1) current = id
      }
      setActiveId(current)
    }

    update()
    const scrollElement = scroller?.current ?? null
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    scrollElement?.addEventListener("scroll", update, { passive: true })
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      scrollElement?.removeEventListener("scroll", update)
    }
  }, [items, scroller])

  return activeId
}

/**
 * 笔记与复盘共用的文章目录：
 * - 正文容器 >768px 时渲染右侧 `Outline`（粘性、24px 顶距由外层控制）。
 * - 其余情况渲染全宽 `Selector`，可访问名称「本页目录」。
 * 普通选择走 React Router 的替换导航（`文章路径#章节`）；
 * 修饰键点击交给浏览器（Outline 的链接在新标签打开真实地址）。
 */
export function ArticleToc({
  items,
  basePath,
  variant,
  scrollContainerRef,
  className,
}: {
  items: ArticleTocItem[]
  basePath: string
  variant: ArticleTocVariant
  scrollContainerRef?: RefObject<HTMLElement | null>
  className?: string
}) {
  const navigate = useNavigate()
  const activeId = useActiveHeading(items, scrollContainerRef)
  const interceptRef = useRef<HTMLDivElement>(null)

  // 统一激活：无论鼠标、Enter 还是 Space，都走「文章路径＋章节」的替换导航，
  // 并显式定位（地址相同时也重新滚动），修完高亮由 scroll spy 跟随。
  const activate = (id: string) => {
    navigate(`${basePath}#${id}`, { replace: true })
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "auto", block: "start" })
    }))
  }

  useEffect(() => {
    if (variant !== "outline") return
    const root = interceptRef.current
    if (!root) return
    const modifier = (event: { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean; button?: number }) =>
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (event.button ?? 0) !== 0
    // Outline 自己会 pushState 裸 hash；在捕获阶段拦截普通点击与空格，
    // 改走 React Router 的替换导航；修饰键点击交给浏览器新标签。
    const anchorOf = (event: Event) => {
      const target = event.target as HTMLElement | null
      const anchor = target?.closest("a")
      if (!anchor || !root.contains(anchor)) return null
      const id = anchor.getAttribute("href")?.split("#")[1]
      return id ? { anchor, id } : null
    }
    const onClickCapture = (event: MouseEvent) => {
      const hit = anchorOf(event)
      if (!hit) return
      if (event.defaultPrevented || modifier(event)) return
      event.preventDefault()
      event.stopPropagation()
      activate(hit.id)
    }
    const onKeyDownCapture = (event: KeyboardEvent) => {
      if (event.key !== " ") return
      const hit = anchorOf(event)
      if (!hit) return
      if (event.defaultPrevented || modifier(event)) return
      event.preventDefault()
      event.stopPropagation()
      activate(hit.id)
    }
    root.addEventListener("click", onClickCapture, true)
    root.addEventListener("keydown", onKeyDownCapture, true)
    return () => {
      root.removeEventListener("click", onClickCapture, true)
      root.removeEventListener("keydown", onKeyDownCapture, true)
    }
    // activate 由渲染闭包提供；依赖保持粗粒度即可。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basePath, navigate, variant])

  if (!items.length) return null

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "auto", block: "start" })
  }

  if (variant === "selector") {
    return (
      <div className={cn("mb-8", className)}>
        <Selector
          label="本页目录"
          isLabelHidden
          width="100%"
          value={activeId}
          options={items.map((item) => ({ value: item.id, label: item.text }))}
          onChange={(value) => {
            navigate(`${basePath}#${value}`, { replace: true })
            // 地址已相同时 Router 不触发重渲染，这里显式定位一次。
            requestAnimationFrame(() => requestAnimationFrame(() => scrollToId(value)))
          }}
        />
      </div>
    )
  }

  return (
    <div ref={interceptRef} className={className}>
      <Outline
        label="本页目录"
        items={items.map((item) => ({ id: item.id, label: item.text, level: 2 }))}
        activeId={activeId}
        scrollContainerRef={scrollContainerRef ?? undefined}
      />
    </div>
  )
}
