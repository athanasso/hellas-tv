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

const FAVORITES_KEY = 'greek-tv:favorites-v1';
const RADIO_FAVORITES_KEY = 'greek-tv:radio-favorites-v1';

type FavoritesContextValue = {
  favoriteIds: string[];
  radioFavoriteIds: string[];
  ready: boolean;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  isRadioFavorite: (id: string) => boolean;
  toggleRadioFavorite: (id: string) => void;
};

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [radioFavoriteIds, setRadioFavoriteIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([
      AsyncStorage.getItem(FAVORITES_KEY),
      AsyncStorage.getItem(RADIO_FAVORITES_KEY),
    ])
      .then(([tvRaw, radioRaw]) => {
        if (tvRaw) {
          const parsed = JSON.parse(tvRaw) as string[];
          if (Array.isArray(parsed)) setFavoriteIds(parsed);
        }
        if (radioRaw) {
          const parsed = JSON.parse(radioRaw) as string[];
          if (Array.isArray(parsed)) setRadioFavoriteIds(parsed);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const persistTv = useCallback(async (ids: string[]) => {
    setFavoriteIds(ids);
    try {
      await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(ids));
    } catch {
      /* ignore */
    }
  }, []);

  const persistRadio = useCallback(async (ids: string[]) => {
    setRadioFavoriteIds(ids);
    try {
      await AsyncStorage.setItem(RADIO_FAVORITES_KEY, JSON.stringify(ids));
    } catch {
      /* ignore */
    }
  }, []);

  const isFavorite = useCallback(
    (id: string) => favoriteIds.includes(id),
    [favoriteIds],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      const next = favoriteIds.includes(id)
        ? favoriteIds.filter((x) => x !== id)
        : [...favoriteIds, id];
      void persistTv(next);
    },
    [favoriteIds, persistTv],
  );

  const isRadioFavorite = useCallback(
    (id: string) => radioFavoriteIds.includes(id),
    [radioFavoriteIds],
  );

  const toggleRadioFavorite = useCallback(
    (id: string) => {
      const next = radioFavoriteIds.includes(id)
        ? radioFavoriteIds.filter((x) => x !== id)
        : [...radioFavoriteIds, id];
      void persistRadio(next);
    },
    [radioFavoriteIds, persistRadio],
  );

  const value = useMemo(
    () => ({
      favoriteIds,
      radioFavoriteIds,
      ready,
      isFavorite,
      toggleFavorite,
      isRadioFavorite,
      toggleRadioFavorite,
    }),
    [
      favoriteIds,
      radioFavoriteIds,
      ready,
      isFavorite,
      toggleFavorite,
      isRadioFavorite,
      toggleRadioFavorite,
    ],
  );

  return (
    <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
  );
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error('useFavorites must be used within FavoritesProvider');
  }
  return ctx;
}
