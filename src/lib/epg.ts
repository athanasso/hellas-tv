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

function decodeXml(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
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

/**
 * Returns real upcoming/now programmes for a channel, or [] when unavailable.
 */
export async function fetchChannelSchedule(
  channelId: string,
  channelName?: string,
  limit = 30,
): Promise<EpgProgramme[]> {
  const xml = await loadXml();
  if (!xml) return [];

  const ids = candidateIds(channelId, channelName);
  const now = Date.now();
  const programmes: EpgProgramme[] = [];

  const idPatterns = ids
    .map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');
  const programmeRe = new RegExp(
    `<programme\\s+[^>]*channel="([^"]*(?:${idPatterns})[^"]*)"[^>]*>([\\s\\S]*?)<\\/programme>`,
    'gi',
  );
  let match: RegExpExecArray | null;

  while ((match = programmeRe.exec(xml)) !== null) {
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
    if (!title) continue;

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
  return programmes.slice(0, limit);
}

export function formatEpgTime(date: Date): string {
  return date.toLocaleTimeString('el-GR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}
