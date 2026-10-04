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

export type Language = 'el' | 'en';

const STORAGE_KEY = 'greek-tv:language-v1';

export function detectDeviceLanguage(): Language {
  try {
    const locale =
      Intl.DateTimeFormat().resolvedOptions().locale?.toLowerCase() || '';
    if (locale.startsWith('el') || locale.includes('greek')) {
      return 'el';
    }
  } catch {}

  try {
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const navLocale =
      (nav?.language || (Array.isArray(nav?.languages) && nav.languages[0]) || '')
        .toLowerCase();
    if (navLocale.startsWith('el') || navLocale.includes('greek')) {
      return 'el';
    }
  } catch {}

  return 'en';
}

const TRANSLATIONS = {
  el: {
    // Tabs & Navigation
    'tab.tv': 'Τηλεόραση',
    'tab.radio': 'Ραδιόφωνο',
    'tab.favorites': 'Αγαπημένα',
    'tab.recordings': 'Εγγραφές',
    'header.tv': 'Ζωντανή TV',
    'header.radio': 'Ραδιόφωνο',
    'header.favorites': 'Αγαπημένα',
    'header.recordings': 'Εγγραφές',
    'nav.back': 'Πίσω',

    // Recordings & DVR
    'rec.start': 'Εγγραφή',
    'rec.stop': 'Διακοπή',
    'rec.recording': 'Εγγραφή…',
    'rec.saved': 'Η εγγραφή αποθηκεύτηκε',
    'rec.emptyTitle': 'Δεν υπάρχουν εγγραφές',
    'rec.emptyBody': 'Γράψτε ζωντανή τηλεόραση ή ραδιόφωνο για να τα απολαύσετε όποτε θέλετε.',
    'rec.deleteConfirm': 'Διαγραφή εγγραφής;',
    'rec.deleteBody': 'Είστε σίγουροι ότι θέλετε να διαγράψετε αυτή την εγγραφή;',
    'rec.delete': 'Διαγραφή',
    'rec.share': 'Κοινοποίηση',
    'rec.rename': 'Μετονομασία',
    'rec.renamePrompt': 'Εισάγετε νέο τίτλο:',
    'rec.notSupported': 'Η εγγραφή υποστηρίζεται μόνο σε απευθείας ροές.',
    'rec.emptyCapture': 'Δεν καταγράφηκε τίποτα. Η ροή μπορεί να αποκλείει λήψεις ή χρειάζεται μεγαλύτερη διάρκεια.',
    'rec.cancel': 'Άκυρο',
    'rec.save': 'Αποθήκευση',
    'rec.saveLocal': 'Αποθήκευση στη συσκευή',
    'rec.savedLocalSuccess': 'Η εγγραφή αποθηκεύτηκε στη συσκευή σας.',
    'rec.play': 'Αναπαραγωγή',
    'rec.total': '{count} εγγραφές · {size}',

    // TV Screen
    'tv.brand': 'Ελλάδα & Κύπρος',
    'tv.subtitle': '{gr} GR · {cy} CY · {live} ζωντανά',
    'tv.onAir': 'ΣΤΟΝ ΑΕΡΑ',
    'tv.search': 'Αναζήτηση καναλιών…',
    'tv.error': 'Αδυναμία φόρτωσης καναλιών',
    'tv.retry': 'Δοκιμάστε ξανά',
    'tv.loading': 'Φόρτωση καναλιών…',
    'tv.empty': 'Δεν βρέθηκαν κανάλια',

    // Badges & States
    'badge.live': 'LIVE',
    'badge.off': 'OFF',
    'badge.noStream': 'ΧΩΡΙΣ ΡΟΗ',
    'country.greece': 'Ελλάδα',
    'country.cyprus': 'Κύπρος',
    'common.clearFilters': 'Καθαρισμός φίλτρων',

    // Categories
    'cat.all': 'Όλα',
    'cat.national': 'Πανελλαδικά',
    'cat.cyprus': 'Κύπρος',
    'cat.international': 'Διεθνή / Διάφορα',
    'cat.general': 'Γενικά',
    'cat.news': 'Ειδήσεις',
    'cat.entertainment': 'Ψυχαγωγία',
    'cat.music': 'Μουσική',
    'cat.sports': 'Αθλητικά',
    'cat.religious': 'Θρησκευτικά',
    'cat.kids': 'Παιδικά',
    'cat.movies': 'Ταινίες',
    'cat.series': 'Σειρές',
    'cat.culture': 'Πολιτισμός',
    'cat.education': 'Εκπαίδευση',
    'cat.documentary': 'Ντοκιμαντέρ',
    'cat.legislative': 'Κοινοβούλιο',
    'cat.business': 'Οικονομία',
    'cat.regional': 'Περιφερειακά',
    'cat.shop': 'Τηλεπωλήσεις',

    // Player & Watch Screen
    'watch.officialPlayer': 'Επίσημο Player',
    'watch.website': 'Επίσκεψη Ιστότοπου',
    'watch.hls': 'Ροή HLS',
    'watch.offline': 'Ροή εκτός σύνδεσης',
    'watch.findingStream': 'Εύρεση επίσημης ροής…',
    'watch.notFoundTitle': 'Το κανάλι δεν βρέθηκε',
    'watch.notFoundBody': 'Αυτό το κανάλι μπορεί να έχει αφαιρεθεί από τη λίστα.',
    'watch.openingStream': 'Άνοιγμα ροής…',
    'watch.loading': 'Φόρτωση…',
    'watch.error': 'Σφάλμα αναπαραγωγής',
    'watch.retry': 'Πατήστε για επανάληψη',
    'watch.tapPlay': 'Πατήστε αν το βίντεο δεν ξεκινά',
    'watch.network': 'Δίκτυο',
    'watch.websiteLabel': 'Ιστότοπος',
    'watch.status': 'Κατάσταση',
    'watch.statusOfficial': 'Επίσημο player ιστότοπου',
    'watch.statusBroadcasting': 'Σε μετάδοση · έτοιμη εναλλακτική',
    'watch.statusWebFallback': 'Ζωντανή εναλλακτική ιστότοπου',
    'watch.statusUnavailable': 'Καταχωρημένο · μη διαθέσιμη ροή',
    'watch.checkingWebsite': 'Έλεγχος επίσημης ζωντανής σελίδας…',

    // LivePlayer
    'player.modeStream': 'Ροή',
    'player.modeWeb': 'Ιστότοπος',
    'player.noLiveStream': 'Χωρίς ζωντανή ροή',
    'player.noStreamBody': 'Δεν υπάρχει διαθέσιμη ροή ή ιστότοπος για αυτό το κανάλι.',
    'player.connecting': 'Σύνδεση…',
    'player.streamOffline': 'Ροή εκτός σύνδεσης',
    'player.webFallback': 'Εναλλαγή σε ιστότοπο…',
    'player.loadingWeb': 'Φόρτωση ιστότοπου…',
    'player.webUnavailable': 'Μη διαθέσιμος ιστότοπος',
    'player.webUnavailableBody': 'Δεν ήταν δυνατή η φόρτωση του ιστότοπου στο πρόγραμμα αναπαραγωγής.',
    'player.unavailable': 'Μη διαθέσιμη αναπαραγωγή',
    'player.pip': 'PiP',
    'player.pipNotSupported': 'Η λειτουργία Picture in Picture δεν υποστηρίζεται σε αυτή τη συσκευή',

    // Cast
    'cast.castingTo': 'Μετάδοση σε',
    'cast.connected': 'Συνδέθηκε',
    'cast.disconnect': 'Διακοπή μετάδοσης',
    'cast.play': 'Αναπαραγωγή',
    'cast.pause': 'Παύση',
    'cast.notSupported': 'Η μετάδοση υποστηρίζεται μόνο σε απευθείας ροή',
    'cast.embedHelpBody': 'Το συγκεκριμένο κανάλι χρησιμοποιεί ειδικό web player (Vindral/DRM) χωρίς απευθείας ροή HLS.\n\nΓια προβολή στην τηλεόραση:\n• Ανοίξτε στο Google Chrome και επιλέξτε Μετάδοση (Cast)\n• Ή χρησιμοποιήστε την Κοινή χρήση οθόνης (Screen Mirroring / Smart View) του κινητού.',
    'cast.openBrowser': 'Άνοιγμα σε Browser',

    // Schedule / EPG
    'epg.title': 'Πρόγραμμα',
    'epg.today': 'Σήμερα',
    'epg.now': 'Τώρα',
    'epg.next': 'Επόμενο',
    'epg.loading': 'Φόρτωση προγράμματος…',
    'epg.empty': 'Δεν υπάρχει διαθέσιμο πρόγραμμα για αυτό το κανάλι',
    'epg.liveBroadcast': 'ζωντανή μετάδοση',

    // Radio Screen
    'radio.brand': 'Ραδιόφωνο',
    'radio.subtitle': 'Ελλάδα & Κύπρος · {count} σταθμοί',
    'radio.search': 'Αναζήτηση σταθμών…',
    'radio.all': 'Όλοι',
    'radio.athens': 'Αθήνα',
    'radio.thessaloniki': 'Θεσσαλονίκη',
    'radio.cyprus': 'Κύπρος',
    'radio.error': 'Αδυναμία φόρτωσης σταθμών',
    'radio.emptyTitle': 'Δεν βρέθηκαν σταθμοί',
    'radio.emptyBody': 'Δοκιμάστε διαφορετική αναζήτηση ή φίλτρο.',
    'radio.playing': 'ΠΑΙΖΕΙ',
    'radio.paused': 'ΣΕ ΠΑΥΣΗ',
    'radio.buffering': 'ΦΟΡΤΩΣΗ…',
    'radio.streamError': 'ΣΦΑΛΜΑ',
    'radio.opening': 'Άνοιγμα ροής ραδιοφώνου…',
    'radio.notFound': 'Ο σταθμός δεν βρέθηκε',
    'radio.visitSite': 'Επίσκεψη ιστοσελίδας',
    'radio.liveBadge': 'ΖΩΝΤΑΝΟ ΡΑΔΙΟ',
    'radio.retry': 'Επανάληψη',
    'radio.pause': 'Παύση',
    'radio.play': 'Αναπαραγωγή',
    'radio.noStream': 'Δεν υπάρχει διεύθυνση ροής για αυτόν τον σταθμό.',
    'radio.connectError': 'Δεν ήταν δυνατή η σύνδεση με αυτόν τον σταθμό.',
    'radio.favorites': 'Αγαπημένα',
    'radio.emptyFavTitle': 'Δεν έχετε αγαπημένους σταθμούς',
    'radio.emptyFavBody': 'Πατήστε την καρδιά σε οποιοδήποτε σταθμό για γρήγορη πρόσβαση.',

    // Favorites
    'fav.emptyTitle': 'Δεν έχετε αγαπημένα ακόμα',
    'fav.emptyBody': 'Πατήστε την καρδιά σε οποιοδήποτε κανάλι για γρήγορη πρόσβαση.',
    'fav.emptyFilter': 'Δεν βρέθηκαν αγαπημένα',
    'fav.loading': 'Φόρτωση αγαπημένων…',

    // Language Toggle
    'lang.toggle': 'EN',
    'lang.current': 'ΕΛ',
  },
  en: {
    // Tabs & Navigation
    'tab.tv': 'TV',
    'tab.radio': 'Radio',
    'tab.favorites': 'Favorites',
    'tab.recordings': 'Recordings',
    'header.tv': 'Live TV',
    'header.radio': 'Radio',
    'header.favorites': 'Favorites',
    'header.recordings': 'Recordings',
    'nav.back': 'Back',

    // Recordings & DVR
    'rec.start': 'Record',
    'rec.stop': 'Stop',
    'rec.recording': 'Recording…',
    'rec.saved': 'Recording saved',
    'rec.emptyTitle': 'No recordings yet',
    'rec.emptyBody': 'Record live TV or radio broadcasts to enjoy them offline anytime.',
    'rec.deleteConfirm': 'Delete recording?',
    'rec.deleteBody': 'Are you sure you want to delete this recording?',
    'rec.delete': 'Delete',
    'rec.share': 'Share',
    'rec.rename': 'Rename',
    'rec.renamePrompt': 'Enter new title:',
    'rec.notSupported': 'Recording is only available for direct broadcast streams.',
    'rec.emptyCapture': 'Nothing was captured. The stream may block downloads or needs a longer recording.',
    'rec.cancel': 'Cancel',
    'rec.save': 'Save',
    'rec.saveLocal': 'Save to device',
    'rec.savedLocalSuccess': 'Recording saved to your device.',
    'rec.play': 'Play',
    'rec.total': '{count} recordings · {size}',

    // TV Screen
    'tv.brand': 'Hellas & Cyprus',
    'tv.subtitle': '{gr} GR · {cy} CY · {live} live',
    'tv.onAir': 'ON AIR',
    'tv.search': 'Search channels…',
    'tv.error': 'Couldn’t load channels',
    'tv.retry': 'Try again',
    'tv.loading': 'Loading channels…',
    'tv.empty': 'No channels found',

    // Badges & States
    'badge.live': 'LIVE',
    'badge.off': 'OFF',
    'badge.noStream': 'NO STREAM',
    'country.greece': 'Greece',
    'country.cyprus': 'Cyprus',
    'common.clearFilters': 'Clear filters',

    // Categories
    'cat.all': 'All',
    'cat.national': 'National',
    'cat.cyprus': 'Cyprus',
    'cat.international': 'International',
    'cat.general': 'General',
    'cat.news': 'News',
    'cat.entertainment': 'Entertainment',
    'cat.music': 'Music',
    'cat.sports': 'Sports',
    'cat.religious': 'Religious',
    'cat.kids': 'Kids',
    'cat.movies': 'Movies',
    'cat.series': 'Series',
    'cat.culture': 'Culture',
    'cat.education': 'Education',
    'cat.documentary': 'Documentary',
    'cat.legislative': 'Legislative',
    'cat.business': 'Business',
    'cat.regional': 'Regional',
    'cat.shop': 'Shopping',

    // Player & Watch Screen
    'watch.officialPlayer': 'Official Player',
    'watch.website': 'Visit Website',
    'watch.hls': 'HLS Stream',
    'watch.offline': 'Stream Offline',
    'watch.findingStream': 'Finding best official stream…',
    'watch.notFoundTitle': 'Channel not found',
    'watch.notFoundBody': 'This channel may have been removed from the live list.',
    'watch.openingStream': 'Opening stream…',
    'watch.loading': 'Loading…',
    'watch.error': 'Playback error',
    'watch.retry': 'Tap to retry',
    'watch.tapPlay': 'Tap if video doesn’t play automatically',
    'watch.network': 'Network',
    'watch.websiteLabel': 'Website',
    'watch.status': 'Status',
    'watch.statusOfficial': 'Official website player',
    'watch.statusBroadcasting': 'Broadcasting · website fallback ready',
    'watch.statusWebFallback': 'Website live fallback',
    'watch.statusUnavailable': 'Listed · stream unavailable',
    'watch.checkingWebsite': 'Checking official website live page…',

    // LivePlayer
    'player.modeStream': 'Stream',
    'player.modeWeb': 'Website',
    'player.noLiveStream': 'No live stream',
    'player.noStreamBody': 'No public stream or website is available for this channel.',
    'player.connecting': 'Connecting…',
    'player.streamOffline': 'Stream offline',
    'player.webFallback': 'Switching to website fallback…',
    'player.loadingWeb': 'Loading website live…',
    'player.webUnavailable': 'Website unavailable',
    'player.webUnavailableBody': 'The channel website could not be loaded inside the player.',
    'player.unavailable': 'Playback unavailable',
    'player.pip': 'PiP',
    'player.pipNotSupported': 'Picture in Picture is not supported on this device',

    // Cast
    'cast.castingTo': 'Casting to',
    'cast.connected': 'Connected',
    'cast.disconnect': 'Stop Casting',
    'cast.play': 'Play',
    'cast.pause': 'Pause',
    'cast.notSupported': 'Chromecast is only supported on direct live streams',
    'cast.embedHelpBody': 'This channel uses a proprietary web player (Vindral/DRM) without a direct HLS stream.\n\nTo watch on TV:\n• Open in Chrome browser and use Chrome Cast\n• Or use your device Screen Mirroring / Smart View',
    'cast.openBrowser': 'Open in Browser',

    // Schedule / EPG
    'epg.title': 'Schedule',
    'epg.today': 'Today',
    'epg.now': 'Now',
    'epg.next': 'Next',
    'epg.loading': 'Loading schedule…',
    'epg.empty': 'No schedule available for this channel',
    'epg.liveBroadcast': 'live broadcast',

    // Radio Screen
    'radio.brand': 'Radio',
    'radio.subtitle': 'Hellas & Cyprus · {count} stations',
    'radio.search': 'Search stations…',
    'radio.all': 'All',
    'radio.athens': 'Athens',
    'radio.thessaloniki': 'Thessaloniki',
    'radio.cyprus': 'Cyprus',
    'radio.error': 'Couldn’t load stations',
    'radio.emptyTitle': 'No stations found',
    'radio.emptyBody': 'Try another search or filter.',
    'radio.playing': 'PLAYING',
    'radio.paused': 'PAUSED',
    'radio.buffering': 'BUFFERING…',
    'radio.streamError': 'ERROR',
    'radio.opening': 'Opening radio stream…',
    'radio.notFound': 'Station not found',
    'radio.visitSite': 'Visit homepage',
    'radio.liveBadge': 'LIVE RADIO',
    'radio.retry': 'Retry',
    'radio.pause': 'Pause',
    'radio.play': 'Play',
    'radio.noStream': 'No stream URL for this station.',
    'radio.connectError': 'Could not connect to this station.',
    'radio.favorites': 'Favorites',
    'radio.emptyFavTitle': 'No favorite stations yet',
    'radio.emptyFavBody': 'Tap the heart on any station to add it here for quick access.',

    // Favorites
    'fav.emptyTitle': 'No favorites yet',
    'fav.emptyBody': 'Tap the heart on any channel to add it here for quick access.',
    'fav.emptyFilter': 'No matching favorites',
    'fav.loading': 'Loading favorites…',

    // Language Toggle
    'lang.toggle': 'ΕΛ',
    'lang.current': 'EN',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS['el'];

type LanguageContextValue = {
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
  translateCategory: (cat: string) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('el');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (cancelled) return;
        if (stored === 'el' || stored === 'en') {
          setLanguageState(stored);
        } else {
          const detected = detectDeviceLanguage();
          setLanguageState(detected);
          void AsyncStorage.setItem(STORAGE_KEY, detected);
        }
      })
      .catch(() => {
        if (!cancelled) setLanguageState(detectDeviceLanguage());
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const setLanguage = useCallback(async (lang: Language) => {
    setLanguageState(lang);
    await AsyncStorage.setItem(STORAGE_KEY, lang);
  }, []);

  const toggleLanguage = useCallback(async () => {
    const next: Language = language === 'el' ? 'en' : 'el';
    setLanguageState(next);
    await AsyncStorage.setItem(STORAGE_KEY, next);
  }, [language]);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>): string => {
      const dict = TRANSLATIONS[language] || TRANSLATIONS.el;
      let text: string = dict[key] ?? TRANSLATIONS.en[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }
      return text;
    },
    [language],
  );

  const translateCategory = useCallback(
    (category: string): string => {
      const map: Record<string, TranslationKey> = {
        All: 'cat.all',
        National: 'cat.national',
        Cyprus: 'cat.cyprus',
        International: 'cat.international',
        General: 'cat.general',
        News: 'cat.news',
        Entertainment: 'cat.entertainment',
        Music: 'cat.music',
        Sports: 'cat.sports',
        Religious: 'cat.religious',
        Kids: 'cat.kids',
        Movies: 'cat.movies',
        Series: 'cat.series',
        Culture: 'cat.culture',
        Education: 'cat.education',
        Documentary: 'cat.documentary',
        Documentaries: 'cat.documentary',
        Legislative: 'cat.legislative',
        Business: 'cat.business',
        Regional: 'cat.regional',
        Shop: 'cat.shop',
      };
      const key = map[category];
      return key ? t(key) : category;
    },
    [t],
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      t,
      translateCategory,
    }),
    [language, setLanguage, toggleLanguage, t, translateCategory],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
