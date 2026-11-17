import { useEffect } from "react"
import { Link, useParams } from "react-router-dom"

import { ArticleToc } from "@/components/article-toc"
import { getTradingReview, isPublishedReview } from "@/data/trading-reviews"
import { extractHeadings } from "@/lib/trading"

export function TradingReviewDetailPage() {
  const { episodeKey = "" } = useParams()
  const review = getTradingReview(episodeKey)

  useEffect(() => {
    document.title = review ? `${review.title} · 复盘` : "未找到复盘"
  }, [review])

  if (!review || !isPublishedReview(review)) {
    return (
      <div className="trading-scope mx-auto w-full max-w-3xl">
        <h1 className="mb-3 text-3xl leading-tight font-semibold tracking-tight max-md:text-2xl">
          未找到复盘
        </h1>
        <p className="mb-6 text-sm text-muted-foreground">
          EpisodeKey「{episodeKey}」没有对应的已定稿复盘。
        </p>
        <div className="flex flex-wrap gap-4 text-sm">
          <Link className="underline underline-offset-4" to="/trading/reviews">
            返回个人复盘
          </Link>
          <Link className="underline underline-offset-4" to="/trading?tab=closed">
            查看已平仓
          </Link>
        </div>
      </div>
    )
  }

  const headings = extractHeadings(review.body)
  const showToc = headings.length >= 2

  return (
    <div
      className={
        showToc ? "trading-scope relative w-full xl:pr-52" : "trading-scope mx-auto w-full max-w-3xl"
      }
    >
      <article className="trading-review mx-auto w-full min-w-0 max-w-3xl">
        <div className="mb-6 flex flex-wrap gap-4 text-sm">
          <Link
            className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
            to="/trading/reviews"
          >
            ← 返回个人复盘
          </Link>
          <Link
            className="text-muted-foreground underline underline-offset-4 hover:text-foreground"
            to="/trading?tab=closed"
          >
            查看已平仓
          </Link>
        </div>
        <div dangerouslySetInnerHTML={{ __html: review.body }} />
      </article>
      {showToc ? <ArticleToc items={headings} /> : null}
    </div>
  )
}
