import { useEffect, useRef, useState, type ReactNode } from "react"
import { ScrollArea } from "radix-ui"

// One real horizontal scroll viewport for trading tables. The Radix scrollbar
// is rendered only while the table actually overflows, so an empty/fitting
// table does not grow a dead track.
export function TradingTableScroll({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [overflowing, setOverflowing] = useState(false)

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const measure = () => setOverflowing(viewport.scrollWidth - viewport.clientWidth > 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    if (viewport.firstElementChild) observer.observe(viewport.firstElementChild)
    return () => observer.disconnect()
  }, [])

  return (
    <ScrollArea.Root
      type="always"
      data-slot="trading-table-scroll"
      className="relative w-full min-w-0 overflow-hidden rounded-lg border"
    >
      <ScrollArea.Viewport
        ref={viewportRef}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="w-full rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&>div]:!block"
      >
        {children}
        {overflowing ? <div aria-hidden className="h-3" /> : null}
      </ScrollArea.Viewport>
      {overflowing ? (
        <ScrollArea.Scrollbar
          orientation="horizontal"
          aria-label={`${label}滚动条`}
          className="flex h-3 touch-none select-none border-t border-border/60 p-[2px]"
        >
          <ScrollArea.Thumb className="relative h-full rounded-full bg-muted-foreground/40 transition-colors hover:bg-muted-foreground/70" />
        </ScrollArea.Scrollbar>
      ) : null}
      <ScrollArea.Corner />
    </ScrollArea.Root>
  )
}
