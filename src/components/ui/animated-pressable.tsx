import { memo, useCallback } from 'react';
import { Pressable, type PressableProps, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

// Konstanta spring agar animasi selalu < 16 ms per frame (60 FPS mandate).
const PRESS_SCALE = 0.95;
const SPRING_CONFIG = { damping: 15, stiffness: 300, mass: 0.7 } as const;

type AnimatedPressableProps = PressableProps & {
  children?: React.ReactNode;
  /** Override skala tekan (default 0.95). */
  pressScale?: number;
};

/**
 * Pressable dengan micro-interaction scale berbasis Reanimated worklet.
 * Semua animasi berjalan di UI thread — tidak memblokir JS thread.
 *
 * Peran Anggota 2: Optimasi Render & Micro-interactions (16-ms Mandate).
 */
export const AnimatedPressable = memo(function AnimatedPressable({
  children,
  style,
  pressScale = PRESS_SCALE,
  onPressIn,
  onPressOut,
  ...rest
}: AnimatedPressableProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(
    (e: Parameters<NonNullable<PressableProps['onPressIn']>>[0]) => {
      scale.value = withSpring(pressScale, SPRING_CONFIG);
      onPressIn?.(e);
    },
    [onPressIn, pressScale, scale]
  );

  const handlePressOut = useCallback(
    (e: Parameters<NonNullable<PressableProps['onPressOut']>>[0]) => {
      scale.value = withSpring(1, SPRING_CONFIG);
      onPressOut?.(e);
    },
    [onPressOut, scale]
  );

  return (
    <Animated.View style={[styles.wrapper, animatedStyle]}>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[styles.pressable, style]}
        {...rest}>
        {children}
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    // Wrapper diperlukan agar transform tidak memotong shadow/radius child.
  },
  pressable: {
    // Pressable itu sendiri tidak memiliki gaya bawaan — dikontrol lewat prop.
  },
});

