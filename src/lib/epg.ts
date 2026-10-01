/**
 * Real EPG only — public XMLTV for Greece. No fabricated programmes.
 * Source: iptv-epg.org (community XMLTV aggregator).
 */

export type EpgProgramme = {
  channelId: string;
  title: string;
  description: string | null;
  start: Date;
  end: Date;
};

const EPG_URL = 'https://iptv-epg.org/files/epg-gr.xml';
const CACHE_TTL_MS = 3 * 60 * 60 * 1000;

type CacheEntry = {
  fetchedAt: number;
  xml: string;
};

let memoryCache: CacheEntry | null = null;
let inFlightFetch: Promise<string | null> | null = null;

function parseXmltvDate(raw: string): Date | null {
  // 20260322180000 +0200  or  20260322180000
  const m = raw.trim().match(
    /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-]\d{4})?/,
  );
  if (!m) return null;
  const [, y, mo, d, h, mi, s, tz] = m;
  const iso = `${y}-${mo}-${d}T${h}:${mi}:${s}${tz ? `${tz.slice(0, 3)}:${tz.slice(3)}` : 'Z'}`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export const EPG_CHANNEL_MAP: Record<string, string[]> = {
  // Greek National & Major Networks
  'MegaChannel.gr': ['MEGA.gr', 'Mega.gr', 'MEGA'],
  'AlphaTV.gr': ['ALPHA.gr', 'Alpha.gr', 'ALPHA'],
  'ANT1.gr': ['ANT1.gr', 'ANT 1', 'ANT1'],
  'OpenTV.gr': ['OPENBEYOND.gr', 'Open.gr', 'OPEN BEYOND'],
  'SkaiTV.gr': ['SKAI.gr', 'Skai.gr', 'SKAI'],
  'StarChannel.gr': ['STAR.gr', 'Star.gr', 'STAR'],
  'StarChannelInternational.gr': ['STAR.gr', 'Star.gr'],
  'MakedoniaTV.gr': ['MakedoniaTV.gr', 'MAK TV'],

  // ERT Public Broadcaster
  'ERT1.gr': ['ERT1.gr', 'ERT 1'],
  'ERT2.gr': ['ERT2.gr', 'ERT 2'],
  'ERT3.gr': ['ERT3.gr', 'ERT 3'],
  'ERTNews.gr': [
    '&#x395;&#x3A1;&#x3A4;NEWS.gr',
    'ΕΡΤNEWS.gr',
    'ERTNEWS.gr',
    'ERT News',
  ],
  'ERTSports.gr': ['ERTSPORTS.gr', 'ERTSports.gr', 'ERT Sports'],
  'ERTSports1.gr': ['ERTSPORTS.gr', 'ERTSports.gr', 'ERT Sports'],
  'ERTSports2.gr': ['ERTSPORTS.gr', 'ERTSports.gr', 'ERT Sports'],
  'ERTWorld.gr': ['ERTWORLD.gr', 'ERT WORLD'],
  'ERTCosmos.gr': ['ERTWORLD.gr', 'ERT WORLD'],
  'HellenicParliamentTV.gr': [
    'BOY&#x39B;&#x397;.gr',
    'BOYΛΗ.gr',
    'ΒΟΥΛΗ.gr',
    'Vouli',
  ],

  // News, Music & Specialty
  'Action24.gr': ['Action24.gr', 'Action 24'],
  'AtticaTV.gr': ['ATTICATV.gr', 'AtticaTV.gr', 'ATTICA TV'],
  'KontraChannel.gr': ['KontraChannel.gr', 'Kontra'],
  'BlueSkyTV.gr': ['BlueSky.gr', 'BlueSkyTV.gr', 'Blue Sky'],
  'OneChannel.gr': ['ONEChannel.gr', 'OneChannel.gr', 'ONE Channel'],
  'NaftemporikiTV.gr': ['Naftemporiki.gr', 'NaftemporikiTV.gr', 'Naftemporiki'],
  'MADTV.gr': ['MAD.gr', 'MADTV.gr', 'MAD TV'],
  'MADViral.gr': ['MADViral.gr', 'MAD Viral'],
  'SmileTV.gr': ['SmileTV.gr', 'Smile TV'],
  'PanikTV.gr': ['PanikTV.gr', 'Panik TV'],
  '4E.gr': ['4&#x395;.gr', '4Ε.gr', '4E'],

  // Regional Greece
  'VerginaTV.gr': [
    '&#x392;&#x3B5;&#x3C1;&#x3B3;&#x3AF;&#x3BD;&#x3B1;TV.gr',
    'ΒεργίναTV.gr',
    'VerginaTV.gr',
  ],
  'KritiTV.gr': [
    '&#x39A;&#x3A1;&#x397;&#x3A4;&#x397;TV.gr',
    'ΚΡΗΤΗTV.gr',
    'KritiTV.gr',
  ],
  'NeaTV.gr': [
    '&#x39A;&#x3C1;&#x3AE;&#x3C4;&#x3B7;&#x39D;&#x3AD;&#x3B1;&#x3A4;&#x3B7;&#x3BB;&#x3B5;&#x3CC;&#x3C1;&#x3B1;&#x3C3;&#x3B7;.gr',
    'ΚρήτηΝέαΤηλεόραση.gr',
  ],
  'StarKentrikisElladas.gr': [
    'Star&#x39A;&#x3B5;&#x3BD;&#x3C4;&#x3C1;&#x3B9;&#x3BA;&#x3AE;&#x3C2;&#x395;&#x3BB;&#x3BB;&#x3AC;&#x3B4;&#x3B1;&#x3C2;.gr',
    'StarΚεντρικήςΕλλάδας.gr',
  ],
  'ENAChannel.gr': ['ENAChannel.gr', 'ENA Channel'],
  'EpirusTV1.gr': ['EpirusTV1.gr', 'Epirus TV1'],
  'IonianTV.gr': ['IonianTV.gr', 'Ionian TV'],

  // Cyprus Networks
  'ANT1Cyprus.cy': ['ANT1.cy', 'ANT1Cyprus.cy'],
  'AlphaTVCyprus.cy': ['ALPHACYPRUS.cy', 'AlphaTVCyprus.cy'],
  'OmegaChannel.cy': ['OMEGA.cy', 'OmegaChannel.cy'],
  'SigmaTV.cy': ['SigmaTV.cy', 'Sigma.cy'],
  'PlusTV.cy': ['PlusTV.cy', 'Plus.cy'],
  'CapitalTV.cy': ['CapitalTV.cy', 'Capital.cy'],
  'OneChannelCyprus.cy': ['OneChannelCy.cy', 'OneChannelCyprus.cy'],
};

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function firstTag(block: string, tag: string): string | null {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const m = block.match(re);
  return m ? decodeXml(m[1]) : null;
}

