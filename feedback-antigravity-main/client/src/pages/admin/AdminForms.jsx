import { useState, useEffect } from 'react';
import api from '../../utils/api';

export default function AdminForms() {
  const [forms, setForms] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ title: '', description: '', subjectId: '', questions: [{ text: '', courseOutcomeId: '' }] });
  const [subjectCOs, setSubjectCOs] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [formsData, subjectsData] = await Promise.all([
        api.get('/feedback/forms'),
        api.get('/courses/subjects/all'),
      ]);
      setForms(formsData);
      setSubjects(subjectsData);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubjectChange = async (subjectId) => {
    setFormData({ ...formData, subjectId });
    if (subjectId) {
      try {
        const cos = await api.get(`/courses/outcomes/${subjectId}`);
        setSubjectCOs(cos);
      } catch (err) {
        console.error(err);
      }
    } else {
      setSubjectCOs([]);
    }
  };

  const addQuestion = () => {
    setFormData({
      ...formData,
      questions: [...formData.questions, { text: '', courseOutcomeId: '' }],
    });
  };

  const removeQuestion = (idx) => {
    setFormData({
      ...formData,
      questions: formData.questions.filter((_, i) => i !== idx),
    });
  };

  const updateQuestion = (idx, field, value) => {
    const updated = [...formData.questions];
    updated[idx][field] = value;
    setFormData({ ...formData, questions: updated });
  };

  const handleCreate = async () => {
    setError('');
    try {
      if (!formData.title || !formData.subjectId) {
        setError('Title and subject are required.');
        return;
      }
      const invalidQs = formData.questions.filter(q => !q.text || !q.courseOutcomeId);
      if (invalidQs.length > 0) {
        setError('All questions must have text and a mapped CO.');
        return;
      }

      await api.post('/feedback/forms', {
        title: formData.title,
        description: formData.description,
        subjectId: parseInt(formData.subjectId),
        questions: formData.questions.map(q => ({
          text: q.text,
          courseOutcomeId: parseInt(q.courseOutcomeId),
        })),
      });

      setSuccess('Form created successfully!');
      setShowModal(false);
      setFormData({ title: '', description: '', subjectId: '', questions: [{ text: '', courseOutcomeId: '' }] });
      loadData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleForm = async (id) => {
    try {
      await api.put(`/feedback/forms/${id}/toggle`);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const deleteForm = async (id) => {
    if (!confirm('Are you sure you want to delete this form and all its responses?')) return;
    try {
      await api.delete(`/feedback/forms/${id}`);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="spinner"></div>;

  return (
    <div>
      <div className="page-header">
        <div className="flex-between">
          <div>
            <h2>Feedback Forms</h2>
            <p>Create and manage feedback forms with CO mappings</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Create Form</button>
        </div>
      </div>

      {success && <div className="alert alert-success">✅ {success}</div>}

      {forms.length > 0 ? (
        <div className="data-table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Subject</th>
                <th>Questions</th>
                <th>Responses</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {forms.map(form => (
                <tr key={form.id}>
                  <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{form.title}</td>
                  <td>{form.subject?.name} <span style={{ color: 'var(--text-muted)' }}>({form.subject?.code})</span></td>
                  <td>{form.questions?.length || 0}</td>
                  <td>{form._count?.responses || 0}</td>
                  <td>
                    <span className={`badge ${form.isActive ? 'badge-success' : 'badge-danger'}`}>
                      {form.isActive ? 'Active' : 'Closed'}
                    </span>
                  </td>
                  <td>
                    <div className="flex-row gap-8">
                      <button className="btn btn-secondary btn-sm" onClick={() => toggleForm(form.id)}>
                        {form.isActive ? 'Close' : 'Open'}
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => deleteForm(form.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">
          <h3>No feedback forms yet</h3>
          <p>Create your first feedback form to start collecting responses.</p>
        </div>
      )}

      {/* Create Form Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal-content" style={{ maxWidth: '700px' }}>
            <div className="modal-header">
              <h3>Create Feedback Form</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>

            {error && <div className="alert alert-error">⚠️ {error}</div>}

            <div className="form-group">
              <label className="form-label">Form Title</label>
              <input className="form-input" placeholder="e.g., Mid-Semester Feedback" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} />
            </div>

            <div className="form-group">
              <label className="form-label">Description (Optional)</label>
              <textarea className="form-textarea" placeholder="Brief description of the form..." value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })} />
            </div>

            <div className="form-group">
              <label className="form-label">Subject</label>
              <select className="form-select" value={formData.subjectId} onChange={e => handleSubjectChange(e.target.value)}>
                <option value="">Select a subject...</option>
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                ))}
              </select>
            </div>

            {subjectCOs.length > 0 && (
              <>
                <h4 style={{ fontSize: '0.9375rem', marginBottom: '16px' }}>Questions (mapped to COs)</h4>
                {formData.questions.map((q, idx) => (
                  <div key={idx} className="card mb-12" style={{ padding: '16px' }}>
                    <div className="flex-between mb-12">
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Question {idx + 1}</span>
                      {formData.questions.length > 1 && (
                        <button className="btn btn-danger btn-sm" onClick={() => removeQuestion(idx)}>Remove</button>
                      )}
                    </div>
                    <div className="form-group">
                      <input className="form-input" placeholder="Question text..." value={q.text} onChange={e => updateQuestion(idx, 'text', e.target.value)} />
                    </div>
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <select className="form-select" value={q.courseOutcomeId} onChange={e => updateQuestion(idx, 'courseOutcomeId', e.target.value)}>
                        <option value="">Map to Course Outcome...</option>
                        {subjectCOs.map(co => (
                          <option key={co.id} value={co.id}>{co.code} — {co.description}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
                <button className="btn btn-secondary btn-sm mb-24" onClick={addQuestion}>+ Add Question</button>
              </>
            )}

            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleCreate}>Create Form</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
