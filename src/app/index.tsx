import { useCallback, useMemo, useRef, useState, memo } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type ListRenderItemInfo,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Link } from 'expo-router';

import { FoodItemCard } from '@/components/food-item-card';
import { JITPermissionModal } from '@/components/ui/jit-permission-modal';
import { OfflineStatusBanner } from '@/components/ui/offline-status-banner';
import { FoodCardSkeleton } from '@/components/ui/skeleton-loader';
import { useOfflineFoodListings, type CategoryFilter } from '@/hooks/use-offline-food-listings';
import { useJustInTimePermission } from '@/hooks/use-just-in-time-permission';
import { useTheme } from '@/hooks/use-theme';
import { useLocationStore } from '@/stores/location-store';
import { useNetworkStore } from '@/stores/network-store';
import type { FoodListing } from '@/types/food-listing';

const CATEGORY_FILTERS: CategoryFilter[] = [
  'Semua',
  'Siap santap',
  'Roti & kue',
  'Buah & sayur',
];

const SKELETON_ITEMS = ['skeleton-1', 'skeleton-2', 'skeleton-3', 'skeleton-4'] as const;

const ItemSeparator = () => <View style={styles.itemSeparator} />;

const CategoryChip = memo(function CategoryChip({
  label,
  selected,
  onSelect,
}: {
  label: CategoryFilter;
  selected: boolean;
  onSelect: (category: CategoryFilter) => void;
}) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => onSelect(label)}
      style={[
        styles.categoryChip,
        {
          backgroundColor: selected ? '#176B4A' : theme.backgroundElement,
        },
      ]}>
      <Text style={[styles.categoryChipText, { color: selected ? '#FFFFFF' : theme.text }]}>
        {label}
      </Text>
    </Pressable>
  );
});

