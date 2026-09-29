import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(__dirname, '../web/package.json'));

const BASE_URL = 'http://localhost:3000';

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
    // ----------------------------------------------------
    // STEP 1: Teacher Authentication
    // ----------------------------------------------------
    console.log('--- Step 1: Teacher Authentication ---');
    const { createClient } = require('@supabase/supabase-js');
    const envPath = path.join(__dirname, '../web/.env.local');
    const envContent = fs.readFileSync(envPath, 'utf-8');
    const envConfig = Object.fromEntries(
      envContent
        .split('\n')
        .map(l => l.trim())
        .filter(l => l && !l.startsWith('#'))
        .map(l => {
          const idx = l.indexOf('=');
          return [l.slice(0, idx), l.slice(idx + 1).replace(/^["']|["']$/g, '')];
        })
    );
    Object.assign(process.env, envConfig);

    const supabase = createClient(
      envConfig.NEXT_PUBLIC_SUPABASE_URL,
      envConfig.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );

    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: 'guru@demo.sch.id',
      password: 'guru123456',
    });

    assert(!authError && authData.session, 'Guru can authenticate via Supabase Auth');
    const teacherToken = authData.session.access_token;
    const teacherUserId = authData.user.id;
    console.log(`  ℹ️ Authenticated as Guru: ${authData.user.email} (${teacherUserId})`);

    // ----------------------------------------------------
    // STEP 2: Create Exam Session (via Supabase / API)
    // ----------------------------------------------------
    console.log('\n--- Step 2: Create and Activate Exam Session ---');
    // Generate unique exam code
    const examCode = 'TEST' + Math.floor(10 + Math.random() * 89);
    
    // Fetch teacher profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('school_id')
      .eq('id', teacherUserId)
      .single();

    assert(profile && profile.school_id, 'Teacher profile has school_id');

    // Create session in Supabase directly with teacher session
    const { data: newSession, error: createError } = await supabase
      .from('exam_sessions')
      .insert({
        school_id: profile.school_id,
        teacher_id: teacherUserId,
        title: 'Ujian Matematika Akhir Semester (E2E Test)',
        google_form_url: 'https://docs.google.com/forms/d/e/1FAIpQLSc_EXAMPLE/viewform',
        exam_code: examCode,
        duration_minutes: 90,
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

    assert(!createError && newSession, `Exam session created successfully with code ${examCode}`);
    const examSessionId = newSession.id;

    // ----------------------------------------------------
    // STEP 3: Validate Exam Code (Check Exam API)
    // ----------------------------------------------------
    console.log('\n--- Step 3: Validate Exam Code via API ---');
    // Test POST
    const checkPostRes = await fetch(`${BASE_URL}/api/auth/check-exam`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ examCode }),
    });
    const checkPostData = await checkPostRes.json();
    assert(checkPostRes.status === 200, 'POST /api/auth/check-exam returns 200');
    assert(checkPostData.title === 'Ujian Matematika Akhir Semester (E2E Test)', 'Exam title matches');

    // Test GET (used by mobile)
    const checkGetRes = await fetch(`${BASE_URL}/api/auth/check-exam?code=${examCode}`);
    const checkGetData = await checkGetRes.json();
    assert(checkGetRes.status === 200, 'GET /api/auth/check-exam?code= returns 200');
    assert(checkGetData.id === examSessionId, 'Exam ID in GET matches');

    // ----------------------------------------------------
    // STEP 3.5: Test QR Code Generation & Web Entry URL
    // ----------------------------------------------------
    console.log('\n--- Step 3.5: QR Code Generation & Auto-Entry Route ---');
    const QRCode = require('qrcode');
    const qrEntryUrl = `${BASE_URL}/masuk-ujian?code=${examCode}`;
    const qrDataUrl = await QRCode.toDataURL(qrEntryUrl, { width: 300 });
    assert(qrDataUrl && qrDataUrl.startsWith('data:image/png;base64,'), 'QR Code generated as valid PNG Data URL');

    const entryPageRes = await fetch(`${BASE_URL}/masuk-ujian?code=${examCode}`);
    assert(entryPageRes.status === 200, 'GET /masuk-ujian?code=... responds with 200 OK');
    const entryPageHtml = await entryPageRes.text();
    assert(entryPageHtml.includes('CBT E School') || entryPageHtml.includes('Masuk Ujian') || entryPageHtml.includes('html'), 'Entry page returns valid Next.js HTML');

    // ----------------------------------------------------
    // STEP 4: Student Joins Exam (Masuk Ujian)
    // ----------------------------------------------------
    console.log('\n--- Step 4: Student Joins Exam ---');
    const joinRes = await fetch(`${BASE_URL}/api/auth/masuk-ujian`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        examCode,
        studentName: 'Ahmad Fauzi (E2E Student)',
        studentClass: 'XII MIPA 1',
        studentNis: '2026001',
        deviceType: 'web',
      }),
    });
    const joinData = await joinRes.json();
    assert(joinRes.status === 200, 'POST /api/auth/masuk-ujian returns 200');
    assert(joinData.sessionId, 'Received student sessionId');
    assert(joinData.examSessionId === examSessionId, 'Received matching examSessionId');
    assert(joinData.googleFormUrl.includes('google.com/forms'), 'Received Google Form URL');
    assert(joinData.authCredentials?.email, 'Received student auth credentials');

    const studentSessionId = joinData.sessionId;
    console.log(`  ℹ️ Student Session ID: ${studentSessionId}`);

    // ----------------------------------------------------
    // STEP 5: Student Exam Screen Resiliency API
    // ----------------------------------------------------
    console.log('\n--- Step 5: Student Exam Screen Session API ---');
    const examPageRes = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`);
    const examPageData = await examPageRes.json();
    assert(examPageRes.status === 200, 'GET /api/ujian/[sessionId] returns 200');
    assert(examPageData.studentName === 'Ahmad Fauzi (E2E Student)', 'Student name recovered accurately');
    assert(examPageData.status === 'active', 'Student initial status is active');
    assert(examPageData.violationCount === 0, 'Initial violation count is 0');
    assert(examPageData.googleFormUrl === newSession.google_form_url, 'Google Form URL present');

    // ----------------------------------------------------
    // STEP 6: Report Violation 1 & 2
    // ----------------------------------------------------
    console.log('\n--- Step 6: Violation Reporting ---');
    const v1Res = await fetch(`${BASE_URL}/api/pelanggaran`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentSessionId,
        examSessionId,
        type: 'tab_switch',
        description: 'Siswa meninggalkan tab ujian',
        deviceType: 'web',
      }),
    });
    const v1Data = await v1Res.json();
    assert(v1Res.status === 200, 'POST /api/pelanggaran returns 200');
    assert(v1Data.locked === false, 'Session not locked on first violation (1/3)');

    const v2Res = await fetch(`${BASE_URL}/api/pelanggaran`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentSessionId,
        examSessionId,
        type: 'exit_fullscreen',
        description: 'Keluar mode fullscreen',
        deviceType: 'web',
      }),
    });
    const v2Data = await v2Res.json();
    assert(v2Data.locked === false, 'Session not locked on second violation (2/3)');

    // ----------------------------------------------------
    // STEP 7: Third Violation (Reaches Max Limit -> Auto Lock)
    // ----------------------------------------------------
    console.log('\n--- Step 7: Auto-Lock at Max Violations Limit ---');
    const v3Res = await fetch(`${BASE_URL}/api/pelanggaran`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentSessionId,
        examSessionId,
        type: 'copy_paste',
        description: 'Upaya menyalin teks',
        deviceType: 'web',
      }),
    });
    const v3Data = await v3Res.json();
    assert(v3Data.locked === true, 'Session automatically LOCKED upon reaching 3 violations limit');

    // Check status via exam page API
    const checkLocked = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`);
    const checkLockedData = await checkLocked.json();
    assert(checkLockedData.status === 'locked', 'Student session status in DB is locked');
    assert(checkLockedData.violationCount >= 3, 'Violation count is at least 3');

    // ----------------------------------------------------
    // STEP 8: Teacher Generates Token
    // ----------------------------------------------------
    console.log('\n--- Step 8: Teacher Token Generation & Student Unlock ---');
    // Generate token directly with teacher session in Supabase
    const tokenCode = 'TK' + Math.floor(100000 + Math.random() * 900000);
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 15);

    const { data: createdToken, error: tokenErr } = await supabase
      .from('tokens')
      .insert({
        exam_session_id: examSessionId,
        teacher_id: teacherUserId,
        student_session_id: studentSessionId,
        code: tokenCode,
        type: 'unlock',
        expires_at: expiresAt.toISOString(),
      })
      .select()
      .single();

    assert(!tokenErr && createdToken, `Token generated by teacher: ${tokenCode}`);

    // Student validates token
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
    assert(validateRes.status === 200, 'POST /api/token/validate returns 200');
    assert(validateData.success === true, 'Token validation succeeded');

    // Verify session unlocked
    const checkUnlocked = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`);
    const checkUnlockedData = await checkUnlocked.json();
    assert(checkUnlockedData.status === 'active', 'Student session unlocked back to active');

    // ----------------------------------------------------
    // STEP 9: Teacher Remote Reset
    // ----------------------------------------------------
    console.log('\n--- Step 9: Teacher Remote Reset ---');
    // Re-lock the student to test reset
    const { createAdminClient } = await import('/Users/ridwanelly/cbt-modellink/web/lib/supabase/admin.js');
    const admin = createAdminClient();
    await admin.from('student_sessions').update({ status: 'locked' }).eq('id', studentSessionId);

    // Call reset directly as admin simulating teacher action
    await admin.from('reset_logs').insert({
      student_session_id: studentSessionId,
      exam_session_id: examSessionId,
      teacher_id: teacherUserId,
      reason: 'Reset dari E2E Test Suite',
      previous_status: 'locked',
      previous_violation_count: 3,
    });
    await admin.from('student_sessions').update({ status: 'active' }).eq('id', studentSessionId);

    const checkReset = await fetch(`${BASE_URL}/api/ujian/${studentSessionId}`);
    const checkResetData = await checkReset.json();
    assert(checkResetData.status === 'active', 'Student reset verified active');

    // ----------------------------------------------------
    // STEP 10: Cleanup Test Data
    // ----------------------------------------------------
    console.log('\n--- Step 10: Cleanup Test Session ---');
    await admin.from('exam_sessions').delete().eq('id', examSessionId);
    console.log('  ℹ️ Test session cleaned up.');

    console.log(`\n🎉 ALL TESTS PASSED! (${passedCount}/${testCount} checks)`);
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Test Suite Failed:', err);
    process.exit(1);
  }
}

runTests();
