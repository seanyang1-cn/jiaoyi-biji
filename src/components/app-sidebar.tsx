import type { ComponentProps } from "react"
import { Link, useLocation } from "react-router-dom"

import { SearchForm } from "@/components/search-form"
import { useSearch } from "@/components/search-context"
import { VersionSwitcher } from "@/components/version-switcher"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  getMonthByPath,
  getNav,
  isNavItemActive,
  searchNotes,
  type NavGroup,
  type NavItem,
} from "@/data/notes"

const menuButtonClassName =
  "h-auto min-h-8 items-start whitespace-normal py-1.5 leading-[1.35] [&>span:last-child]:overflow-visible [&>span:last-child]:whitespace-normal [&>span:last-child]:text-clip"

const tradingGroup: NavGroup = {
  title: "我的交易",
  items: [
    { title: "交易概览", path: "/trading", id: "trading-overview" },
    { title: "个人复盘", path: "/trading/reviews", id: "trading-reviews" },
  ],
}

function isTradingItemActive(path: string, pathname: string) {
  if (path === "/trading/reviews") {
    return pathname === path || pathname.startsWith(`${path}/`)
  }
  return pathname === path
}

function SidebarNavLink({
  item,
  isActive,
}: {
  item: NavItem
  isActive: boolean
}) {
  const { isMobile, setOpenMobile } = useSidebar()

  return (
    <SidebarMenuButton asChild isActive={isActive} className={menuButtonClassName}>
      <Link
        to={item.path}
        onClick={() => {
          if (isMobile) setOpenMobile(false)
        }}
      >
        {item.title}
      </Link>
    </SidebarMenuButton>
  )
}

export function AppSidebar({ ...props }: ComponentProps<typeof Sidebar>) {
  const { pathname } = useLocation()
  const { query } = useSearch()
  const q = query.trim().toLowerCase()
  const activeMonth = getMonthByPath(pathname)

  const searchResults = q ? searchNotes(query) : []
  const noteGroups: NavGroup[] = q
    ? [
        {
          title: "搜索结果",
          items: searchResults.map((note) => ({
            title: note.title,
            path: note.path,
            id: note.path,
          })),
        },
      ]
    : getNav(activeMonth)
  const groups = [...noteGroups, tradingGroup]

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <VersionSwitcher currentMonth={activeMonth} />
        <SearchForm />
      </SidebarHeader>
      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.title}>
            <SidebarGroupLabel>{group.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              {group.items.length === 0 ? (
                <p className="px-2 py-1.5 text-sm text-sidebar-foreground/70">
                  没有匹配的笔记
                </p>
              ) : (
                <SidebarMenu>
                  {group.items.map((item) => {
                    const isActive =
                      group.title === "我的交易"
                        ? isTradingItemActive(item.path, pathname)
                        : isNavItemActive(item, pathname, group.title)
                    return (
                      <SidebarMenuItem key={item.id}>
                        <SidebarNavLink item={item} isActive={isActive} />
                      </SidebarMenuItem>
                    )
                  })}
                </SidebarMenu>
              )}
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarRail />
    </Sidebar>
  )
}
