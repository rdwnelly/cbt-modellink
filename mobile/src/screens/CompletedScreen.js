import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, BackHandler } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { kiosk } from '../services/kiosk';

export default function CompletedScreen({ onExit }) {
  useEffect(() => {
    // Matikan Kiosk Mode saat ujian selesai
    kiosk.disableKioskMode();
  }, []);

  const handleExitApp = () => {
    if (onExit) {
      onExit();
    } else {
      BackHandler.exitApp();
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Text style={styles.icon}>✅</Text>
        </View>

        <Text style={styles.title}>Ujian Berhasil Diselesaikan!</Text>
        <Text style={styles.subtitle}>
          Terima kasih telah mengikuti ujian dengan jujur dan tertib. Jawaban Anda
          telah tersimpan dengan aman pada server.
        </Text>

        <View style={styles.infoBox}>
          <Text style={styles.infoTitle}>Informasi Keamanan</Text>
          <Text style={styles.infoText}>
            • Mode Kiosk telah dinonaktifkan.{'\n'}
            • Seluruh aktivitas selama ujian telah direkam untuk pengawas.{'\n'}
            • Anda dapat keluar dari aplikasi sekarang.
          </Text>
        </View>

        <TouchableOpacity style={styles.exitBtn} onPress={handleExitApp}>
          <Text style={styles.exitBtnText}>Keluar dari Aplikasi</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0fdf4',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  iconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#dcfce7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  icon: {
    fontSize: 48,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#065f46',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#047857',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  infoBox: {
    width: '100%',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    padding: 16,
    marginBottom: 24,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  infoText: {
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
  },
  exitBtn: {
    width: '100%',
    height: 52,
    backgroundColor: '#10b981',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  exitBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
