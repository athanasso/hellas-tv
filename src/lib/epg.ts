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

  try {
    const res = await fetch(EPG_URL, {
      headers: { Accept: 'application/xml,text/xml,*/*' },
    });
    if (!res.ok) return null;
    const xml = await res.text();
    if (!xml || xml.length < 500 || !xml.includes('<programme')) return null;
    // Cap memory — keep first ~4MB which covers most of a day for GR
    const capped = xml.length > 4_000_000 ? xml.slice(0, 4_000_000) : xml;
    memoryCache = { fetchedAt: Date.now(), xml: capped };
    return capped;
  } catch {
    return null;
  }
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
  limit = 12,
): Promise<EpgProgramme[]> {
  const xml = await loadXml();
  if (!xml) return [];

  const ids = candidateIds(channelId, channelName);
  const now = Date.now();
  const programmes: EpgProgramme[] = [];

  const programmeRe =
    /<programme\s+([^>]+)>([\s\S]*?)<\/programme>/gi;
  let match: RegExpExecArray | null;

  while ((match = programmeRe.exec(xml)) !== null) {
    const attrs = match[1];
    const body = match[2];
    const ch = attrs.match(/channel="([^"]+)"/i)?.[1];
    if (!ch) continue;

    const chNorm = ch.trim();
    if (
      !ids.some(
        (id) =>
          id === chNorm ||
          id.toLowerCase() === chNorm.toLowerCase() ||
          chNorm.toLowerCase().includes(id.toLowerCase()),
      )
    ) {
      continue;
    }

    const startRaw = attrs.match(/start="([^"]+)"/i)?.[1];
    const stopRaw = attrs.match(/stop="([^"]+)"/i)?.[1];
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
