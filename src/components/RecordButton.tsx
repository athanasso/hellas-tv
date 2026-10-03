import { useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRecordings } from '@/context/RecordingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { showAlert } from '@/lib/appAlert';
import { getOfficialPlayback } from '@/lib/officialStreams';
import { formatBytes, formatDuration } from '@/lib/recorder';
import { colors } from '@/theme/colors';

type Props = {
  streamUrl?: string | null;
  channelName: string;
  channelId?: string;
  channelLogo?: string | null;
  type: 'tv' | 'radio';
  referrer?: string;
  disabled?: boolean;
  disabledReason?: string;
  size?: 'compact' | 'normal';
};

export function RecordButton({
  streamUrl,
  channelName,
  channelId,
  channelLogo,
  type,
  referrer,
  disabled = false,
  disabledReason,
  size = 'normal',
}: Props) {
  const { t } = useLanguage();
  const { isRecording, activeRecording, startRecording, stopRecording } = useRecordings();

  // Check if current channel is actively being recorded
  const isThisRecording =
    isRecording &&
    activeRecording !== null &&
    (activeRecording.channelId === channelId || activeRecording.channelName === channelName);

  // Pulsing animation for active REC dot
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (isThisRecording) {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.25,
            duration: 700,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 700,
            useNativeDriver: true,
          }),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isThisRecording, pulseAnim]);

  const handlePress = async () => {
    if (disabled || !streamUrl) {
      showAlert(
        t('rec.start'),
        disabledReason || t('rec.notSupported'),
        [{ text: 'OK' }],
        'record',
      );
      return;
    }

    if (isThisRecording) {
      // Stop recording
      const saved = await stopRecording();
      if (saved && saved.sizeBytes > 0) {
        showAlert(
          t('rec.saved'),
          `${saved.title}\n(${formatDuration(saved.durationSeconds)} · ${formatBytes(saved.sizeBytes)})`,
          [
            { text: 'OK', style: 'cancel' },
            {
              text: t('tab.recordings'),
              onPress: () => router.push('/(tabs)/recordings' as any),
            },
          ],
          'success',
        );
      } else {
        showAlert(
          t('rec.start'),
          t('rec.emptyCapture'),
          [{ text: 'OK' }],
          'warning',
        );
      }
    } else if (isRecording) {
      // Another recording is running
      showAlert(
        t('rec.recording'),
        `${activeRecording?.channelName} is currently recording. Stop that recording first?`,
        [
          { text: t('rec.cancel'), style: 'cancel' },
          {
            text: t('rec.stop'),
            style: 'destructive',
            onPress: async () => {
              await stopRecording();
            },
          },
        ],
        'warning',
      );
    } else {
      const official = channelId ? getOfficialPlayback(channelId) : null;
      await startRecording({
        streamUrl,
        channelId,
        channelName,
        channelLogo,
        type,
        referrer: referrer || official?.referrer,
      });
    }
  };

  if (isThisRecording && activeRecording) {
    return (
      <View style={[styles.activeContainer, size === 'compact' && styles.compactActive]}>
        <View style={styles.recIndicator}>
          <Animated.View style={[styles.recDot, { opacity: pulseAnim }]} />
          <Text style={styles.recText}>
            REC {formatDuration(activeRecording.durationSeconds)}
          </Text>
          <Text style={styles.recSize}>
            · {formatBytes(activeRecording.sizeBytes)}
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.stopBtn, pressed && styles.btnPressed]}
          onPress={handlePress}
          hitSlop={8}
        >
          <Ionicons name="stop" size={14} color={colors.white} />
          <Text style={styles.stopText}>{t('rec.stop')}</Text>
        </Pressable>
      </View>
    );
  }

  const isCompact = size === 'compact';

  return (
    <Pressable
      style={({ pressed }) => [
        styles.idleBtn,
        isCompact && styles.compactBtn,
        disabled && styles.btnDisabled,
        pressed && styles.btnPressed,
      ]}
      onPress={handlePress}
    >
      <Ionicons
        name="radio-button-on"
        size={isCompact ? 16 : 18}
        color={disabled ? colors.textMuted : colors.danger}
      />
      <Text
        style={[
          styles.idleText,
          isCompact && styles.compactText,
          disabled && styles.textDisabled,
        ]}
      >
        {t('rec.start')}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  idleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  compactBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  idleText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  compactText: {
    fontSize: 12,
  },
  btnDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: colors.border,
    opacity: 0.6,
  },
  textDisabled: {
    color: colors.textMuted,
  },
  btnPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  activeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  compactActive: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    gap: 8,
  },
  recIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
  },
  recText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.5,
  },
  recSize: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 11,
    fontWeight: '600',
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.danger,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  stopText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '800',
  },
});
