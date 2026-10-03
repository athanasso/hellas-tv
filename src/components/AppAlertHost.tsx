import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  setAppAlertListener,
  type AppAlertButton,
  type AppAlertIcon,
  type AppAlertOptions,
} from '@/lib/appAlert';
import { colors } from '@/theme/colors';

const ICON_MAP: Record<
  AppAlertIcon,
  { name: keyof typeof Ionicons.glyphMap; color: string; glow: string }
> = {
  cast: { name: 'tv-outline', color: colors.primary, glow: 'rgba(26,115,232,0.28)' },
  record: { name: 'radio-button-on', color: colors.live, glow: 'rgba(239,68,68,0.28)' },
  success: { name: 'checkmark-circle', color: colors.success, glow: 'rgba(34,197,94,0.28)' },
  danger: { name: 'alert-circle', color: colors.danger, glow: 'rgba(248,113,113,0.28)' },
  warning: { name: 'warning', color: '#FBBF24', glow: 'rgba(251,191,36,0.25)' },
  info: { name: 'information-circle', color: colors.accent, glow: 'rgba(14,165,233,0.28)' },
  share: { name: 'share-outline', color: colors.accent, glow: 'rgba(14,165,233,0.28)' },
  trash: { name: 'trash-outline', color: colors.danger, glow: 'rgba(248,113,113,0.28)' },
};

export function AppAlertHost() {
  const [alert, setAlert] = useState<AppAlertOptions | null>(null);
  const [visible, setVisible] = useState(false);
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;
  const pendingAction = useRef<(() => void | Promise<void>) | null>(null);

  const dismiss = useCallback(
    (after?: () => void | Promise<void>) => {
      pendingAction.current = after ?? null;
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 140,
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.94,
          duration: 140,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (!finished) return;
        setVisible(false);
        setAlert(null);
        const action = pendingAction.current;
        pendingAction.current = null;
        void action?.();
      });
    },
    [opacity, scale],
  );

  useEffect(() => {
    setAppAlertListener((next) => {
      if (next) {
        setAlert(next);
        setVisible(true);
      } else {
        dismiss();
      }
    });
    return () => setAppAlertListener(null);
  }, [dismiss]);

  useEffect(() => {
    if (!visible) return;
    opacity.setValue(0);
    scale.setValue(0.92);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible, opacity, scale]);

  const onButton = (btn: AppAlertButton) => {
    dismiss(() => {
      void btn.onPress?.();
    });
  };

  if (!alert) return null;

  const icon = ICON_MAP[alert.icon || 'info'];
  const buttons = alert.buttons || [{ text: 'OK' }];
  const stacked = buttons.length > 2;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => dismiss()}
    >
      <Animated.View style={[styles.backdrop, { opacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => dismiss()} />
        <Animated.View
          style={[styles.cardWrap, { opacity, transform: [{ scale }] }]}
        >
          <View style={styles.card}>
            <LinearGradient
              colors={['rgba(26,115,232,0.35)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.cardGlow}
            />

            <View style={[styles.iconRing, { backgroundColor: icon.glow }]}>
              <View style={styles.iconInner}>
                <Ionicons name={icon.name} size={28} color={icon.color} />
              </View>
            </View>

            <Text style={styles.title}>{alert.title}</Text>
            {alert.message ? (
              <Text style={styles.message}>{alert.message}</Text>
            ) : null}

            <View style={[styles.actions, stacked && styles.actionsStacked]}>
              {buttons.map((btn, index) => {
                const kind =
                  btn.style || (index === buttons.length - 1 ? 'default' : 'cancel');
                return (
                  <Pressable
                    key={`${btn.text}-${index}`}
                    onPress={() => onButton(btn)}
                    style={({ pressed }) => [
                      styles.btn,
                      stacked && styles.btnStacked,
                      !stacked && buttons.length > 1 && styles.btnRow,
                      kind === 'default' && styles.btnDefault,
                      kind === 'cancel' && styles.btnCancel,
                      kind === 'destructive' && styles.btnDestructive,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.btnText,
                        kind === 'default' && styles.btnTextDefault,
                        kind === 'cancel' && styles.btnTextCancel,
                        kind === 'destructive' && styles.btnTextDestructive,
                      ]}
                      numberOfLines={1}
                    >
                      {btn.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(3, 8, 18, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  cardWrap: {
    width: '100%',
    maxWidth: 360,
  },
  card: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 22,
    paddingTop: 28,
    paddingBottom: 18,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 16 },
    elevation: 20,
  },
  cardGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 120,
  },
  iconRing: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  iconInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  title: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: 0.2,
    marginBottom: 8,
  },
  message: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 4,
    paddingHorizontal: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 22,
  },
  actionsStacked: {
    flexDirection: 'column',
  },
  btn: {
    minHeight: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnRow: {
    flex: 1,
  },
  btnStacked: {
    width: '100%',
  },
  btnDefault: {
    backgroundColor: colors.primary,
  },
  btnCancel: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  btnDestructive: {
    backgroundColor: 'rgba(239,68,68,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.35)',
  },
  btnPressed: {
    opacity: 0.82,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  btnTextDefault: {
    color: colors.white,
  },
  btnTextCancel: {
    color: colors.text,
  },
  btnTextDestructive: {
    color: colors.danger,
  },
});
