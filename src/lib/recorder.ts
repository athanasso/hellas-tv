import * as FileSystem from 'expo-file-system/legacy';

export type RecordingItem = {
  id: string;
  title: string;
  channelId?: string;
  channelName: string;
  channelLogo?: string | null;
  type: 'tv' | 'radio';
  fileUri: string;
  directoryUri: string;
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

export class StreamRecorderSession {
  private abortController = new AbortController();
  private stopped = false;
  private id: string;
  private dirUri: string;
  private fileUri: string;
  private title: string;
  private channelId?: string;
  private channelName: string;
  private channelLogo?: string | null;
  private type: 'tv' | 'radio';
  private streamUrl: string;
  private startedAt = Date.now();
  private durationSeconds = 0;
  private sizeBytes = 0;
  private onProgressCallback?: (progress: { durationSeconds: number; sizeBytes: number }) => void;

  constructor(params: {
    streamUrl: string;
    title: string;
    channelId?: string;
    channelName: string;
    channelLogo?: string | null;
    type: 'tv' | 'radio';
    onProgress?: (progress: { durationSeconds: number; sizeBytes: number }) => void;
  }) {
    this.id = `rec_${Date.now()}`;
    const baseDir = FileSystem.documentDirectory || '';
    this.dirUri = `${baseDir}recordings/${this.id}/`;
    this.fileUri = '';
    this.streamUrl = params.streamUrl;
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
      this.streamUrl.toLowerCase().includes('.m3u8') ||
      this.type === 'tv';

    if (isHls) {
      this.runHlsRecording().catch((e) => {
        console.warn('[StreamRecorder] HLS record error:', e);
      });
    } else {
      this.runHttpAudioRecording().catch((e) => {
        console.warn('[StreamRecorder] Audio record error:', e);
      });
    }
  }

  public async stop(): Promise<RecordingItem> {
    this.stopped = true;
    this.abortController.abort();

    // Ensure final playlist contains #EXT-X-ENDLIST for HLS
    if (this.fileUri && this.fileUri.endsWith('.m3u8')) {
      try {
        const content = await FileSystem.readAsStringAsync(this.fileUri);
        if (!content.includes('#EXT-X-ENDLIST')) {
          await FileSystem.writeAsStringAsync(this.fileUri, `${content}\n#EXT-X-ENDLIST\n`);
        }
      } catch {}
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
      sizeBytes: this.sizeBytes,
      durationSeconds: Math.round(this.durationSeconds),
      createdAt: this.startedAt,
    };
  }

  private async runHlsRecording(): Promise<void> {
    this.fileUri = `${this.dirUri}playlist.m3u8`;

    // 1. Resolve media playlist URL (handle master playlist variant selection)
    let mediaPlaylistUrl = this.streamUrl;
    try {
      const res = await fetch(this.streamUrl, { signal: this.abortController.signal });
      const text = await res.text();
      if (text.includes('#EXT-X-STREAM-INF')) {
        const lines = text.split('\n');
        let chosenVariant = '';
        let highestBw = -1;
        for (let i = 0; i < lines.length; i++) {
          const l = lines[i].trim();
          if (l.startsWith('#EXT-X-STREAM-INF:')) {
            const bwMatch = l.match(/BANDWIDTH=(\d+)/);
            const bw = bwMatch ? parseInt(bwMatch[1], 10) : 0;
            const next = lines[i + 1]?.trim();
            if (next && !next.startsWith('#')) {
              // Target ~1.5 - 3Mbps to preserve good quality without overflowing mobile disk
              if (bw > highestBw && bw <= 3000000) {
                highestBw = bw;
                chosenVariant = next;
              } else if (!chosenVariant) {
                chosenVariant = next;
              }
            }
          }
        }
        if (chosenVariant) {
          mediaPlaylistUrl = new URL(chosenVariant, this.streamUrl).href;
        }
      }
    } catch {
      // Keep initial streamUrl
    }

    const downloadedSegments = new Set<string>();
    const recordedSegments: Array<{ duration: number; filename: string }> = [];
    let initFilename: string | null = null;
    let segCounter = 0;

    // Start local playlist
    await FileSystem.writeAsStringAsync(
      this.fileUri,
      '#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:6\n'
    );

    while (!this.stopped && !this.abortController.signal.aborted) {
      try {
        const pres = await fetch(mediaPlaylistUrl, {
          signal: this.abortController.signal,
          cache: 'no-store',
        });
        const ptext = await pres.text();

        // Check for init segment (#EXT-X-MAP:URI="...")
        if (!initFilename) {
          const mapMatch = ptext.match(/#EXT-X-MAP:URI="([^"]+)"/);
          if (mapMatch) {
            try {
              const initUrl = new URL(mapMatch[1], mediaPlaylistUrl).href;
              const initLocal = `${this.dirUri}init.mp4`;
              const dlResult = await FileSystem.downloadAsync(initUrl, initLocal);
              if (dlResult.status === 200) {
                initFilename = 'init.mp4';
                const info = await FileSystem.getInfoAsync(initLocal);
                if (info.exists && info.size) {
                  this.sizeBytes += info.size;
                }
              }
            } catch {}
          }
        }

        // Parse segment entries
        const lines = ptext.split('\n');
        for (let i = 0; i < lines.length; i++) {
          if (this.stopped) break;
          const line = lines[i].trim();
          if (line.startsWith('#EXTINF:')) {
            const durPart = line.split(':')[1].split(',')[0].trim();
            const dur = parseFloat(durPart) || 4;
            const nextLine = lines[i + 1]?.trim();
            if (nextLine && !nextLine.startsWith('#') && !downloadedSegments.has(nextLine)) {
              downloadedSegments.add(nextLine);

              const fullSegUrl = new URL(nextLine, mediaPlaylistUrl).href;
              const ext = nextLine.includes('.m4s') ? 'm4s' : 'ts';
              const localFilename = `seg_${segCounter++}.${ext}`;
              const localSegUri = `${this.dirUri}${localFilename}`;

              try {
                const dl = await FileSystem.downloadAsync(fullSegUrl, localSegUri);
                if (dl.status === 200) {
                  const info = await FileSystem.getInfoAsync(localSegUri);
                  const segBytes = info.exists && info.size ? info.size : 0;
                  this.sizeBytes += segBytes;
                  this.durationSeconds += dur;
                  recordedSegments.push({ duration: dur, filename: localFilename });

                  // Update playlist
                  let m3u = '#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:6\n';
                  if (initFilename) {
                    m3u += `#EXT-X-MAP:URI="${initFilename}"\n`;
                  }
                  for (const s of recordedSegments) {
                    m3u += `#EXTINF:${s.duration.toFixed(2)},\n${s.filename}\n`;
                  }
                  await FileSystem.writeAsStringAsync(this.fileUri, m3u);

                  this.onProgressCallback?.({
                    durationSeconds: Math.round(this.durationSeconds),
                    sizeBytes: this.sizeBytes,
                  });
                }
              } catch (e) {
                // If segment failed, continue next
              }
            }
          }
        }
      } catch (err) {
        // Network blip; retry next loop
      }

      // Wait 2.5s before polling next segments
      await new Promise((r) => setTimeout(r, 2500));
    }
  }

  private async runHttpAudioRecording(): Promise<void> {
    const isAac = this.streamUrl.toLowerCase().includes('aac');
    const ext = isAac ? 'aac' : 'mp3';
    this.fileUri = `${this.dirUri}stream.${ext}`;

    const res = await fetch(this.streamUrl, {
      signal: this.abortController.signal,
    });

    const reader = res.body?.getReader();
    if (!reader) {
      throw new Error('Streaming body reader unavailable');
    }

    const startTime = Date.now();
    let chunkBuffer: number[] = [];

    const flushBuffer = async () => {
      if (chunkBuffer.length === 0) return;
      const u8 = new Uint8Array(chunkBuffer);
      chunkBuffer = [];
      // Convert to base64 for append write
      let binary = '';
      for (let i = 0; i < u8.length; i++) {
        binary += String.fromCharCode(u8[i]);
      }
      const b64 = btoa(binary);
      await FileSystem.writeAsStringAsync(this.fileUri, b64, {
        encoding: FileSystem.EncodingType.Base64,
        // @ts-ignore - legacy FileSystem supports append flag
        append: true,
      });
    };

    try {
      while (!this.stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.length > 0) {
          for (let i = 0; i < value.length; i++) {
            chunkBuffer.push(value[i]);
          }
          this.sizeBytes += value.length;
          this.durationSeconds = (Date.now() - startTime) / 1000;

          // Flush every ~64KB
          if (chunkBuffer.length >= 64 * 1024) {
            await flushBuffer();
            this.onProgressCallback?.({
              durationSeconds: Math.round(this.durationSeconds),
              sizeBytes: this.sizeBytes,
            });
          }
        }
      }
      await flushBuffer();
    } catch {
      // Aborted or finished
    } finally {
      try {
        reader.cancel();
      } catch {}
    }
  }
}
