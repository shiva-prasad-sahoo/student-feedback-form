import { useState, useRef } from 'react';
import api from '../../utils/api';

export default function AdminUpload() {
  const [uploading, setUploading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [uploadType, setUploadType] = useState('students');
  const [result, setResult] = useState(null);
  const [scanResult, setScanResult] = useState(null);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef(null);

  const handleUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    setError('');
    setResult(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const data = await api.post(`/upload/${uploadType}`, formData);
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleScanFolder = async () => {
    setScanning(true);
    setError('');
    setScanResult(null);
    try {
      const data = await api.post('/upload/scan-folder');
      setScanResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  return (
    <div>
      <div className="page-header">
        <h2>Import Data</h2>
        <p>Upload spreadsheets or scan the uploads folder to bulk import data</p>
      </div>

      {error && <div className="alert alert-error">⚠️ {error}</div>}

      <div className="grid-2 mb-24">
        {/* Upload Section */}
        <div className="card">
          <h3 style={{ fontSize: '1.125rem', marginBottom: '16px' }}>📤 Upload Spreadsheet</h3>

          <div className="form-group">
            <label className="form-label">Import Type</label>
            <select className="form-select" value={uploadType} onChange={e => setUploadType(e.target.value)}>
              <option value="students">Students</option>
              <option value="courses">Courses & Subjects</option>
              <option value="course-outcomes">Course Outcomes</option>
            </select>
          </div>

          <div
            className={`upload-area ${dragging ? 'dragging' : ''}`}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={() => setDragging(false)}
            onClick={() => fileRef.current?.click()}
          >
            <div style={{ fontSize: '3rem' }}>📁</div>
            <h3>Drop file here or click to browse</h3>
            <p>Supports .xlsx, .xls, .csv files (max 10MB)</p>
          </div>

          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            style={{ display: 'none' }}
            onChange={e => handleUpload(e.target.files[0])}
          />

          {uploading && (
            <div className="text-center mt-24">
              <div className="spinner"></div>
              <p style={{ color: 'var(--text-muted)' }}>Processing file...</p>
            </div>
          )}

          {result && (
            <div className="alert alert-success mt-24">
              ✅ {result.message}
              {result.errors?.length > 0 && (
                <div style={{ marginTop: '8px', fontSize: '0.75rem', color: 'var(--accent-warning)' }}>
                  {result.errors.slice(0, 5).map((e, i) => <div key={i}>⚠️ {e}</div>)}
                  {result.errors.length > 5 && <div>...and {result.errors.length - 5} more</div>}
                </div>
              )}
            </div>
          )}

          {/* Format Guide */}
          <div className="card mt-24" style={{ background: 'var(--bg-input)', padding: '16px' }}>
            <h4 style={{ fontSize: '0.8125rem', marginBottom: '12px', color: 'var(--accent-info)' }}>📋 Expected Column Format</h4>
            {uploadType === 'students' && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                <code style={{ display: 'block', padding: '8px', background: 'var(--bg-primary)', borderRadius: '4px', marginBottom: '8px' }}>
                  Name | Email | RegistrationNumber
                </code>
                <p>Default password: <strong>student123</strong></p>
              </div>
            )}
            {uploadType === 'courses' && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                <code style={{ display: 'block', padding: '8px', background: 'var(--bg-primary)', borderRadius: '4px' }}>
                  CourseCode | CourseName | SubjectCode | SubjectName | Semester
                </code>
              </div>
            )}
            {uploadType === 'course-outcomes' && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                <code style={{ display: 'block', padding: '8px', background: 'var(--bg-primary)', borderRadius: '4px' }}>
                  SubjectCode | COCode | Description
                </code>
              </div>
            )}
          </div>
        </div>

        {/* Scan Folder Section */}
        <div className="card">
          <h3 style={{ fontSize: '1.125rem', marginBottom: '16px' }}>🔍 Scan Uploads Folder</h3>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
            Automatically scan the <code style={{ color: 'var(--accent-primary)' }}>server/uploads/</code> folder for spreadsheet files
            and import all data based on auto-detected column types.
          </p>

          <div className="alert alert-info mb-24">
            ℹ️ Place your .xlsx, .xls, or .csv files in the <strong>server/uploads/</strong> folder, then click scan.
            The system will auto-detect whether each sheet contains students, courses, or course outcomes.
          </div>

          <button
            className="btn btn-primary btn-lg"
            style={{ width: '100%', justifyContent: 'center' }}
            onClick={handleScanFolder}
            disabled={scanning}
          >
            {scanning ? 'Scanning...' : '🔍 Scan & Import All Files'}
          </button>

          {scanning && (
            <div className="text-center mt-24">
              <div className="spinner"></div>
              <p style={{ color: 'var(--text-muted)' }}>Scanning folder and importing data...</p>
            </div>
          )}

          {scanResult && (
            <div className="mt-24">
              <div className="alert alert-success">✅ {scanResult.message}</div>
              {scanResult.results?.map((file, i) => (
                <div key={i} className="card mb-12" style={{ padding: '14px', background: 'var(--bg-input)' }}>
                  <strong style={{ fontSize: '0.875rem' }}>📄 {file.fileName}</strong>
                  {file.error ? (
                    <p style={{ color: 'var(--accent-danger)', fontSize: '0.8125rem' }}>Error: {file.error}</p>
                  ) : (
                    file.sheets?.map((sheet, j) => (
                      <div key={j} style={{ marginTop: '8px', fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                        <span className="badge badge-info" style={{ marginRight: '8px' }}>{sheet.importType}</span>
                        Sheet "{sheet.sheetName}": {sheet.imported} imported, {sheet.skipped} skipped ({sheet.rowCount} rows)
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
