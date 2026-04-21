const express = require('express');
const { PrismaClient } = require('@prisma/client');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// ==================== FEEDBACK RELIABILITY ENGINE ====================
function calculateReliabilityScore(response) {
  const ratings = response.answers.map(a => a.rating);
  if (ratings.length === 0) return { score: 0, flags: ['No answers'] };

  const flags = [];
  let penalty = 0;

  // 1. UNIFORMITY CHECK: All same ratings (e.g., all 5s, all 1s)
  const uniqueRatings = new Set(ratings);
  if (uniqueRatings.size === 1 && ratings.length >= 4) {
    const val = ratings[0];
    if (val === 5) {
      penalty += 0.35;
      flags.push('All maximum ratings — possible acquiescence bias');
    } else if (val === 1) {
      penalty += 0.45;
      flags.push('All minimum ratings — possible protest response');
    } else {
      penalty += 0.30;
      flags.push(`Uniform rating (all ${val}s) — possible random/disengaged response`);
    }
  } else if (uniqueRatings.size <= 2 && ratings.length >= 6) {
    penalty += 0.15;
    flags.push('Very low rating variance — possible low engagement');
  }

  // 2. STANDARD DEVIATION CHECK
  const mean = ratings.reduce((s, r) => s + r, 0) / ratings.length;
  const variance = ratings.reduce((s, r) => s + Math.pow(r - mean, 2), 0) / ratings.length;
  const stdDev = Math.sqrt(variance);

  if (stdDev === 0 && ratings.length >= 4) {
    // Already handled above
  } else if (stdDev > 0 && stdDev < 0.3 && ratings.length >= 6) {
    penalty += 0.10;
    flags.push('Extremely low variance in responses');
  }

  // 3. OUTLIER DETECTION (compared to overall patterns)
  // We'll check if this response is an extreme outlier from the form's average
  // This is handled at the form level, but we flag individual extremes
  if (mean <= 1.5 && ratings.length >= 4) {
    penalty += 0.20;
    flags.push('Extremely low overall scores — potential outlier');
  }

  // 4. PATTERN DETECTION: Sequential/alternating patterns
  if (ratings.length >= 6) {
    // Check for sequential pattern (1,2,3,4,5,1,2,3...)
    let isSequential = true;
    for (let i = 1; i < ratings.length; i++) {
      if (ratings[i] !== ((ratings[i-1] % 5) + 1) && ratings[i] !== ratings[i-1] + 1) {
        isSequential = false;
        break;
      }
    }
    if (isSequential) {
      penalty += 0.25;
      flags.push('Sequential pattern detected — possible random filling');
    }

    // Check for alternating pattern (e.g., 5,1,5,1)
    let isAlternating = true;
    if (ratings.length >= 4) {
      for (let i = 2; i < ratings.length; i++) {
        if (ratings[i] !== ratings[i-2]) { isAlternating = false; break; }
      }
      if (isAlternating && ratings[0] !== ratings[1]) {
        penalty += 0.20;
        flags.push('Alternating pattern detected — possible random filling');
      }
    }
  }

  // 5. SUBMISSION SPEED CHECK (via timestamp proximity)
  // If submittedAt is available and very close to creation, flag it
  // (We approximate this by checking if timestamp data is available)

  const score = Math.max(0, Math.min(1, 1 - penalty));

  return {
    score: Math.round(score * 100) / 100,
    flags: flags.length > 0 ? flags : ['Response appears genuine'],
    stdDev: Math.round(stdDev * 100) / 100,
    mean: Math.round(mean * 100) / 100,
    uniqueValues: uniqueRatings.size,
  };
}

