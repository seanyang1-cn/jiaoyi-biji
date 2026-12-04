import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react"
import { Link, Outlet, useLocation } from "react-router-dom"
import { Search } from "lucide-react"
import { AppShellMobileContext } from "@astryxdesign/core/AppShell"
import { Button } from "@astryxdesign/core/Button"
import { LinkProvider } from "@astryxdesign/core/Link"
import {
  TopNav,
  TopNavHeading,
  TopNavItem,
  TopNavRenderContext,
} from "@astryxdesign/core/TopNav"

import { FavoriteWriteAlert, FavoritesProvider } from "@/components/favorites-ui"
import { AstryxScope } from "@/components/notes/astryx-scope"
import { SiteBreadcrumb } from "@/components/site-breadcrumb"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { isNotesPath, normalizePathname, searchNotes, type NavItem } from "@/data/notes"

const MOBILE_QUERY = "(max-width: 768px)"

const PRIMARY_ITEMS: NavItem[] = [
  { title: "交易概览", path: "/trading", id: "trading-overview" },
  { title: "交易笔记", path: "/notes", id: "trading-notes" },
  { title: "交易复盘", path: "/trading/reviews", id: "trading-reviews" },
]

function isPrimaryActive(item: NavItem, pathname: string) {
  const normalized = normalizePathname(pathname)
  if (item.id === "trading-notes") return isNotesPath(normalized)
  if (item.id === "trading-reviews") {
    return normalized === item.path || normalized.startsWith(`${item.path}/`)
  }
  return normalized === item.path
}

function isInboxPath(pathname: string) {
  const normalized = normalizePathname(pathname)
  return (
    isNotesPath(normalized)
    || normalized === "/trading/reviews"
    || normalized.startsWith("/trading/reviews/")
  )
}

function useIsMobileNav() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia(MOBILE_QUERY).matches : false,
  )

  useEffect(() => {
    const mql = window.matchMedia(MOBILE_QUERY)
    const update = () => setIsMobile(mql.matches)
    update()
    mql.addEventListener("change", update)
    return () => mql.removeEventListener("change", update)
  }, [])

  return isMobile
}

function RouterLink({
  href,
  ...props
}: ComponentProps<"a"> & { href?: string }) {
  if (!href) return <a {...props} />
  return <Link to={href} {...props} />
}

function NotesSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const triggerRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const restoreFocusRef = useRef(true)

  const trimmed = query.trim()
  const results = useMemo(() => searchNotes(query), [query])

  const openSearch = () => {
    restoreFocusRef.current = true
    setOpen(true)
  }

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) setQuery("")
  }

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        size="sm"
        label="搜索笔记"
        icon={<Search className="size-4" aria-hidden />}
        onClick={openSearch}
        aria-haspopup="dialog"
        aria-expanded={open}
        style={{ whiteSpace: "nowrap" }}
      />
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className="flex max-h-[min(32rem,calc(100dvh-2rem))] flex-col gap-3 overflow-hidden p-4 sm:max-w-lg"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            inputRef.current?.focus()
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (restoreFocusRef.current) triggerRef.current?.focus()
          }}
        >
          <DialogHeader className="shrink-0">
            <DialogTitle>搜索笔记</DialogTitle>
            <DialogDescription>跨分类搜索全部交易笔记标题</DialogDescription>
          </DialogHeader>
          <div className="relative shrink-0">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="输入关键词搜索笔记…"
              aria-label="搜索笔记关键词"
              className="pl-9"
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto border-t pt-2">
            {results.length ? (
              <ul className="divide-y divide-border">
                {results.map((note) => (
                  <li key={note.path}>
                    <Link
                      to={note.path}
                      onClick={() => {
                        restoreFocusRef.current = false
                        setOpen(false)
                        setQuery("")
                      }}
                      className="block rounded-md px-2 py-2.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
                          {note.title}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {note.section} · {note.shortDateLabel}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                {trimmed ? `没有匹配「${trimmed}」的笔记` : "没有匹配的笔记"}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function SiteLayout() {
  const { pathname, hash, key: locationKey } = useLocation()
  const isMobile = useIsMobileNav()
  const navKey = `${locationKey}|${isMobile}`
  const [prevNavKey, setPrevNavKey] = useState(navKey)
  const [mobileOpen, setMobileOpen] = useState(false)
  if (prevNavKey !== navKey) {
    setPrevNavKey(navKey)
    if (mobileOpen) setMobileOpen(false)
  }
  const mobileNavId = useId()
  const inboxRoute = isInboxPath(pathname)
  const showNotesSearch = isNotesPath(pathname)

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])

  const mobileContext = useMemo(
    () => ({
      isMobile,
      isMobileNavOpen: mobileOpen,
      mobileNavId,
      toggleMobileNav: () => setMobileOpen((prev) => !prev),
      openMobileNav: () => setMobileOpen(true),
      closeMobileNav: () => setMobileOpen(false),
      isMobileNavEnabled: true,
      hasAutoToggle: true,
    }),
    [isMobile, mobileOpen, mobileNavId],
  )

  const heading = (
    <TopNavHeading
      logo={
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground"
          aria-hidden
        >
          S
        </span>
      }
      heading="Seanyang"
      subheading="Trade Journal"
    />
  )

  const navItems = (
    <>
      {PRIMARY_ITEMS.map((item) => (
        <TopNavItem
          key={item.id}
          label={item.title}
          href={item.path}
          isSelected={isPrimaryActive(item, pathname)}
          style={{ whiteSpace: "nowrap" }}
        />
      ))}
    </>
  )

  return (
    <FavoritesProvider>
      <div
        className={
          inboxRoute
            ? "flex h-dvh flex-col overflow-hidden bg-background"
            : "flex min-h-dvh flex-col bg-background"
        }
      >
        <header className="sticky top-0 z-30 shrink-0 border-b bg-background">
          <AstryxScope className="px-2 md:px-4">
            <LinkProvider component={RouterLink}>
              <AppShellMobileContext value={mobileContext}>
                <TopNavRenderContext value={isMobile ? "mobile-bar" : "default"}>
                  <TopNav
                    label="主导航"
                    heading={heading}
                    centerContent={navItems}
                    endContent={showNotesSearch ? <NotesSearch key={locationKey} /> : undefined}
                    style={{ flexWrap: "nowrap" }}
                  />
                </TopNavRenderContext>
                {isMobile ? (
                  <TopNavRenderContext value="drawer">
                    <TopNav
                      label="主导航"
                      heading={heading}
                      centerContent={navItems}
                    />
                  </TopNavRenderContext>
                ) : null}
              </AppShellMobileContext>
            </LinkProvider>
          </AstryxScope>
        </header>
        <SiteBreadcrumb />
        <FavoriteWriteAlert />
        <main
          className={
            inboxRoute
              ? "flex min-h-0 min-w-0 flex-1 flex-col"
              : "flex min-w-0 flex-1 flex-col px-4 py-4 md:px-6 md:py-6"
          }
        >
          <Outlet />
        </main>
      </div>
    </FavoritesProvider>
  )
}
