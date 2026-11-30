import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NYAMBAGI_POIS } from '@/constants/nyambagi-poi';
import { calculateSpatialDistance } from '@/utils/spatial/haversine';

const DEMO_COORDINATES = {
  latitude: -6.195,
  longitude: 106.827,
};

export default function MapWebScreen() {
  const nearbyPoints = NYAMBAGI_POIS.map((poi) => ({
    poi,
    distance: calculateSpatialDistance(DEMO_COORDINATES, poi.coordinates),
  })).sort((first, second) => first.distance.meters - second.distance.meters);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.eyebrow}>NYAMBAGI · PETA</Text>
        <Text style={styles.title}>Titik distribusi terdekat</Text>
        <Text style={styles.description}>
          Peta interaktif dan pelacakan GPS tersedia di aplikasi Android atau iOS. Daftar ini
          memakai koordinat demo Jakarta.
        </Text>

        {nearbyPoints.map(({ poi, distance }) => (
          <View key={poi.id} style={styles.card}>
            <View style={styles.cardHeading}>
              <Text style={styles.name}>{poi.name}</Text>
              <Text style={styles.distance}>{distance.formatted}</Text>
            </View>
            <Text style={styles.address}>{poi.address}</Text>
            <Text style={styles.detail}>{poi.description}</Text>
          </View>
        ))}

        <Link href="/" asChild>
          <Pressable accessibilityRole="link" style={styles.backButton}>
            <Text style={styles.backText}>Kembali ke inventaris</Text>
          </Pressable>
        </Link>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    padding: 24,
    gap: 16,
  },
  eyebrow: {
    color: '#0F766E',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: '#0F172A',
    fontSize: 28,
    fontWeight: '700',
  },
  description: {
    color: '#475569',
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    padding: 16,
    gap: 8,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
  },
  cardHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  name: {
    flex: 1,
    color: '#0F172A',
    fontSize: 16,
    fontWeight: '700',
  },
  distance: {
    color: '#0F766E',
    fontSize: 14,
    fontWeight: '700',
  },
  address: {
    color: '#475569',
    fontSize: 13,
  },
  detail: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 19,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 12,
  },
  backText: {
    color: '#0F766E',
    fontSize: 15,
    fontWeight: '700',
  },
});
