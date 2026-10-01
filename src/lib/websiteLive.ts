import type { Channel } from '@/lib/api';
import {
  getOfficialPlayback,
  vindralEmbedUrl,
  type OfficialPlayback,
} from '@/lib/officialStreams';

const UA =
  'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36';

const LIVE_PATHS = ['/live', '/live/', '/tv/live', '/live-tv', '/player/tv', '/webtv'];

function originOf(website: string): string | null {
  try {
    const u = new URL(website);
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

/** Best-effort live page URL for WebView fallback inside the player. */
export function getWebsiteFallbackUrl(website?: string | null): string | null {
  if (!website) return null;
  try {
    const origin = originOf(website);
    if (!origin) return website.startsWith('http') ? website : null;
    // Prefer /live on the channel's own domain (Mega pattern)
    return `${origin}/live`;
  } catch {
    return null;
  }
}

function isProbablyLiveManifest(url: string): boolean {
  const lower = url.toLowerCase();
  if (!/\.m3u8(\?|$)/i.test(lower) && !/\.mpd(\?|$)/i.test(lower)) {
    return false;
  }
  // Skip obvious VOD / clip assets (Mega puts a VOD mp4/m3u8 in data-kwik_source during ads)
  if (/\/vod\//i.test(lower) || /original\.mp4/i.test(lower)) {
    return false;
  }
  return true;
}

function extractFromHtml(html: string, pageUrl: string): OfficialPlayback | null {
  // 1) Explicit HLS/DASH URLs in page source
  const manifests = [
    ...new Set(
      [...html.matchAll(/https?:[^"'\\\s<>]+/gi)]
        .map((m) => m[0].replace(/&amp;/g, '&'))
        .filter(isProbablyLiveManifest),
    ),
  ];
  if (manifests[0]) {
    return {
      kind: 'hls',
      url: manifests[0],
      referrer: pageUrl,
      label: 'Website live stream',
    };
  }

  // 2) KwikMotion data-kwik_source (Mega pattern) — only if it's a live manifest
  const kwik = [...html.matchAll(/data-kwik_source=["']([^"']+)["']/gi)].map((m) =>
    m[1].replace(/&amp;/g, '&'),
  );
  for (const src of kwik) {
    if (isProbablyLiveManifest(src)) {
      return {
        kind: 'hls',
        url: src,
        referrer: pageUrl,
        label: 'Website player source',
      };
    }
  }

  // 3) Vindral official player (Mega live fallback)
  const vindralMatch =
    html.match(
      /player\.vindral\.com\/\?[^"'\\\s<>]*channelId=([a-zA-Z0-9_-]+)/i,
    ) || html.match(/core\.channelId=([a-zA-Z0-9_-]+)/i);
  if (vindralMatch?.[1] && vindralMatch[1].length > 16) {
    return {
      kind: 'embed',
      url: vindralEmbedUrl(vindralMatch[1]),
      referrer: pageUrl,
      label: 'Official Vindral live',
    };
  }

  // 4) Generic live player iframe on same site / known player hosts
  const iframes = [...html.matchAll(/<iframe[^>]+src=["']([^"']+)["']/gi)].map((m) =>
    m[1].replace(/&amp;/g, '&'),
  );
  for (const src of iframes) {
    if (/vindral\.com/i.test(src)) {
      return {
        kind: 'embed',
        url: src.startsWith('http') ? src : new URL(src, pageUrl).toString(),
        referrer: pageUrl,
        label: 'Official embed player',
      };
    }
  }

  return null;
}

async function fetchText(url: string): Promise<{ url: string; html: string } | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (!html || html.length < 200) return null;
    return { url: res.url || url, html };
  } catch {
    return null;
  }
}

/**
 * Resolve a public live playback source for a channel using:
 * 1) curated official overrides (e.g. Mega Vindral)
 * 2) scraping the channel's own website /live pages (same approach as megatv.com/live)
 */
export async function resolveWebsiteLive(
  channel: Pick<Channel, 'id' | 'website'>,
): Promise<OfficialPlayback | null> {
  const official = getOfficialPlayback(channel.id);
  if (official) return official;

  const origin = originOf(channel.website || '');
  if (!origin) return null;

  const candidates = Array.from(
    new Set([`${origin}/live`, `${origin}/live-tv`, channel.website].filter(Boolean) as string[]),
  );

  for (const candidate of candidates) {
    const page = await fetchText(candidate);
    if (!page) continue;
    const found = extractFromHtml(page.html, page.url);
    if (found) return found;
  }

  return null;
}
