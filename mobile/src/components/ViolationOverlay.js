import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { VIOLATION_LABELS } from '../utils/constants';

export default function ViolationOverlay({ visible, type, count, max }) {
  if (!visible) return null;

  const label = VIOLATION_LABELS[type] || 'Aktivitas Tidak Diizinkan';

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.icon}>⚠️</Text>
        <View style={styles.textContainer}>
          <Text style={styles.title}>Pelanggaran Terdeteksi!</Text>
          <Text style={styles.desc}>{label}</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {count} / {max}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    zIndex: 9999,
    elevation: 10,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#dc2626',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  icon: {
    fontSize: 24,
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  desc: {
    color: '#fee2e2',
    fontSize: 12,
    marginTop: 2,
  },
  badge: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  badgeText: {
    color: '#ffffff',
    fontWeight: '800',
    fontSize: 13,
  },
});
