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

const KNOWN_LIVE_URLS: Record<string, string> = {
  'megatv.com': 'https://www.megatv.com/live/',
  'tvopen.gr': 'https://www.tvopen.gr/OpenTVLive?autoplay=true',
  'antenna.gr': 'https://www.antenna.gr/live',
  'alphatv.gr': 'https://www.alphatv.gr/live/',
  'skaitv.gr': 'https://www.skai.gr/tv/live',
  'skai.gr': 'https://www.skai.gr/tv/live',
  'star.gr': 'https://www.star.gr/tv/live-stream',
  'ert.gr': 'https://www.ertflix.gr/live',
  'action24.gr': 'https://www.action24.gr/live-stream/',
  'sportfmtv.gr': 'https://www.sportfmtv.gr/media-video/sport-fm-linear-channel-2',
};

const ERT_CHANNEL_PAGES: Record<string, string> = {
  'ERT1.gr': 'https://www.ertflix.gr/epg/channel/ept-1-live',
  'ERT2.gr': 'https://www.ertflix.gr/epg/channel/ept-2-live',
  'ERT3.gr': 'https://www.ertflix.gr/epg/channel/ept-3-live',
  'ERTNews.gr': 'https://www.ertflix.gr/epg/channel/ept-news-live',
  'ERTWorld.gr': 'https://www.ertflix.gr/epg/channel/ept-world-live',
  'ERTCosmos.gr': 'https://www.ertflix.gr/epg/channel/ept-world-live',
  'ERTSports.gr': 'https://www.ertflix.gr/epg/channel/ert-sports-1-live',
  'ERTSports1.gr': 'https://www.ertflix.gr/epg/channel/ert-sports-1-live',
  'ERTSports2.gr': 'https://www.ertflix.gr/epg/channel/ert-sports-2-live',
};

const VERIFIED_CHANNEL_PAGES: Record<string, string> = {
  ...ERT_CHANNEL_PAGES,
  'MegaChannel.gr': 'https://www.megatv.com/live/',
  'ANT1Cyprus.cy': 'https://www.ant1live.com/live-stream',
  'AlphaTVCyprus.cy': 'https://www.alphacyprus.com.cy/live',
  'OmegaChannel.cy': 'https://omegatv.com.cy/live/',
  'RIK1.cy': 'https://tv.rik.cy/live-tv/rik-1/',
  'RIK2.cy': 'https://tv.rik.cy/live-tv/rik-2/',
  'RIKHD.cy': 'https://tv.rik.cy/live-tv/rik-hd/',
  'RIKSat.cy': 'https://tv.rik.cy/live-tv/rik-sat/',
  'Action24.gr': 'https://www.action24.gr/live-stream/',
  'AtticaTV.gr': 'https://www.atticatv.gr/',
  'KontraChannel.gr': 'https://kontrachannel.gr/live/',
  'BlueSkyTV.gr': 'https://blueskytv.gr/live-tv/',
  'IonianTV.gr': 'https://ioniantv.gr/live/',
  'OneChannel.gr': 'https://1channel.gr/live/',
  'NaftemporikiTV.gr': 'https://www.naftemporiki.gr/ntv/',
  'MadTV.gr': 'https://www.mad.gr/madtv/',
  'SportFMTV1.gr': 'https://www.sportfmtv.gr/media-video/sport-fm-linear-channel-1',
  'SportFMTV2.gr': 'https://www.sportfmtv.gr/media-video/sport-fm-linear-channel-2',
};

/**
 * URL to open in Chrome for tab-cast / screen-mirroring help.
 * Prefer the broadcaster live page over a raw embed player (e.g. Vindral).
 */
export function getCastBrowserUrl(opts: {
  websiteFallback?: string | null;
  website?: string | null;
  channelId?: string | null;
  embedUrl?: string | null;
}): string {
  return (
    opts.websiteFallback ||
    getWebsiteFallbackUrl(opts.website, opts.channelId) ||
    (opts.website?.startsWith('http') ? opts.website : null) ||
    opts.embedUrl ||
    'https://www.megatv.com/live'
  );
}

