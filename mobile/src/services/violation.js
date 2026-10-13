import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ScreenCapture from 'expo-screen-capture';
import { api } from './api';
import { STORAGE_KEYS, VIOLATION_TYPES } from '../utils/constants';

class ViolationService {
  constructor() {
    this.studentSessionId = null;
    this.examSessionId = null;
    this.onViolationCallback = null;
    this.appStateSubscription = null;
    this.screenshotSubscription = null;
    this.currentAppState = AppState.currentState;
    this.isListening = false;
    this.lastViolationAt = 0;
  }

  startMonitoring({ studentSessionId, examSessionId, onViolation, onLocked }) {
    this.studentSessionId = studentSessionId;
    this.examSessionId = examSessionId;
    this.onViolationCallback = onViolation;
    this.onLockedCallback = onLocked;
    this.isListening = true;

    // 1. Monitor AppState (Pindah aplikasi / Split screen / Background)
    this.appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (
        this.currentAppState === 'active' &&
        (nextAppState === 'background' || nextAppState === 'inactive')
      ) {
        this.triggerViolation(
          VIOLATION_TYPES.APP_SWITCH,
          'Siswa meninggalkan atau beralih dari aplikasi ujian'
        );
      }
      this.currentAppState = nextAppState;
    });

    // 2. Monitor Percobaan Screenshot (Hardware shortcut)
    try {
      this.screenshotSubscription = ScreenCapture.addScreenshotListener(() => {
        this.triggerViolation(
          VIOLATION_TYPES.SCREEN_CAPTURE,
          'Percobaan mengambil tangkapan layar terdeteksi'
        );
      });
    } catch (e) {
      console.log('Screenshot listener not supported in this environment');
    }

    // 3. Sync antrean offline jika ada
    this.syncOfflineQueue();
  }

  stopMonitoring() {
    this.isListening = false;
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }
    if (this.screenshotSubscription) {
      this.screenshotSubscription.remove();
      this.screenshotSubscription = null;
    }
  }

  async triggerViolation(type, description) {
    if (!this.isListening || !this.studentSessionId) return;

    // Cooldown 1.5 detik: satu gesture (misal long-press) bisa memicu beberapa event beruntun
    const now = Date.now();
    if (now - this.lastViolationAt < 1500) return;
    this.lastViolationAt = now;

    // Panggil callback lokal untuk update UI / audio / overlay
    if (this.onViolationCallback) {
      this.onViolationCallback(type, description);
    }

    // Kirim ke backend
    try {
      const result = await api.reportViolation({
        studentSessionId: this.studentSessionId,
        examSessionId: this.examSessionId,
        type,
        description,
      });
      // Server adalah sumber kebenaran untuk penguncian otomatis
      if (result?.locked && this.onLockedCallback) {
        this.onLockedCallback();
      }
    } catch (err) {
      console.warn('Network error reporting violation, storing offline:', err);
      await this.saveToOfflineQueue({
        studentSessionId: this.studentSessionId,
        examSessionId: this.examSessionId,
        type,
        description,
        timestamp: new Date().toISOString(),
      });
    }
  }

  async saveToOfflineQueue(violation) {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_VIOLATIONS);
      const queue = raw ? JSON.parse(raw) : [];
      queue.push(violation);
      await AsyncStorage.setItem(STORAGE_KEYS.OFFLINE_VIOLATIONS, JSON.stringify(queue));
    } catch (e) {
      console.error('Failed to save violation offline:', e);
    }
  }

  async syncOfflineQueue() {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_VIOLATIONS);
      if (!raw) return;

      const queue = JSON.parse(raw);
      if (queue.length === 0) return;

      const remaining = [];
      for (const item of queue) {
        try {
          await api.reportViolation(item);
        } catch (e) {
          remaining.push(item);
        }
      }

      await AsyncStorage.setItem(STORAGE_KEYS.OFFLINE_VIOLATIONS, JSON.stringify(remaining));
    } catch (e) {
      console.warn('Error syncing offline queue:', e);
    }
  }
}

export const violationService = new ViolationService();
