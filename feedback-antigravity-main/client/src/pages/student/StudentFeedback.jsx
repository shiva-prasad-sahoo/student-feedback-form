import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../utils/api';

export default function StudentFeedback() {
  const { formId } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(null);
  const [answers, setAnswers] = useState({});
  const [comments, setComments] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    loadForm();
  }, [formId]);

  const loadForm = async () => {
    try {
      const data = await api.get(`/feedback/forms/${formId}`);
      if (data.hasSubmitted) {
        setError('You have already submitted feedback for this form.');
      }
      setForm(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRating = (questionId, rating) => {
    setAnswers(prev => ({ ...prev, [questionId]: rating }));
  };

  const handleComment = (questionId, comment) => {
    setComments(prev => ({ ...prev, [questionId]: comment }));
  };

  const handleSubmit = async () => {
    if (!form) return;
    
    // Validate all questions are answered
    const unanswered = form.questions.filter(q => !answers[q.id]);
    if (unanswered.length > 0) {
      setError(`Please answer all questions. ${unanswered.length} question(s) remaining.`);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const payload = {
        answers: form.questions.map(q => ({
          questionId: q.id,
          rating: answers[q.id],
          comment: comments[q.id] || null,
        })),
      };
      await api.post(`/feedback/submit/${formId}`, payload);
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="spinner"></div>;

  if (success) {
    return (
      <div className="text-center" style={{ paddingTop: '80px' }}>
        <div style={{ fontSize: '4rem', marginBottom: '16px' }}>🎉</div>
        <h2 style={{ marginBottom: '8px' }}>Thank You!</h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
          Your feedback has been submitted anonymously.
        </p>
        <button className="btn btn-primary" onClick={() => navigate('/student')}>
          ← Back to Dashboard
        </button>
      </div>
    );
  }

  if (!form) {
    return <div className="alert alert-error">Form not found.</div>;
  }

  const answeredCount = Object.keys(answers).length;
  const totalQuestions = form.questions?.length || 0;
  const progress = totalQuestions > 0 ? (answeredCount / totalQuestions) * 100 : 0;

  return (
    <div>
      <div className="page-header">
        <button className="btn btn-secondary btn-sm mb-12" onClick={() => navigate('/student')}>← Back</button>
        <h2>{form.title}</h2>
        <p>{form.subject?.name} — {form.subject?.course?.name}</p>
      </div>

      {form.description && (
        <div className="alert alert-info mb-24">ℹ️ {form.description}</div>
      )}

      {error && <div className="alert alert-error mb-24">⚠️ {error}</div>}

      {/* Progress */}
      <div className="card mb-24">
        <div className="flex-between mb-12">
          <span style={{ fontSize: '0.8125rem', fontWeight: 600 }}>Progress</span>
          <span style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>{answeredCount}/{totalQuestions}</span>
        </div>
        <div className="progress-bar">
          <div
            className={`progress-fill ${progress === 100 ? 'success' : ''}`}
            style={{ width: `${progress}%` }}
          ></div>
        </div>
      </div>

      {/* Questions */}
      {!form.hasSubmitted && form.questions?.map((q, idx) => (
        <div key={q.id} className="card mb-24" style={{ borderLeft: answers[q.id] ? '3px solid var(--accent-success)' : '3px solid var(--border-subtle)' }}>
          <div className="flex-between mb-12">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Question {idx + 1}</span>
            <span className="badge badge-info">{q.courseOutcome?.code}</span>
          </div>
          <p style={{ fontWeight: 500, marginBottom: '16px', fontSize: '0.9375rem' }}>{q.text}</p>

          <div style={{ marginBottom: '12px' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '8px', display: 'block' }}>
              Rate: 1 (Poor) — 5 (Excellent)
            </span>
            <div className="likert-group">
              {[1, 2, 3, 4, 5].map(rating => (
                <div
                  key={rating}
                  className={`likert-option ${answers[q.id] === rating ? 'selected' : ''}`}
                  onClick={() => handleRating(q.id, rating)}
                >
                  {rating}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="form-label" style={{ fontSize: '0.6875rem' }}>Comment (Optional)</label>
            <textarea
              className="form-textarea"
              style={{ minHeight: '60px' }}
              placeholder="Any additional comments..."
              value={comments[q.id] || ''}
              onChange={e => handleComment(q.id, e.target.value)}
            />
          </div>
        </div>
      ))}

      {!form.hasSubmitted && (
        <div style={{ textAlign: 'center', padding: '24px 0' }}>
          <button
            className="btn btn-primary btn-lg"
            onClick={handleSubmit}
            disabled={submitting || answeredCount < totalQuestions}
          >
            {submitting ? 'Submitting...' : `Submit Feedback (${answeredCount}/${totalQuestions})`}
          </button>
        </div>
      )}
    </div>
  );
}
