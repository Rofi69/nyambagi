import { memo, useCallback } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

// Konstanta spring agar animasi selalu < 16 ms per frame (60 FPS mandate).
const PRESS_SCALE = 0.95;
const SPRING_CONFIG = { damping: 15, stiffness: 300, mass: 0.7 } as const;

export type AnimatedPressableProps = PressableProps & {
  children?: React.ReactNode;
  /** Override skala tekan (default 0.95). */
  pressScale?: number;
  /** Gaya untuk wrapper Animated.View terluar (berguna untuk flex/width pada grid). */
  containerStyle?: StyleProp<ViewStyle>;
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
  containerStyle,
  pressScale = PRESS_SCALE,
  onPressIn,
  onPressOut,
  ...rest
}: AnimatedPressableProps) {
  const scale = useSharedValue(1);
  const reduceMotion = useReducedMotion();

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = useCallback(
    (e: Parameters<NonNullable<PressableProps['onPressIn']>>[0]) => {
      if (!reduceMotion) {
        scale.value = withSpring(pressScale, SPRING_CONFIG);
      }
      onPressIn?.(e);
    },
    [onPressIn, pressScale, reduceMotion, scale]
  );

  const handlePressOut = useCallback(
    (e: Parameters<NonNullable<PressableProps['onPressOut']>>[0]) => {
      if (!reduceMotion) {
        scale.value = withSpring(1, SPRING_CONFIG);
      }
      onPressOut?.(e);
    },
    [onPressOut, reduceMotion, scale]
  );

  return (
    <Animated.View style={[styles.wrapper, animatedStyle, containerStyle]}>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={(state) => [
          styles.pressable,
          typeof style === 'function' ? style(state) : style,
        ]}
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

