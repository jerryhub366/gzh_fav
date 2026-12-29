// 显示用的小工具：网站名、链接清洗、日期格式。

export const SITE_NAME = 'fav剪报';
export const SITE_TAGLINE = '先收藏，稍后判断；真正值得的再深入研究。';
export const P_SITE_URL = 'https://p.ladebuid.com/tools';

// 转发、分享时被加进链接的参数：对文章本身没用，有的还带着转发人的身份（比如企业微信用户 ID）。
const TRACKING_PARAMS = new Set([
  'fbclid', 'gclid', 'igshid', 'mc_cid', 'mc_eid', 'spm', 'spm_id_from', 'vd_source',
  'share_source', 'share_medium', 'wxwork_userid', 'isappinstalled', 'clicktime', 'enterid',
]);
// 微信链接上的其他附加参数（只在微信链接上去掉，别的网站可能真用到同名参数）
const WECHAT_JUNK = new Set([
  ...TRACKING_PARAMS, 'from', 'scene', 'subscene', 'sessionid', 'ascene', 'devicetype', 'version',
  'nettype', 'lang', 'exportkey', 'pass_ticket', 'wx_header', 'fontgear', 'realreporttime',
  'chksm', 'mpshare', 'srcid', 'sharer_sharetime', 'sharer_shareinfo', 'sharer_shareinfo_first',
]);
const WECHAT_KEEP = ['__biz', 'mid', 'idx', 'sn'];

export function cleanUrl(input: string): string {
  if (!input) return input;
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return input;
  }

  if (url.hostname === 'mp.weixin.qq.com') {
    url.hash = '';
    if (url.pathname.startsWith('/s/') && url.pathname.length > 3) {
      url.search = '';
      return url.toString();
    }
    // 老式文章链接 /s?__biz=…&mid=…&idx=…&sn=…：只留这四个，原样保留它们的写法（不重新编码 ==）
    if (url.pathname === '/s') {
      const pairs = url.search.replace(/^\?/, '').split('&').filter(Boolean);
      const kept = WECHAT_KEEP.map((key) => pairs.find((pair) => pair.split('=')[0] === key)).filter(Boolean);
      if (kept.length) return `${url.origin}/s?${kept.join('&')}`;
    }
    // 其他结构（合集、相册等）只去掉追踪参数，别把链接弄坏
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_/i.test(key) || WECHAT_JUNK.has(key.toLowerCase())) url.searchParams.delete(key);
    }
    return url.toString();
  }

  for (const key of [...url.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (lower.startsWith('utm_') || TRACKING_PARAMS.has(lower)) url.searchParams.delete(key);
  }
  if (url.hostname === 'x.com' || url.hostname.endsWith('.x.com') || url.hostname === 'twitter.com') {
    url.searchParams.delete('s');
    url.searchParams.delete('t');
  }
  if (url.hash === '#wechat_redirect') url.hash = '';
  return url.toString();
}

const SG = 'Asia/Singapore';

// 2026-12-29
export function formatDate(value: string | Date | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: SG, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

// 2026-12-29 15:31
export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: SG, hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  return `${formatDate(date)} ${time}`;
}

// 抓取没成功的条目：访客看不到它们，标题也可能只是链接里的一串 ID
export const HIDDEN_FROM_VISITORS = ['failed', 'link_only'];

export function isHiddenFromVisitors(status: string | null | undefined) {
  return HIDDEN_FROM_VISITORS.includes(status || '');
}
