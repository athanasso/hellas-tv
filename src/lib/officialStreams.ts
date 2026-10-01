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
  'ERTWorld.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTCosmos/default/index.m3u8',
    label: 'ERT World live',
  },
  'ERTCosmos.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTCosmos/default/index.m3u8',
    label: 'ERT Cosmos live',
  },
  'ERTSports.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports1/default/index.m3u8',
    label: 'ERT Sports live',
  },
  'ERTSports1.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports1/default/index.m3u8',
    label: 'ERT Sports 1 live',
  },
  'ERTSports2.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/ERTSports2/default/index.m3u8',
    label: 'ERT Sports 2 live',
  },
  'HellenicParliamentTV.gr': {
    kind: 'hls',
    url: 'https://ert-ucdn.broadpeak-aas.com/bpk-tv/VOULITV/default/index.m3u8',
    label: 'Vouli TV live',
  },

  // Star TV official direct HLS stream
  'StarChannel.gr': {
    kind: 'hls',
    url: 'https://livestar.siliconweb.com/media/star4/star4.m3u8',
    label: 'Star HD live',
  },

  // Open TV official direct HLS stream
  'OpenTV.gr': {
    kind: 'hls',
    url: 'https://liveopen.siliconweb.com/openTvLive/liveopen/chunks.m3u8',
    label: 'Open TV HD live',
  },

  // ANT1 official direct HLS stream
  'ANT1.gr': {
    kind: 'hls',
    url: 'https://mcdn.antennaplus.gr/live/media0/Ant1/HLS/Ant1.m3u8',
    label: 'ANT1 HD live',
  },

  // Alpha TV official direct HLS stream
  'AlphaTV.gr': {
    kind: 'hls',
    url: 'https://alphatvlive2.siliconweb.com/alphatvlive/live_abr/playlist.m3u8',
    label: 'Alpha HD live',
  },

  // SKAI official direct HLS stream
  'SkaiTV.gr': {
    kind: 'hls',
    url: 'https://skai-live.siliconweb.com/media/cambria4/index.m3u8',
    label: 'SKAI HD live',
  },

  // Makedonia TV (MAK TV) official direct HLS stream
  'MakedoniaTV.gr': {
    kind: 'hls',
    url: 'https://mcdn.antennaplus.gr/live/media0/MAK/HLS/MAK.m3u8',
    label: 'MAK TV live',
  },

  // Action 24 official direct HLS stream
  'Action24.gr': {
    kind: 'hls',
    url: 'https://actionlive.siliconweb.com/actionabr/actiontv/playlist.m3u8',
    label: 'Action 24 live',
  },

  // One Channel official direct HLS stream
  'OneChannel.gr': {
    kind: 'hls',
    url: 'https://onechannel.siliconweb.com/one/live_abr/playlist_dvr.m3u8',
    label: 'One Channel live',
  },

  // Kontra Channel official direct HLS stream
  'KontraChannel.gr': {
    kind: 'hls',
    url: 'https://kontralive.siliconweb.com/live/kontratv/playlist.m3u8',
    label: 'Kontra Channel live',
  },

  // Sigma TV official direct HLS stream
  'SigmaTV.cy': {
    kind: 'hls',
    url: 'https://sl2.sigmatv.com/hls/live.m3u8',
    label: 'Sigma TV live',
  },

  // 4E TV official direct HLS stream
  '4E.gr': {
    kind: 'hls',
    url: 'http://eu2.tv4e.gr:1935/live/myStream.sdp/playlist.m3u8',
    label: '4E live',
  },

  // RIK Sat official direct HLS stream
  'RIKSat.cy': {
    kind: 'hls',
    url: 'https://l3.cloudskep.com/cybcsat/abr/playlist.m3u8',
    label: 'RIK Sat live',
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
