import { memo, useCallback } from 'react';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { useTheme } from '@/hooks/use-theme';
import type { FoodListing } from '@/types/food-listing';

function formatExpiry(expiresAt: string) {
  return new Date(expiresAt).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export interface FoodItemCardProps {
  item: FoodListing;
  onPress?: (item: FoodListing) => void;
  style?: StyleProp<ViewStyle>;
}

export const FoodItemCard = memo(function FoodItemCard({
  item,
  onPress,
  style,
}: FoodItemCardProps) {
  const theme = useTheme();

  const handlePress = useCallback(() => {
    onPress?.(item);
  }, [item, onPress]);

  return (
    <AnimatedPressable
      accessibilityLabel={`${item.name}, ${item.quantity} ${item.unit}, ${item.distanceKm.toLocaleString('id-ID')} kilometer dari penerima`}
      accessibilityRole={onPress ? 'button' : undefined}
      containerStyle={style}
      onPress={onPress ? handlePress : undefined}
      pressScale={0.97}>
      <ThemedView style={[styles.card, { borderColor: theme.backgroundSelected }]}>
      <View style={[styles.illustration, { backgroundColor: item.illustrationColor }]}>
        <Text style={styles.illustrationEmoji}>{item.illustration}</Text>
        <View style={styles.availableMark}>
          <Text style={styles.availableMarkText}>✓</Text>
        </View>
      </View>

      <View style={styles.details}>
        <View style={styles.categoryLine}>
          <Text style={styles.category}>{item.category}</Text>
          <View style={styles.availableBadge}>
            <Text style={styles.availableBadgeText}>TERSEDIA</Text>
          </View>
        </View>

        <ThemedText style={styles.name}>{item.name}</ThemedText>
        <ThemedText numberOfLines={2} style={[styles.description, { color: theme.textSecondary }]}>
          {item.description}
        </ThemedText>

        <View style={styles.quantityLine}>
          <ThemedText style={styles.quantity}>
            {item.quantity} {item.unit}
          </ThemedText>
          <Text style={[styles.expiry, { color: theme.textSecondary }]}>
            Ambil sebelum {formatExpiry(item.expiresAt)}
          </Text>
        </View>

        <View style={[styles.cardDivider, { backgroundColor: theme.backgroundSelected }]} />

        <View style={styles.footer}>
          <View style={styles.donorBlock}>
            <View style={styles.donorAvatar}>
              <Text style={styles.donorAvatarText}>{item.donorName.charAt(0)}</Text>
            </View>
            <View style={styles.donorCopy}>
              <ThemedText numberOfLines={1} style={styles.donorName}>
                {item.donorName}
              </ThemedText>
              <ThemedText
                numberOfLines={1}
                style={[styles.pickupArea, { color: theme.textSecondary }]}>
                {item.pickupArea}
              </ThemedText>
            </View>
          </View>
          <View style={styles.distancePill}>
            <Text style={styles.distanceIcon}>⌖</Text>
            <Text style={styles.distanceText}>
              {item.distanceKm.toLocaleString('id-ID', { maximumFractionDigits: 1 })} km
            </Text>
          </View>
        </View>
      </View>
      </ThemedView>
    </AnimatedPressable>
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
    width: 78,
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    marginRight: 12,
  },
  illustrationEmoji: {
    fontSize: 35,
  },
  availableMark: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  availableMarkText: {
    color: '#176B4A',
    fontSize: 12,
    fontWeight: '800',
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
    marginBottom: 4,
  },
  category: {
    color: '#176B4A',
    fontSize: 10,
    fontWeight: '800',
  },
  availableBadge: {
    backgroundColor: '#E6F4EA',
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  availableBadgeText: {
    color: '#176B4A',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  name: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '800',
  },
  description: {
    fontSize: 10,
    lineHeight: 14,
    marginTop: 2,
  },
  quantityLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 7,
  },
  quantity: {
    fontSize: 11,
    fontWeight: '800',
    marginRight: 7,
  },
  expiry: {
    fontSize: 9,
  },
  cardDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 8,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 5,
  },
  donorBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  donorAvatar: {
    width: 25,
    height: 25,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E4F0E8',
    marginRight: 7,
  },
  donorAvatarText: {
    color: '#176B4A',
    fontSize: 10,
    fontWeight: '800',
  },
  donorCopy: {
    flex: 1,
    minWidth: 0,
  },
  donorName: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '700',
  },
  pickupArea: {
    fontSize: 8,
    lineHeight: 11,
  },
  distancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: '#EDF6EF',
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  distanceIcon: {
    color: '#176B4A',
    fontSize: 13,
    marginRight: 2,
  },
  distanceText: {
    color: '#176B4A',
    fontSize: 10,
    fontWeight: '800',
  },
});
