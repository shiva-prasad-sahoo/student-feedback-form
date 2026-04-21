const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// ===================== FEEDBACK FORMS =====================

// GET /api/feedback/forms - Get all forms (Admin sees all, Faculty sees assigned, Student sees active)
router.get('/forms', authenticate, async (req, res) => {
  try {
    let forms;
    if (req.user.role === 'ADMIN') {
      forms = await prisma.feedbackForm.findMany({
        include: {
          subject: { include: { course: true } },
          questions: { include: { courseOutcome: true }, orderBy: { questionOrder: 'asc' } },
          createdBy: { select: { name: true } },
          _count: { select: { responses: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    } else if (req.user.role === 'FACULTY') {
      const facultySubjects = await prisma.facultySubject.findMany({
        where: { facultyId: req.user.id },
        select: { subjectId: true },
      });
      const subjectIds = facultySubjects.map(fs => fs.subjectId);
      forms = await prisma.feedbackForm.findMany({
        where: { subjectId: { in: subjectIds } },
        include: {
          subject: { include: { course: true } },
          questions: { include: { courseOutcome: true }, orderBy: { questionOrder: 'asc' } },
          _count: { select: { responses: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    } else {
      // Student: only active forms
      const submissions = await prisma.feedbackSubmission.findMany({
        where: { studentId: req.user.id },
        select: { feedbackFormId: true },
      });
      const submittedFormIds = submissions.map(s => s.feedbackFormId);

      forms = await prisma.feedbackForm.findMany({
        where: { isActive: true },
        include: {
          subject: { include: { course: true } },
          questions: { include: { courseOutcome: true }, orderBy: { questionOrder: 'asc' } },
        },
        orderBy: { createdAt: 'desc' },
      });

      // Mark which forms the student has already submitted
      forms = forms.map(f => ({
        ...f,
        hasSubmitted: submittedFormIds.includes(f.id),
      }));
    }
    res.json(forms);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch feedback forms.' });
  }
});

// GET /api/feedback/forms/:id
router.get('/forms/:id', authenticate, async (req, res) => {
  try {
    const form = await prisma.feedbackForm.findUnique({
      where: { id: parseInt(req.params.id) },
      include: {
        subject: { include: { course: true, courseOutcomes: true } },
        questions: { include: { courseOutcome: true }, orderBy: { questionOrder: 'asc' } },
        createdBy: { select: { name: true } },
        _count: { select: { responses: true } },
      },
    });
    if (!form) return res.status(404).json({ error: 'Form not found.' });

    // Check submission status for students
    if (req.user.role === 'STUDENT') {
      const submission = await prisma.feedbackSubmission.findUnique({
        where: {
          studentId_feedbackFormId: {
            studentId: req.user.id,
            feedbackFormId: form.id,
          },
        },
      });
      form.hasSubmitted = !!submission;
    }

    res.json(form);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch form.' });
  }
});

// POST /api/feedback/forms - Create form (Admin only)
router.post('/forms', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const { title, description, subjectId, questions } = req.body;

    const form = await prisma.feedbackForm.create({
      data: {
        title,
        description,
        subjectId,
        createdById: req.user.id,
        questions: {
          create: questions.map((q, idx) => ({
            text: q.text,
            questionOrder: idx + 1,
            courseOutcomeId: q.courseOutcomeId,
          })),
        },
      },
      include: {
        questions: { include: { courseOutcome: true } },
        subject: true,
      },
    });

    res.status(201).json(form);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create feedback form.' });
  }
});

// PUT /api/feedback/forms/:id/toggle - Toggle active status
router.put('/forms/:id/toggle', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const form = await prisma.feedbackForm.findUnique({ where: { id: parseInt(req.params.id) } });
    if (!form) return res.status(404).json({ error: 'Form not found.' });

    const updated = await prisma.feedbackForm.update({
      where: { id: form.id },
      data: { isActive: !form.isActive },
    });
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update form.' });
  }
});

// DELETE /api/feedback/forms/:id
router.delete('/forms/:id', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    await prisma.feedbackForm.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ message: 'Form deleted.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete form.' });
  }
});

// ===================== SUBMIT FEEDBACK =====================

// POST /api/feedback/submit/:formId
router.post('/submit/:formId', authenticate, authorize('STUDENT'), async (req, res) => {
  try {
    const formId = parseInt(req.params.formId);
    const { answers } = req.body; // [{ questionId, rating, comment }]

    // Check if form exists and is active
    const form = await prisma.feedbackForm.findUnique({
      where: { id: formId },
      include: { questions: true },
    });
    if (!form) return res.status(404).json({ error: 'Form not found.' });
    if (!form.isActive) return res.status(400).json({ error: 'Form is no longer accepting responses.' });

    // Check for duplicate submission
    const existing = await prisma.feedbackSubmission.findUnique({
      where: {
        studentId_feedbackFormId: {
          studentId: req.user.id,
          feedbackFormId: formId,
        },
      },
    });
    if (existing) {
      return res.status(400).json({ error: 'You have already submitted feedback for this form.' });
    }

    // Validate all questions are answered
    const questionIds = form.questions.map(q => q.id);
    for (const ans of answers) {
      if (!questionIds.includes(ans.questionId)) {
        return res.status(400).json({ error: `Invalid question ID: ${ans.questionId}` });
      }
      if (ans.rating < 1 || ans.rating > 5) {
        return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
      }
    }

    // Create response and submission in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Create anonymous feedback response
      const response = await tx.feedbackResponse.create({
        data: {
          feedbackFormId: formId,
          // studentId intentionally omitted for anonymity
          answers: {
            create: answers.map(a => ({
              questionId: a.questionId,
              rating: a.rating,
              comment: a.comment || null,
            })),
          },
        },
        include: { answers: true },
      });

      // Record submission to prevent duplicates
      await tx.feedbackSubmission.create({
        data: {
          studentId: req.user.id,
          feedbackFormId: formId,
        },
      });

      return response;
    });

    res.status(201).json({ message: 'Feedback submitted successfully.', responseId: result.id });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to submit feedback.' });
  }
});

module.exports = router;