// ==================== AI INSIGHT ENGINE ====================
function generateAIInsights(analysis) {
  const insights = [];
  const { questionAnalysis, coAttainment, totalResponses, overallAverage } = analysis;

  // 1. Overall Assessment
  const overallPct = (overallAverage / 5) * 100;
  if (overallPct >= 90) {
    insights.push({
      type: 'excellence',
      icon: '🏆',
      title: 'Outstanding Performance',
      description: `With an overall score of ${overallAverage}/5 (${Math.round(overallPct)}%), the course demonstrates exceptional feedback. Students show strong satisfaction across most parameters.`,
      priority: 'low',
    });
  } else if (overallPct >= 75) {
    insights.push({
      type: 'good',
      icon: '✅',
      title: 'Satisfactory Performance',
      description: `Overall score of ${overallAverage}/5 (${Math.round(overallPct)}%) meets the attainment threshold. There are targeted areas where improvement could elevate the experience further.`,
      priority: 'medium',
    });
  } else {
    insights.push({
      type: 'concern',
      icon: '⚠️',
      title: 'Below Threshold — Action Required',
      description: `Overall score of ${overallAverage}/5 (${Math.round(overallPct)}%) is below the 75% attainment threshold. Systematic improvements are needed across teaching methodology and curriculum delivery.`,
      priority: 'high',
    });
  }

  // 2. CO-specific deep analysis
  const lowCOs = coAttainment.filter(co => !co.attained);
  const highCOs = coAttainment.filter(co => co.percentageScore >= 90);

  if (lowCOs.length > 0) {
    for (const co of lowCOs) {
      const reasons = [];
      const actions = [];

      if (co.percentageScore < 50) {
        reasons.push(`Critically low score (${co.percentageScore}%) — students struggle significantly with this outcome`);
        actions.push({
          category: 'Teaching',
          action: 'Restructure the teaching approach with more visual aids, real-world analogies, and step-by-step demonstrations',
        });
        actions.push({
          category: 'Curriculum',
          action: 'Review prerequisite knowledge — students may lack foundational concepts needed for this topic',
        });
        actions.push({
          category: 'Assessment',
          action: 'Introduce formative assessments (quizzes, peer teaching) to identify gaps early',
        });
      } else if (co.percentageScore < 65) {
        reasons.push(`Below-average score (${co.percentageScore}%) — moderate gaps in student understanding`);
        actions.push({
          category: 'Teaching',
          action: 'Supplement lectures with practical examples and case studies to reinforce concepts',
        });
        actions.push({
          category: 'Labs',
          action: 'Add hands-on lab sessions or coding exercises directly mapping to this outcome',
        });
      } else {
        reasons.push(`Marginally below threshold (${co.percentageScore}%) — close to attainment, needs targeted refinement`);
        actions.push({
          category: 'Teaching',
          action: 'Dedicate additional tutorial sessions specifically for the weaker sub-topics',
        });
        actions.push({
          category: 'Resources',
          action: 'Provide supplementary materials, video lectures, and reference reading lists',
        });
      }

      // Identify the weakest question under this CO
      const coQuestions = co.questions || [];
      const weakest = coQuestions.reduce((min, q) => q.averageRating < min.averageRating ? q : min, coQuestions[0]);
      if (weakest) {
        reasons.push(`Weakest area: "${weakest.questionText}" with only ${weakest.averageRating}/5 average`);
      }

      insights.push({
        type: 'co_analysis',
        icon: '🔍',
        title: `${co.code}: ${co.description}`,
        description: `Currently at ${co.percentageScore}% (needs ≥75%). ${reasons.join('. ')}.`,
        reasons,
        actions,
        priority: co.percentageScore < 50 ? 'critical' : co.percentageScore < 65 ? 'high' : 'medium',
        coCode: co.code,
        score: co.percentageScore,
      });
    }
  }

  // 3. Strength recognition
  if (highCOs.length > 0) {
    insights.push({
      type: 'strength',
      icon: '💪',
      title: 'Areas of Excellence',
      description: `${highCOs.map(co => co.code).join(', ')} ${highCOs.length === 1 ? 'shows' : 'show'} strong attainment (${highCOs.map(co => co.percentageScore + '%').join(', ')}). These teaching approaches can be replicated for weaker areas.`,
      priority: 'info',
    });
  }

  // 4. Question-level insights
  const weakQuestions = questionAnalysis.filter(q => q.averageRating < 3.5);
  if (weakQuestions.length > 0) {
    const questionInsights = weakQuestions.map(q => ({
      question: q.questionText,
      rating: q.averageRating,
      co: q.courseOutcome.code,
      suggestion: q.averageRating < 2.5
        ? 'Requires fundamental redesign of teaching approach for this topic'
        : q.averageRating < 3.0
          ? 'Consider adding more practical demonstrations and examples'
          : 'Minor improvements in explanation clarity would help',
    }));

    insights.push({
      type: 'weak_questions',
      icon: '📉',
      title: `${weakQuestions.length} Question${weakQuestions.length > 1 ? 's' : ''} Need Attention`,
      description: `${weakQuestions.length} question${weakQuestions.length > 1 ? 's' : ''} scored below 3.5/5, indicating areas where students feel the course delivery needs improvement.`,
      questions: questionInsights,
      priority: 'high',
    });
  }

  // 5. Response volume analysis
  if (totalResponses < 10) {
    insights.push({
      type: 'sample_size',
      icon: '📊',
      title: 'Low Response Volume',
      description: `Only ${totalResponses} responses received. Results may not be statistically representative. Consider extending the feedback collection period or making participation mandatory.`,
      priority: 'medium',
    });
  }

  // 6. Rating distribution skew analysis
  const allRatings = questionAnalysis.flatMap(q =>
    Object.entries(q.distribution).flatMap(([rating, count]) =>
      Array(count).fill(parseInt(rating))
    )
  );
  if (allRatings.length > 0) {
    const totalRatings = allRatings.length;
    const fiveCount = allRatings.filter(r => r === 5).length;
    const oneCount = allRatings.filter(r => r === 1).length;
    const fivePct = Math.round((fiveCount / totalRatings) * 100);
    const onePct = Math.round((oneCount / totalRatings) * 100);

    if (fivePct > 70) {
      insights.push({
        type: 'skew',
        icon: '📈',
        title: 'Positive Rating Skew Detected',
        description: `${fivePct}% of all ratings are 5/5. This could indicate genuine satisfaction, but also potential acquiescence bias. Cross-reference with reliability scores for accuracy.`,
        priority: 'info',
      });
    }
    if (onePct > 20) {
      insights.push({
        type: 'skew',
        icon: '📉',
        title: 'Notable Negative Feedback Cluster',
        description: `${onePct}% of ratings are 1/5, suggesting a segment of students with significant dissatisfaction. Investigate through qualitative feedback channels.`,
        priority: 'high',
      });
    }
  }

  return insights;
}


