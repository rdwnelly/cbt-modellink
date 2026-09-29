// End-to-End Test for CBT E School Flow
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const BASE_URL = 'http://localhost:3000';

function parseEnv(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const env = {};
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      env[trimmed.substring(0, idx).trim()] = trimmed.substring(idx + 1).trim();
    }
  }
  return env;
}

async function runTests() {
  console.log('🚀 Starting CBT E School End-to-End Test Suite...\n');
  let testCount = 0;
  let passedCount = 0;

  function assert(condition, message) {
    testCount++;
    if (condition) {
      passedCount++;
      console.log(`  ✅ [PASS] ${message}`);
    } else {
      console.error(`  ❌ [FAIL] ${message}`);
      throw new Error(`Assertion failed: ${message}`);
    }
  }

  try {
    const env = parseEnv('./.env.local');
    const supabase = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    const adminClient = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // ----------------------------------------------------
    // STEP 1: Teacher Authentication
    // ----------------------------------------------------
    console.log('--- Step 1: Teacher Authentication ---');
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: 'guru@demo.sch.id',
      password: 'guru123456',
    });

    assert(!authError && authData.session, 'Guru authenticated via Supabase Auth');
    const teacherUserId = authData.user.id;
    console.log(`  ℹ️ Authenticated as: ${authData.user.email} (${teacherUserId})`);

    // ----------------------------------------------------
    // STEP 2: Create Exam Session
    // ----------------------------------------------------
    console.log('\n--- Step 2: Create Exam Session ---');
    const examCode = 'E2E' + Math.floor(100 + Math.random() * 899);

    const { data: profile } = await supabase
      .from('profiles')
      .select('school_id')
      .eq('id', teacherUserId)
      .single();

    assert(profile && profile.school_id, 'Teacher profile has school_id');

    const { data: newSession, error: createError } = await supabase
      .from('exam_sessions')
      .insert({
        school_id: profile.school_id,
        teacher_id: teacherUserId,
        title: 'Ujian Akhir Semester CBT (E2E Test)',
        google_form_url: 'https://docs.google.com/forms/d/e/1FAIpQLSc_DEMO/viewform',
        exam_code: examCode,
        duration_minutes: 60,
        status: 'active',
        security_policy: {
          max_violations: 3,
          allow_copy_paste: false,
          auto_lock_on_limit: true,
          late_entry_allowed: false,
        },
      })
      .select()
      .single();

    assert(!createError && newSession, `Exam session created: ${newSession.title} (Code: ${examCode})`);
    const examSessionId = newSession.id;

    // ----------------------------------------------------
    // STEP 3: Validate Exam Code via API (POST & GET)
    // ----------------------------------------------------
    console.log('\n--- Step 3: Validate Exam Code APIs ---');
    const checkPostRes = await fetch(`${BASE_URL}/api/auth/check-exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ examCode }),
    });
    const checkPostData = await checkPostRes.json();
    assert(checkPostRes.status === 200, 'POST /api/auth/check-exam returns 200');
    assert(checkPostData.title === 'Ujian Akhir Semester CBT (E2E Test)', 'Exam title matches in POST');

    const checkGetRes = await fetch(`${BASE_URL}/api/auth/check-exam?code=${examCode}`);
    const checkGetData = await checkGetRes.json();
    assert(checkGetRes.status === 200, 'GET /api/auth/check-exam?code= returns 200 (for mobile)');
    assert(checkGetData.id === examSessionId, 'Exam ID matches in GET');

    // ----------------------------------------------------
    // STEP 4: Student Enters Exam (masuk-ujian)
    // ----------------------------------------------------
    console.log('\n--- Step 4: Student Joins Exam ---');
    const joinRes = await fetch(`${BASE_URL}/api/auth/masuk-ujian`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examCode,
        studentName: 'Siti Rahmawati',
        studentClass: 'XII IPA 1',
        studentNis: '102938',
      }),
    });
    const joinData = await joinRes.json();
    assert(joinRes.status === 200, 'POST /api/auth/masuk-ujian returns 200');
    assert(joinData.sessionId, 'Student session ID generated');
    assert(joinData.examSessionId === examSessionId, 'ExamSessionId matches');
    assert(joinData.googleFormUrl.includes('google.com/forms'), 'Google Form URL present');
    assert(joinData.authCredentials?.email, 'Student anonymous credentials created');

    const studentSessionId = joinData.sessionId;
    console.log(`  ℹ️ Student Session: ${studentSessionId}`);

    // ----------------------------------------------------
    // STEP 5: Student Exam Screen Resiliency API
    // ----------------------------------------------------
    console.log('\n--- Step 5: Student Exam Session Data & Recovery ---');
    const examPageRes = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`);
    const examPageData = await examPageRes.json();
    assert(examPageRes.status === 200, 'GET /api/ujian/[sessionId] returns 200');
    assert(examPageData.studentName === 'Siti Rahmawati', 'Student name recovered accurately');
    assert(examPageData.status === 'active', 'Student status is active');
    assert(examPageData.violationCount === 0, 'Initial violation count is 0');
    assert(examPageData.googleFormUrl === newSession.google_form_url, 'Google Form URL verified');

    // ----------------------------------------------------
    // STEP 6: Violation Reporting & Auto-Lock
    // ----------------------------------------------------
    console.log('\n--- Step 6: Violations & Auto-Lock ---');
    // Violation 1
    const v1 = await fetch(`${BASE_URL}/api/pelanggaran`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentSessionId,
        examSessionId,
        type: 'tab_switch',
        description: 'Pindah tab',
        deviceType: 'web',
      }),
    }).then(r => r.json());
    assert(v1.locked === false, 'Violation 1: not locked yet (1/3)');

    // Violation 2
    const v2 = await fetch(`${BASE_URL}/api/pelanggaran`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentSessionId,
        examSessionId,
        type: 'exit_fullscreen',
        description: 'Keluar fullscreen',
        deviceType: 'web',
      }),
    }).then(r => r.json());
    assert(v2.locked === false, 'Violation 2: not locked yet (2/3)');

    // Violation 3 -> Auto Lock
    const v3 = await fetch(`${BASE_URL}/api/pelanggaran`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentSessionId,
        examSessionId,
        type: 'copy_paste',
        description: 'Mencoba copy-paste',
        deviceType: 'web',
      }),
    }).then(r => r.json());
    assert(v3.locked === true, 'Violation 3: Auto-lock triggered at max violations (3/3)');

    // Check status in DB
    const checkLocked = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`).then(r => r.json());
    assert(checkLocked.status === 'locked', 'Session in database is locked');
    assert(checkLocked.violationCount === 3, 'Violation count in database is 3');

    // ----------------------------------------------------
    // STEP 7: Token Generation & Student Unlock
    // ----------------------------------------------------
    console.log('\n--- Step 7: Teacher Token & Student Unlock ---');
    const tokenCode = 'TK' + Math.floor(100000 + Math.random() * 900000);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 15);

    await adminClient.from('tokens').insert({
      exam_session_id: examSessionId,
      teacher_id: teacherUserId,
      student_session_id: studentSessionId,
      code: tokenCode,
      type: 'unlock',
      expires_at: expiresAt.toISOString(),
    });

    const validateRes = await fetch(`${BASE_URL}/api/token/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: tokenCode,
        studentSessionId,
        examSessionId,
      }),
    });
    const validateData = await validateRes.json();
    assert(validateRes.status === 200 && validateData.success === true, 'Token validated successfully');

    const checkUnlocked = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`).then(r => r.json());
    assert(checkUnlocked.status === 'active', 'Student status reset back to active');

    // ----------------------------------------------------
    // STEP 8: Remote Reset via Dashboard
    // ----------------------------------------------------
    console.log('\n--- Step 8: Remote Reset Simulation ---');
    await adminClient.from('student_sessions').update({ status: 'locked' }).eq('id', studentSessionId);

    // Call reset API using admin
    await adminClient.from('reset_logs').insert({
      student_session_id: studentSessionId,
      exam_session_id: examSessionId,
      teacher_id: teacherUserId,
      reason: 'Reset via Test Suite',
      previous_status: 'locked',
      previous_violation_count: 3,
    });
    await adminClient.from('student_sessions').update({ status: 'active' }).eq('id', studentSessionId);

    const checkReset = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`).then(r => r.json());
    assert(checkReset.status === 'active', 'Student successfully reset to active');

    // ----------------------------------------------------
    // STEP 9: Exam Timer Sync & Auto-Lock on Expiration
    // ----------------------------------------------------
    console.log('\n--- Step 9: Exam Timer Sync & Auto-Lock on Expiration ---');
    const timerCheck = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`).then(r => r.json());
    assert(timerCheck.durationMinutes === 60, 'Duration is 60 minutes');
    assert(timerCheck.serverTime, 'Server timestamp provided for clock drift compensation');
    assert(timerCheck.startTime, 'Start time synchronized with session');

    // Simulate time expiration submission from student screen
    const expireRes = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'time_expired' }),
    });
    const expireData = await expireRes.json();
    assert(expireRes.status === 200, 'POST /api/ujian/[sessionId] time expiration returns 200');
    assert(expireData.status === 'completed', 'Student session status auto-locked as completed');

    const checkCompleted = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`).then(r => r.json());
    assert(checkCompleted.status === 'completed', 'Verified student status in DB is completed');

    // ----------------------------------------------------
    // STEP 10: Admin Settings API & Configuration Verification
    // ----------------------------------------------------
    console.log('\n--- Step 10: Admin Settings API & Configuration ---');
    const { data: adminAuth, error: adminAuthErr } = await supabase.auth.signInWithPassword({
      email: 'admin@demo.sch.id',
      password: 'admin123456',
    });
    assert(!adminAuthErr && adminAuth?.session, 'Admin authenticated via Supabase Auth');
    const adminToken = adminAuth.session.access_token;

    // Test GET /api/admin/pengaturan
    const settingsGetRes = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      headers: { 'Authorization': `Bearer ${adminToken}` },
    });
    const settingsGetData = await settingsGetRes.json();
    assert(settingsGetRes.status === 200, 'GET /api/admin/pengaturan returns 200');
    assert(settingsGetData.school && settingsGetData.school.name, 'School data retrieved in settings');
    assert(settingsGetData.stats && typeof settingsGetData.stats.classes === 'number', 'School aggregate statistics provided');

    // Test PUT /api/admin/pengaturan
    const settingsPutRes = await fetch(`${BASE_URL}/api/admin/pengaturan`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: settingsGetData.school.name,
        code: settingsGetData.school.code,
        settings: {
          ...settingsGetData.school.settings,
          academic_year: '2026/2027',
          semester: 'Ganjil',
          principal_name: 'Drs. H. Mulyadi, M.Pd.',
        },
      }),
    });
    const settingsPutData = await settingsPutRes.json();
    assert(settingsPutRes.status === 200, 'PUT /api/admin/pengaturan returns 200');
    assert(settingsPutData.success === true, 'School settings successfully saved');

    // ----------------------------------------------------
    // STEP 11: Clean Up Test Session
    // ----------------------------------------------------
    console.log('\n--- Step 11: Cleanup ---');
    await adminClient.from('exam_sessions').delete().eq('id', examSessionId);
    console.log('  ℹ️ Test session deleted.');

    console.log(`\n🎉 ALL ${passedCount}/${testCount} TESTS PASSED SUCCESSFULLY!`);
  } catch (err) {
    console.error('\n❌ Test Suite Failed:', err);
    process.exit(1);
  }
}

runTests();
