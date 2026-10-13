import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { api } from '../services/api';
import { THEME, DEFAULT_API_URL, generateNomorUjian } from '../utils/constants';

export default function LoginScreen({ onExamJoined }) {
  const [examCode, setExamCode] = useState('');
  const [name, setName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [nis, setNis] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Server URL settings
  const [serverUrl, setServerUrl] = useState(DEFAULT_API_URL);
  const [showServerModal, setShowServerModal] = useState(false);
  const [customUrl, setCustomUrl] = useState('');

  // Daftar kelas resmi
  const [classesList, setClassesList] = useState([]);
  const [showClassModal, setShowClassModal] = useState(false);
  const [isManualClass, setIsManualClass] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const url = await api.getBaseUrl();
    setServerUrl(url);
    setCustomUrl(url);
  };

  // Daftar kelas hanya tersedia untuk ujian aktif, jadi dimuat setelah kode ujian diketik (debounce 500 ms)
  useEffect(() => {
    const code = examCode.trim();
    if (code.length < 4) {
      setClassesList([]);
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      const cls = await api.getClasses(code);
      if (!cancelled) {
        setClassesList(Array.isArray(cls) ? cls : []);
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [examCode, serverUrl]);

  const handleSaveServerUrl = async () => {
    if (!customUrl.trim()) return;
    await api.setBaseUrl(customUrl);
    setServerUrl(customUrl);
    setShowServerModal(false);
    Alert.alert('Sukses', 'Alamat server berhasil diperbarui!');
  };

  const handleJoinExam = async () => {
    if (!examCode.trim()) {
      setError('Masukkan kode ujian.');
      return;
    }
    if (!name.trim()) {
      setError('Masukkan nama lengkap Anda.');
      return;
    }
    if (!studentClass.trim()) {
      setError('Masukkan kelas Anda.');
      return;
    }

    setLoading(true);
    setError('');

    const finalNis = nis.trim() || generateNomorUjian({ studentName: name.trim(), className: studentClass.trim() });

    try {
      const data = await api.joinExam({
        examCode,
        name,
        studentClass,
        nis: finalNis,
      });

      if (onExamJoined) {
        onExamJoined({
          ...data,
          // API mengembalikan `sessionId`; seluruh layar ujian & layanan pelanggaran memakai `studentSessionId`
          studentSessionId: data.studentSessionId || data.sessionId,
          // Identitas resmi dari server (nama sesuai Manajemen Kelas bila cocok)
          studentName: data.studentName || name.trim(),
          studentClass: data.studentClass || studentClass.trim(),
          studentNis: data.studentNis || finalNis,
        });
      }
    } catch (err) {
      setError(err.message || 'Gagal terhubung ke server ujian.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <StatusBar style="light" />

      {/* Top Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoIcon}>🛡️</Text>
          </View>
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={() => setShowServerModal(true)}
          >
            <Text style={styles.settingsIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.title}>CBT E School</Text>
        <Text style={styles.subtitle}>
          Ujian Terlindungi Kiosk Mode & Anti-Kecurangan
        </Text>
      </View>

      {/* Form Card */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Masuk Sesi Ujian</Text>
          <Text style={styles.cardDesc}>
            Lengkapi data diri Anda sesuai instruksi guru pengawas.
          </Text>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          ) : null}

          {/* Kode Ujian */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>KODE UJIAN *</Text>
            <TextInput
              style={[styles.input, styles.codeInput]}
              placeholder="CONTOH: MAT01A"
              placeholderTextColor="#94a3b8"
              value={examCode}
              onChangeText={(t) => setExamCode(t.toUpperCase())}
              autoCapitalize="characters"
              maxLength={10}
            />
          </View>

          {/* Nama Siswa */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>NAMA LENGKAP *</Text>
            <TextInput
              style={styles.input}
              placeholder="Nama lengkap Anda"
              placeholderTextColor="#94a3b8"
              value={name}
              onChangeText={setName}
            />
          </View>

          {/* Kelas */}
          <View style={styles.inputGroup}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={styles.label}>KELAS / ROMBEL *</Text>
              {classesList.length > 0 && (
                <TouchableOpacity onPress={() => setIsManualClass(!isManualClass)}>
                  <Text style={{ fontSize: 11, color: '#38bdf8', fontWeight: 'bold' }}>
                    {isManualClass ? '← Pilih dari Daftar' : 'Ketik Manual?'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {!isManualClass && classesList.length > 0 ? (
              <TouchableOpacity
                style={[styles.input, { justifyContent: 'center' }]}
                onPress={() => setShowClassModal(true)}
              >
                <Text style={{ color: studentClass ? '#ffffff' : '#94a3b8', fontSize: 14, fontWeight: studentClass ? '600' : '400' }}>
                  {studentClass || '-- Pilih Kelas / Rombel Terdaftar --'}
                </Text>
              </TouchableOpacity>
            ) : (
              <TextInput
                style={styles.input}
                placeholder="Contoh: XII IPA 1"
                placeholderTextColor="#94a3b8"
                value={studentClass}
                onChangeText={setStudentClass}
              />
            )}
          </View>

          {/* Nomor Ujian / NIS */}
          <View style={styles.inputGroup}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={styles.label}>NOMOR PESERTA UJIAN</Text>
              <TouchableOpacity
                onPress={() => {
                  const gen = generateNomorUjian({ studentName: name.trim(), className: studentClass.trim() });
                  setNis(gen);
                }}
              >
                <Text style={{ fontSize: 11, color: '#38bdf8', fontWeight: 'bold' }}>
                  ⚡ Generate Otomatis
                </Text>
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.input, { fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', letterSpacing: 1 }]}
              placeholder="Contoh: 09-001-023-4"
              placeholderTextColor="#94a3b8"
              value={nis}
              onChangeText={setNis}
            />
          </View>

          {/* Warning box */}
          <View style={styles.noticeBox}>
            <Text style={styles.noticeIcon}>🔒</Text>
            <Text style={styles.noticeText}>
              Perangkat akan dikunci dalam <Text style={styles.noticeBold}>Kiosk Mode</Text>.
              Keluar aplikasi atau mengambil screenshot akan dicatat sebagai pelanggaran.
            </Text>
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleJoinExam}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.submitButtonText}>Mulai Ujian Sekarang 🚀</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.footerText}>
          CBT E School v1.0 • Terhubung ke: {serverUrl}
        </Text>
      </ScrollView>

      {/* Server URL Settings Modal */}
      <Modal
        visible={showServerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowServerModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Pengaturan Server API</Text>
            <Text style={styles.modalDesc}>
              Tentukan alamat backend Next.js CBT E School.
            </Text>

            <TextInput
              style={styles.modalInput}
              value={customUrl}
              onChangeText={setCustomUrl}
              placeholder="https://cbt-modellink.vercel.app"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalCancelBtn]}
                onPress={() => setShowServerModal(false)}
              >
                <Text style={styles.modalCancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalSaveBtn]}
                onPress={handleSaveServerUrl}
              >
                <Text style={styles.modalSaveText}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Class Selection Modal */}
      <Modal
        visible={showClassModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowClassModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '75%' }]}>
            <Text style={styles.modalTitle}>Pilih Kelas / Rombel</Text>
            <Text style={styles.modalDesc}>
              Pilih rombel resmi yang telah didaftarkan pihak sekolah.
            </Text>

            <ScrollView style={{ marginVertical: 12 }}>
              {classesList.map((cls) => (
                <TouchableOpacity
                  key={cls.id || cls.name}
                  style={{
                    paddingVertical: 12,
                    paddingHorizontal: 16,
                    borderRadius: 10,
                    backgroundColor: studentClass === cls.name ? 'rgba(14, 165, 233, 0.2)' : 'rgba(255, 255, 255, 0.05)',
                    marginBottom: 8,
                    borderWidth: 1,
                    borderColor: studentClass === cls.name ? '#0284c7' : 'rgba(255, 255, 255, 0.1)',
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                  onPress={() => {
                    setStudentClass(cls.name);
                    setShowClassModal(false);
                  }}
                >
                  <Text style={{ color: '#ffffff', fontSize: 15, fontWeight: '700' }}>
                    {cls.name}
                  </Text>
                  {cls.grade && (
                    <Text style={{ color: '#94a3b8', fontSize: 12 }}>
                      Kelas {cls.grade}
                    </Text>
                  )}
                </TouchableOpacity>
              ))}

              <TouchableOpacity
                style={{
                  paddingVertical: 12,
                  paddingHorizontal: 16,
                  borderRadius: 10,
                  backgroundColor: 'transparent',
                  marginBottom: 8,
                  borderWidth: 1,
                  borderColor: 'rgba(255, 255, 255, 0.15)',
                  borderStyle: 'dashed',
                  alignItems: 'center',
                }}
                onPress={() => {
                  setIsManualClass(true);
                  setShowClassModal(false);
                }}
              >
                <Text style={{ color: '#38bdf8', fontSize: 13, fontWeight: '600' }}>
                  ➕ Ketik Nama Kelas Manual...
                </Text>
              </TouchableOpacity>
            </ScrollView>

            <TouchableOpacity
              style={[styles.modalBtn, styles.modalCancelBtn, { width: '100%' }]}
              onPress={() => setShowClassModal(false)}
            >
              <Text style={styles.modalCancelText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0284c7',
  },
  header: {
    paddingTop: 56,
    paddingHorizontal: 24,
    paddingBottom: 28,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoIcon: {
    fontSize: 22,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsIcon: {
    fontSize: 18,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#e0f2fe',
    marginTop: 4,
    fontWeight: '500',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 6,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardDesc: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 20,
  },
  errorBox: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    fontWeight: '600',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  input: {
    height: 48,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  codeInput: {
    fontWeight: '800',
    letterSpacing: 2,
    color: '#0284c7',
  },
  noticeBox: {
    flexDirection: 'row',
    backgroundColor: '#f0f9ff',
    borderWidth: 1,
    borderColor: '#bae6fd',
    padding: 12,
    borderRadius: 12,
    marginVertical: 14,
    alignItems: 'center',
  },
  noticeIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  noticeText: {
    flex: 1,
    fontSize: 11,
    color: '#0369a1',
    lineHeight: 16,
  },
  noticeBold: {
    fontWeight: '700',
  },
  submitButton: {
    backgroundColor: '#0284c7',
    height: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#0284c7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  footerText: {
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 11,
    marginTop: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalDesc: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 4,
    marginBottom: 16,
  },
  modalInput: {
    height: 48,
    borderWidth: 1.5,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#0f172a',
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  modalCancelBtn: {
    backgroundColor: '#f1f5f9',
  },
  modalCancelText: {
    color: '#475569',
    fontWeight: '600',
  },
  modalSaveBtn: {
    backgroundColor: '#0284c7',
  },
  modalSaveText: {
    color: '#ffffff',
    fontWeight: '700',
  },
});