export default function HomeScreen() {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const recipientCoordinates = useLocationStore((state) => state.coordinates);
  const isOnline = useNetworkStore((state) => state.isOnline);
  const syncError = useNetworkStore((state) => state.syncError);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('Semua');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const isRefreshingRef = useRef(false);

  // ── Responsive Layout (Flexbox portrait / landscape / tablet) ────────────
  const layout = useMemo(() => {
    const isLandscape = width > height;
    const isMultiColumn = width >= 700 || (isLandscape && width >= 600);
    const numColumns = isMultiColumn ? 2 : 1;
    const horizontalPadding = isLandscape || width >= 600 ? 24 : 20;
    const maxContentWidth = isMultiColumn ? 1040 : 760;

    return {
      isLandscape,
      isMultiColumn,
      numColumns,
      horizontalPadding,
      maxContentWidth,
    };
  }, [height, width]);

  // ── Offline-First Data ───────────────────────────────────────────────────
  const { filteredItems, offlineState, refresh } = useOfflineFoodListings({
    recipientCoordinates,
    searchQuery,
    selectedCategory,
  });

  // ── JIT Permission: Lokasi ───────────────────────────────────────────────
  const locationPermission = useJustInTimePermission('location');

  // ── Handlers (semua useCallback agar referensi stabil → 60 FPS mandate) ──
  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
  }, []);

  const handleSelectCategory = useCallback((category: CategoryFilter) => {
    setSelectedCategory(category);
  }, []);

  const handleRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setIsRefreshing(true);
    try {
      await refresh();
    } finally {
      isRefreshingRef.current = false;
      setIsRefreshing(false);
    }
  }, [refresh]);

  const bannerSource = isOnline
    ? offlineState.source
    : offlineState.source === 'empty'
      ? 'empty'
      : 'sandbox-cache';

  const showSkeleton =
    offlineState.source === 'empty' || (isRefreshing && filteredItems.length === 0);

  const renderFoodItem = useCallback(
    ({ item }: ListRenderItemInfo<FoodListing>) => (
      <FoodItemCard
        item={item}
        style={layout.isMultiColumn ? styles.gridCardItem : undefined}
      />
    ),
    [layout.isMultiColumn]
  );

  const keyExtractor = useCallback((item: FoodListing) => item.id, []);



  const listHeader = (
    <View>
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>N</Text>
        </View>
        <View style={styles.brandCopy}>
          <Text style={[styles.brandName, { color: theme.text }]}>NyamBagi</Text>
          <Text style={[styles.brandTagline, { color: theme.textSecondary }]}>
            Berbagi pangan, kurangi terbuang
          </Text>
        </View>
      </View>

      <Link href="/map" asChild>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Buka peta dan aktifkan lokasi penerima"
          style={styles.locationRow}>
          <Text style={styles.locationIcon}>⌖</Text>
          <View style={styles.locationCopy}>
            <Text style={[styles.locationLabel, { color: theme.textSecondary }]}>
              LOKASI PENERIMA
            </Text>
            <Text style={[styles.locationName, { color: theme.text }]}>
              {recipientCoordinates ? 'Lokasi GPS terakhir' : 'Jakarta Selatan '}
              {!recipientCoordinates && <Text style={styles.demoLabel}>· Demo</Text>}
            </Text>
          </View>
          <Text style={styles.locationChevron}>Buka peta ›</Text>
        </Pressable>
      </Link>

      <View style={[styles.heroCard, layout.isLandscape && styles.heroCardLandscape]}>
        <View style={styles.heroBadge}>
          <Text style={styles.heroBadgeText}>♻  MAKANAN LAYAK, MANFAAT BERTAMBAH</Text>
        </View>
        <Text style={styles.heroTitle}>Selamatkan makanan.{"\n"}Bagikan kebaikan.</Text>
        <Text
          style={[
            styles.heroDescription,
            layout.isLandscape && styles.heroDescriptionLandscape,
          ]}>
          Temukan surplus makanan dari mitra sekitar dan bantu makanan baik sampai ke penerima.
        </Text>
        <View style={styles.heroFooter}>
          <View style={styles.heroDot} />
          <Text style={styles.heroFooterText}>Pilihan makanan hari ini</Text>
        </View>
        <Text style={styles.heroDecoration}>♧</Text>
      </View>

      <View
        style={[
          styles.searchContainer,
          { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
        ]}>
        <Text style={styles.searchIcon}>⌕</Text>
        <TextInput
          accessibilityLabel="Cari makanan surplus"
          onChangeText={handleSearchChange}
          placeholder="Cari makanan, bahan, atau mitra"
          placeholderTextColor={theme.textSecondary}
          returnKeyType="search"
          style={[styles.searchInput, { color: theme.text }]}
          value={searchQuery}
        />
        {searchQuery.length > 0 && (
          <Pressable
            accessibilityLabel="Hapus pencarian"
            accessibilityRole="button"
            onPress={() => handleSearchChange('')}
            hitSlop={8}>
            <Text style={[styles.clearSearch, { color: theme.textSecondary }]}>×</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        contentContainerStyle={styles.categoryList}
        showsHorizontalScrollIndicator={false}>
        {CATEGORY_FILTERS.map((category) => (
          <CategoryChip
            key={category}
            label={category}
            onSelect={handleSelectCategory}
            selected={selectedCategory === category}
          />
        ))}
      </ScrollView>

      <OfflineStatusBanner
        source={bannerSource}
        cachedAt={offlineState.cachedAt}
        isStale={offlineState.isStale}
        syncError={syncError}
        onRetry={handleRefresh}
      />

      <View style={styles.sectionHeading}>
        <View style={styles.sectionTitleCopy}>
          <Text style={[styles.sectionEyebrow, { color: '#176B4A' }]}>TEMUKAN DI SEKITAR</Text>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Makanan surplus</Text>
        </View>
        <View style={[styles.resultCount, { backgroundColor: theme.backgroundElement }]}>
          <Text style={[styles.resultCountText, { color: theme.text }]}>
            {showSkeleton ? 'Memuat...' : `${filteredItems.length} paket`}
          </Text>
        </View>
      </View>
    </View>
  );

  const listFooter = (
    <Text style={[styles.distanceNote, { color: theme.textSecondary }]}>
      {recipientCoordinates
        ? 'Jarak dihitung dari posisi GPS terakhir dan daftar diurutkan dari yang terdekat.'
        : 'Jarak masih berupa contoh. Buka peta untuk meminta izin dan mengaktifkan lokasi penerima.'}
    </Text>
  );

  const listEmpty = showSkeleton ? (
    <View
      style={
        layout.isMultiColumn ? styles.skeletonGrid : styles.skeletonList
      }>
      {SKELETON_ITEMS.map((skeletonId) => (
        <View
          key={skeletonId}
          style={layout.isMultiColumn ? styles.skeletonGridItem : undefined}>
          <FoodCardSkeleton />
        </View>
      ))}
    </View>
  ) : (
    <View style={styles.emptyState}>
      <Text style={styles.emptyIcon}>🥬</Text>
      <Text style={[styles.emptyTitle, { color: theme.text }]}>Belum ada yang cocok</Text>
      <Text style={[styles.emptyDescription, { color: theme.textSecondary }]}>
        Coba kata kunci atau kategori lain.
      </Text>
    </View>
  );

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <StatusBar style={theme.background === '#000000' ? 'light' : 'dark'} />

      {/* Modal rationale JIT Permission Lokasi */}
      <JITPermissionModal
        visible={locationPermission.showRationale}
        title={locationPermission.info?.rationaleTitle ?? 'Izin Lokasi'}
        message={locationPermission.info?.rationaleMessage ?? ''}
        domain="location"
        onConfirm={locationPermission.confirmRationaleAndRequest}
        onDismiss={locationPermission.dismissRationale}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoider}>
        <FlatList
          key={layout.isMultiColumn ? 'food-grid-2' : 'food-list-1'}
          columnWrapperStyle={layout.isMultiColumn ? styles.columnWrapper : undefined}
          contentContainerStyle={[
            styles.listContent,
            {
              maxWidth: layout.maxContentWidth,
              paddingHorizontal: layout.horizontalPadding,
            },
          ]}
          data={showSkeleton ? [] : filteredItems}
          initialNumToRender={layout.isMultiColumn ? 6 : 4}
          ItemSeparatorComponent={ItemSeparator}
          keyExtractor={keyExtractor}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={listEmpty}
          ListFooterComponent={!showSkeleton && filteredItems.length > 0 ? listFooter : undefined}
          ListHeaderComponent={listHeader}
          maxToRenderPerBatch={layout.isMultiColumn ? 6 : 4}
          numColumns={layout.numColumns}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor="#176B4A"
              colors={['#176B4A']}
            />
          }
          removeClippedSubviews={Platform.OS === 'android'}
          renderItem={renderFoodItem}
          showsVerticalScrollIndicator={false}
          windowSize={5}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardAvoider: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'web' ? 96 : 28,
  },
  columnWrapper: {
    marginHorizontal: -6,
  },
  gridCardItem: {
    flex: 1,
    maxWidth: '50%',
    paddingHorizontal: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 10,
    marginBottom: 16,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: '#176B4A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  brandMarkText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  brandCopy: {
    flex: 1,
  },
  brandName: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  brandTagline: {
    fontSize: 11,
    marginTop: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 17,
    paddingVertical: 5,
  },
  locationIcon: {
    color: '#176B4A',
    fontSize: 25,
    width: 34,
    textAlign: 'center',
  },
  locationCopy: {
    flex: 1,
  },
  locationLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  locationName: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  demoLabel: {
    color: '#718078',
    fontWeight: '500',
  },
  locationChevron: {
    color: '#176B4A',
    fontSize: 20,
    paddingHorizontal: 7,
  },
  heroCard: {
    overflow: 'hidden',
    backgroundColor: '#155B40',
    borderRadius: 24,
    paddingHorizontal: 21,
    paddingVertical: 20,
    marginBottom: 17,
  },
  heroCardLandscape: {
    paddingVertical: 16,
    marginBottom: 12,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.13)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 14,
  },
  heroBadgeText: {
    color: '#D9F3E2',
    fontSize: 9,
    letterSpacing: 0.7,
    fontWeight: '700',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  heroDescription: {
    maxWidth: 320,
    color: '#D7E9DE',
    fontSize: 13,
    lineHeight: 19,
    marginTop: 9,
  },
  heroDescriptionLandscape: {
    maxWidth: 540,
  },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 17,
  },
  heroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#A6E5B8',
    marginRight: 7,
  },
  heroFooterText: {
    color: '#E8F4EB',
    fontSize: 11,
    fontWeight: '600',
  },
  heroDecoration: {
    position: 'absolute',
    right: 12,
    bottom: -34,
    color: 'rgba(255,255,255,0.08)',
    fontSize: 145,
    fontWeight: '300',
  },
  searchContainer: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
  },
  searchIcon: {
    color: '#176B4A',
    fontSize: 25,
    marginRight: 9,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 11,
    fontSize: 13,
  },
  clearSearch: {
    fontSize: 23,
    paddingHorizontal: 4,
  },
  categoryList: {
    gap: 8,
    paddingTop: 13,
    paddingBottom: 21,
  },
  categoryChip: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginBottom: 13,
  },
  sectionTitleCopy: {
    flex: 1,
  },
  sectionEyebrow: {
    fontSize: 9,
    letterSpacing: 1,
    fontWeight: '800',
    marginBottom: 3,
  },
  sectionTitle: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  resultCount: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginLeft: 10,
  },
  resultCountText: {
    fontSize: 11,
    fontWeight: '700',
  },
  itemSeparator: {
    height: 12,
  },
  skeletonList: {
    gap: 12,
  },
  skeletonGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  skeletonGridItem: {
    width: '50%',
    paddingHorizontal: 6,
    marginBottom: 12,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 22,
  },
  emptyIcon: {
    fontSize: 35,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyDescription: {
    textAlign: 'center',
    fontSize: 13,
    marginTop: 5,
  },
  distanceNote: {
    fontSize: 10,
    lineHeight: 15,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
  },
});
