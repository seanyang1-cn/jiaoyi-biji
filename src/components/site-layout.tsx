import { useEffect, type CSSProperties } from "react"
import { Outlet, useLocation } from "react-router-dom"
import { cn } from "cn"

import { AppSidebar } from "@/components/app-sidebar"
import { SearchProvider } from "@/components/search-context"
import { SiteBreadcrumb } from "@/components/site-breadcrumb"
import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"

export function SiteLayout() {
  const { pathname } = useLocation()
  const isDashboard = pathname === "/trading"

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <SearchProvider>
      <SidebarProvider
        style={
          isDashboard
            ? ({
                "--sidebar-width": "18rem",
                "--header-height": "3rem",
              } as CSSProperties)
            : undefined
        }
      >
        <AppSidebar variant={isDashboard ? "inset" : "sidebar"} />
        <SidebarInset>
          <header
            className={cn(
              "sticky top-0 z-20 flex shrink-0 items-center gap-2 border-b bg-background",
              isDashboard ? "h-12 px-4 lg:px-6" : "h-16 px-4",
            )}
          >
            <SidebarTrigger className="-ml-1" />
            <Separator
              orientation="vertical"
              className="mr-2 data-[orientation=vertical]:h-4"
            />
            <SiteBreadcrumb />
          </header>
          {isDashboard ? (
            <div className="flex flex-1 flex-col px-4 py-4 md:py-6 lg:px-6">
              <Outlet />
            </div>
          ) : (
            <div className="flex flex-1 flex-col px-8 pt-8 pb-16 max-md:px-5 max-md:pt-5 max-md:pb-12">
              <Outlet />
            </div>
          )}
        </SidebarInset>
      </SidebarProvider>
    </SearchProvider>
  )
}
