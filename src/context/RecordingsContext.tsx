import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import * as LegacyMediaLibrary from 'expo-media-library/legacy';
import { Platform } from 'react-native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  StreamRecorderSession,
  remuxTsFileToMp4,
  type ActiveRecording,
  type RecordingItem,
} from '@/lib/recorder';

const STORAGE_KEY = 'greek-tv:recordings-v1';

type RecordingsContextType = {
  recordings: RecordingItem[];
  isRecording: boolean;
  activeRecording: ActiveRecording | null;
  startRecording: (params: {
    streamUrl: string;
    title?: string;
    channelId?: string;
    channelName: string;
    channelLogo?: string | null;
    type: 'tv' | 'radio';
    referrer?: string;
  }) => Promise<void>;
  stopRecording: () => Promise<RecordingItem | null>;
  deleteRecording: (id: string) => Promise<void>;
  renameRecording: (id: string, newTitle: string) => Promise<void>;
  shareRecording: (id: string) => Promise<void>;
  saveRecordingToLocal: (id: string) => Promise<{ success: boolean; message?: string }>;
  getRecordingById: (id: string) => RecordingItem | undefined;
};

const RecordingsContext = createContext<RecordingsContextType | null>(null);

export function RecordingsProvider({ children }: { children: ReactNode }) {
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [activeRecording, setActiveRecording] = useState<ActiveRecording | null>(null);
  const sessionRef = useRef<StreamRecorderSession | null>(null);

  // Load saved recordings on mount
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as RecordingItem[];
          if (Array.isArray(parsed)) {
            // Verify file existence
            const validated: RecordingItem[] = [];
            for (const item of parsed) {
              try {
                const info = await FileSystem.getInfoAsync(item.fileUri);
                if (info.exists) {
                  // Backfill mime for recordings saved before mimeType existed
                  validated.push({
                    ...item,
                    mimeType:
                      item.mimeType ||
                      (item.type === 'radio'
                        ? 'audio/mpeg'
                        : item.fileUri.endsWith('.ts')
                          ? 'video/mp2t'
                          : item.fileUri.endsWith('.m3u8')
                            ? 'application/x-mpegURL'
                            : 'video/mp4'),
                  });
                }
              } catch {
                // Skip missing files
              }
            }
            setRecordings(validated);
          }
        }
      } catch (e) {
        console.warn('[RecordingsContext] Load error:', e);
      }
    })();
  }, []);

  const saveRecordings = useCallback(async (items: RecordingItem[]) => {
    setRecordings(items);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn('[RecordingsContext] Save error:', e);
    }
  }, []);

  const startRecording = useCallback(
    async (params: {
      streamUrl: string;
      title?: string;
      channelId?: string;
      channelName: string;
      channelLogo?: string | null;
      type: 'tv' | 'radio';
      referrer?: string;
    }) => {
      if (sessionRef.current) {
        await sessionRef.current.stop();
        sessionRef.current = null;
      }

      const defaultTitle = `${params.channelName} · ${new Date().toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })}`;

      const session = new StreamRecorderSession({
        streamUrl: params.streamUrl,
        title: params.title || defaultTitle,
        channelId: params.channelId,
        channelName: params.channelName,
        channelLogo: params.channelLogo,
        type: params.type,
        referrer: params.referrer,
        onProgress: (progress) => {
          setActiveRecording((prev) =>
            prev
              ? {
                  ...prev,
                  durationSeconds: progress.durationSeconds,
                  sizeBytes: progress.sizeBytes,
                }
              : null
          );
        },
      });

      sessionRef.current = session;
      setActiveRecording(session.getActiveInfo());
      await session.start();
    },
    []
  );

  const stopRecording = useCallback(async (): Promise<RecordingItem | null> => {
    if (!sessionRef.current) return null;
    const session = sessionRef.current;
    sessionRef.current = null;

    try {
      const item = await session.stop();
      setActiveRecording(null);

      // Only save if we recorded something
      if (item.sizeBytes > 0) {
        setRecordings((prev) => {
          const updated = [item, ...prev];
          AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
          return updated;
        });
        return item;
      } else {
        // Clean empty directory
        FileSystem.deleteAsync(item.directoryUri, { idempotent: true }).catch(() => {});
        return null;
      }
    } catch (e) {
      console.warn('[RecordingsContext] Stop error:', e);
      setActiveRecording(null);
      return null;
    }
  }, []);

  const deleteRecording = useCallback(
    async (id: string) => {
      const item = recordings.find((r) => r.id === id);
      if (item) {
        try {
          await FileSystem.deleteAsync(item.directoryUri, { idempotent: true });
        } catch {}
      }
      const updated = recordings.filter((r) => r.id !== id);
      await saveRecordings(updated);
    },
    [recordings, saveRecordings]
  );

  const renameRecording = useCallback(
    async (id: string, newTitle: string) => {
      const trimmed = newTitle.trim();
      if (!trimmed) return;
      const updated = recordings.map((r) => (r.id === id ? { ...r, title: trimmed } : r));
      await saveRecordings(updated);
    },
    [recordings, saveRecordings]
  );

  const shareRecording = useCallback(
    async (id: string) => {
      const item = recordings.find((r) => r.id === id);
      if (!item) return;

      const available = await Sharing.isAvailableAsync();
      if (!available) {
        throw new Error('Sharing is not available on this device');
      }

      let shareUri = item.fileUri;
      let mime = item.mimeType;

      // Automatically remux older .ts recordings to .mp4 before sharing
      if (item.type === 'tv' && (item.fileUri.endsWith('.ts') || mime.includes('mp2t'))) {
        try {
          const mp4Uri = await remuxTsFileToMp4(item.fileUri);
          if (mp4Uri.endsWith('.mp4')) {
            shareUri = mp4Uri;
            mime = 'video/mp4';
            item.fileUri = mp4Uri;
            item.mimeType = 'video/mp4';
            await saveRecordings([...recordings]);
          }
        } catch (e) {
          console.warn('[RecordingsContext] Remux before share failed:', e);
        }
      }

      await Sharing.shareAsync(shareUri, {
        dialogTitle: item.title,
        mimeType: mime || (item.type === 'radio' ? 'audio/mpeg' : 'video/mp4'),
        UTI: item.type === 'radio' ? 'public.mp3' : 'public.mpeg-4',
      });
    },
    [recordings, saveRecordings]
  );

  const saveRecordingToLocal = useCallback(
    async (id: string): Promise<{ success: boolean; message?: string }> => {
      const item = recordings.find((r) => r.id === id);
      if (!item) return { success: false, message: 'Recording not found' };

      let targetUri = item.fileUri;
      let mime = item.mimeType;

      // Automatically remux older .ts recordings to .mp4 before saving
      if (item.type === 'tv' && (item.fileUri.endsWith('.ts') || mime.includes('mp2t'))) {
        try {
          const mp4Uri = await remuxTsFileToMp4(item.fileUri);
          if (mp4Uri.endsWith('.mp4')) {
            targetUri = mp4Uri;
            mime = 'video/mp4';
            item.fileUri = mp4Uri;
            item.mimeType = 'video/mp4';
            await saveRecordings([...recordings]);
          }
        } catch (e) {
          console.warn('[RecordingsContext] Remux before saveLocal failed:', e);
        }
      }

      try {
        if (item.type === 'tv') {
          const { status } = await MediaLibrary.requestPermissionsAsync(true);
          if (status === 'granted') {
            let saved = false;
            if (typeof MediaLibrary.Asset?.create === 'function') {
              try {
                await MediaLibrary.Asset.create(targetUri);
                saved = true;
              } catch (assetErr) {
                console.warn('[RecordingsContext] MediaLibrary.Asset.create failed:', assetErr);
              }
            }
            if (!saved) {
              try {
                await LegacyMediaLibrary.saveToLibraryAsync(targetUri);
                saved = true;
              } catch {
                await LegacyMediaLibrary.createAssetAsync(targetUri);
                saved = true;
              }
            }
            return { success: true };
          }
        }

        // For radio or fallback if MediaLibrary not granted / supported
        if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
          const permissions = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
          if (permissions.granted) {
            const fileContent = await FileSystem.readAsStringAsync(targetUri, {
              encoding: FileSystem.EncodingType.Base64,
            });
            const filename =
              targetUri.split('/').pop() ||
              `${item.title}.${item.type === 'radio' ? 'mp3' : 'mp4'}`;
            const createdFileUri = await FileSystem.StorageAccessFramework.createFileAsync(
              permissions.directoryUri,
              filename,
              mime || (item.type === 'radio' ? 'audio/mpeg' : 'video/mp4')
            );
            await FileSystem.writeAsStringAsync(createdFileUri, fileContent, {
              encoding: FileSystem.EncodingType.Base64,
            });
            return { success: true };
          }
          return { success: false, message: 'Permission denied' };
        }

        // iOS fallback for audio or non-gallery files
        const available = await Sharing.isAvailableAsync();
        if (available) {
          await Sharing.shareAsync(targetUri, {
            dialogTitle: item.title,
            mimeType: mime || (item.type === 'radio' ? 'audio/mpeg' : 'video/mp4'),
            UTI: item.type === 'radio' ? 'public.mp3' : 'public.mpeg-4',
          });
          return { success: true };
        }

        return { success: false, message: 'Saving is not supported on this device' };
      } catch (err: any) {
        console.error('[RecordingsContext] saveRecordingToLocal error:', err);
        return { success: false, message: err?.message || 'Failed to save recording locally' };
      }
    },
    [recordings, saveRecordings]
  );

  const getRecordingById = useCallback(
    (id: string) => recordings.find((r) => r.id === id),
    [recordings]
  );

  const value = useMemo(
    () => ({
      recordings,
      isRecording: Boolean(activeRecording),
      activeRecording,
      startRecording,
      stopRecording,
      deleteRecording,
      renameRecording,
      shareRecording,
      saveRecordingToLocal,
      getRecordingById,
    }),
    [
      recordings,
      activeRecording,
      startRecording,
      stopRecording,
      deleteRecording,
      renameRecording,
      shareRecording,
      saveRecordingToLocal,
      getRecordingById,
    ]
  );

  return (
    <RecordingsContext.Provider value={value}>{children}</RecordingsContext.Provider>
  );
}

export function useRecordings() {
  const ctx = useContext(RecordingsContext);
  if (!ctx) {
    throw new Error('useRecordings must be used within RecordingsProvider');
  }
  return ctx;
}
