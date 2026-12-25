import { useMemo, useRef, useState } from 'react';
import Modal from './Modal';
import {
  CloseIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  UploadIcon,
} from './Icons';
import { bulkCreateEvents } from '../api';
import { extractErrorMessage } from '../api/client';
import { STATUS_LABELS } from '../utils/constants';
import { formatTime12h } from '../utils/dateUtils';
import { parseEventsSpreadsheet } from '../utils/excelImport';
import sampleExcelUrl from '../assets/social_sample.xlsx?url';

export default function ExcelImportModal({
  client,
  onImported,
  onClose,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [parsedRows, setParsedRows] = useState([]);
  const [parseError, setParseError] = useState('');
  const [serverError, setServerError] = useState('');
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const clientRange = useMemo(
    () =>
      client
        ? { startDate: client.startDate, endDate: client.endDate }
        : null,
    [client]
  );

  const validRows = useMemo(
    () => parsedRows.filter((row) => row.isValid),
    [parsedRows]
  );
  const invalidRows = useMemo(
    () => parsedRows.filter((row) => !row.isValid),
    [parsedRows]
  );

  async function processFile(file) {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext)) {
      setParseError('Please select a valid .xlsx, .xls, or .csv file.');
      setSelectedFile(null);
      setParsedRows([]);
      return;
    }

    setParsing(true);
    setParseError('');
    setServerError('');
    try {
      const rows = await parseEventsSpreadsheet(file, clientRange);
      setSelectedFile(file);
      setParsedRows(rows);
    } catch (err) {
      setSelectedFile(null);
      setParsedRows([]);
      setParseError(
        err?.message || 'Could not read the uploaded Excel file.'
      );
    } finally {
      setParsing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    processFile(file);
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    processFile(file);
  }

  function handleResetFile() {
    setSelectedFile(null);
    setParsedRows([]);
    setParseError('');
    setServerError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleImport() {
    if (validRows.length === 0 || importing) return;
    setImporting(true);
    setServerError('');
    try {
      const payload = validRows.map((row) => ({
        rowNumber: row.rowNumber,
        date: row.date,
        time: row.time || null,
        type: row.type,
        customName: row.type === 'OTHER' ? row.customName : null,
        title: row.title,
        concept: row.concept,
        notes: row.notes || null,
        link: row.link || null,
        status: row.status || 'NOT_STARTED',
      }));

      const result = await bulkCreateEvents(client.id, payload);
      onImported(result, invalidRows.length);
    } catch (err) {
      setServerError(
        extractErrorMessage(err, 'Failed to import events from Excel.')
      );
      setImporting(false);
    }
  }

  return (
    <Modal
      title="Import Events from Excel"
      size="lg"
      onClose={importing ? () => {} : onClose}
      footer={
        <div className="modal-footer split">
          <a
            href={sampleExcelUrl}
            download="social_sample.xlsx"
            className="btn btn-excel"
            style={{ textDecoration: 'none' }}
          >
            <DownloadIcon size={14} />
            Sample Template
          </a>

          <div className="modal-footer-right">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={importing}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleImport}
              disabled={importing || parsing || validRows.length === 0}
            >
              {importing
                ? 'Importing...'
                : validRows.length > 0
                  ? `Import ${validRows.length} ${validRows.length === 1 ? 'Event' : 'Events'}`
                  : 'Import Events'}
            </button>
          </div>
        </div>
      }
    >
      <div className="excel-import-meta">
        <div>
          <span className="excel-import-client">
            Importing for <strong>{client?.name}</strong> ({client?.startDate}{' '}
            to {client?.endDate})
          </span>
          <p className="excel-import-hint">
            Required: <strong>Date</strong>, <strong>Type</strong>,{' '}
            <strong>Custom Name</strong> (if OTHER), <strong>Title</strong>,{' '}
            <strong>Concept</strong>. Optional (saved if filled):{' '}
            <strong>Time</strong>, <strong>Notes</strong>, <strong>Link</strong>,{' '}
            <strong>Status</strong> (defaults to Not Started).
          </p>
        </div>
      </div>

      {parseError && <div className="form-alert">{parseError}</div>}
      {serverError && <div className="form-alert">{serverError}</div>}

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        onChange={handleFileChange}
        style={{ display: 'none' }}
        aria-label="Choose Excel or CSV file"
      />

      {!selectedFile ? (
        <button
          type="button"
          className={`excel-dropzone ${isDragging ? 'dragging' : ''}`}
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          disabled={parsing}
        >
          <div className="excel-dropzone-icon">
            <UploadIcon size={22} />
          </div>
          <div className="excel-dropzone-title">
            {parsing
              ? 'Reading file...'
              : 'Click to upload or drag & drop Excel file'}
          </div>
          <div className="excel-dropzone-sub">
            Supports .xlsx, .xls, and .csv files (max 500 rows)
          </div>
        </button>
      ) : (
        <div className="excel-preview-section">
          <div className="excel-file-bar">
            <div className="excel-file-info">
              <FileSpreadsheetIcon size={16} />
              <span className="excel-file-name">{selectedFile.name}</span>
              <div className="excel-summary-badges">
                <span className="excel-badge total">
                  {parsedRows.length} rows
                </span>
                <span className="excel-badge valid">
                  {validRows.length} valid
                </span>
                {invalidRows.length > 0 && (
                  <span className="excel-badge invalid">
                    {invalidRows.length} skipped (errors)
                  </span>
                )}
              </div>
            </div>
            <div className="excel-file-actions">
              <button
                type="button"
                className="btn btn-secondary excel-change-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={importing}
              >
                Change File
              </button>
              <button
                type="button"
                className="btn-icon"
                title="Remove file"
                aria-label="Remove file"
                onClick={handleResetFile}
                disabled={importing}
              >
                <CloseIcon size={15} />
              </button>
            </div>
          </div>

          <div className="excel-table-wrap">
            <table className="excel-preview-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Type</th>
                  <th>Title</th>
                  <th>Concept</th>
                  <th>Notes</th>
                  <th>Link</th>
                  <th>Event Status</th>
                </tr>
              </thead>
              <tbody>
                {parsedRows.map((row) => (
                  <tr
                    key={row.rowNumber}
                    className={row.isValid ? 'row-valid' : 'row-invalid'}
                  >
                    <td>{row.rowNumber}</td>
                    <td>
                      {row.isValid ? (
                        <span className="excel-row-pill ok">Ready</span>
                      ) : (
                        <span
                          className="excel-row-pill err"
                          title={row.errors.join(' • ')}
                        >
                          Error
                        </span>
                      )}
                    </td>
                    <td className="nowrap">{row.date || row.rawDate || '—'}</td>
                    <td className="nowrap">
                      {row.time ? formatTime12h(row.time) : '—'}
                    </td>
                    <td className="nowrap">
                      {row.type || '—'}
                      {row.type === 'OTHER' && row.customName
                        ? ` (${row.customName})`
                        : ''}
                    </td>
                    <td className="cell-wrap">{row.title || '—'}</td>
                    <td className="cell-wrap">{row.concept || '—'}</td>
                    <td className="cell-wrap muted">{row.notes || '—'}</td>
                    <td className="cell-link muted">
                      {row.link ? (
                        <span title={row.link}>{row.link}</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="nowrap">
                      {STATUS_LABELS[row.status] || row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {invalidRows.length > 0 && (
            <div className="excel-error-list" role="alert">
              <strong>
                {invalidRows.length} row{invalidRows.length === 1 ? '' : 's'} will
                be skipped due to errors:
              </strong>
              <ul>
                {invalidRows.slice(0, 8).map((row) => (
                  <li key={row.rowNumber}>
                    Row {row.rowNumber}: {row.errors.join('; ')}
                  </li>
                ))}
                {invalidRows.length > 8 && (
                  <li>…and {invalidRows.length - 8} more row(s) with errors.</li>
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
