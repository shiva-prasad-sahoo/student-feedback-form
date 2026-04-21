const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

function safeParseDate(dateStr) {
  if (!dateStr) return new Date();
  // Try parsing as-is first
  let d = new Date(dateStr);
  if (!isNaN(d.getTime())) return d;
  // Try DD/MM/YYYY HH:MM:SS format
  const match = dateStr.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})\s*(\d{1,2}):(\d{2}):?(\d{2})?/);
  if (match) {
    const [, p1, p2, year, hour, min, sec] = match;
    // If first part > 12, it's DD/MM/YYYY
    if (parseInt(p1) > 12) {
      d = new Date(parseInt(year), parseInt(p2) - 1, parseInt(p1), parseInt(hour), parseInt(min), parseInt(sec || 0));
    } else {
      d = new Date(parseInt(year), parseInt(p1) - 1, parseInt(p2), parseInt(hour), parseInt(min), parseInt(sec || 0));
    }
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
}

function parseCSV(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length < 2) return { headers: [], rows: [] };

  // Parse header - handle quoted fields
  const parseRow = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQuotes = !inQuotes; }
      else if (ch === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
      else { current += ch; }
    }
    result.push(current.trim());
    return result;
  };

  const headers = parseRow(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = parseRow(lines[i]);
    if (vals.length >= 4) {
      const row = {};
      headers.forEach((h, idx) => { row[h] = vals[idx] || ''; });
      rows.push(row);
    }
  }
  return { headers, rows };
}

