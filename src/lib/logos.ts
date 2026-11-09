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

const EXTRA_LOGO_CHANNELS = new Set([
  'EuronewsGreek.fr',
  'EuronewsEnglish.fr',
  'DW.de',
  'TV5MondeEurope.fr',
  'BBCNews.uk',
  'MontrealGreekTV.ca',
  'MoonbugKids.uk',
  'MrBeanAnimated.uk',
  'TRTCocuk.tr',
  'AfarinTV.iq',
  'KissKissTV.it',
  'ERTSports4.gr',
  'ERTSports5.gr',
  'SportFMTV1.gr',
  'SportFMTV2.gr',
]);

/** Pick the best logo URL per channel id from iptv-org logos.json */
export function buildLogoMap(logos: LogoRecord[]): Map<string, string> {
  const best = new Map<string, { url: string; score: number }>();

  for (const logo of logos) {
    if (!logo.channel || !logo.url) continue;
    if (
      !logo.channel.endsWith('.gr') &&
      !logo.channel.endsWith('.cy') &&
      !EXTRA_LOGO_CHANNELS.has(logo.channel)
    ) {
      continue;
    }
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
  const res = await fetch(LOGOS_URL, { signal: AbortSignal.timeout(6000) });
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
  return getFallbackLogo(website, 128) || getDuckDuckGoIcon(website);
}

/** High-resolution verified logos for Greek & Cypriot broadcasters */
export const CURATED_LOGOS: Record<string, string[]> = {
  'SportFMTV1.gr': [
    'https://images.ctfassets.net/4jepypi6v8wj/media_1xos3h0/c928134e3557f1776d8b32cffee3e181/1790853550217-SportFM_TV1_logo_1024.jpg',
    'https://static.yinzcam.com/api/venues/pao/prod/assets/channel-logos/channel-1.svg',
  ],
  'SportFMTV2.gr': [
    'https://images.ctfassets.net/4jepypi6v8wj/media_1r5k8b1/196361a19759c906aac64c43142fc8b4/1790853579296-SportFM_TV2_logo_1024.jpg',
    'https://static.yinzcam.com/api/venues/pao/prod/assets/channel-logos/channel-2.svg',
  ],
  'ANT1.gr': [
    'https://www.antenna.gr/images/Logo_ANT1_black.png',
    'https://www.antenna.gr/images/logo.svg',
    'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/ANT1_logo.svg/330px-ANT1_logo.svg.png',
  ],
  'ANT1Cyprus.cy': [
    'https://www.antenna.gr/images/Logo_ANT1_black.png',
    'https://i.imgur.com/2KAObBt.png',
  ],
  'MegaChannel.gr': [
    'https://www.megatv.com/wp-content/themes/megatv/common/imgs/favicon/apple-icon-180x180.png',
    'https://www.megatv.com/wp-content/themes/megatv/common/imgs/favicon/android-icon-192x192.png',
    'https://www.megatv.com/wp-content/themes/megatv/common/imgs/favicon/apple-icon-152x152.png',
  ],
  'AlphaTV.gr': [
    'https://i.imgur.com/6twzd38.png',
    'https://www.alphatv.gr/favicon.ico',
  ],
  'SkaiTV.gr': [
    'https://i.imgur.com/mrKRFnf.png',
  ],
  'StarChannel.gr': [
    'https://i.imgur.com/6NUpxhr.png',
  ],
  'OpenTV.gr': [
    'https://opentv-static.siliconweb.com/images/open_192x192.png',
    'https://s.tvopen.gr/images/OpenLogo.svg',
    'https://www.tvopen.gr/favicon.ico',
  ],
  'ERT1.gr': [
    'https://i.imgur.com/UKbCtC1.png',
  ],
  'ERT2.gr': [
    'https://i.imgur.com/nMHKG3A.png',
  ],
  'ERT3.gr': [
    'https://i.imgur.com/f2l9bDR.png',
  ],
  'ERTNews.gr': [
    'https://www.ert.gr/wp-content/uploads/2025/09/ert-news-white-bg-menu-optimized.svg',
    'https://i.imgur.com/HXbsPfB.png',
  ],
  'KontraChannel.gr': [
    'https://kontrachannel.gr/images/kontrachannel24.png',
  ],
  'HellenicParliamentTV.gr': [
    'https://i.imgur.com/o2cvqv3.png',
  ],
  'Action24.gr': [
    'https://www.action24.gr/wp-content/uploads/2023/01/cropped-action24-favicon-192x192.png',
    'https://www.action24.gr/wp-content/uploads/2023/01/action24-logo.svg',
  ],
  'OneChannel.gr': [
    'https://onechannel.gr/wp-content/uploads/2023/05/onechannel_logo.png',
    'https://onechannel.gr/wp-content/uploads/2023/07/cropped-favicon-32x32-1-192x192.png',
  ],
  'OneChannelCyprus.cy': [
    'https://onechannel.gr/wp-content/uploads/2023/05/onechannel_logo.png',
  ],
  'NaftemporikiTV.gr': [
    'https://i.imgur.com/9OFdMud.png',
  ],
  'MakedoniaTV.gr': [
    'https://i.imgur.com/0arT0Xc.png',
  ],
  'ERTSports.gr': [
    'https://i.imgur.com/EsczO2H.png',
  ],
  'ERTSports1.gr': [
    'https://i.imgur.com/EsczO2H.png',
  ],
  'ERTSports2.gr': [
    'https://i.imgur.com/b2SNQPi.png',
  ],
  'ERTSports3.gr': [
    'https://i.imgur.com/b2SNQPi.png',
  ],
  'ERTSports4.gr': [
    'https://i.imgur.com/EsczO2H.png',
  ],
  'ERTSports5.gr': [
    'https://i.imgur.com/EsczO2H.png',
  ],
  'ERTKids.gr': [
    'https://csr.ert.gr/wp-content/uploads/2024/04/%CE%95%CE%A1%CE%A4-kids.png',
  ],
  'ERTWorld.gr': [
    'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bc/ChannelLogo-ERTWORLD1.png/960px-ChannelLogo-ERTWORLD1.png',
    'https://i.imgur.com/UKbCtC1.png',
  ],
  'MadViral.gr': [
    'https://i.imgur.com/W3sGgWd.png',
  ],
  'PellaTV.gr': [
    'https://i.imgur.com/JnDXKZo.png',
  ],
  'CablenetCinema.cy': [
    'https://cablenet.com.cy/wp-content/uploads/2023/03/favicon.png',
  ],
  'AlphaTVCyprus.cy': [
    'https://i.imgur.com/No45vwk.png',
    'https://i.imgur.com/6twzd38.png',
  ],
  'SyrosTV1.gr': [
    'https://i.imgur.com/4kt4EX9.png',
    'https://syrostv1.gr/wp-content/uploads/2023/04/favicon.png',
  ],
  'NetmaxTV.gr': [
    'https://i.imgur.com/SwyMNPJ.png',
  ],
  'AeolosTV.gr': [
    'https://cdn.aeolos.tv/2021/09/logo300.png',
  ],
  'AstraTV.gr': [
    'https://www.astratv.gr/wp-content/uploads/2024/10/cropped-ASTRATV_LOGO3-scaled-1-192x192.jpg',
    'https://www.astratv.gr/wp-content/uploads/2023/11/mainlogo.png',
  ],
  'ExtraProNews.gr': [
    'https://www.extra3.tv/wp-content/uploads/2017/06/extra-152x152-b.png',
    'https://www.extra3.tv/wp-content/uploads/2017/02/extra_logo.png',
  ],
  'AlertTV.gr': [
    'https://www.alerttv.com.gr/rails/active_storage/representations/redirect/eyJfcmFpbHMiOnsiZGF0YSI6MTUwNzQsInB1ciI6ImJsb2JfaWQifX0=--ce297e375c33df832baaadebac0a26fcf7e1c922/eyJfcmFpbHMiOnsiZGF0YSI6eyJmb3JtYXQiOiJwbmciLCJyZXNpemVfdG9fZml0IjpbMjAwLDEwMF19LCJwdXIiOiJ2YXJpYXRpb24ifX0=--0f804c14d0c07aa643f3710f8718dd779c487b16/LogoAlert%20(1).png',
  ],
  'DELTATV.gr': [
    'https://deltatv.gr/wp-content/uploads/2026/09/logo-150x150.webp',
  ],
  'CenterTV.gr': [
    'https://centertv.gr/wp-content/uploads/2019/09/center-logo.png',
  ],
  'LychnosTV.gr': [
    'https://lychnos.org/wp-content/uploads/2020/04/Lychnos-Logo-for-website-scaled.jpg',
  ],
  'MegaNews.gr': [
    'https://www.megatv.com/wp-content/themes/whsk_newmegatv_2025/assets/images/mega-news-hover.png',
    'https://i.imgur.com/gKzBfcm.png',
  ],
  'EuronewsEnglish.fr': [
    'https://i.imgur.com/g7s60c1.png',
    'https://i.imgur.com/8t9mdg9.png',
  ],
  'EuronewsGreek.fr': [
    'https://i.imgur.com/g7s60c1.png',
    'https://i.imgur.com/8t9mdg9.png',
  ],
  'MrBeanAnimated.uk': [
    'https://i.imgur.com/5RZ78WP.png',
  ],
};

/** Ordered fallbacks for Image components that can retry on error. */
export function logoCandidates(
  logo: string | null | undefined,
  website?: string | null,
  channelId?: string | null,
): string[] {
  const list: string[] = [];
  if (channelId && CURATED_LOGOS[channelId]) {
    list.push(...CURATED_LOGOS[channelId]);
  }
  if (logo) list.push(logo);
  const g = website ? getFallbackLogo(website, 128) : '';
  const ddg = website ? getDuckDuckGoIcon(website) : '';
  if (g) list.push(g);
  if (ddg) list.push(ddg);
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
    const g = getFallbackLogo(homepage, 128);
    const ddg = getDuckDuckGoIcon(homepage);
    if (g) candidates.push(g);
    if (ddg) candidates.push(ddg);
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
    const g = getFallbackLogo(homepage, 128);
    const ddg = getDuckDuckGoIcon(homepage);
    if (g) list.push(g);
    if (ddg) list.push(ddg);
  }
  return Array.from(new Set(list.filter(Boolean)));
}
