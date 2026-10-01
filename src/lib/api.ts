import { getOfficialPlayback } from '@/lib/officialStreams';
import { fetchLogoMap, CURATED_LOGOS } from '@/lib/logos';
import { getChannelPopularity } from '@/lib/nationals';

export interface Stream {
  channel: string;
  url: string;
  timeshift?: string;
  http_referrer?: string;
  user_agent?: string;
  status?: string;
}

export interface Channel {
  id: string;
  name: string;
  alt_names: string[];
  network: string;
  owners: string[];
  country: string;
  subdivision: string;
  city: string;
  broadcast_area: string[];
  languages: string[];
  categories: string[];
  is_nsfw: boolean;
  launched: string;
  closed: string;
  replaced_by: string;
  website: string;
  logo: string;
}

export interface GreekChannel extends Channel {
  /** Primary HLS URL when available */
  streamUrl: string | null;
  /** All known stream URLs for this channel */
  streamUrls: string[];
  /** Official website embed player (e.g. Mega Vindral / ERTFLIX) */
  embedUrl: string | null;
}

/** @deprecated Use GreekChannel */
export type ActiveGreekChannel = GreekChannel;

const CHANNELS_URL = 'https://iptv-org.github.io/api/channels.json';
const STREAMS_URL = 'https://iptv-org.github.io/api/streams.json';

const CATALOG_COUNTRIES = new Set(['GR', 'CY']);

const DEAD_CHANNEL_IDS = new Set([
  'AeolosTV.gr',
  'AlfaSport.cy',
  'ART.gr',
  'ARTTV.gr',
  'DionTV.gr',
  'EpirusTV1.gr',
  'ERTSports.gr', // Legacy duplicate of ERTSports1.gr
  'FarosTV2.gr',
  'MesogeiosTV.gr',
  'Telekriti.gr',
  'ThrakiNetTV.gr',
  'VouliTV.cy',
]);

/**
 * Fetches Greek + Cypriot channels from iptv-org and joins available HLS streams,
 * official embeds, and high-quality logos from logos.json.
 * Excludes channels with no active stream and dead streams.
 */
export async function fetchActiveGreekChannels(): Promise<GreekChannel[]> {
  const [channelsRes, streamsRes, logoMap] = await Promise.all([
    fetch(CHANNELS_URL, { signal: AbortSignal.timeout(9000) }),
    fetch(STREAMS_URL, { signal: AbortSignal.timeout(9000) }),
    fetchLogoMap().catch(() => new Map<string, string>()),
  ]);

  if (!channelsRes.ok || !streamsRes.ok) {
    throw new Error('Failed to fetch IPTV data');
  }

  const allChannels: Channel[] = await channelsRes.json();
  const allStreams: Stream[] = await streamsRes.json();

  const catalogChannels = allChannels.filter(
    (c) =>
      CATALOG_COUNTRIES.has(c.country) &&
      !c.closed &&
      !DEAD_CHANNEL_IDS.has(c.id),
  );

  const streamsByChannel = new Map<string, string[]>();
  for (const stream of allStreams) {
    if (stream.status === 'error' || stream.status === 'timeout') {
      continue;
    }
    if (!stream.channel || !stream.url) continue;
    const list = streamsByChannel.get(stream.channel) ?? [];
    if (!list.includes(stream.url)) {
      list.push(stream.url);
    }
    streamsByChannel.set(stream.channel, list);
  }

  const channels: GreekChannel[] = catalogChannels
    .map((channel) => {
      const urls = streamsByChannel.get(channel.id) ?? [];
      const official = getOfficialPlayback(channel.id);
      const embedUrl = official?.kind === 'embed' ? official.url : null;
      const officialHls = official?.kind === 'hls' ? official.url : null;
      const streamUrls = officialHls
        ? [officialHls, ...urls.filter((u) => u !== officialHls)]
        : urls;
      const logo =
        CURATED_LOGOS[channel.id]?.[0] ||
        logoMap.get(channel.id) ||
        channel.logo ||
        '';

      return {
        ...channel,
        logo,
        streamUrls,
        streamUrl: streamUrls[0] ?? null,
        embedUrl,
      };
    })
    .filter(hasLiveStream);

  return channels.sort((a, b) => {
    const aLive = hasLiveStream(a) ? 0 : 1;
    const bLive = hasLiveStream(b) ? 0 : 1;
    if (aLive !== bLive) return aLive - bLive;

    const aRank = getChannelPopularity(a.id);
    const bRank = getChannelPopularity(b.id);
    if (aRank !== bRank) return aRank - bRank;

    if (a.country !== b.country) {
      return a.country === 'GR' ? -1 : 1;
    }
    return a.name.localeCompare(b.name, 'el');
  });
}

export const CATEGORY_OVERRIDES: Record<string, string> = {
  // Broadcaster corrections
  'Action24.gr': 'news', // Was incorrectly "movies" in iptv-org; it is news/talk & sports
  'ANT1.gr': 'general', // Major nationwide general network (alongside Mega, Alpha, Skai, Open)
  'StarChannel.gr': 'general', // Major nationwide general network
  'ERT3.gr': 'general', // General public broadcaster (regional/culture/sports)
  'AtticaTV.gr': 'news', // Informational & news talk
  'KontraChannel.gr': 'news', // Informational & political talk
  'EcclesiaTV.gr': 'religious', // Official television of Church of Greece (was empty)
  'ZouglaTV.gr': 'news', // Online news TV portal (was empty)
  'Xplore.gr': 'documentary', // Travel & documentary (was empty)
  'ReloadPlay.gr': 'music', // Music TV (was empty)
  'Sat7Arabic.cy': 'religious', // Christian religious broadcast (was empty)
  'Sat7Turk.cy': 'religious', // Christian religious broadcast (was empty)
  'RIK1.cy': 'general', // Cyprus national public broadcaster (was empty)
  'RIK2.cy': 'general', // Cyprus national public broadcaster (was empty)
  'RIKHD.cy': 'general', // Cyprus national public broadcaster (was empty)
  'RIKSat.cy': 'general', // Cyprus national public broadcaster (was empty)
  'SigmaTV.cy': 'general', // Cyprus major commercial network (was empty)
  'ERTKids.gr': 'kids', // Children's programming
  'ERTSports4.gr': 'sports', // ERT Sports 4
  'AlertTV.gr': 'news', // News & talk
  'DELTATV.gr': 'news', // Regional Thrace / Evros news
  'CenterTV.gr': 'general', // Regional Eastern Macedonia
  'LychnosTV.gr': 'religious', // Religious / cultural
  'MegaNews.gr': 'news', // 24/7 Digital News
};

export function getChannelCategory(channel: Channel): string {
  const overridden = CATEGORY_OVERRIDES[channel.id];
  const mainCat = overridden || channel.categories?.[0] || 'general';
  return mainCat.charAt(0).toUpperCase() + mainCat.slice(1);
}

export function getChannelCategories(channels: GreekChannel[]): string[] {
  const cats = new Set<string>();
  for (const channel of channels) {
    cats.add(getChannelCategory(channel));
  }
  return Array.from(cats).sort();
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length > 1) {
    return (parts[0][0] + parts[1][0]).substring(0, 2).toUpperCase();
  }
  return name.substring(0, 2).toUpperCase();
}

export function hasLiveStream(channel: GreekChannel): boolean {
  return Boolean(channel.streamUrl || channel.embedUrl);
}