async function main() {
  console.log('🌱 Seeding database with actual CSV data...');

  // Clear existing data
  await prisma.answer.deleteMany();
  await prisma.feedbackResponse.deleteMany();
  await prisma.feedbackSubmission.deleteMany();
  await prisma.question.deleteMany();
  await prisma.feedbackForm.deleteMany();
  await prisma.courseOutcome.deleteMany();
  await prisma.facultySubject.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.course.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash('password123', 12);

  // ====== USERS ======
  const admin = await prisma.user.create({
    data: { email: 'admin@university.edu', passwordHash, name: 'Dr. Admin', role: 'ADMIN' },
  });

  const faculty1 = await prisma.user.create({
    data: { email: 'prof.sharma@university.edu', passwordHash, name: 'Prof. Sharma', role: 'FACULTY' },
  });

  const faculty2 = await prisma.user.create({
    data: { email: 'prof.patel@university.edu', passwordHash, name: 'Prof. Patel', role: 'FACULTY' },
  });

  console.log('✅ Admin & Faculty users created');

  // ====== COURSE & SUBJECT ======
  const csCourse = await prisma.course.create({
    data: { code: 'CS', name: 'Computer Science' },
  });

  const cdSubject = await prisma.subject.create({
    data: { code: 'CS601', name: 'Compiler Design', semester: 6, courseId: csCourse.id },
  });

  // Faculty assignments
  await prisma.facultySubject.create({ data: { facultyId: faculty1.id, subjectId: cdSubject.id } });

  console.log('✅ Course & Subject created');

  // ====== COURSE OUTCOMES ======
  const coData = [
    { code: 'CO1', description: 'Understand Formal Languages, Grammar and Computational Models' },
    { code: 'CO2', description: 'Analyze and Design Finite Automata' },
    { code: 'CO3', description: 'Evaluate Pushdown Automata and Context-Free Languages' },
    { code: 'CO4', description: 'Understand Turing Machines and Computability' },
  ];

  const cos = [];
  for (const co of coData) {
    const outcome = await prisma.courseOutcome.create({
      data: { ...co, subjectId: cdSubject.id },
    });
    cos.push(outcome);
  }
  console.log('✅ Course Outcomes created');

  // ====== Parse CSV files ======
  const baseDir = path.join(__dirname, '..', '..');
  const cgaFile = path.join(baseDir, 'Compiler Design CGA (Responses) - Form Responses 1.csv');
  const coFile = path.join(baseDir, 'Compiler Design CO (Responses).csv');
  const tlFile = path.join(baseDir, 'Compiler Design TL (Responses).csv');

  const cgaData = parseCSV(cgaFile);
  const coResponseData = parseCSV(coFile);
  const tlData = parseCSV(tlFile);

  console.log(`📊 CSV data loaded: CGA=${cgaData.rows.length}, CO=${coResponseData.rows.length}, TL=${tlData.rows.length}`);

  // ====== Create student users from CSV data ======
  const studentMap = {}; // email -> user
  const allRows = [...cgaData.rows, ...coResponseData.rows, ...tlData.rows];
  const seenEmails = new Set();

  for (const row of allRows) {
    const email = (row['Email'] || '').trim().toLowerCase();
    const name = (row['Name of Student'] || '').trim();
    const regNo = (row['Registration No.'] || '').trim();
    if (!email || seenEmails.has(email)) continue;
    seenEmails.add(email);

    try {
      const student = await prisma.user.create({
        data: {
          email,
          passwordHash,
          name: name || 'Student',
          role: 'STUDENT',
          registrationNumber: regNo || null,
        },
      });
      studentMap[email] = student;
    } catch (e) {
      // Skip duplicates
    }
  }

  // Also create the demo students
  for (let i = 1; i <= 3; i++) {
    try {
      const s = await prisma.user.create({
        data: {
          email: `student${i}@university.edu`,
          passwordHash,
          name: `Student ${i}`,
          role: 'STUDENT',
          registrationNumber: `REG2026${String(i).padStart(3, '0')}`,
        },
      });
      studentMap[s.email] = s;
    } catch (e) { /* skip */ }
  }

  console.log(`✅ ${Object.keys(studentMap).length} students created`);

  // ====== FEEDBACK FORM 1: CGA (Course/Curriculum General Assessment) ======
  const cgaQuestions = cgaData.headers.slice(4); // Skip Timestamp, Email, Name, RegNo
  const cgaForm = await prisma.feedbackForm.create({
    data: {
      title: 'Compiler Design - Course & Curriculum Assessment (CGA)',
      description: 'Assess the course content, curriculum design, and overall academic value of the Compiler Design course.',
      subjectId: cdSubject.id,
      createdById: admin.id,
      isActive: true,
      questions: {
        create: cgaQuestions.map((text, idx) => ({
          text: text.replace(/^\d+\.\s*/, ''),
          questionOrder: idx + 1,
          courseOutcomeId: cos[idx % cos.length].id,
        })),
      },
    },
    include: { questions: true },
  });

  // Import CGA responses
  let cgaResponseCount = 0;
  for (const row of cgaData.rows) {
    const email = (row['Email'] || '').trim().toLowerCase();
    const student = studentMap[email];
    if (!student) continue;

    // Check for duplicate submission
    const existing = await prisma.feedbackSubmission.findUnique({
      where: { studentId_feedbackFormId: { studentId: student.id, feedbackFormId: cgaForm.id } },
    });
    if (existing) continue;

    const ratings = cgaQuestions.map(h => parseInt(row[h]) || 3);

    await prisma.feedbackSubmission.create({
      data: { studentId: student.id, feedbackFormId: cgaForm.id },
    });

    await prisma.feedbackResponse.create({
      data: {
        feedbackFormId: cgaForm.id,
        submittedAt: safeParseDate(row['Timestamp']),
        answers: {
          create: cgaForm.questions.map((q, idx) => ({
            questionId: q.id,
            rating: Math.min(5, Math.max(1, ratings[idx])),
          })),
        },
      },
    });
    cgaResponseCount++;
  }
  console.log(`✅ CGA Form: ${cgaResponseCount} responses imported`);

  // ====== FEEDBACK FORM 2: CO Attainment ======
  const coQuestions = coResponseData.headers.slice(4);
  const coForm = await prisma.feedbackForm.create({
    data: {
      title: 'Compiler Design - CO Attainment Survey',
      description: 'Self-assessment of Course Outcome attainment levels for Compiler Design.',
      subjectId: cdSubject.id,
      createdById: admin.id,
      isActive: true,
      questions: {
        create: coQuestions.map((text, idx) => ({
          text: text.replace(/\n/g, ' ').trim(),
          questionOrder: idx + 1,
          courseOutcomeId: cos[idx % cos.length].id,
        })),
      },
    },
    include: { questions: true },
  });

  let coResponseCount = 0;
  const coSeenEmails = new Set();
  for (const row of coResponseData.rows) {
    const email = (row['Email'] || '').trim().toLowerCase();
    if (coSeenEmails.has(email)) continue; // Skip duplicate email entries
    coSeenEmails.add(email);
    const student = studentMap[email];
    if (!student) continue;

    const existing = await prisma.feedbackSubmission.findUnique({
      where: { studentId_feedbackFormId: { studentId: student.id, feedbackFormId: coForm.id } },
    });
    if (existing) continue;

    const ratings = coQuestions.map(h => parseInt(row[h]) || 3);

    await prisma.feedbackSubmission.create({
      data: { studentId: student.id, feedbackFormId: coForm.id },
    });

    await prisma.feedbackResponse.create({
      data: {
        feedbackFormId: coForm.id,
        submittedAt: safeParseDate(row['Timestamp']),
        answers: {
          create: coForm.questions.map((q, idx) => ({
            questionId: q.id,
            rating: Math.min(5, Math.max(1, ratings[idx])),
          })),
        },
      },
    });
    coResponseCount++;
  }
  console.log(`✅ CO Form: ${coResponseCount} responses imported`);

  // ====== FEEDBACK FORM 3: TL (Teaching-Learning) ======
  const tlQuestions = tlData.headers.slice(4);
  const tlForm = await prisma.feedbackForm.create({
    data: {
      title: 'Compiler Design - Teaching & Learning Effectiveness',
      description: 'Evaluate the teaching methodology, faculty effectiveness, and learning support in the Compiler Design course.',
      subjectId: cdSubject.id,
      createdById: admin.id,
      isActive: true,
      questions: {
        create: tlQuestions.map((text, idx) => ({
          text: text.replace(/^\d+\.\s*/, ''),
          questionOrder: idx + 1,
          courseOutcomeId: cos[idx % cos.length].id,
        })),
      },
    },
    include: { questions: true },
  });

  let tlResponseCount = 0;
  for (const row of tlData.rows) {
    const email = (row['Email'] || '').trim().toLowerCase();
    const student = studentMap[email];
    if (!student) continue;

    const existing = await prisma.feedbackSubmission.findUnique({
      where: { studentId_feedbackFormId: { studentId: student.id, feedbackFormId: tlForm.id } },
    });
    if (existing) continue;

    const ratings = tlQuestions.map(h => parseInt(row[h]) || 3);

    await prisma.feedbackSubmission.create({
      data: { studentId: student.id, feedbackFormId: tlForm.id },
    });

    await prisma.feedbackResponse.create({
      data: {
        feedbackFormId: tlForm.id,
        submittedAt: safeParseDate(row['Timestamp']),
        answers: {
          create: tlForm.questions.map((q, idx) => ({
            questionId: q.id,
            rating: Math.min(5, Math.max(1, ratings[idx])),
          })),
        },
      },
    });
    tlResponseCount++;
  }
  console.log(`✅ TL Form: ${tlResponseCount} responses imported`);

  console.log('');
  console.log('🎉 Seed complete with real CSV data!');
  console.log('');
  console.log('Login Credentials (password: password123):');
  console.log('  Admin:   admin@university.edu');
  console.log('  Faculty: prof.sharma@university.edu');
  console.log('  Student: Any student email from CSV data');
}

main()
  .catch(e => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
