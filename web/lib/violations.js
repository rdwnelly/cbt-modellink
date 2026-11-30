export const VALID_VIOLATION_TYPES = [
  'tab_switch', 'app_switch', 'exit_fullscreen',
  'split_screen', 'copy_paste', 'text_search',
  'screen_capture', 'window_resize', 'other',
];
export const VALID_DEVICES = ['web', 'android', 'ios'];

export function cleanDescription(description) {
  return description ? String(description).slice(0, 500) : null;
}

/**
 * Catat satu pelanggaran lalu kunci sesi siswa bila mencapai batas kebijakan ujian.
 * violation_count dinaikkan oleh trigger database saat insert.
 *
 * Mengembalikan { violation, locked, maxViolations, violationCount } atau { error }.
 */
export async function recordViolation(supabase, { studentSessionId, examSessionId, type, description, deviceType }) {
  const { data: violation, error } = await supabase
    .from('violations')
    .insert({
      student_session_id: studentSessionId,
      exam_session_id: examSessionId,
      type,
      description: cleanDescription(description),
      device_type: VALID_DEVICES.includes(deviceType) ? deviceType : 'web',
      timestamp: new Date().toISOString(),
      synced: true,
    })
    .select()
    .single();

  if (error) return { error };

  const { data: studentSession } = await supabase
    .from('student_sessions')
    .update({ last_seen_at: new Date().toISOString() })
    .eq('id', studentSessionId)
    .select('violation_count, status')
    .single();

  const { data: examSession } = await supabase
    .from('exam_sessions')
    .select('security_policy')
    .eq('id', examSessionId)
    .single();

  const maxViolations = examSession?.security_policy?.max_violations || 5;
  const autoLock = examSession?.security_policy?.auto_lock_on_limit ?? true;

  // Jumlah resmi dari database (dinaikkan trigger) — dipakai klien agar hitungan selalu sinkron
  const violationCount = studentSession?.violation_count ?? null;

  if (studentSession?.status === 'locked') {
    return { violation, locked: true, maxViolations, violationCount };
  }

  if (autoLock && (studentSession?.violation_count || 0) >= maxViolations) {
    await supabase
      .from('student_sessions')
      .update({ status: 'locked' })
      .eq('id', studentSessionId);
    return { violation, locked: true, maxViolations, violationCount };
  }

  return { violation, locked: false, maxViolations, violationCount };
}
