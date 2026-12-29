import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'
import './globals.css'
import { SITE_NAME, SITE_TAGLINE } from '../lib/format'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  metadataBase: new URL('https://fav.ladebuid.com'),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description: `Jerry 的阅读收藏：${SITE_TAGLINE}`,
  openGraph: { siteName: SITE_NAME, locale: 'zh_CN' },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="zh-CN">
      <body className={inter.className}>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  )
}