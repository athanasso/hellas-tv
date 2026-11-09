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

export const EXTRA_ALLOWED_CHANNEL_IDS = new Set([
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

const SYNTHETIC_CHANNELS: Channel[] = [
  {
    id: 'ERTSports4.gr',
    name: 'ERT Sports 4',
    alt_names: ['ΕΡΤ Sports 4'],
    network: 'ERT',
    owners: ['Hellenic Broadcasting Corporation'],
    country: 'GR',
    subdivision: 'Attica',
    city: 'Athens',
    broadcast_area: ['gr'],
    languages: ['ell'],
    categories: ['sports'],
    is_nsfw: false,
    launched: '2020-01-01',
    closed: '',
    replaced_by: '',
    website: 'https://www.ertflix.gr',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/e/ec/ERT_Sports_logo.svg',
  },
  {
    id: 'ERTSports5.gr',
    name: 'ERT Sports 5',
    alt_names: ['ΕΡΤ Sports 5'],
    network: 'ERT',
    owners: ['Hellenic Broadcasting Corporation'],
    country: 'GR',
    subdivision: 'Attica',
    city: 'Athens',
    broadcast_area: ['gr'],
    languages: ['ell'],
    categories: ['sports'],
    is_nsfw: false,
    launched: '2020-01-01',
    closed: '',
    replaced_by: '',
    website: 'https://www.ertflix.gr',
    logo: 'https://upload.wikimedia.org/wikipedia/commons/e/ec/ERT_Sports_logo.svg',
  },
  {
    id: 'SportFMTV2.gr',
    name: 'SPORT FM TV 2 (Basketball)',
    alt_names: [
      'SPORT FM TV 2',
      'ΣΠΟΡ FM TV 2',
      'Sport FM TV Basketball',
      'SportFM Basketball',
      'Sport FM 2',
      'Μπάσκετ',
      'Basketball',
    ],
    network: 'SPORT FM',
    owners: ['SPORT FM'],
    country: 'GR',
    subdivision: 'Attica',
    city: 'Athens',
    broadcast_area: ['gr'],
    languages: ['ell'],
    categories: ['sports'],
    is_nsfw: false,
    launched: '2024-01-01',
    closed: '',
    replaced_by: '',
    website: 'https://www.sportfmtv.gr/media-video/sport-fm-linear-channel-2',
    logo: 'https://images.ctfassets.net/4jepypi6v8wj/media_1r5k8b1/196361a19759c906aac64c43142fc8b4/1790853579296-SportFM_TV2_logo_1024.jpg',
  },
  {
    id: 'SportFMTV1.gr',
    name: 'SPORT FM TV 1 (Football)',
    alt_names: [
      'SPORT FM TV 1',
      'SPORT FM TV',
      'ΣΠΟΡ FM TV 1',
      'ΣΠΟΡ FM TV',
      'Sport FM TV 1',
      'SportFM Football',
      'Sport FM 1',
      'Ποδόσφαιρο',
      'Football',
    ],
    network: 'SPORT FM',
    owners: ['SPORT FM'],
    country: 'GR',
    subdivision: 'Attica',
    city: 'Athens',
    broadcast_area: ['gr'],
    languages: ['ell'],
    categories: ['sports'],
    is_nsfw: false,
    launched: '2024-01-01',
    closed: '',
    replaced_by: '',
    website: 'https://www.sportfmtv.gr/media-video/sport-fm-linear-channel-1',
    logo: 'https://images.ctfassets.net/4jepypi6v8wj/media_1xos3h0/c928134e3557f1776d8b32cffee3e181/1790853550217-SportFM_TV1_logo_1024.jpg',
  },
];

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
 * Fetches Greek + Cypriot + verified diaspora/international channels from iptv-org
 * and joins available HLS streams, official embeds, and high-quality logos from logos.json.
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

  const combinedCatalog: Channel[] = [...allChannels, ...SYNTHETIC_CHANNELS];

  const catalogChannels = combinedCatalog.filter(
    (c) =>
      (CATALOG_COUNTRIES.has(c.country) || EXTRA_ALLOWED_CHANNEL_IDS.has(c.id)) &&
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
      if (a.country === 'GR') return -1;
      if (b.country === 'GR') return 1;
      if (a.country === 'CY') return -1;
      if (b.country === 'CY') return 1;
      return a.country.localeCompare(b.country);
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
  'ERTSports5.gr': 'sports', // ERT Sports 5
  'SportFMTV1.gr': 'sports', // SPORT FM TV 1 Football
  'SportFMTV2.gr': 'sports', // SPORT FM TV 2 Basketball
  'AlertTV.gr': 'news', // News & talk
  'DELTATV.gr': 'news', // Regional Thrace / Evros news
  'CenterTV.gr': 'general', // Regional Eastern Macedonia
  'LychnosTV.gr': 'religious', // Religious / cultural
  'MegaNews.gr': 'news', // 24/7 Digital News
  'EuronewsGreek.fr': 'news', // Euronews Greek
  'EuronewsEnglish.fr': 'news', // Euronews English
  'DW.de': 'news', // Deutsche Welle
  'TV5MondeEurope.fr': 'general', // TV5 Monde Europe
  'BBCNews.uk': 'news', // BBC News
  'MontrealGreekTV.ca': 'general', // Canada Greek diaspora
  'MoonbugKids.uk': 'kids', // Moonbug Kids
  'MrBeanAnimated.uk': 'kids', // Mr Bean Animated
  'TRTCocuk.tr': 'kids', // TRT Çocuk
  'AfarinTV.iq': 'kids', // Afarin TV
  'KissKissTV.it': 'music', // Kiss TV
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