// GET /api/analysis/form/:formId - Full analysis for a feedback form
router.get('/form/:formId', authenticate, authorize('ADMIN', 'FACULTY'), async (req, res) => {
  try {
    const formId = parseInt(req.params.formId);

    const form = await prisma.feedbackForm.findUnique({
      where: { id: formId },
      include: {
        subject: { include: { course: true, courseOutcomes: true } },
        questions: { include: { courseOutcome: true, answers: true }, orderBy: { questionOrder: 'asc' } },
        responses: {
          include: {
            answers: true,
          },
        },
        _count: { select: { responses: true } },
      },
    });

    if (!form) return res.status(404).json({ error: 'Form not found.' });

    // If faculty, verify they are assigned to this subject
    if (req.user.role === 'FACULTY') {
      const assignment = await prisma.facultySubject.findFirst({
        where: { facultyId: req.user.id, subjectId: form.subjectId },
      });
      if (!assignment) {
        return res.status(403).json({ error: 'You are not assigned to this subject.' });
      }
    }

    const totalResponses = form._count.responses;

    // ==================== RELIABILITY ENGINE ====================
    const reliabilityResults = form.responses.map(response => {
      const result = calculateReliabilityScore(response);
      return {
        responseId: response.id,
        ...result,
      };
    });

    const avgReliability = reliabilityResults.length > 0
      ? Math.round((reliabilityResults.reduce((s, r) => s + r.score, 0) / reliabilityResults.length) * 100) / 100
      : 0;

    const flaggedResponses = reliabilityResults.filter(r => r.score < 0.7);
    const reliableResponses = reliabilityResults.filter(r => r.score >= 0.7);

    // Build a map of responseId -> reliability score for weighted analysis
    const reliabilityMap = {};
    reliabilityResults.forEach(r => { reliabilityMap[r.responseId] = r.score; });

    // Per-question analysis (both raw and weighted)
    const questionAnalysis = form.questions.map(q => {
      const ratings = q.answers.map(a => a.rating);
      const total = ratings.length;
      const avg = total > 0 ? ratings.reduce((s, r) => s + r, 0) / total : 0;
      const percentage = (avg / 5) * 100;

      // Weighted analysis using reliability scores
      let weightedSum = 0;
      let weightTotal = 0;
      q.answers.forEach(a => {
        // Find which response this answer belongs to
        const response = form.responses.find(r => r.answers.some(ra => ra.id === a.id));
        const weight = response ? (reliabilityMap[response.id] || 0.5) : 0.5;
        weightedSum += a.rating * weight;
        weightTotal += weight;
      });
      const weightedAvg = weightTotal > 0 ? weightedSum / weightTotal : avg;
      const weightedPercentage = (weightedAvg / 5) * 100;

      // Rating distribution
      const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      ratings.forEach(r => { distribution[r]++; });

      const comments = q.answers.filter(a => a.comment).map(a => a.comment);

      return {
        questionId: q.id,
        questionText: q.text,
        questionOrder: q.questionOrder,
        courseOutcome: q.courseOutcome,
        totalAnswers: total,
        averageRating: Math.round(avg * 100) / 100,
        percentageScore: Math.round(percentage * 100) / 100,
        weightedAverageRating: Math.round(weightedAvg * 100) / 100,
        weightedPercentageScore: Math.round(weightedPercentage * 100) / 100,
        distribution,
        comments,
      };
    });

    // CO attainment calculation (using weighted scores)
    const coMap = {};
    questionAnalysis.forEach(qa => {
      const coId = qa.courseOutcome.id;
      if (!coMap[coId]) {
        coMap[coId] = {
          id: coId,
          code: qa.courseOutcome.code,
          description: qa.courseOutcome.description,
          ratings: [],
          weightedRatings: [],
          questions: [],
        };
      }
      coMap[coId].ratings.push(qa.averageRating);
      coMap[coId].weightedRatings.push(qa.weightedAverageRating);
      coMap[coId].questions.push({
        questionId: qa.questionId,
        questionText: qa.questionText,
        averageRating: qa.averageRating,
        percentageScore: qa.percentageScore,
        weightedAverageRating: qa.weightedAverageRating,
        weightedPercentageScore: qa.weightedPercentageScore,
      });
    });

    const coAttainment = Object.values(coMap).map(co => {
      const avg = co.ratings.reduce((s, r) => s + r, 0) / co.ratings.length;
      const percentage = (avg / 5) * 100;
      const weightedAvg = co.weightedRatings.reduce((s, r) => s + r, 0) / co.weightedRatings.length;
      const weightedPercentage = (weightedAvg / 5) * 100;
      return {
        id: co.id,
        code: co.code,
        description: co.description,
        averageRating: Math.round(avg * 100) / 100,
        percentageScore: Math.round(percentage * 100) / 100,
        weightedAverageRating: Math.round(weightedAvg * 100) / 100,
        weightedPercentageScore: Math.round(weightedPercentage * 100) / 100,
        attained: percentage >= 75,
        weightedAttained: weightedPercentage >= 75,
        threshold: 75,
        questions: co.questions,
      };
    });

    // Legacy suggestions for low-scoring areas
    const suggestions = [];
    questionAnalysis.forEach(qa => {
      if (qa.averageRating < 3) {
        suggestions.push({
          questionText: qa.questionText,
          averageRating: qa.averageRating,
          courseOutcome: qa.courseOutcome.code,
          suggestion: `Consider improving teaching methods related to "${qa.questionText}" (CO: ${qa.courseOutcome.code}). Current average is ${qa.averageRating}/5.`,
        });
      }
    });

    coAttainment.forEach(co => {
      if (!co.attained) {
        suggestions.push({
          area: co.code,
          percentageScore: co.percentageScore,
          suggestion: `${co.code} (${co.description}) is below the ${co.threshold}% attainment threshold at ${co.percentageScore}%. Focus on strengthening related topics.`,
        });
      }
    });

    // ==================== AI INSIGHT ENGINE ====================
    const overallAverage = questionAnalysis.length > 0
      ? Math.round((questionAnalysis.reduce((s, q) => s + q.averageRating, 0) / questionAnalysis.length) * 100) / 100
      : 0;

    const aiInsights = generateAIInsights({
      questionAnalysis,
      coAttainment,
      totalResponses,
      overallAverage,
    });

    // Reliability distribution summary
    const reliabilityDistribution = {
      excellent: reliabilityResults.filter(r => r.score >= 0.9).length,
      good: reliabilityResults.filter(r => r.score >= 0.7 && r.score < 0.9).length,
      questionable: reliabilityResults.filter(r => r.score >= 0.4 && r.score < 0.7).length,
      unreliable: reliabilityResults.filter(r => r.score < 0.4).length,
    };

    res.json({
      formId: form.id,
      formTitle: form.title,
      subject: { id: form.subject.id, name: form.subject.name, code: form.subject.code },
      course: { id: form.subject.course.id, name: form.subject.course.name },
      totalResponses,
      questionAnalysis,
      coAttainment,
      suggestions,
      overallAverage,
      // NEW: Reliability Engine data
      reliability: {
        averageScore: avgReliability,
        totalFlagged: flaggedResponses.length,
        totalReliable: reliableResponses.length,
        distribution: reliabilityDistribution,
        details: reliabilityResults,
      },
      // NEW: AI Insight Engine data
      aiInsights,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate analysis.' });
  }
});

// GET /api/analysis/dashboard - Admin dashboard overview
router.get('/dashboard', authenticate, authorize('ADMIN'), async (req, res) => {
  try {
    const totalStudents = await prisma.user.count({ where: { role: 'STUDENT' } });
    const totalFaculty = await prisma.user.count({ where: { role: 'FACULTY' } });
    const totalCourses = await prisma.course.count();
    const totalSubjects = await prisma.subject.count();
    const totalForms = await prisma.feedbackForm.count();
    const activeForms = await prisma.feedbackForm.count({ where: { isActive: true } });
    const totalResponses = await prisma.feedbackResponse.count();

    // Recent forms with response counts
    const recentForms = await prisma.feedbackForm.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        subject: { include: { course: true } },
        _count: { select: { responses: true } },
      },
    });

    res.json({
      stats: {
        totalStudents,
        totalFaculty,
        totalCourses,
        totalSubjects,
        totalForms,
        activeForms,
        totalResponses,
      },
      recentForms,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch dashboard data.' });
  }
});

// GET /api/analysis/faculty-dashboard - Faculty dashboard
router.get('/faculty-dashboard', authenticate, authorize('FACULTY'), async (req, res) => {
  try {
    const assignments = await prisma.facultySubject.findMany({
      where: { facultyId: req.user.id },
      include: {
        subject: {
          include: {
            course: true,
            courseOutcomes: true,
            feedbackForms: {
              include: { _count: { select: { responses: true } } },
            },
          },
        },
      },
    });

    res.json({
      subjects: assignments.map(a => ({
        ...a.subject,
        totalForms: a.subject.feedbackForms.length,
        totalResponses: a.subject.feedbackForms.reduce((s, f) => s + f._count.responses, 0),
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to fetch faculty dashboard.' });
  }
});

module.exports = router;
