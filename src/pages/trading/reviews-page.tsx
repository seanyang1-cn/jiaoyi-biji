import { useEffect } from "react"
import { Link } from "react-router-dom"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { finalizedReviewMetas } from "@/data/trading-reviews/registry"
import { reviewPath } from "@/lib/trading"

export function TradingReviewsPage() {
  const reviews = finalizedReviewMetas()

  useEffect(() => {
    document.title = "个人复盘"
  }, [])

  return (
    <div className="trading-scope mx-auto w-full max-w-4xl">
      <header className="mb-8">
        <p className="mb-2 text-sm font-medium text-muted-foreground">我的交易</p>
        <h1 className="mb-2 text-3xl leading-tight font-semibold tracking-tight max-md:text-2xl">
          个人复盘
        </h1>
        <p className="text-sm text-muted-foreground">
          仅收录 Sean 确认定稿的复盘；按出场日期倒序，同日按 EpisodeKey 升序。
        </p>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>已定稿复盘</CardTitle>
        </CardHeader>
        <CardContent>
          {reviews.length ? (
            <Table className="min-w-[420px]">
              <TableHeader>
                <TableRow>
                  <TableHead>标的 / EpisodeKey</TableHead>
                  <TableHead>出场日期</TableHead>
                  <TableHead>复盘</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reviews.map((review) => (
                  <TableRow key={review.episodeKey}>
                    <TableCell>
                      <span className="flex flex-col gap-0.5">
                        <strong className="font-medium">{review.symbol}</strong>
                        <span className="font-mono text-xs text-muted-foreground">
                          {review.episodeKey}
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="tabular-nums">{review.exitDate}</TableCell>
                    <TableCell>
                      <Link
                        to={reviewPath(review.episodeKey)}
                        className="underline-offset-4 hover:underline"
                      >
                        {review.title} 复盘
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              暂无已定稿复盘
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
