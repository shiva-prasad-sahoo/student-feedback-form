const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// ===================== COURSES =====================

// GET /api/courses
router.get('/', authenticate, async (req, res) => {
  try {
    const courses = await prisma.course.findMany({
      include: { subjects: { include: { courseOutcomes: true } } },
      orderBy: { name: 'asc' },
    });
    res.json(courses);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch courses.' });
  }
});

// POST /api/courses
router.post('/', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { code, name } = req.body;
    const course = await prisma.course.create({ data: { code, name } });
    res.status(201).json(course);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Course code already exists.' });
    }
    res.status(500).json({ error: 'Failed to create course.' });
  }
});

// DELETE /api/courses/:id
router.delete('/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    await prisma.course.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'Course deleted.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete course.' });
  }
});

// ===================== SUBJECTS =====================

// GET /api/courses/subjects/all
router.get('/subjects/all', authenticate, async (req, res) => {
  try {
    const subjects = await prisma.subject.findMany({
      include: {
        course: true,
        courseOutcomes: true,
        facultyAssigns: { include: { faculty: { select: { id: true, name: true, email: true } } } },
      },
      orderBy: { name: 'asc' },
    });
    res.json(subjects);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch subjects.' });
  }
});

// POST /api/courses/subjects
router.post('/subjects', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { code, name, semester, courseId } = req.body;
    const subject = await prisma.subject.create({
      data: { code, name, semester, courseId },
      include: { course: true },
    });
    res.status(201).json(subject);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Subject code already exists.' });
    }
    res.status(500).json({ error: 'Failed to create subject.' });
  }
});

// POST /api/courses/subjects/:id/assign-faculty
router.post('/subjects/:id/assign-faculty', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { facultyId } = req.body;
    const assignment = await prisma.facultySubject.create({
      data: { facultyId, subjectId: parseInt(req.params.id) },
    });
    res.status(201).json(assignment);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'Faculty already assigned to this subject.' });
    }
    res.status(500).json({ error: 'Failed to assign faculty.' });
  }
});

// ===================== COURSE OUTCOMES =====================

// GET /api/courses/outcomes/:subjectId
router.get('/outcomes/:subjectId', authenticate, async (req, res) => {
  try {
    const outcomes = await prisma.courseOutcome.findMany({
      where: { subjectId: parseInt(req.params.subjectId) },
      orderBy: { code: 'asc' },
    });
    res.json(outcomes);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch course outcomes.' });
  }
});

// POST /api/courses/outcomes
router.post('/outcomes', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { code, description, subjectId } = req.body;
    const outcome = await prisma.courseOutcome.create({
      data: { code, description, subjectId },
    });
    res.status(201).json(outcome);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(400).json({ error: 'CO code already exists for this subject.' });
    }
    res.status(500).json({ error: 'Failed to create course outcome.' });
  }
});

module.exports = router;
