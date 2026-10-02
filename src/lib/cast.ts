import { NativeModules, Platform } from 'react-native';
import GoogleCast, {
  CastButton as RNGCastButton,
  useCastDevice,
  useCastSession,
  useRemoteMediaClient,
  useMediaStatus,
  MediaPlayerState,
  MediaPlayerIdleReason,
  MediaStreamType,
  MediaInfo,
} from 'react-native-google-cast';

/** Check if Google Cast native modules are present and ready (false in Expo Go / Web) */
export function isCastSupported(): boolean {
  if (Platform.OS === 'web') return false;
  return Boolean(
    NativeModules.RNGCCastContext &&
    NativeModules.RNGCSessionManager
  );
}

export {
  GoogleCast,
  RNGCastButton,
  useCastDevice,
  useCastSession,
  useRemoteMediaClient,
  useMediaStatus,
  MediaPlayerState,
  MediaPlayerIdleReason,
  MediaStreamType,
  MediaInfo,
};
