import { Platform, NativeModules } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as NavigationBar from 'expo-navigation-bar';

/**
 * Kiosk Service
 * Mengatur lapisan keamanan Kiosk Mode pada Android:
 * - Mencegah screenshot & screen recording (FLAG_SECURE)
 * - Menjaga layar tetap aktif (Keep Awake)
 * - Menyembunyikan dan mengunci system navigation bar
 * - Menghubungkan ke Native Android LockTask jika tersedia
 */
class KioskService {
  constructor() {
    this.isKioskActive = false;
  }

  async enableKioskMode() {
    try {
      this.isKioskActive = true;

      // 1. Mencegah tangkapan layar (FLAG_SECURE di Android)
      await ScreenCapture.preventScreenCaptureAsync();

      // 2. Menjaga layar tetap menyala selama ujian
      await activateKeepAwakeAsync('cbt_exam_tag');

      // 3. Immersive Mode di Android: Sembunyikan system navigation bar
      if (Platform.OS === 'android') {
        try {
          await NavigationBar.setVisibilityAsync('hidden');
          await NavigationBar.setBehaviorAsync('overlay-swipe');
        } catch (navErr) {
          console.log('NavigationBar configuration not available in this environment:', navErr);
        }

        // 4. Native lockTask jika native module CBTKiosk terpasang
        if (NativeModules.CBTKiosk && typeof NativeModules.CBTKiosk.startLockTask === 'function') {
          NativeModules.CBTKiosk.startLockTask();
        }
      }

      return true;
    } catch (err) {
      console.warn('Error enabling Kiosk Mode:', err);
      return false;
    }
  }

  async disableKioskMode() {
    try {
      this.isKioskActive = false;

      // 1. Izinkan kembali tangkapan layar
      await ScreenCapture.allowScreenCaptureAsync();

      // 2. Matikan keep awake
      deactivateKeepAwake('cbt_exam_tag');

      // 3. Kembalikan navigation bar
      if (Platform.OS === 'android') {
        try {
          await NavigationBar.setVisibilityAsync('visible');
        } catch (navErr) {
          console.log('NavigationBar reset error:', navErr);
        }

        // 4. Hentikan native lockTask jika native module terpasang
        if (NativeModules.CBTKiosk && typeof NativeModules.CBTKiosk.stopLockTask === 'function') {
          NativeModules.CBTKiosk.stopLockTask();
        }
      }

      return true;
    } catch (err) {
      console.warn('Error disabling Kiosk Mode:', err);
      return false;
    }
  }
}

export const kiosk = new KioskService();
