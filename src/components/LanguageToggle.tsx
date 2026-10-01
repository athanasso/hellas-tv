import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { colors } from '@/theme/colors';

export function LanguageToggle() {
  const { language, toggleLanguage } = useLanguage();

  return (
    <Pressable
      style={({ pressed }) => [
        styles.pill,
        pressed && styles.pressed,
      ]}
      onPress={() => {
        void toggleLanguage();
      }}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`Change language, current is ${language === 'el' ? 'Greek' : 'English'}`}
    >
      <View style={[styles.langItem, language === 'el' && styles.activeItem]}>
        <Text style={[styles.langText, language === 'el' && styles.activeText]}>
          ΕΛ
        </Text>
      </View>
      <View style={styles.divider} />
      <View style={[styles.langItem, language === 'en' && styles.activeItem]}>
        <Text style={[styles.langText, language === 'en' && styles.activeText]}>
          EN
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceElevated,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 2,
    marginRight: 12,
  },
  pressed: {
    opacity: 0.8,
  },
  langItem: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 14,
  },
  activeItem: {
    backgroundColor: colors.primary,
  },
  divider: {
    width: 1,
    height: 12,
    backgroundColor: colors.border,
  },
  langText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  activeText: {
    color: colors.white,
  },
});
