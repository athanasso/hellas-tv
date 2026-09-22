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
  // https://www.megatv.com/live → Vindral live player
  'MegaChannel.gr': {
    kind: 'embed',
    url: 'https://player.vindral.com/?core.channelId=alteregomedia_megatv1_ci_6cc490c7-e5c6-486b-acf0-9bb9c20fa670&core.minBufferTime=2000&player.aspectRatio=16:9',
    referrer: 'https://www.megatv.com/live',
    label: 'Mega official live',
  },

  // ERTFLIX public live pages (no plain HLS in iptv-org)
  'ERT1.gr': {
    kind: 'embed',
    url: ERTFLIX.ert1,
    referrer: ERTFLIX.live,
    label: 'ERTFLIX live',
  },
  'ERT2.gr': {
    kind: 'embed',
    url: ERTFLIX.ert2,
    referrer: ERTFLIX.live,
    label: 'ERTFLIX live',
  },
  'ERT3.gr': {
    kind: 'embed',
    url: ERTFLIX.ert3,
    referrer: ERTFLIX.live,
    label: 'ERTFLIX live',
  },
  'ERTNews.gr': {
    kind: 'embed',
    url: ERTFLIX.news,
    referrer: ERTFLIX.live,
    label: 'ERTFLIX live',
  },
  'ERTWorld.gr': {
    kind: 'embed',
    url: ERTFLIX.world,
    referrer: ERTFLIX.live,
    label: 'ERTFLIX live',
  },
  'ERTSports.gr': {
    kind: 'embed',
    url: ERTFLIX.sports,
    referrer: ERTFLIX.live,
    label: 'ERTFLIX live',
  },
  'ERTSports1.gr': {
    kind: 'embed',
    url: ERTFLIX.sports,
    referrer: ERTFLIX.live,
    label: 'ERTFLIX live',
  },

  // Open / SKAI / Mad — official website live surfaces
  'OpenTV.gr': {
    kind: 'embed',
    url: 'https://www.tvopen.gr/live',
    referrer: 'https://www.tvopen.gr/live',
    label: 'Open TV live',
  },
  'SkaiTV.gr': {
    kind: 'embed',
    url: 'https://www.skai.gr/tv/live',
    referrer: 'https://www.skai.gr/tv/live',
    label: 'SKAI live',
  },
  'MadTV.gr': {
    kind: 'embed',
    url: 'https://mad.tv/',
    referrer: 'https://mad.tv/',
    label: 'Mad TV live',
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
