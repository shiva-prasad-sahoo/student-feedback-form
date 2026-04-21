import { useState, useEffect } from 'react';
import api from '../../utils/api';

export default function AdminCourses() {
  const [courses, setCourses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [faculty, setFaculty] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [showCOModal, setShowCOModal] = useState(false);
  const [courseForm, setCourseForm] = useState({ code: '', name: '' });
  const [subjectForm, setSubjectForm] = useState({ code: '', name: '', semester: 1, courseId: '' });
  const [coForm, setCOForm] = useState({ code: '', description: '', subjectId: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [c, s, f] = await Promise.all([
        api.get('/courses'),
        api.get('/courses/subjects/all'),
        api.get('/users?role=FACULTY'),
      ]);
      setCourses(c);
      setSubjects(s);
      setFaculty(f);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const createCourse = async () => {
    try {
      await api.post('/courses', courseForm);
      setShowCourseModal(false);
      setCourseForm({ code: '', name: '' });
      setSuccess('Course created!');
      loadData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError(err.message); }
  };

  const createSubject = async () => {
    try {
      await api.post('/courses/subjects', { ...subjectForm, courseId: parseInt(subjectForm.courseId), semester: parseInt(subjectForm.semester) });
      setShowSubjectModal(false);
      setSubjectForm({ code: '', name: '', semester: 1, courseId: '' });
      setSuccess('Subject created!');
      loadData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError(err.message); }
  };

  const createCO = async () => {
    try {
      await api.post('/courses/outcomes', { ...coForm, subjectId: parseInt(coForm.subjectId) });
      setShowCOModal(false);
      setCOForm({ code: '', description: '', subjectId: '' });
      setSuccess('Course Outcome created!');
      loadData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError(err.message); }
  };

  const assignFaculty = async (subjectId, facultyId) => {
    try {
      await api.post(`/courses/subjects/${subjectId}/assign-faculty`, { facultyId: parseInt(facultyId) });
      setSuccess('Faculty assigned!');
      loadData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError(err.message); setTimeout(() => setError(''), 3000); }
  };

  if (loading) return <div className="spinner"></div>;

  return (
    <div>
      <div className="page-header">
        <h2>Courses & Course Outcomes</h2>
        <p>Manage courses, subjects, COs, and faculty assignments</p>
      </div>

      {success && <div className="alert alert-success">✅ {success}</div>}
      {error && <div className="alert alert-error">⚠️ {error}</div>}

      <div className="actions-bar">
        <button className="btn btn-primary btn-sm" onClick={() => setShowCourseModal(true)}>+ Course</button>
        <button className="btn btn-primary btn-sm" onClick={() => setShowSubjectModal(true)}>+ Subject</button>
        <button className="btn btn-primary btn-sm" onClick={() => setShowCOModal(true)}>+ Course Outcome</button>
      </div>

      {/* Subjects Table */}
      <div className="data-table-wrapper mb-24">
        <table className="data-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Code</th>
              <th>Course</th>
              <th>Sem</th>
              <th>COs</th>
              <th>Faculty</th>
              <th>Assign Faculty</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map(s => (
              <tr key={s.id}>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{s.name}</td>
                <td><span className="badge badge-info">{s.code}</span></td>
                <td>{s.course?.name}</td>
                <td>{s.semester}</td>
                <td>
                  {s.courseOutcomes?.map(co => (
                    <span key={co.id} className="badge badge-success" style={{ marginRight: '4px', marginBottom: '4px' }}>{co.code}</span>
                  ))}
                </td>
                <td>
                  {s.facultyAssigns?.map(fa => (
                    <span key={fa.id} style={{ fontSize: '0.8125rem' }}>{fa.faculty?.name}</span>
                  ))}
                </td>
                <td>
                  <select className="form-select" style={{ minWidth: '150px', padding: '6px 10px', fontSize: '0.8125rem' }}
                    onChange={e => { if (e.target.value) assignFaculty(s.id, e.target.value); e.target.value = ''; }}
                    defaultValue="">
                    <option value="">Assign...</option>
                    {faculty.map(f => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modals */}
      {showCourseModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCourseModal(false)}>
          <div className="modal-content">
            <div className="modal-header"><h3>Create Course</h3><button className="modal-close" onClick={() => setShowCourseModal(false)}>×</button></div>
            <div className="form-group">
              <label className="form-label">Course Code</label>
              <input className="form-input" placeholder="e.g., CS" value={courseForm.code} onChange={e => setCourseForm({ ...courseForm, code: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Course Name</label>
              <input className="form-input" placeholder="e.g., Computer Science" value={courseForm.name} onChange={e => setCourseForm({ ...courseForm, name: e.target.value })} />
            </div>
            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowCourseModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createCourse}>Create</button>
            </div>
          </div>
        </div>
      )}

      {showSubjectModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowSubjectModal(false)}>
          <div className="modal-content">
            <div className="modal-header"><h3>Create Subject</h3><button className="modal-close" onClick={() => setShowSubjectModal(false)}>×</button></div>
            <div className="form-group">
              <label className="form-label">Subject Code</label>
              <input className="form-input" placeholder="e.g., CS301" value={subjectForm.code} onChange={e => setSubjectForm({ ...subjectForm, code: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Subject Name</label>
              <input className="form-input" placeholder="e.g., Data Structures" value={subjectForm.name} onChange={e => setSubjectForm({ ...subjectForm, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Semester</label>
              <input className="form-input" type="number" min="1" max="8" value={subjectForm.semester} onChange={e => setSubjectForm({ ...subjectForm, semester: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Course</label>
              <select className="form-select" value={subjectForm.courseId} onChange={e => setSubjectForm({ ...subjectForm, courseId: e.target.value })}>
                <option value="">Select course...</option>
                {courses.map(c => <option key={c.id} value={c.id}>{c.name} ({c.code})</option>)}
              </select>
            </div>
            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowSubjectModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createSubject}>Create</button>
            </div>
          </div>
        </div>
      )}

      {showCOModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowCOModal(false)}>
          <div className="modal-content">
            <div className="modal-header"><h3>Create Course Outcome</h3><button className="modal-close" onClick={() => setShowCOModal(false)}>×</button></div>
            <div className="form-group">
              <label className="form-label">Subject</label>
              <select className="form-select" value={coForm.subjectId} onChange={e => setCOForm({ ...coForm, subjectId: e.target.value })}>
                <option value="">Select subject...</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">CO Code</label>
              <input className="form-input" placeholder="e.g., CO1" value={coForm.code} onChange={e => setCOForm({ ...coForm, code: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-textarea" placeholder="CO description..." value={coForm.description} onChange={e => setCOForm({ ...coForm, description: e.target.value })} />
            </div>
            <div className="flex-row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowCOModal(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={createCO}>Create</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