async function loadXml(): Promise<string | null> {
  if (memoryCache && Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS) {
    return memoryCache.xml;
  }

  if (inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    try {
      const res = await fetch(EPG_URL, {
        headers: { Accept: 'application/xml,text/xml,*/*' },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) return null;
      const xml = await res.text();
      if (!xml || xml.length < 500 || !xml.includes('<programme')) return null;
      memoryCache = { fetchedAt: Date.now(), xml };
      return xml;
    } catch {
      return null;
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

function candidateIds(channelId: string, channelName?: string): string[] {
  const ids = new Set<string>([channelId]);
  const mapped = EPG_CHANNEL_MAP[channelId];
  if (mapped) {
    for (const m of mapped) ids.add(m);
  }
  // iptv-org style without country suffix
  const bare = channelId.replace(/\.(gr|cy)$/i, '');
  ids.add(bare);
  ids.add(bare.toLowerCase());
  ids.add(channelId.toLowerCase());
  if (channelName) {
    ids.add(channelName);
    ids.add(channelName.toLowerCase());
    ids.add(channelName.replace(/\s+/g, ''));
  }
  return Array.from(ids);
}

const parsedCache = new Map<string, { fetchedAt: number; programmes: EpgProgramme[] }>();
const PROGRAMME_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

const DUMMY_EPG_RE =
  /^(no\s*data(\s*available)?|no\s*info(rmation)?|no\s*programme|no\s*program|tba|to\s*be\s*announced|χωρίς\s*πρόγραμμα|δεν\s*υπάρχουν\s*(πληροφορίες|δεδομένα))$/i;

export function isDummyEpgTitle(title?: string | null): boolean {
  if (!title) return true;
  const norm = title.trim().replace(/[.,!?:;]+$/, '');
  return DUMMY_EPG_RE.test(norm);
}

/**
 * Returns real upcoming/now programmes for a channel, or [] when unavailable.
 */
export async function fetchChannelSchedule(
  channelId: string,
  channelName?: string,
  limit = 30,
): Promise<EpgProgramme[]> {
  const cacheKey = `${channelId}:${channelName || ''}`;
  const cached = parsedCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < PROGRAMME_CACHE_TTL_MS) {
    return cached.programmes;
  }

  const xml = await loadXml();
  if (!xml) return [];

  const ids = candidateIds(channelId, channelName);
  
  // Fast slice extraction: find channel chunk instead of running RegExp across 10MB
  let channelChunk: string | null = null;
  for (const id of ids) {
    const needle = `channel="${id}"`;
    const first = xml.indexOf(needle);
    if (first !== -1) {
      const last = xml.lastIndexOf(needle);
      const blockStart = xml.lastIndexOf('<programme', first);
      const blockEnd = xml.indexOf('</programme>', last);
      if (blockStart !== -1 && blockEnd !== -1) {
        channelChunk = xml.substring(blockStart, blockEnd + 12);
        break;
      }
    }
  }

  if (!channelChunk) {
    parsedCache.set(cacheKey, { fetchedAt: Date.now(), programmes: [] });
    return [];
  }

  const now = Date.now();
  const programmes: EpgProgramme[] = [];

  const programmeRe = /<programme\s+[^>]*channel="([^"]+)"[^>]*>([\s\S]*?)<\/programme>/gi;
  let match: RegExpExecArray | null;

  while ((match = programmeRe.exec(channelChunk)) !== null) {
    const chNorm = match[1].trim();
    const body = match[2];

    const startRaw = match[0].match(/start="([^"]+)"/i)?.[1];
    const stopRaw = match[0].match(/stop="([^"]+)"/i)?.[1];
    if (!startRaw || !stopRaw) continue;

    const start = parseXmltvDate(startRaw);
    const end = parseXmltvDate(stopRaw);
    if (!start || !end) continue;
    if (end.getTime() < now - 30 * 60 * 1000) continue;

    const title = firstTag(body, 'title');
    if (!title || isDummyEpgTitle(title)) continue;

    programmes.push({
      channelId: chNorm,
      title,
      description: firstTag(body, 'desc'),
      start,
      end,
    });

    if (programmes.length >= limit * 3) break;
  }

  programmes.sort((a, b) => a.start.getTime() - b.start.getTime());
  const result = programmes.slice(0, limit);
  parsedCache.set(cacheKey, { fetchedAt: Date.now(), programmes: result });
  return result;
}

export function formatEpgTime(date: Date): string {
  return date.toLocaleTimeString('el-GR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}
