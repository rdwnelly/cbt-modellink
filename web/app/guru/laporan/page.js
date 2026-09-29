'use client';

import { useState, useEffect } from 'react';
import { EXAM_STATUS_LABELS, VIOLATION_LABELS, STUDENT_STATUS_LABELS } from '@/lib/constants';
import { formatDateTime, formatTime } from '@/lib/utils';
import { BarChart2 } from 'lucide-react';
import DeviceIcon from '@/components/DeviceIcon';
import styles from '../sesi/page.module.css';

export default function LaporanPage() {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [sessionDetail, setSessionDetail] = useState(null);
  const [violations, setViolations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      const res = await fetch('/api/sesi');
      const data = await res.json();
      if (data.sessions) {
        setSessions(data.sessions);
      }
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSessionDetail = async (sessionId) => {
    try {
      const res = await fetch(`/api/sesi/${sessionId}`);
      const data = await res.json();
      if (data.session) {
        setSessionDetail(data.session);
      }
    } catch (err) {
      console.error('Error:', err);
    }
  };

  const handleSelectSession = (session) => {
    setSelectedSession(session);
    fetchSessionDetail(session.id);
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="spinner spinner--xl"></div>
      </div>
    );
  }

  return (
    <div className={styles.sesiPage}>
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Laporan Ujian</h1>
          <p className={styles.pageSubtitle}>Lihat riwayat dan ringkasan pelanggaran per sesi ujian</p>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 'var(--space-6)', alignItems: 'start' }}>
        {/* Session List */}
        <div className="card">
          <div className="card__header">
            <h3 style={{ fontSize: 'var(--text-sm)', fontWeight: 700 }}>Pilih Sesi</h3>
          </div>
          <div style={{ maxHeight: 'calc(100vh - 280px)', overflowY: 'auto' }}>
            {sessions.map(session => (
              <div
                key={session.id}
                onClick={() => handleSelectSession(session)}
                style={{
                  padding: 'var(--space-3) var(--space-4)',
                  borderBottom: '1px solid var(--border-color)',
                  cursor: 'pointer',
                  background: selectedSession?.id === session.id ? 'var(--primary-50)' : 'transparent',
                  borderLeft: selectedSession?.id === session.id ? '3px solid var(--primary-500)' : '3px solid transparent',
                  transition: 'all 150ms',
                }}
              >
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600, marginBottom: '2px' }}>
                  {session.title}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <span className={`badge badge--${session.status}`} style={{ fontSize: '0.65rem' }}>
                    {EXAM_STATUS_LABELS[session.status]}
                  </span>
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                    {formatDateTime(session.created_at)}
                  </span>
                </div>
              </div>
            ))}
            {sessions.length === 0 && (
              <div style={{ padding: 'var(--space-8)', textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>
                Belum ada sesi ujian.
              </div>
            )}
          </div>
        </div>

        {/* Session Report */}
        <div>
          {sessionDetail ? (
            <div className="card">
              <div className="card__header">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: 'var(--text-lg)', fontWeight: 700 }}>{sessionDetail.title}</h3>
                  <span className={`badge badge--${sessionDetail.status}`}>
                    <span className="badge__dot"></span>
                    {EXAM_STATUS_LABELS[sessionDetail.status]}
                  </span>
                </div>
              </div>
              <div className="card__body">
                {/* Summary Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
                  <div style={{ textAlign: 'center', padding: 'var(--space-4)', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800 }}>
                      {sessionDetail.student_sessions?.length || 0}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase' }}>Peserta</div>
                  </div>
                  <div style={{ textAlign: 'center', padding: 'var(--space-4)', background: 'var(--success-50)', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--success-600)' }}>
                      {sessionDetail.student_sessions?.filter(s => s.status === 'completed').length || 0}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase' }}>Selesai</div>
                  </div>
                  <div style={{ textAlign: 'center', padding: 'var(--space-4)', background: 'var(--danger-50)', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--danger-600)' }}>
                      {sessionDetail.student_sessions?.filter(s => s.violation_count > 0).length || 0}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase' }}>Melanggar</div>
                  </div>
                  <div style={{ textAlign: 'center', padding: 'var(--space-4)', background: 'var(--warning-50)', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--warning-600)' }}>
                      {sessionDetail.student_sessions?.reduce((sum, s) => sum + (s.violation_count || 0), 0) || 0}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)', fontWeight: 600, textTransform: 'uppercase' }}>Total Pelanggaran</div>
                  </div>
                </div>

                {/* Student Table */}
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th>Kelas</th>
                        <th>Status</th>
                        <th>Perangkat</th>
                        <th>Pelanggaran</th>
                        <th>Bergabung</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessionDetail.student_sessions?.map(student => (
                        <tr key={student.id}>
                          <td style={{ fontWeight: 600 }}>{student.student_name}</td>
                          <td>{student.student_class}</td>
                          <td>
                            <span className={`badge badge--${student.status}`}>
                              {STUDENT_STATUS_LABELS[student.status]}
                            </span>
                          </td>
                          <td>
                            <span className="inline-flex items-center gap-1.5">
                              <DeviceIcon type={student.device_type} className="w-4 h-4 text-slate-500" />
                              <span>
                                {student.device_type === 'android' ? 'Android' :
                                 student.device_type === 'ios' ? 'iOS' : 'Web Browser'}
                              </span>
                            </span>
                          </td>
                          <td>
                            <span style={{
                              fontWeight: 700,
                              color: student.violation_count > 0 ? 'var(--danger-600)' : 'var(--success-600)',
                            }}>
                              {student.violation_count || 0}
                            </span>
                          </td>
                          <td style={{ fontSize: 'var(--text-xs)', color: 'var(--text-tertiary)' }}>
                            {formatDateTime(student.joined_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="empty-state">
                <div className="empty-state__icon">
                  <BarChart2 className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                </div>
                <div className="empty-state__title">Pilih Sesi Ujian</div>
                <div className="empty-state__description">
                  Pilih sesi ujian di panel kiri untuk melihat laporan lengkap.
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
