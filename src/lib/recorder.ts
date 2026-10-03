import * as FileSystem from 'expo-file-system/legacy';
// @ts-ignore mux.js CommonJS export
import muxjs from 'mux.js';

const UA =
  'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36';

export type RecordingItem = {
  id: string;
  title: string;
  channelId?: string;
  channelName: string;
  channelLogo?: string | null;
  type: 'tv' | 'radio';
  fileUri: string;
  directoryUri: string;
  /** MIME hint for playback / sharing */
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  createdAt: number;
};

export type ActiveRecording = {
  id: string;
  title: string;
  channelId?: string;
  channelName: string;
  channelLogo?: string | null;
  type: 'tv' | 'radio';
  streamUrl: string;
  durationSeconds: number;
  sizeBytes: number;
  startedAt: number;
};

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const val = (bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1);
  return `${val} ${sizes[i]}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

function guessMime(fileUri: string, type: 'tv' | 'radio'): string {
  const lower = fileUri.toLowerCase();
  if (lower.endsWith('.mp4') || lower.endsWith('.m4s')) return 'video/mp4';
  if (lower.endsWith('.ts')) return 'video/mp2t';
  if (lower.endsWith('.aac')) return 'audio/aac';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  return type === 'radio' ? 'audio/mpeg' : 'video/mp4';
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let base64 = '';
  const len = bytes.length;
  const extraBytes = len % 3;
  const l = len - extraBytes;
  for (let i = 0; i < l; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    base64 +=
      B64_CHARS[a >> 2] +
      B64_CHARS[((a & 3) << 4) | (b >> 4)] +
      B64_CHARS[((b & 15) << 2) | (c >> 6)] +
      B64_CHARS[c & 63];
  }
  if (extraBytes === 1) {
    const a = bytes[l];
    base64 += B64_CHARS[a >> 2] + B64_CHARS[(a & 3) << 4] + '==';
  } else if (extraBytes === 2) {
    const a = bytes[l];
    const b = bytes[l + 1];
    base64 +=
      B64_CHARS[a >> 2] +
      B64_CHARS[((a & 3) << 4) | (b >> 4)] +
      B64_CHARS[(b & 15) << 2] +
      '=';
  }
  return base64;
}

export function base64ToUint8Array(b64: string): Uint8Array {
  const g = globalThis as unknown as { Buffer?: { from: (str: string, enc: string) => Uint8Array } };
  if (g.Buffer) {
    return new Uint8Array(g.Buffer.from(b64, 'base64'));
  }
  const binary = typeof atob === 'function' ? atob(b64) : '';
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function appendBase64(destUri: string, b64: string): Promise<number> {
  if (!b64) return 0;
  const destInfo = await FileSystem.getInfoAsync(destUri);
  if (!destInfo.exists) {
    await FileSystem.writeAsStringAsync(destUri, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } else {
    await FileSystem.writeAsStringAsync(destUri, b64, {
      encoding: FileSystem.EncodingType.Base64,
      append: true,
    } as FileSystem.WritingOptions & { append?: boolean });
  }
  return Math.floor((b64.length * 3) / 4);
}

export async function remuxTsFileToMp4(tsUri: string): Promise<string> {
  try {
    const info = await FileSystem.getInfoAsync(tsUri);
    if (!info.exists || !info.size) return tsUri;
    const mp4Uri = tsUri.replace(/\.ts$/i, '.mp4');
    const mp4Info = await FileSystem.getInfoAsync(mp4Uri);
    if (mp4Info.exists && mp4Info.size && mp4Info.size > 0) {
      return mp4Uri;
    }

    const b64 = await FileSystem.readAsStringAsync(tsUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const tsBytes = base64ToUint8Array(b64);

    const transmuxer = new (muxjs as any).mp4.Transmuxer({ keepOriginalTimestamps: true });
    let initWritten = false;
    const outChunks: Uint8Array[] = [];

    transmuxer.on('data', (d: any) => {
      if (!initWritten && d.initSegment) {
        outChunks.push(d.initSegment);
        initWritten = true;
      }
      if (d.data) {
        outChunks.push(d.data);
      }
    });

    transmuxer.push(tsBytes);
    transmuxer.flush();

    if (outChunks.length === 0) return tsUri;

    const totalLen = outChunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Uint8Array(totalLen);
    let off = 0;
    for (const c of outChunks) {
      merged.set(c, off);
      off += c.length;
    }

    await FileSystem.writeAsStringAsync(mp4Uri, uint8ArrayToBase64(merged), {
      encoding: FileSystem.EncodingType.Base64,
    });
    return mp4Uri;
  } catch (e) {
    console.warn('[StreamRecorder] remuxTsFileToMp4 error:', e);
    return tsUri;
  }
}

async function appendBinaryFile(destUri: string, sourceUri: string): Promise<number> {
  const info = await FileSystem.getInfoAsync(sourceUri);
  if (!info.exists || !info.size) return 0;
  const b64 = await FileSystem.readAsStringAsync(sourceUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const destInfo = await FileSystem.getInfoAsync(destUri);
  if (!destInfo.exists) {
    await FileSystem.writeAsStringAsync(destUri, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } else {
    await FileSystem.writeAsStringAsync(destUri, b64, {
      encoding: FileSystem.EncodingType.Base64,
      // Supported by expo-file-system legacy on current SDK
      append: true,
    } as FileSystem.WritingOptions & { append?: boolean });
  }
  await FileSystem.deleteAsync(sourceUri, { idempotent: true }).catch(() => {});
  return info.size;
}

function requestHeaders(referrer?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'User-Agent': UA,
    Accept: '*/*',
  };
  if (referrer) {
    headers.Referer = referrer;
    try {
      headers.Origin = new URL(referrer).origin;
    } catch {
      /* ignore */
    }
  }
  return headers;
}

async function fetchText(
  url: string,
  signal: AbortSignal,
  referrer?: string,
): Promise<string> {
  const res = await fetch(url, {
    signal,
    headers: requestHeaders(referrer),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return res.text();
}

function resolveUrl(maybeRelative: string, base: string): string {
  try {
    return new URL(maybeRelative, base).href;
  } catch {
    return maybeRelative;
  }
}

type VariantInfo = {
  bandwidth: number;
  uri: string;
  /** Soft hint from master tags / path (not always reliable) */
  fmp4Hint: boolean;
};

function bandwidthScore(bw: number): number {
  if (bw <= 0) return 0;
  if (bw <= 3_500_000) return bw;
  return 3_500_000 - (bw - 3_500_000) * 0.3;
}

function listVariants(masterText: string, masterUrl: string): VariantInfo[] {
  const lines = masterText.split(/\r?\n/);
  const variants: VariantInfo[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.startsWith('#EXT-X-STREAM-INF:')) continue;
    const next = lines[i + 1]?.trim();
    if (!next || next.startsWith('#')) continue;
    const bw = parseInt(line.match(/BANDWIDTH=(\d+)/i)?.[1] || '0', 10);
    const uri = resolveUrl(next, masterUrl);
    const hay = `${line} ${uri}`.toLowerCase();
    const fmp4Hint = /fmp4|cmfv|cmfa|m4s|fragmented|iso-bmff|iso\.bmff/.test(hay);
    variants.push({ bandwidth: bw, uri, fmp4Hint });
  }

  return variants.sort((a, b) => {
    const hint = (Number(b.fmp4Hint) - Number(a.fmp4Hint)) * 10_000_000;
    return hint + (bandwidthScore(b.bandwidth) - bandwidthScore(a.bandwidth));
  });
}

function isFmp4MediaPlaylist(text: string): boolean {
  if (/#EXT-X-MAP:/i.test(text)) return true;
  if (/\.m4s(\?|"|\s|$)/i.test(text)) return true;
  // MPEG-TS segments
  if (/\.ts(\?|"|\s|$)/i.test(text)) return false;
  return false;
}

/**
 * Prefer fMP4 media playlists (shareable .mp4) over MPEG-TS when the CDN offers both.
 * Probes a few bandwidth-ranked variants; falls back to best available.
 */
async function resolvePreferredMediaPlaylist(
  masterText: string,
  masterUrl: string,
  signal: AbortSignal,
  referrer?: string,
): Promise<string | null> {
  const variants = listVariants(masterText, masterUrl);
  if (variants.length === 0) return null;

  let fallback: string | null = variants[0].uri;
  const toProbe = variants.slice(0, Math.min(variants.length, 6));

  for (const v of toProbe) {
    if (signal.aborted) break;
    try {
      const text = await fetchText(v.uri, signal, referrer);
      if (!text.includes('#EXTINF')) continue;
      fallback = v.uri;
      if (isFmp4MediaPlaylist(text)) {
        return v.uri;
      }
    } catch {
      /* try next variant */
    }
  }

  return fallback;
}

type ParsedSegment = {
  duration: number;
  uri: string;
  key: string;
};

function parseMediaPlaylist(
  text: string,
  playlistUrl: string,
): { segments: ParsedSegment[]; initUri: string | null; targetDuration: number; encrypted: boolean } {
  const lines = text.split(/\r?\n/);
  const segments: ParsedSegment[] = [];
  let initUri: string | null = null;
  let targetDuration = 6;
  let encrypted = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('#EXT-X-KEY:') && /METHOD=(?!NONE)/i.test(line)) {
      encrypted = true;
    }
    if (line.startsWith('#EXT-X-TARGETDURATION:')) {
      const n = parseInt(line.split(':')[1], 10);
      if (!Number.isNaN(n) && n > 0) targetDuration = n;
    }
    if (line.startsWith('#EXT-X-MAP:')) {
      const uriMatch = line.match(/URI="([^"]+)"/i);
      if (uriMatch) initUri = resolveUrl(uriMatch[1], playlistUrl);
    }
    if (line.startsWith('#EXTINF:')) {
      const dur = parseFloat(line.split(':')[1].split(',')[0]) || targetDuration;
      const next = lines[i + 1]?.trim();
      if (next && !next.startsWith('#')) {
        const uri = resolveUrl(next, playlistUrl);
        segments.push({ duration: dur, uri, key: next });
      }
    }
  }

  return { segments, initUri, targetDuration, encrypted };
}

export class StreamRecorderSession {
  private abortController = new AbortController();
  private stopped = false;
  private finished = false;
  private runPromise: Promise<void> | null = null;
  private id: string;
  private dirUri: string;
  private fileUri: string;
  private mimeType: string;
  private title: string;
  private channelId?: string;
  private channelName: string;
  private channelLogo?: string | null;
  private type: 'tv' | 'radio';
  private streamUrl: string;
  private referrer?: string;
  private startedAt = Date.now();
  private durationSeconds = 0;
  private sizeBytes = 0;
  private onProgressCallback?: (progress: {
    durationSeconds: number;
    sizeBytes: number;
  }) => void;
  private audioDownload: FileSystem.DownloadResumable | null = null;

  constructor(params: {
    streamUrl: string;
    title: string;
    channelId?: string;
    channelName: string;
    channelLogo?: string | null;
    type: 'tv' | 'radio';
    referrer?: string;
    onProgress?: (progress: { durationSeconds: number; sizeBytes: number }) => void;
  }) {
    this.id = `rec_${Date.now()}`;
    const baseDir = FileSystem.documentDirectory || '';
    this.dirUri = `${baseDir}recordings/${this.id}/`;
    this.fileUri = '';
    this.mimeType = 'application/octet-stream';
    this.streamUrl = params.streamUrl;
    this.referrer = params.referrer;
    this.title = params.title;
    this.channelId = params.channelId;
    this.channelName = params.channelName;
    this.channelLogo = params.channelLogo;
    this.type = params.type;
    this.onProgressCallback = params.onProgress;
  }

  public getId(): string {
    return this.id;
  }

  public getActiveInfo(): ActiveRecording {
    return {
      id: this.id,
      title: this.title,
      channelId: this.channelId,
      channelName: this.channelName,
      channelLogo: this.channelLogo,
      type: this.type,
      streamUrl: this.streamUrl,
      durationSeconds: this.durationSeconds,
      sizeBytes: this.sizeBytes,
      startedAt: this.startedAt,
    };
  }

  public async start(): Promise<void> {
    await FileSystem.makeDirectoryAsync(this.dirUri, { intermediates: true });

    const isHls =
      /\.m3u8(\?|$)/i.test(this.streamUrl) ||
      this.type === 'tv';

    this.runPromise = (isHls ? this.runHlsRecording() : this.runHttpAudioRecording()).catch(
      (e) => {
        console.warn('[StreamRecorder] record error:', e);
      },
    );
  }

  public async stop(): Promise<RecordingItem> {
    this.stopped = true;
    this.abortController.abort();

    try {
      if (this.audioDownload) {
        await this.audioDownload.pauseAsync().catch(() => {});
        this.audioDownload = null;
      }
    } catch {
      /* ignore */
    }

    if (this.runPromise) {
      await Promise.race([
        this.runPromise,
        new Promise((r) => setTimeout(r, 4000)),
      ]);
    }

    this.finished = true;
    this.mimeType = guessMime(this.fileUri, this.type);

    // Refresh size from disk
    if (this.fileUri) {
      try {
        const info = await FileSystem.getInfoAsync(this.fileUri);
        if (info.exists && info.size) {
          this.sizeBytes = info.size;
        }
      } catch {
        /* ignore */
      }
    }

    return {
      id: this.id,
      title: this.title,
      channelId: this.channelId,
      channelName: this.channelName,
      channelLogo: this.channelLogo,
      type: this.type,
      fileUri: this.fileUri,
      directoryUri: this.dirUri,
      mimeType: this.mimeType,
      sizeBytes: this.sizeBytes,
      durationSeconds: Math.round(this.durationSeconds),
      createdAt: this.startedAt,
    };
  }

  private emitProgress() {
    this.onProgressCallback?.({
      durationSeconds: Math.round(this.durationSeconds),
      sizeBytes: this.sizeBytes,
    });
  }

  private async runHlsRecording(): Promise<void> {
    this.fileUri = `${this.dirUri}recording.mp4`;
    this.mimeType = 'video/mp4';

    let mediaPlaylistUrl = this.streamUrl;

    // Resolve master → prefer fMP4 media playlist (shareable .mp4) when available
    try {
      const text = await fetchText(
        this.streamUrl,
        this.abortController.signal,
        this.referrer,
      );
      if (text.includes('#EXT-X-STREAM-INF')) {
        const chosen = await resolvePreferredMediaPlaylist(
          text,
          this.streamUrl,
          this.abortController.signal,
          this.referrer,
        );
        if (chosen) mediaPlaylistUrl = chosen;
      }
    } catch (e) {
      console.warn('[StreamRecorder] master playlist resolve failed:', e);
    }

    const downloaded = new Set<string>();
    let wroteInit = false;
    let isNativeFmp4: boolean | null = null;
    let transmuxer: any = null;
    const transmuxedChunks: Uint8Array[] = [];
    let primedLiveEdge = false;
    let consecutiveEmpty = 0;
    let segIndex = 0;

    while (!this.stopped && !this.abortController.signal.aborted) {
      try {
        const ptext = await fetchText(
          mediaPlaylistUrl,
          this.abortController.signal,
          this.referrer,
        );
        const parsed = parseMediaPlaylist(ptext, mediaPlaylistUrl);

        if (parsed.encrypted) {
          throw new Error('Encrypted HLS streams cannot be recorded');
        }

        // Determine container mode (native fMP4 vs MPEG-TS)
        if (isNativeFmp4 === null && (parsed.initUri || parsed.segments.length > 0)) {
          isNativeFmp4 =
            Boolean(parsed.initUri) ||
            parsed.segments.some((s) => /\.m4s|\.mp4/i.test(s.uri));
          if (!isNativeFmp4) {
            transmuxer = new (muxjs as any).mp4.Transmuxer({ keepOriginalTimestamps: true });
            transmuxer.on('data', (d: any) => {
              if (!wroteInit && d.initSegment) {
                transmuxedChunks.push(d.initSegment);
                wroteInit = true;
              }
              if (d.data) {
                transmuxedChunks.push(d.data);
              }
            });
          }
        }

        // Native fMP4 init segment once
        if (isNativeFmp4 && parsed.initUri && !wroteInit && this.fileUri) {
          const tmp = `${this.dirUri}init.bin`;
          const dl = await FileSystem.downloadAsync(parsed.initUri, tmp, {
            headers: requestHeaders(this.referrer),
          });
          if (dl.status >= 200 && dl.status < 300) {
            this.sizeBytes += await appendBinaryFile(this.fileUri, tmp);
            wroteInit = true;
            this.emitProgress();
          }
        }

        // First playlist snapshot = already-buffered history. Skip it so we
        // only record from the live edge after the user taps Record.
        if (!primedLiveEdge) {
          if (parsed.segments.length > 0) {
            for (const seg of parsed.segments) {
              downloaded.add(seg.key);
            }
            primedLiveEdge = true;
          }
          consecutiveEmpty = 0;
          await new Promise((r) => setTimeout(r, 800));
          continue;
        }

        let gotNew = false;
        for (const seg of parsed.segments) {
          if (this.stopped) break;
          if (downloaded.has(seg.key)) continue;
          downloaded.add(seg.key);
          gotNew = true;

          const tmp = `${this.dirUri}seg_${++segIndex}.bin`;
          try {
            const dl = await FileSystem.downloadAsync(seg.uri, tmp, {
              headers: requestHeaders(this.referrer),
            });
            if (dl.status >= 200 && dl.status < 300) {
              if (isNativeFmp4) {
                const added = await appendBinaryFile(this.fileUri, tmp);
                this.sizeBytes += added;
              } else if (transmuxer) {
                const b64 = await FileSystem.readAsStringAsync(tmp, {
                  encoding: FileSystem.EncodingType.Base64,
                });
                await FileSystem.deleteAsync(tmp, { idempotent: true }).catch(() => {});
                const tsBytes = base64ToUint8Array(b64);
                transmuxedChunks.length = 0;
                transmuxer.push(tsBytes);
                transmuxer.flush();

                if (transmuxedChunks.length > 0) {
                  const total = transmuxedChunks.reduce((acc, c) => acc + c.length, 0);
                  const merged = new Uint8Array(total);
                  let off = 0;
                  for (const c of transmuxedChunks) {
                    merged.set(c, off);
                    off += c.length;
                  }
                  const added = await appendBase64(this.fileUri, uint8ArrayToBase64(merged));
                  this.sizeBytes += added;
                }
              }
              this.durationSeconds += seg.duration;
              this.emitProgress();
            } else {
              await FileSystem.deleteAsync(tmp, { idempotent: true }).catch(() => {});
            }
          } catch (err) {
            await FileSystem.deleteAsync(tmp, { idempotent: true }).catch(() => {});
            console.warn('[StreamRecorder] segment download failed:', err);
          }
        }

        consecutiveEmpty = gotNew ? 0 : consecutiveEmpty + 1;
        // Live playlist may briefly have no new segments
        if (consecutiveEmpty > 40) break;
      } catch (err) {
        if (this.stopped || this.abortController.signal.aborted) break;
        console.warn('[StreamRecorder] playlist poll error:', err);
      }

      // Poll faster after prime so the first post-tap segment is caught quickly
      await new Promise((r) => setTimeout(r, primedLiveEdge ? 1000 : 800));
    }
  }

  private async runHttpAudioRecording(): Promise<void> {
    const lower = this.streamUrl.toLowerCase();
    const ext = lower.includes('aac')
      ? 'aac'
      : lower.includes('ogg') || lower.includes('opus')
        ? 'ogg'
        : 'mp3';
    this.fileUri = `${this.dirUri}stream.${ext}`;
    this.mimeType = guessMime(this.fileUri, 'radio');

    // Continuous HTTP download (works for Icecast/Shoutcast); pause on stop
    const started = Date.now();
    const tick = setInterval(() => {
      if (this.stopped) return;
      this.durationSeconds = (Date.now() - started) / 1000;
      FileSystem.getInfoAsync(this.fileUri)
        .then((info) => {
          if (info.exists && info.size) {
            this.sizeBytes = info.size;
            this.emitProgress();
          }
        })
        .catch(() => {});
    }, 1000);

    try {
      this.audioDownload = FileSystem.createDownloadResumable(
        this.streamUrl,
        this.fileUri,
        { headers: requestHeaders(this.referrer) },
        (progress) => {
          this.sizeBytes = progress.totalBytesWritten;
          this.durationSeconds = (Date.now() - started) / 1000;
          this.emitProgress();
        },
      );

      // downloadAsync resolves when the remote closes OR when paused/cancelled
      await this.audioDownload.downloadAsync().catch(() => {});
    } finally {
      clearInterval(tick);
      this.audioDownload = null;
      try {
        const info = await FileSystem.getInfoAsync(this.fileUri);
        if (info.exists && info.size) this.sizeBytes = info.size;
      } catch {
        /* ignore */
      }
      this.durationSeconds = Math.max(
        this.durationSeconds,
        (Date.now() - started) / 1000,
      );
    }
  }
}
