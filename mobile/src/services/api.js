import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_API_URL, STORAGE_KEYS, CLIENT_HEADER } from '../utils/constants';

class ApiService {
  constructor() {
    this.baseUrl = DEFAULT_API_URL;
    this.init();
  }

  async init() {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.API_URL);
      if (stored) {
        this.baseUrl = stored;
      }
    } catch (e) {
      console.warn('Failed to load stored API URL', e);
    }
  }

  // ID acak perangkat untuk mengikat sesi ujian ke satu perangkat (bukan rahasia)
  async getDeviceId() {
    if (this.deviceId) return this.deviceId;
    try {
      let id = await AsyncStorage.getItem(STORAGE_KEYS.DEVICE_ID);
      if (!id) {
        id = `and-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
        await AsyncStorage.setItem(STORAGE_KEYS.DEVICE_ID, id);
      }
      this.deviceId = id;
      return id;
    } catch (e) {
      return '';
    }
  }

  // Status sesi siswa terkini (terkunci/dibuka guru, selesai, atau dipindah ke perangkat lain)
  async getSessionStatus(studentSessionId) {
    const base = await this.getBaseUrl();
    const deviceId = await this.getDeviceId();
    const res = await fetch(
      `${base}/api/ujian/${encodeURIComponent(studentSessionId)}?deviceId=${encodeURIComponent(deviceId)}`
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal memuat status sesi');
    }
    return data;
  }

  async getBaseUrl() {
    const stored = await AsyncStorage.getItem(STORAGE_KEYS.API_URL);
    return stored || this.baseUrl;
  }

  async setBaseUrl(url) {
    let clean = url.trim().replace(/\/+$/, '');
    this.baseUrl = clean;
    await AsyncStorage.setItem(STORAGE_KEYS.API_URL, clean);
  }

  // 1. Cek kode ujian
  async checkExamCode(examCode) {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/api/auth/check-exam?code=${encodeURIComponent(examCode.trim())}`);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Ujian tidak ditemukan');
    }
    return data;
  }

  // 1b. Ambil daftar kelas terdaftar
  async getClasses(examCode) {
    try {
      const base = await this.getBaseUrl();
      const url = examCode
        ? `${base}/api/kelas?examCode=${encodeURIComponent(examCode.trim())}`
        : `${base}/api/kelas`;
      const res = await fetch(url);
      const data = await res.json();
      return data.classes || [];
    } catch (e) {
      return [];
    }
  }

  // 2. Masuk ujian siswa
  async joinExam({ examCode, name, studentClass, nis }) {
    const base = await this.getBaseUrl();
    const deviceId = await this.getDeviceId();
    const res = await fetch(`${base}/api/auth/masuk-ujian`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Penanda aplikasi resmi (kebijakan wajib Android) & versi aplikasi (cek versi minimum)
        'X-CBT-Client': CLIENT_HEADER,
      },
      body: JSON.stringify({
        examCode: examCode.trim().toUpperCase(),
        name: name.trim(),
        studentName: name.trim(),
        studentClass: studentClass.trim(),
        nis: nis ? nis.trim() : null,
        studentNis: nis ? nis.trim() : null,
        deviceType: 'android',
        deviceId,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal masuk ke sesi ujian');
    }
    return data;
  }

  // 3. Laporkan pelanggaran ke server
  async reportViolation({ studentSessionId, examSessionId, type, description }) {
    const base = await this.getBaseUrl();
    const deviceId = await this.getDeviceId();
    const res = await fetch(`${base}/api/pelanggaran`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        studentSessionId,
        examSessionId,
        type,
        description,
        deviceType: 'android',
        deviceId,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Gagal mencatat pelanggaran');
    }
    return data;
  }

  // 4. Validasi token pengawas
  async validateToken({ code, studentSessionId, examSessionId }) {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/api/token/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        code: code.trim().toUpperCase(),
        studentSessionId,
        examSessionId,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Token tidak valid');
    }
    return data;
  }
}

export const api = new ApiService();
