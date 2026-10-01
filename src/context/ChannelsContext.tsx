import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchActiveGreekChannels,
  type ActiveGreekChannel,
} from '@/lib/api';

const CACHE_KEY = 'greek-tv:channels-v14';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour (matches web revalidate)

type CachePayload = {
  savedAt: number;
  channels: ActiveGreekChannel[];
};

type ChannelsContextValue = {
  channels: ActiveGreekChannel[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getChannelById: (id: string) => ActiveGreekChannel | undefined;
};

const ChannelsContext = createContext<ChannelsContextValue | null>(null);

async function readCache(): Promise<ActiveGreekChannel[] | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachePayload;
    if (!parsed?.channels?.length) return null;
    if (Date.now() - parsed.savedAt > CACHE_TTL_MS) return null;
    return parsed.channels;
  } catch {
    return null;
  }
}

async function writeCache(channels: ActiveGreekChannel[]) {
  const payload: CachePayload = { savedAt: Date.now(), channels };
  await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(payload));
}

export function ChannelsProvider({ children }: { children: ReactNode }) {
  const [channels, setChannels] = useState<ActiveGreekChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (force = false) => {
    try {
      if (force) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      if (!force) {
        const cached = await readCache();
        if (cached) {
          setChannels(cached);
          setLoading(false);
          // Refresh in background
          fetchActiveGreekChannels()
            .then(async (fresh) => {
              setChannels(fresh);
              await writeCache(fresh);
            })
            .catch(() => {
              /* keep cache */
            });
          return;
        }
      }

      const fresh = await fetchActiveGreekChannels();
      setChannels(fresh);
      await writeCache(fresh);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Failed to load channels';
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  const getChannelById = useCallback(
    (id: string) => channels.find((c) => c.id === id),
    [channels],
  );

  const value = useMemo(
    () => ({
      channels,
      loading,
      refreshing,
      error,
      refresh: () => load(true),
      getChannelById,
    }),
    [channels, loading, refreshing, error, load, getChannelById],
  );

  return (
    <ChannelsContext.Provider value={value}>{children}</ChannelsContext.Provider>
  );
}

export function useChannels() {
  const ctx = useContext(ChannelsContext);
  if (!ctx) {
    throw new Error('useChannels must be used within ChannelsProvider');
  }
  return ctx;
}
