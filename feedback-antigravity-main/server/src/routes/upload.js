const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, '..', '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Multer config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowedExtensions = ['.xlsx', '.xls', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only .xlsx, .xls, and .csv files are allowed.'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

// POST /api/upload/students - Bulk import students from spreadsheet
router.post('/students', authenticate, authorize('ADMIN'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });

    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    if (data.length === 0) {
      return res.status(400).json({ error: 'Spreadsheet is empty.' });
    }

    const results = { created: 0, skipped: 0, errors: [] };
    const defaultPassword = await bcrypt.hash('student123', 12);

    for (const row of data) {
      try {
        const email = (row.Email || row.email || '').toString().trim();
        const name = (row.Name || row.name || '').toString().trim();
        const regNo = (row.RegistrationNumber || row.registrationNumber || row.RegNo || row.regNo || '').toString().trim();

        if (!email || !name) {
          results.errors.push(`Skipped row: missing email or name - ${JSON.stringify(row)}`);
          results.skipped++;
          continue;
        }

        const existing = await prisma.user.findFirst({
          where: { OR: [{ email }, ...(regNo ? [{ registrationNumber: regNo }] : [])] },
        });

        if (existing) {
          results.skipped++;
          continue;
        }

        await prisma.user.create({
          data: {
            email,
            name,
            passwordHash: defaultPassword,
            role: 'STUDENT',
            registrationNumber: regNo || null,
          },
        });
        results.created++;
      } catch (err) {
        results.errors.push(`Error processing row: ${err.message}`);
        results.skipped++;
      }
    }

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      message: `Import complete. Created: ${results.created}, Skipped: ${results.skipped}`,
      ...results,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to process file.' });
  }
});

// POST /api/upload/courses - Bulk import courses & subjects
router.post('/courses', authenticate, authorize('ADMIN'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });

    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    const results = { created: 0, skipped: 0, errors: [] };

    for (const row of data) {
      try {
        const courseCode = (row.CourseCode || row.courseCode || '').toString().trim();
        const courseName = (row.CourseName || row.courseName || '').toString().trim();
        const subjectCode = (row.SubjectCode || row.subjectCode || '').toString().trim();
        const subjectName = (row.SubjectName || row.subjectName || '').toString().trim();
        const semester = parseInt(row.Semester || row.semester) || 1;

        if (!courseCode || !courseName) {
          results.errors.push(`Skipped row: missing course code/name - ${JSON.stringify(row)}`);
          results.skipped++;
          continue;
        }

        // Upsert course
        let course = await prisma.course.findUnique({ where: { code: courseCode } });
        if (!course) {
          course = await prisma.course.create({ data: { code: courseCode, name: courseName } });
        }

        // Create subject if provided
        if (subjectCode && subjectName) {
          const existingSubject = await prisma.subject.findUnique({ where: { code: subjectCode } });
          if (!existingSubject) {
            await prisma.subject.create({
              data: { code: subjectCode, name: subjectName, semester, courseId: course.id },
            });
          }
        }

        results.created++;
      } catch (err) {
        results.errors.push(`Error: ${err.message}`);
        results.skipped++;
      }
    }

    fs.unlinkSync(req.file.path);
    res.json({ message: `Import complete. Processed: ${results.created}, Skipped: ${results.skipped}`, ...results });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to process file.' });
  }
});

// POST /api/upload/course-outcomes - Bulk import COs
router.post('/course-outcomes', authenticate, authorize('ADMIN'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });

    const workbook = XLSX.readFile(req.file.path);
    const sheetName = workbook.SheetNames[0];
    const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

    const results = { created: 0, skipped: 0, errors: [] };

    for (const row of data) {
      try {
        const subjectCode = (row.SubjectCode || row.subjectCode || '').toString().trim();
        const coCode = (row.COCode || row.coCode || row.CO || '').toString().trim();
        const description = (row.Description || row.description || '').toString().trim();

        if (!subjectCode || !coCode || !description) {
          results.skipped++;
          continue;
        }

        const subject = await prisma.subject.findUnique({ where: { code: subjectCode } });
        if (!subject) {
          results.errors.push(`Subject not found: ${subjectCode}`);
          results.skipped++;
          continue;
        }

        const existing = await prisma.courseOutcome.findFirst({
          where: { code: coCode, subjectId: subject.id },
        });
        if (existing) {
          results.skipped++;
          continue;
        }

        await prisma.courseOutcome.create({
          data: { code: coCode, description, subjectId: subject.id },
        });
        results.created++;
      } catch (err) {
        results.errors.push(`Error: ${err.message}`);
        results.skipped++;
      }
    }

    fs.unlinkSync(req.file.path);
    res.json({ message: `Import complete. Created: ${results.created}, Skipped: ${results.skipped}`, ...results });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to process file.' });
  }
});

