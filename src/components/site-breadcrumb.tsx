import { useLocation } from "react-router-dom"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { getNoteByPath } from "@/data/notes"
import { getReviewMeta } from "@/data/trading-reviews/registry"

const tradingTitles: Record<string, string | null> = {
  "/trading": null,
  "/trading/reviews": "个人复盘",
}

function getTradingCrumb(pathname: string) {
  if (pathname in tradingTitles) {
    return { section: "我的交易", title: tradingTitles[pathname] ?? "交易概览" }
  }
  if (pathname.startsWith("/trading/reviews/")) {
    const review = getReviewMeta(decodeURIComponent(pathname.slice("/trading/reviews/".length)))
    return {
      section: "个人复盘",
      title: review ? review.title : "未找到复盘",
    }
  }
  return null
}

export function SiteBreadcrumb() {
  const { pathname } = useLocation()
  const tradingCrumb = getTradingCrumb(pathname)
  const note = tradingCrumb ? null : getNoteByPath(pathname)

  if (!tradingCrumb && !note) {
    return (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>首页</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    )
  }

  const crumb = tradingCrumb ?? { section: note!.section, title: note!.title }
  const showSection = pathname !== "/trading"

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {showSection ? (
          <>
            <BreadcrumbItem className="hidden md:block">
              <span className="text-muted-foreground">{crumb.section}</span>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
          </>
        ) : null}
        <BreadcrumbItem>
          <BreadcrumbPage>{crumb.title}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}
