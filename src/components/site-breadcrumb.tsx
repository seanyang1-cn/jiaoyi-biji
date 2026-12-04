import { Fragment } from "react"
import { Link, useLocation } from "react-router-dom"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  DEFAULT_SECTION_TAB,
  SECTION_TABS,
  getNoteByPath,
  normalizePathname,
} from "@/data/notes"
import { getReviewMeta } from "@/data/trading-reviews/registry"

type Crumb = { label: string; to?: string }

function crumbsFor(pathname: string): Crumb[] {
  const normalized = normalizePathname(pathname)
  if (normalized.startsWith("/trading/reviews/")) {
    const key = decodeURIComponent(normalized.slice("/trading/reviews/".length))
    const review = getReviewMeta(key)
    return [
      { label: "交易复盘", to: "/trading/reviews" },
      { label: review ? review.title : "未找到复盘" },
    ]
  }

  const note = getNoteByPath(normalized)
  if (note) {
    const tab = SECTION_TABS.find((item) => item.section === note.section) ?? DEFAULT_SECTION_TAB
    return [
      { label: "交易笔记", to: "/notes" },
      { label: tab.label, to: tab.path },
      { label: note.title },
    ]
  }

  return []
}

export function SiteBreadcrumb() {
  const { pathname } = useLocation()
  const crumbs = crumbsFor(pathname)

  if (!crumbs.length) return null

  return (
    <div className="shrink-0 border-b bg-background px-4 py-2 md:px-6">
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap overflow-hidden">
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1
            return (
              <Fragment key={`${crumb.label}-${index}`}>
                {index > 0 ? <BreadcrumbSeparator className="shrink-0" /> : null}
                <BreadcrumbItem className={isLast ? "min-w-0 flex-1" : "shrink-0"}>
                  {crumb.to && !isLast ? (
                    <BreadcrumbLink asChild>
                      <Link to={crumb.to}>{crumb.label}</Link>
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage className="block truncate">
                      {crumb.label}
                    </BreadcrumbPage>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
    </div>
  )
}