// POST /api/upload/scan-folder - Scan uploads folder and import all spreadsheets
router.post('/scan-folder', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const scanDir = path.join(__dirname, '..', '..', 'uploads');
    if (!fs.existsSync(scanDir)) {
      return res.status(400).json({ error: 'Uploads folder does not exist.' });
    }

    const files = fs.readdirSync(scanDir).filter(f => {
      const ext = path.extname(f).toLowerCase();
      return ['.xlsx', '.xls', '.csv'].includes(ext);
    });

    if (files.length === 0) {
      return res.json({ message: 'No spreadsheet files found in uploads folder.', files: [] });
    }

    const allResults = [];

    for (const fileName of files) {
      const filePath = path.join(scanDir, fileName);
      try {
        const workbook = XLSX.readFile(filePath);
        const fileResult = { fileName, sheets: [] };

        for (const sheetName of workbook.SheetNames) {
          const data = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
          if (data.length === 0) continue;

          // Auto-detect type by columns
          const columns = Object.keys(data[0]).map(c => c.toLowerCase());
          let importType = 'unknown';
          let imported = 0;
          let skipped = 0;

          if (columns.includes('email') && (columns.includes('name') || columns.includes('registrationnumber') || columns.includes('regno'))) {
            importType = 'students';
            const defaultPassword = await bcrypt.hash('student123', 12);
            for (const row of data) {
              const email = (row.Email || row.email || '').toString().trim();
              const name = (row.Name || row.name || '').toString().trim();
              const regNo = (row.RegistrationNumber || row.registrationNumber || row.RegNo || row.regNo || '').toString().trim();
              if (!email || !name) { skipped++; continue; }
              const existing = await prisma.user.findUnique({ where: { email } });
              if (existing) { skipped++; continue; }
              await prisma.user.create({
                data: { email, name, passwordHash: defaultPassword, role: 'STUDENT', registrationNumber: regNo || null },
              });
              imported++;
            }
          } else if (columns.includes('coursecode') || columns.includes('subjectcode')) {
            importType = 'courses';
            for (const row of data) {
              const courseCode = (row.CourseCode || row.courseCode || '').toString().trim();
              const courseName = (row.CourseName || row.courseName || '').toString().trim();
              if (!courseCode || !courseName) { skipped++; continue; }
              let course = await prisma.course.findUnique({ where: { code: courseCode } });
              if (!course) {
                course = await prisma.course.create({ data: { code: courseCode, name: courseName } });
              }
              const subjectCode = (row.SubjectCode || row.subjectCode || '').toString().trim();
              const subjectName = (row.SubjectName || row.subjectName || '').toString().trim();
              const semester = parseInt(row.Semester || row.semester) || 1;
              if (subjectCode && subjectName) {
                const existing = await prisma.subject.findUnique({ where: { code: subjectCode } });
                if (!existing) {
                  await prisma.subject.create({ data: { code: subjectCode, name: subjectName, semester, courseId: course.id } });
                }
              }
              imported++;
            }
          } else if (columns.includes('cocode') || columns.includes('co')) {
            importType = 'course_outcomes';
            for (const row of data) {
              const subjectCode = (row.SubjectCode || row.subjectCode || '').toString().trim();
              const coCode = (row.COCode || row.coCode || row.CO || '').toString().trim();
              const description = (row.Description || row.description || '').toString().trim();
              if (!subjectCode || !coCode) { skipped++; continue; }
              const subject = await prisma.subject.findUnique({ where: { code: subjectCode } });
              if (!subject) { skipped++; continue; }
              const existing = await prisma.courseOutcome.findFirst({ where: { code: coCode, subjectId: subject.id } });
              if (existing) { skipped++; continue; }
              await prisma.courseOutcome.create({ data: { code: coCode, description, subjectId: subject.id } });
              imported++;
            }
          }

          fileResult.sheets.push({ sheetName, importType, rowCount: data.length, imported, skipped });
        }

        allResults.push(fileResult);
      } catch (err) {
        allResults.push({ fileName, error: err.message });
      }
    }

    res.json({ message: `Scanned ${files.length} file(s).`, results: allResults });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to scan folder.' });
  }
});

module.exports = router;