/** Best-effort live page URL for WebView fallback inside the player. */
export function getWebsiteFallbackUrl(
  website?: string | null,
  channelId?: string | null,
): string | null {
  if (channelId && VERIFIED_CHANNEL_PAGES[channelId]) {
    return VERIFIED_CHANNEL_PAGES[channelId];
  }
  if (!website) return null;
  try {
    const raw = website.startsWith('http') ? website : `https://${website}`;
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./, '');
    if (KNOWN_LIVE_URLS[host]) {
      return KNOWN_LIVE_URLS[host];
    }
    return raw;
  } catch {
    return website.startsWith('http') ? website : null;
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
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (!html || html.length < 200) return null;
    return { url: res.url || url, html };
  } catch {
    return null;
  }
}

const SPORT_FM_CONTENT_IDS: Record<string, string> = {
  'SportFMTV1.gr': '6649e847-98ff-425e-b3c7-22e998b41d79',
  'SportFMTV2.gr': '2a05abde-b35b-4334-8eb8-f55e14880306',
};

const SPORT_FM_APPSYNC = {
  url: 'https://vh33zrthcffldaeiaea5snvuem.appsync-api.eu-central-1.amazonaws.com/graphql',
  apiKey: 'da2-ida73mk7drfhzi67dyh76odb6a',
  tenantId: 'VENUE_PAO',
};

const sportFmCache = new Map<string, { playback: OfficialPlayback; expiresAt: number }>();

async function resolveSportFmLive(channelId: string): Promise<OfficialPlayback | null> {
  const contentId = SPORT_FM_CONTENT_IDS[channelId];
  if (!contentId) return null;

  const cached = sportFmCache.get(channelId);
  if (cached && Date.now() < cached.expiresAt - 60_000) {
    return cached.playback;
  }

  try {
    const mutation = `
      mutation {
        startPublicPlayback(
          tenant_id: "${SPORT_FM_APPSYNC.tenantId}"
          content_id: "${contentId}"
          device_type: "WEB"
          platform: "BROWSER"
        ) {
          cast_hls_manifest_url
          expires_at
        }
      }
    `;

    const res = await fetch(SPORT_FM_APPSYNC.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': SPORT_FM_APPSYNC.apiKey,
      },
      body: JSON.stringify({ query: mutation }),
      signal: AbortSignal.timeout(6000),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const result = data?.data?.startPublicPlayback;
    const manifestUrl: string | undefined = result?.cast_hls_manifest_url;
    if (manifestUrl) {
      const expiresAt = result.expires_at
        ? new Date(result.expires_at).getTime()
        : Date.now() + 3 * 3600_000;
      const playback: OfficialPlayback = {
        kind: 'hls',
        url: manifestUrl,
        referrer: 'https://www.sportfmtv.gr/',
        label: channelId === 'SportFMTV2.gr' ? 'SPORT FM TV 2 Basketball live' : 'SPORT FM TV 1 live',
      };
      sportFmCache.set(channelId, { playback, expiresAt });
      return playback;
    }
  } catch (err) {
    console.warn(`[SportFM] startPublicPlayback failed for ${channelId}:`, err);
  }
  return null;
}

/**
 * Resolve a public live playback source for a channel using:
 * 1) curated official HLS overrides
 * 2) scraping the channel's own website /live pages (tokenized HLS, e.g. Alpha Cyprus)
 * 3) curated official embed fallback (e.g. Mega Vindral)
 */
export async function resolveWebsiteLive(
  channel: Pick<Channel, 'id' | 'website'>,
): Promise<OfficialPlayback | null> {
  const official = getOfficialPlayback(channel.id);
  if (official?.kind === 'hls') return official;

  if (channel.id in SPORT_FM_CONTENT_IDS) {
    const sportFmStream = await resolveSportFmLive(channel.id);
    if (sportFmStream) return sportFmStream;
  }

  const verifiedPage = VERIFIED_CHANNEL_PAGES[channel.id];
  const origin = originOf(channel.website || '');
  const candidates = Array.from(
    new Set(
      [
        verifiedPage,
        origin ? `${origin}/live` : null,
        origin ? `${origin}/live-tv` : null,
        channel.website,
      ].filter(Boolean) as string[],
    ),
  );

  for (const candidate of candidates) {
    const page = await fetchText(candidate);
    if (!page) continue;
    const found = extractFromHtml(page.html, page.url);
    if (found?.kind === 'hls') return found;
    if (found && !official) return found;
  }

  return official;
}
