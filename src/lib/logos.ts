/** Official channel logos from iptv-org + high-res website fallbacks. */

export type LogoRecord = {
  channel: string;
  feed: string | null;
  in_use?: boolean;
  tags?: string[];
  width?: number;
  height?: number;
  format?: string;
  url: string;
};

const LOGOS_URL = 'https://iptv-org.github.io/api/logos.json';

function scoreLogo(logo: LogoRecord): number {
  const w = logo.width || 0;
  const h = logo.height || 0;
  const area = w * h;
  // Prefer roughly square / badge-like logos for cards over ultra-wide wordmarks
  const ratio = w > 0 && h > 0 ? Math.min(w, h) / Math.max(w, h) : 0.5;
  const inUse = logo.in_use === false ? 0 : 50_000;
  const formatBonus =
    logo.format?.toUpperCase() === 'SVG'
      ? 5_000
      : logo.format?.toUpperCase() === 'PNG'
        ? 3_000
        : 0;
  // Mild preference for less-wide logos (look sharper in square cards)
  const shapeBonus = Math.round(ratio * 20_000);
  return inUse + area + formatBonus + shapeBonus;
}

/** Pick the best logo URL per channel id from iptv-org logos.json */
export function buildLogoMap(logos: LogoRecord[]): Map<string, string> {
  const best = new Map<string, { url: string; score: number }>();

  for (const logo of logos) {
    if (!logo.channel || !logo.url) continue;
    const score = scoreLogo(logo);
    const prev = best.get(logo.channel);
    if (!prev || score > prev.score) {
      best.set(logo.channel, { url: logo.url, score });
    }
  }

  const map = new Map<string, string>();
  for (const [id, entry] of best) {
    map.set(id, entry.url);
  }
  return map;
}

export async function fetchLogoMap(): Promise<Map<string, string>> {
  const res = await fetch(LOGOS_URL);
  if (!res.ok) return new Map();
  const data = (await res.json()) as LogoRecord[];
  return buildLogoMap(data);
}

/** Google Favicon API — request large size (still a favicon, last resort). */
export function getFallbackLogo(website: string, size = 128): string {
  if (!website) return '';
  try {
    const origin = new URL(website).origin;
    return `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(origin)}&size=${size}`;
  } catch {
    return '';
  }
}

/** DuckDuckGo site icon — often sharper than Google’s 16px favicon. */
export function getDuckDuckGoIcon(website: string): string {
  if (!website) return '';
  try {
    const host = new URL(website).hostname.replace(/^www\./, '');
    return `https://icons.duckduckgo.com/ip3/${host}.ico`;
  } catch {
    return '';
  }
}

/**
 * Resolve a display logo URL with quality preference:
 * 1) iptv-org / channel logo
 * 2) DuckDuckGo site icon
 * 3) Google favicon @128
 */
export function resolveLogoUrl(logo: string | null | undefined, website?: string | null): string {
  if (logo) return logo;
  if (!website) return '';
  return getDuckDuckGoIcon(website) || getFallbackLogo(website, 128);
}

/** Ordered fallbacks for Image components that can retry on error. */
export function logoCandidates(
  logo: string | null | undefined,
  website?: string | null,
): string[] {
  const list: string[] = [];
  if (logo) list.push(logo);
  const ddg = website ? getDuckDuckGoIcon(website) : '';
  const g = website ? getFallbackLogo(website, 128) : '';
  if (ddg) list.push(ddg);
  if (g) list.push(g);
  return Array.from(new Set(list.filter(Boolean)));
}

/** Prefer a usable radio icon; upgrade tiny/broken favicons via homepage. */
export function resolveRadioIcon(
  favicon: string | null | undefined,
  homepage: string | null | undefined,
): string {
  const candidates: string[] = [];
  if (favicon && !/default|placeholder|1x1|blank/i.test(favicon)) {
    candidates.push(favicon);
  }
  if (homepage) {
    const ddg = getDuckDuckGoIcon(homepage);
    const g = getFallbackLogo(homepage, 128);
    if (ddg) candidates.push(ddg);
    if (g) candidates.push(g);
  }
  return candidates[0] || '';
}

export function radioIconCandidates(
  favicon: string | null | undefined,
  homepage: string | null | undefined,
): string[] {
  const list: string[] = [];
  if (favicon && !/default|placeholder|1x1|blank/i.test(favicon)) {
    list.push(favicon);
  }
  if (homepage) {
    const ddg = getDuckDuckGoIcon(homepage);
    const g = getFallbackLogo(homepage, 128);
    if (ddg) list.push(ddg);
    if (g) list.push(g);
  }
  return Array.from(new Set(list.filter(Boolean)));
}
