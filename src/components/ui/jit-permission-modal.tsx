import { memo, useCallback } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';

interface JITPermissionModalProps {
  visible: boolean;
  title: string;
  message: string;
  domain: string;
  /** Dipanggil saat pengguna memilih "Lanjutkan" (setuju ke dialog OS). */
  onConfirm: () => void;
  /** Dipanggil saat pengguna menutup / menolak rationale. */
  onDismiss: () => void;
}

const DOMAIN_ICON: Record<string, string> = {
  location: '📍',
  camera: '📷',
  storage: '💾',
};

/**
 * Modal rationale Just-In-Time Permission.
 * Muncul tepat sebelum dialog OS — memberi konteks jelas kepada pengguna
 * sehingga tingkat acceptance permission meningkat.
 *
 * Peran Anggota 2: Penanganan Aksesibilitas & Micro-interactions.
 */
export const JITPermissionModal = memo(function JITPermissionModal({
  visible,
  title,
  message,
  domain,
  onConfirm,
  onDismiss,
}: JITPermissionModalProps) {
  const theme = useTheme();
  const icon = DOMAIN_ICON[domain] ?? '🔒';

  const handleBackdropPress = useCallback(() => {
    onDismiss();
  }, [onDismiss]);

  if (!visible) return null;

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      statusBarTranslucent
      onRequestClose={onDismiss}
      accessibilityViewIsModal>
      {/* Backdrop — tap to dismiss */}
      <Animated.View
        entering={FadeIn.duration(200)}
        exiting={FadeOut.duration(150)}
        style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleBackdropPress}
          accessibilityLabel="Tutup dialog izin"
          accessibilityRole="button"
        />

        {/* Sheet */}
        <Animated.View
          entering={SlideInDown.springify().damping(18).stiffness(240)}
          exiting={SlideOutDown.duration(220)}
          style={[styles.sheet, { backgroundColor: theme.background }]}>
          {/* Drag handle */}
          <View style={[styles.handle, { backgroundColor: theme.backgroundSelected }]} />

          {/* Icon */}
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>{icon}</Text>
          </View>

          <Text
            style={[styles.title, { color: theme.text }]}
            accessibilityRole="header">
            {title}
          </Text>

          <Text style={[styles.message, { color: theme.textSecondary }]}>{message}</Text>

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable
              onPress={onDismiss}
              style={[styles.btn, styles.btnSecondary, { backgroundColor: theme.backgroundElement }]}
              accessibilityRole="button"
              accessibilityLabel="Nanti saja, tolak izin">
              <Text style={[styles.btnText, { color: theme.text }]}>Nanti</Text>
            </Pressable>

            <Pressable
              onPress={onConfirm}
              style={[styles.btn, styles.btnPrimary]}
              accessibilityRole="button"
              accessibilityLabel="Lanjutkan, buka dialog izin sistem">
              <Text style={[styles.btnText, styles.btnPrimaryText]}>Izinkan</Text>
            </Pressable>
          </View>

          {/* Safe area bottom padding */}
          <View style={styles.safeBottom} />
        </Animated.View>
      </Animated.View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 20,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    alignSelf: 'center',
  },
  icon: {
    fontSize: 30,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginBottom: 10,
  },
  message: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 28,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondary: {},
  btnPrimary: {
    backgroundColor: '#176B4A',
  },
  btnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  btnPrimaryText: {
    color: '#FFFFFF',
  },
  safeBottom: {
    height: 24,
  },
});
