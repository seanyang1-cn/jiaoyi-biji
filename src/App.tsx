import { lazy, Suspense } from "react"
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom"

import { SiteLayout } from "@/components/site-layout"
import { TradingDataProvider } from "@/components/trading/trading-data"
import { ArticlePage } from "@/pages/article-page"
import { HomePage } from "@/pages/home-page"

const TradingOverviewPage = lazy(() =>
  import("@/pages/trading/overview-page").then((module) => ({
    default: module.TradingOverviewPage,
  })),
)
const TradingReviewsPage = lazy(() =>
  import("@/pages/trading/reviews-page").then((module) => ({
    default: module.TradingReviewsPage,
  })),
)
const TradingReviewDetailPage = lazy(() =>
  import("@/pages/trading/review-detail-page").then((module) => ({
    default: module.TradingReviewDetailPage,
  })),
)

export default function App() {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="px-8 py-16 text-sm text-muted-foreground">正在加载页面…</div>
        }
      >
        <Routes>
          <Route element={<SiteLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/2026-10" element={<HomePage />} />
            <Route path="/2026-09" element={<HomePage />} />
            <Route path="/2026-08" element={<HomePage />} />
            <Route path="/2026-07" element={<HomePage />} />
            <Route path="/2026-06" element={<HomePage />} />
            <Route path="/2026-02" element={<HomePage />} />
            <Route path="/case-study/:slug" element={<ArticlePage />} />
            <Route path="/mindset/:slug" element={<ArticlePage />} />
            <Route path="/process/:slug" element={<ArticlePage />} />
            <Route
              path="/trading"
              element={
                <TradingDataProvider>
                  <Outlet />
                </TradingDataProvider>
              }
            >
              <Route index element={<TradingOverviewPage />} />
              <Route
                path="positions"
                element={<Navigate to="/trading?tab=positions" replace />}
              />
              <Route
                path="closed"
                element={<Navigate to="/trading?tab=closed" replace />}
              />
              <Route path="reviews" element={<TradingReviewsPage />} />
              <Route path="reviews/:episodeKey" element={<TradingReviewDetailPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
