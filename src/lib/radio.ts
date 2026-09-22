/**
 * Greek + Cypriot radio stations via the open radio-browser.info API.
 * https://api.radio-browser.info/
 */

export type RadioStation = {
  id: string;
  name: string;
  url: string;
  homepage: string | null;
  favicon: string | null;
  countryCode: string;
  tags: string[];
  bitrate: number | null;
  codec: string | null;
  clicks: number;
};

type ApiStation = {
  stationuuid: string;
  name: string;
  url_resolved?: string;
  url?: string;
  homepage?: string;
  favicon?: string;
  countrycode?: string;
  tags?: string;
  bitrate?: number;
  codec?: string;
  clickcount?: number;
  lastcheckok?: number;
};

const SERVERS = [
  'https://de1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
];

function mapStation(s: ApiStation): RadioStation | null {
  const url = (s.url_resolved || s.url || '').trim();
  if (!s.stationuuid || !s.name || !url) return null;
  if (s.lastcheckok === 0) return null;
  return {
    id: s.stationuuid,
    name: s.name.trim(),
    url,
    homepage: s.homepage?.trim() || null,
    favicon: s.favicon?.trim() || null,
    countryCode: (s.countrycode || '').toUpperCase(),
    tags: (s.tags || '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    bitrate: s.bitrate && s.bitrate > 0 ? s.bitrate : null,
    codec: s.codec || null,
    clicks: s.clickcount || 0,
  };
}

async function fetchCountry(server: string, countrycode: string): Promise<RadioStation[]> {
  const url =
    `${server}/json/stations/search?` +
    new URLSearchParams({
      countrycode,
      hidebroken: 'true',
      order: 'clickcount',
      reverse: 'true',
      limit: '150',
    }).toString();

  const res = await fetch(url, {
    headers: { 'User-Agent': 'HellasCyprus/1.0' },
  });
  if (!res.ok) throw new Error(`Radio API ${res.status}`);
  const data = (await res.json()) as ApiStation[];
  return data.map(mapStation).filter((s): s is RadioStation => Boolean(s));
}

export async function fetchGreekRadioStations(): Promise<RadioStation[]> {
  let lastError: Error | null = null;

  for (const server of SERVERS) {
    try {
      const [gr, cy] = await Promise.all([
        fetchCountry(server, 'GR'),
        fetchCountry(server, 'CY'),
      ]);
      const byId = new Map<string, RadioStation>();
      for (const s of [...gr, ...cy]) {
        const prev = byId.get(s.id);
        if (!prev || s.clicks > prev.clicks) byId.set(s.id, s);
      }
      return Array.from(byId.values()).sort((a, b) => {
        if (b.clicks !== a.clicks) return b.clicks - a.clicks;
        return a.name.localeCompare(b.name, 'el');
      });
    } catch (e) {
      lastError = e instanceof Error ? e : new Error('Radio fetch failed');
    }
  }

  throw lastError ?? new Error('Radio fetch failed');
}

export function getRadioTags(stations: RadioStation[]): string[] {
  const counts = new Map<string, number>();
  for (const s of stations) {
    for (const tag of s.tags) {
      const key = tag.toLowerCase();
      if (key.length < 2 || key.length > 24) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16)
    .map(([tag]) => tag.charAt(0).toUpperCase() + tag.slice(1));
}
