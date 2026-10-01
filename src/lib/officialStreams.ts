/**
 * Official live playback overrides from each network's public live page.
 * Prefer embeds of the broadcaster's own player when no public HLS exists.
 */

export type PlaybackKind = 'hls' | 'embed';

export type OfficialPlayback = {
  kind: PlaybackKind;
  /** HLS/DASH URL or embeddable player URL */
  url: string;
  referrer?: string;
  label?: string;
};

const ERTFLIX = {
  ert1: 'https://www.ertflix.gr/epg/channel/ept-1-live',
  ert2: 'https://www.ertflix.gr/epg/channel/ept-2-live',
  ert3: 'https://www.ertflix.gr/epg/channel/ept-3-live',
  news: 'https://www.ertflix.gr/epg/channel/ept-news-live',
  world: 'https://www.ertflix.gr/epg/channel/ept-world-live',
  sports: 'https://www.ertflix.gr/epg/channel/ert-sports-1-live',
  live: 'https://www.ertflix.gr/live',
} as const;

/** Channel-id keyed overrides from iptv-org IDs */
export const OFFICIAL_PLAYBACK: Record<string, OfficialPlayback> = {
  // https://www.megatv.com/live → Vindral dedicated live player
  'MegaChannel.gr': {
    kind: 'embed',
    url: 'https://player.vindral.com/?core.channelId=alteregomedia_megatv1_ci_6cc490c7-e5c6-486b-acf0-9bb9c20fa670&core.minBufferTime=2000&player.aspectRatio=16:9',
    referrer: 'https://www.megatv.com/live',
    label: 'Mega official live',
  },

  // ERT official direct HLS streams (Broadpeak CDN)
  'ERT1.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERT1/default/index.m3u8',
    label: 'ERT 1 HD live',
  },
  'ERT2.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERT2/default/index.m3u8',
    label: 'ERT 2 HD live',
  },
  'ERT3.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERT3/default/index.m3u8',
    label: 'ERT 3 HD live',
  },
  'ERTNews.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTNews/default/index.m3u8',
    label: 'ERT News HD live',
  },
  'HellenicParliamentTV.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/VOULITV/default/index.m3u8',
    label: 'Vouli TV live',
  },

  // Open TV dedicated embed player (no website chrome)
  'OpenTV.gr': {
    kind: 'embed',
    url: 'https://www.tvopen.gr/OpenTVLive?autoplay=true',
    referrer: 'https://www.tvopen.gr/live',
    label: 'Open TV live',
  },

  // SKAI direct HLS stream
  'SkaiTV.gr': {
    kind: 'hls',
    url: 'http://skai-live-back.siliconweb.com/media/cambria4/index.m3u8',
    label: 'SKAI live',
  },
};

export function getOfficialPlayback(channelId: string): OfficialPlayback | null {
  return OFFICIAL_PLAYBACK[channelId] ?? null;
}

export function vindralEmbedUrl(channelId: string): string {
  return `https://player.vindral.com/?core.channelId=${encodeURIComponent(
    channelId,
  )}&core.minBufferTime=2000&player.aspectRatio=16:9`;
}
