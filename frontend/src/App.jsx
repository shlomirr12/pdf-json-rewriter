import React, { useMemo, useState } from 'react';

const API_BASE_URL = 'http://localhost:3001';

function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function FileDropzone({ label, hint, accept, file, onFileSelect }) {
  const [isDragging, setIsDragging] = useState(false);

  function handleFiles(files) {
    const selectedFile = files?.[0];
    if (selectedFile) onFileSelect(selectedFile);
  }

  return (
    <label
      className={`dropzone ${isDragging ? 'dropzone--active' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        handleFiles(event.dataTransfer.files);
      }}
    >
      <input
        type="file"
        accept={accept}
        onChange={(event) => handleFiles(event.target.files)}
        hidden
      />
      <div className="dropzone__title">{label}</div>
      <div className="dropzone__hint">{hint}</div>
      {file ? <div className="dropzone__file">{file.name}</div> : null}
    </label>
  );
}

export default function App() {
  const [jsonFile, setJsonFile] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [innerJsonPreview, setInnerJsonPreview] = useState(null);
  const [pdfFieldPath, setPdfFieldPath] = useState('-');
  const [currentPdfBytes, setCurrentPdfBytes] = useState(null);
  const [resultJsonText, setResultJsonText] = useState('');
  const [resultFileName, setResultFileName] = useState('');
  const [isInspecting, setIsInspecting] = useState(false);
  const [isRewriting, setIsRewriting] = useState(false);
  const [message, setMessage] = useState('Upload json and the new PDF');
  const [error, setError] = useState('');

  const canRewrite = Boolean(jsonFile && pdfFile);

  const newPdfDisplaySize = useMemo(() => {
    if (!pdfFile) return '-';
    return formatBytes(pdfFile.size);
  }, [pdfFile]);

  async function inspectJson(file) {
    const formData = new FormData();
    formData.append('jsonFile', file);

    const response = await fetch(`${API_BASE_URL}/api/inspect-json`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || 'Failed to inspect JSON file.');
    }

    return response.json();
  }

  async function handleJsonSelect(file) {
    try {
      setError('');
      setIsInspecting(true);
      setResultJsonText('');
      setResultFileName('');

      const inspection = await inspectJson(file);
      setJsonFile(file);
      setInnerJsonPreview(inspection.innerJsonPreview);
      setPdfFieldPath(Array.isArray(inspection.pdfFieldPath) ? inspection.pdfFieldPath.join(' → ') : '-');
      setCurrentPdfBytes(inspection.currentPdfSizeBytes ?? null);
      setMessage(`נטען JSON תקין: ${file.name}`);
    } catch (err) {
      setJsonFile(null);
      setInnerJsonPreview(null);
      setPdfFieldPath('-');
      setCurrentPdfBytes(null);
      setError(err instanceof Error ? err.message : 'Json load failed');
    } finally {
      setIsInspecting(false);
    }
  }

  function handlePdfSelect(file) {
    setError('');
    setPdfFile(file);
    setMessage(`New pdf seccessfuly loaded ${file.name}`);
  }

  async function handleRewrite() {
    try {
      if (!jsonFile) throw new Error('Json source missing');
      if (!pdfFile) throw new Error('New PDF is loaded');

      setError('');
      setIsRewriting(true);

      const formData = new FormData();
      formData.append('jsonFile', jsonFile);
      formData.append('pdfFile', pdfFile);

      const response = await fetch(`${API_BASE_URL}/api/rewrite-json`, {
        method: 'POST',
        body: formData,
      });

      const text = await response.text();

      if (!response.ok) {
        try {
          const payload = JSON.parse(text);
          throw new Error(payload.error || payload.details || 'Server error');
        } catch {
          throw new Error('Server error');
        }
      }

      const disposition = response.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="?([^\"]+)"?/i);
      const fileName = match?.[1] || `rewritten-${jsonFile.name}`;

      setResultJsonText(text);
      setResultFileName(fileName);
      setMessage('Updated json seccessfuly created');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pdf replacment failed');
    } finally {
      setIsRewriting(false);
    }
  }

  function handleDownload() {
    if (!resultJsonText) return;
    const blob = new Blob([resultJsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = resultFileName || 'rewritten.json';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleReset() {
    setJsonFile(null);
    setPdfFile(null);
    setInnerJsonPreview(null);
    setPdfFieldPath('-');
    setCurrentPdfBytes(null);
    setResultJsonText('');
    setResultFileName('');
    setError('');
    setMessage('System has reastarted, you can try again');
  }

  return (
    <div className="page">
      <div className="container">
        <div className="hero">
          <div>
            <h1>PDF JSON Rewriter</h1>
            <p>
            Upload JSON containing Base64, let the server recognize the inner PDF, upload a new PDF, and get a new JSON to download.
            </p>
          </div>
          <button className="button button--secondary" onClick={handleReset}>Reset</button>
        </div>

        <div className="grid grid--top">
          <div className="card">
            <div className="card__title">Upload files</div>
            <div className="card__body">
              <div className="dropzone-grid">
                <FileDropzone
                  label="Source JSON"
                  hint={isInspecting ? 'Checking JSON structure...' : 'Drag JSON or click to select'}
                  accept=".json,application/json"
                  file={jsonFile}
                  onFileSelect={handleJsonSelect}
                />
                <FileDropzone
                  label="Replacement PDF"
                  hint="Drag a new PDF or click to select"
                  accept=".pdf,application/pdf"
                  file={pdfFile}
                  onFileSelect={handlePdfSelect}
                />
              </div>

              <div className="actions">
                <button className="button" onClick={handleRewrite} disabled={!canRewrite || isRewriting || isInspecting}>
                  {isRewriting ? 'Rewriting...' : 'Rewrite JSON with new PDF'}
                </button>
                <button className="button button--secondary" onClick={handleDownload} disabled={!resultJsonText}>
                  Download new JSON
                </button>
              </div>

              {error ? <div className="alert alert--error">{error}</div> : null}
              {!error && message ? <div className="alert alert--success">{message}</div> : null}
            </div>
          </div>

          <div className="card">
            <div className="card__title">Detected structure</div>
            <div className="card__body stats">
              <div className="stat"><span>Source file</span><strong>{jsonFile?.name || '-'}</strong></div>
              <div className="stat"><span>PDF field path</span><strong>{pdfFieldPath}</strong></div>
              <div className="stat"><span>Current PDF size</span><strong>{formatBytes(currentPdfBytes)}</strong></div>
              <div className="stat"><span>New PDF size</span><strong>{newPdfDisplaySize}</strong></div>
              <div className="stat"><span>Output file</span><strong>{resultFileName || '-'}</strong></div>
            </div>
          </div>
        </div>

        <div className="grid grid--bottom">
          <div className="card">
            <div className="card__title">Decoded inner JSON preview</div>
            <div className="card__body">
              <pre className="codeblock">{innerJsonPreview ? JSON.stringify(innerJsonPreview, null, 2) : 'No JSON inspected yet.'}</pre>
            </div>
          </div>

          <div className="card">
            <div className="card__title">Rewritten output preview</div>
            <div className="card__body">
              <pre className="codeblock">{resultJsonText || 'No rewritten output yet.'}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
