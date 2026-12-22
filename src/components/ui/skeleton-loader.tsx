import { memo, useEffect } from 'react';
import {
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';

const PULSE_MIN_OPACITY = 0.4;
const PULSE_MAX_OPACITY = 0.95;
const PULSE_DURATION_MS = 850;

export interface SkeletonBoxProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Blok placeholder dengan animasi pulse halus 60 FPS berbasis Reanimated worklet.
 * Seluruh animasi berjalan di UI thread menggunakan `withRepeat` + `withTiming`
 * dan otomatis menghormati preferensi Reduced Motion perangkat.
 */
export const SkeletonBox = memo(function SkeletonBox({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
}: SkeletonBoxProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(PULSE_MIN_OPACITY);

  useEffect(() => {
    if (reduceMotion) {
      opacity.value = 0.7;
      return;
    }

    opacity.value = PULSE_MIN_OPACITY;
    opacity.value = withRepeat(
      withTiming(PULSE_MAX_OPACITY, {
        duration: PULSE_DURATION_MS,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true
    );

    return () => {
      cancelAnimation(opacity);
    };
  }, [opacity, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: theme.backgroundSelected,
        },
        animatedStyle,
        style,
      ]}
    />
  );
});

export interface FoodCardSkeletonProps {
  style?: StyleProp<ViewStyle>;
}

/**
 * Skeleton placeholder yang meniru tata letak `FoodItemCard` agar tidak terjadi
 * layout shift (CLS) saat data awal dimuat atau saat refresh awal.
 */
export const FoodCardSkeleton = memo(function FoodCardSkeleton({
  style,
}: FoodCardSkeletonProps) {
  const theme = useTheme();

  return (
    <View
      accessibilityLabel="Memuat informasi makanan surplus"
      accessibilityRole="progressbar"
      style={[
        styles.card,
        {
          backgroundColor: theme.background,
          borderColor: theme.backgroundSelected,
        },
        style,
      ]}>
      <SkeletonBox width={78} height={96} borderRadius={14} style={styles.illustration} />

      <View style={styles.details}>
        <View style={styles.categoryLine}>
          <SkeletonBox width={72} height={10} borderRadius={5} />
          <SkeletonBox width={58} height={18} borderRadius={7} />
        </View>

        <SkeletonBox width="82%" height={16} borderRadius={6} style={styles.title} />
        <SkeletonBox width="95%" height={10} borderRadius={5} style={styles.descLine} />
        <SkeletonBox width="64%" height={10} borderRadius={5} style={styles.descLineShort} />

        <View style={styles.quantityLine}>
          <SkeletonBox width={60} height={12} borderRadius={5} />
          <SkeletonBox width={94} height={10} borderRadius={5} />
        </View>

        <View style={[styles.cardDivider, { backgroundColor: theme.backgroundSelected }]} />

        <View style={styles.footer}>
          <View style={styles.donorBlock}>
            <SkeletonBox width={25} height={25} borderRadius={13} style={styles.donorAvatar} />
            <View style={styles.donorCopy}>
              <SkeletonBox width="70%" height={10} borderRadius={5} />
              <SkeletonBox width="48%" height={8} borderRadius={4} style={styles.areaLine} />
            </View>
          </View>
          <SkeletonBox width={54} height={22} borderRadius={10} />
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    borderRadius: 19,
    borderWidth: 1,
    padding: 12,
    overflow: 'hidden',
  },
  illustration: {
    marginRight: 12,
  },
  details: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  categoryLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  title: {
    marginBottom: 6,
  },
  descLine: {
    marginBottom: 4,
  },
  descLineShort: {
    marginBottom: 8,
  },
  quantityLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  donorBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  donorAvatar: {
    marginRight: 7,
  },
  donorCopy: {
    flex: 1,
    minWidth: 0,
  },
  areaLine: {
    marginTop: 4,
  },
});
