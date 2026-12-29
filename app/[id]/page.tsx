import type { Metadata } from 'next';
import { unstable_cache } from 'next/cache';
import { notFound } from 'next/navigation';
import { sql } from '@vercel/postgres';
import * as cheerio from 'cheerio';
import { proxyArticleImages } from '../../lib/html';
import AdminEditLink from './AdminEditLink';
import ArticleWorkflowPanel from './ArticleWorkflowPanel';
import { displayArticleTitle } from '../../lib/articleWorkflow';
import { SITE_NAME, cleanUrl, formatDate, isHiddenFromVisitors } from '../../lib/format';

interface Article {
  id: string;
  url: string;
  title: string;
  author: string;
  content: string;
  published_at: string;
  collected_at: string;
  extraction_status: string | null;
}

// 抓取失败时标题常常只是链接最后一段 ID 或域名，这种标题不展示
function isPlaceholderTitle(title: string, url: string) {
  const value = (title || '').trim();
  if (!value) return true;
  try {
    const parsed = new URL(url);
    const lastSegment = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || '');
    return value === lastSegment || value === parsed.hostname || value === parsed.hostname.replace(/^www\./, '');
  } catch {
    return false;
  }
}

function excerpt(html: string, max = 120) {
  const text = cheerio.load(html || '').root().text().replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

// Load article and precompute the render-ready HTML (image proxying + theme color
// stripping) in one cached unit, so repeat views skip both the DB round trip and
// the per-request Cheerio pass. The cache is invalidated via the
// 'article-detail' tag whenever content is created or edited.
async function loadArticle(id: string) {
  const { rows } = await sql`SELECT * FROM articles WHERE id = ${id}`;
  const article = rows[0] as Article | undefined;
  if (!article) return null;
  const broken = isHiddenFromVisitors(article.extraction_status);
  const url = cleanUrl(article.url);
  return {
    id: article.id,
    url,
    title: isPlaceholderTitle(article.title, article.url) ? '' : article.title,
    author: article.author,
    published_at: article.published_at,
    collected_at: article.collected_at,
    broken,
    // 抓取失败时存的是内部报错文字，不给访客看
    contentHtml: broken ? '' : proxyArticleImages(article.content),
    description: broken ? '' : excerpt(article.content),
  };
}

const getArticleCached = unstable_cache(loadArticle, ['article-detail-v2'], {
  revalidate: 600,
  tags: ['article-detail'],
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const article = await getArticleCached(id);
  if (!article) return { title: SITE_NAME };
  const title = article.title ? displayArticleTitle(article.title) : '（标题未抓到）';
  const description = article.description || `${article.author || ''} · 收藏在${SITE_NAME}`;
  return {
    title,
    description,
    openGraph: { title, description, siteName: SITE_NAME, type: 'article' },
    twitter: { card: 'summary', title, description },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const article = await getArticleCached(id);

  if (!article) {
    notFound();
  }

  const hasContent = article.contentHtml?.trim();
  const published = formatDate(article.published_at);

  return (
    <div className="mx-auto max-w-[720px] px-5 py-6 sm:py-10">
      <div className="mb-6 flex items-center justify-between gap-4 text-sm">
        <a href="/articles" className="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">
          ← {SITE_NAME}
        </a>
        <AdminEditLink id={article.id} />
      </div>
      <h1 className="mb-4 text-2xl font-bold leading-snug sm:text-3xl">
        {article.title ? displayArticleTitle(article.title) : '（标题未抓到）'}
      </h1>
      <div className="mb-8 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
        {article.author ? (
          <a href={`/articles?source=${encodeURIComponent(article.author)}`} className="hover:text-gray-900 dark:hover:text-white">
            {article.author}
          </a>
        ) : null}
        {published ? <span>发布于 {published}</span> : null}
        <a href={article.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline dark:text-blue-400">
          原文 ↗
        </a>
      </div>
      <ArticleWorkflowPanel id={article.id} url={article.url} />
      {hasContent ? (
        <div className="article-content" dangerouslySetInnerHTML={{ __html: article.contentHtml }} />
      ) : (
        <div className="rounded-lg border border-gray-200 p-4 text-gray-700 dark:border-gray-700 dark:text-gray-300">
          <p className="mb-3">这篇没能存下正文，请看原文。</p>
          <a href={article.url} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline dark:text-blue-400">
            打开原文 ↗
          </a>
        </div>
      )}
    </div>
  );
}
