import { useEffect, useRef, useState } from 'react'
import AuthScreen from './AuthScreen.jsx'
import { supabaseClient } from './supabaseClient.js'
import sampleGuideUrl from '../output/pdf/documind-synthetic-grant-guide.pdf?url'
import './App.css'

const MAX_FILE_SIZE = 10 * 1024 * 1024
const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5001'

async function apiFetch(url, options = {}) {
  if (!supabaseClient) throw new Error('Frontend sign-in is not configured.')
  const { data, error } = await supabaseClient.auth.getSession()
  if (error || !data.session?.access_token) throw new Error('Sign in to access your documents.')

  const headers = new Headers(options.headers || {})
  headers.set('Authorization', `Bearer ${data.session.access_token}`)
  const response = await fetch(url, { ...options, headers })
  if (response.status === 401) await supabaseClient.auth.signOut()
  return response
}

function App() {
  const inputRef = useRef(null)
  const [session, setSession] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [file, setFile] = useState(null)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [documents, setDocuments] = useState([])
  const [documentSearch, setDocumentSearch] = useState('')
  const [documentsError, setDocumentsError] = useState('')
  const [selectedDocumentId, setSelectedDocumentId] = useState('')
  const [summary, setSummary] = useState([])
  const [summaryError, setSummaryError] = useState('')
  const [isSummarizing, setIsSummarizing] = useState(false)
  const [keyDetails, setKeyDetails] = useState(null)
  const [detailsError, setDetailsError] = useState('')
  const [isExtractingDetails, setIsExtractingDetails] = useState(false)
  const [question, setQuestion] = useState('')
  const [answeredQuestion, setAnsweredQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [answerPages, setAnswerPages] = useState([])
  const [matches, setMatches] = useState([])
  const [askError, setAskError] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewPage, setPreviewPage] = useState(1)
  const [previewError, setPreviewError] = useState('')
  const [isOpeningPreview, setIsOpeningPreview] = useState(false)

  useEffect(() => {
    if (!supabaseClient) {
      setAuthReady(true)
      return undefined
    }

    let isCurrent = true
    supabaseClient.auth.getSession()
      .then(({ data }) => {
        if (isCurrent) setSession(data.session)
      })
      .catch(() => {
        if (isCurrent) setSession(null)
      })
      .finally(() => {
        if (isCurrent) setAuthReady(true)
      })

    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthReady(true)
    })

    return () => {
      isCurrent = false
      subscription.unsubscribe()
    }
  }, [])

  const matchingDocuments = documentSearch.trim()
    ? documents.filter((document) => document.fileName.toLowerCase().includes(documentSearch.trim().toLowerCase()))
    : []
  const selectedDocument = documents.find((document) => document.id === selectedDocumentId)
  const hasBriefContent = summary.length > 0
    || Boolean(keyDetails && (keyDetails.dates.length || keyDetails.eligibility.length || keyDetails.requiredDocuments.length))
    || Boolean(answer)

  useEffect(() => {
    let isCurrent = true

    if (!session) {
      setDocuments([])
      setSelectedDocumentId('')
      setSummary([])
      setKeyDetails(null)
      setQuestion('')
      setAnswer('')
      setAnswerPages([])
      setMatches([])
      setPreviewUrl('')
      return () => { isCurrent = false }
    }

    async function loadDocuments() {
      try {
        const response = await apiFetch(`${API_URL}/api/documents`)
        const result = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(result.message || 'Could not load saved documents.')
        if (isCurrent) {
          const savedDocuments = result.documents || []
          setDocuments(savedDocuments)
          setSelectedDocumentId((current) => current || savedDocuments[0]?.id || '')
        }
      } catch {
        if (isCurrent) setDocumentsError('Could not load saved documents. Refresh the page to try again.')
      }
    }

    loadDocuments()
    return () => { isCurrent = false }
  }, [session])

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0] || null
    setMessage('')
    setMessageType('')

    if (!selectedFile) {
      setFile(null)
      return
    }

    if (!selectedFile.name.toLowerCase().endsWith('.pdf')) {
      setFile(null)
      setMessage('Choose a file ending in .pdf.')
      setMessageType('error')
      event.target.value = ''
      return
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setFile(null)
      setMessage('This PDF is larger than 10 MB. Choose a smaller file.')
      setMessageType('error')
      event.target.value = ''
      return
    }

    setFile(selectedFile)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!file || isUploading) return

    setIsUploading(true)
    setMessage('Uploading and reading your PDF…')
    setMessageType('info')

    try {
      const formData = new FormData()
      formData.append('pdf', file)
      const response = await apiFetch(`${API_URL}/api/documents/upload`, {
        method: 'POST',
        body: formData,
      })
      const result = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(result.message || 'The PDF could not be uploaded.')
      }

      const readingMethod = result.document.ocrUsed ? 'Scanned pages were read with OCR' : 'Text was extracted'
      setMessage(`${result.document.fileName} was uploaded privately. ${readingMethod} across ${result.document.pageCount} pages.`)
      setMessageType('success')
      setDocuments((current) => [result.document, ...current.filter((item) => item.id !== result.document.id)].slice(0, 50))
      setSelectedDocumentId(result.document.id)
      setSummary([])
      setSummaryError('')
      setKeyDetails(null)
      setDetailsError('')
      setQuestion('')
      setAnswer('')
      setAnswerPages([])
      setMatches([])
      setAskError('')
      setPreviewUrl('')
      setPreviewError('')
      setFile(null)
      if (inputRef.current) inputRef.current.value = ''
    } catch (error) {
      setMessage(error.message || 'Could not reach the DocuMind backend. Make sure it is running.')
      setMessageType('error')
    } finally {
      setIsUploading(false)
    }
  }

  async function handleCreateSummary() {
    if (!selectedDocumentId || isSummarizing) return

    setIsSummarizing(true)
    setSummary([])
    setSummaryError('')

    try {
      const response = await apiFetch(`${API_URL}/api/documents/${encodeURIComponent(selectedDocumentId)}/summary`, {
        method: 'POST',
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not create a summary.')
      setSummary(result.summary || [])
    } catch (error) {
      setSummaryError(error.message || 'Could not create a summary.')
    } finally {
      setIsSummarizing(false)
    }
  }

  async function handleExtractKeyDetails() {
    if (!selectedDocumentId || isExtractingDetails) return

    setIsExtractingDetails(true)
    setKeyDetails(null)
    setDetailsError('')

    try {
      const response = await apiFetch(`${API_URL}/api/documents/${encodeURIComponent(selectedDocumentId)}/key-details`, {
        method: 'POST',
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not extract dates and requirements.')
      setKeyDetails(result.details || { dates: [], eligibility: [], requiredDocuments: [] })
    } catch (error) {
      setDetailsError(error.message || 'Could not extract dates and requirements.')
    } finally {
      setIsExtractingDetails(false)
    }
  }

  async function handleAskQuestion() {
    if (!selectedDocumentId || !question.trim() || isSearching) return

    setIsSearching(true)
    setAnswer('')
    setAnsweredQuestion('')
    setAnswerPages([])
    setMatches([])
    setAskError('')

    try {
      const response = await apiFetch(`${API_URL}/api/documents/${encodeURIComponent(selectedDocumentId)}/ask`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not search this PDF.')
      setAnswer(result.answer || '')
      setAnsweredQuestion(question.trim())
      setAnswerPages(result.pages || [])
      setMatches(result.matches || [])
      setAskError(result.message || '')
    } catch (error) {
      setAskError(error.message || 'Could not search this PDF.')
    } finally {
      setIsSearching(false)
    }
  }

  async function handleOpenPdfPage(pageNumber) {
    if (!selectedDocumentId || isOpeningPreview) return

    setIsOpeningPreview(true)
    setPreviewPage(pageNumber)
    setPreviewError('')

    try {
      const response = await apiFetch(`${API_URL}/api/documents/${encodeURIComponent(selectedDocumentId)}/pdf-preview`)
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not open the PDF preview.')
      setPreviewUrl(result.signedUrl)
    } catch (error) {
      setPreviewUrl('')
      setPreviewError(error.message || 'Could not open the PDF preview.')
    } finally {
      setIsOpeningPreview(false)
    }
  }

  async function handleSignOut() {
    await supabaseClient?.auth.signOut()
  }

  async function handleDeleteDocument() {
    const document = documents.find((item) => item.id === selectedDocumentId)
    if (!document || isDeleting) return
    if (!window.confirm(`Delete “${document.fileName}” and its saved PDF? This cannot be undone.`)) return

    setIsDeleting(true)
    setMessage('Deleting the document…')
    setMessageType('info')
    try {
      const response = await apiFetch(`${API_URL}/api/documents/${encodeURIComponent(selectedDocumentId)}`, { method: 'DELETE' })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.message || 'Could not delete this document.')

      const remainingDocuments = documents.filter((item) => item.id !== selectedDocumentId)
      setDocuments(remainingDocuments)
      setSelectedDocumentId(remainingDocuments[0]?.id || '')
      setSummary([])
      setSummaryError('')
      setKeyDetails(null)
      setDetailsError('')
      setQuestion('')
      setAnswer('')
      setAnswerPages([])
      setMatches([])
      setAskError('')
      setPreviewUrl('')
      setPreviewError('')
      setMessage(`${document.fileName} and its saved PDF were deleted.`)
      setMessageType('success')
    } catch (error) {
      setMessage(error.message || 'Could not delete this document.')
      setMessageType('error')
    } finally {
      setIsDeleting(false)
    }
  }

  function handleDownloadBrief() {
    if (!selectedDocument || !hasBriefContent) return

    const sections = [
      `# Document brief: ${selectedDocument.fileName}`,
      `Generated by DocuMind AI on ${new Date().toLocaleString()}`,
      'Page references point to the uploaded PDF.',
    ]

    if (summary.length > 0) {
      sections.push(`## Summary\n${summary.map((item) => `- ${item.text} (Page ${item.page})`).join('\n')}`)
    }

    if (keyDetails) {
      const details = ['## Dates and deadlines']
      details.push(keyDetails.dates.length
        ? keyDetails.dates.map((item) => `- **${item.date}** — ${item.detail} (Page ${item.page})`).join('\n')
        : '- None found.')
      details.push('## Eligibility')
      details.push(keyDetails.eligibility.length
        ? keyDetails.eligibility.map((item) => `- ${item.requirement} (Page ${item.page})`).join('\n')
        : '- None found.')
      details.push('## Required documents')
      details.push(keyDetails.requiredDocuments.length
        ? keyDetails.requiredDocuments.map((item) => `- **${item.name}**${item.detail ? ` — ${item.detail}` : ''} (Page ${item.page})`).join('\n')
        : '- None found.')
      sections.push(details.join('\n'))
    }

    if (answer) {
      const answerSection = [`## Question and answer\n**Question:** ${answeredQuestion}\n\n**Answer:** ${answer}`]
      if (answerPages.length > 0) answerSection.push(`Pages: ${answerPages.join(', ')}`)
      if (matches.length > 0) {
        answerSection.push(`### Matching passages\n${matches.map((item) => `- ${item.text} (Page ${item.page})`).join('\n')}`)
      }
      sections.push(answerSection.join('\n\n'))
    }

    const brief = new Blob([sections.join('\n\n')], { type: 'text/markdown;charset=utf-8' })
    const downloadUrl = URL.createObjectURL(brief)
    const link = document.createElement('a')
    const safeBaseName = selectedDocument.fileName
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
      .replace(/\.pdf$/i, '') || 'document'
    link.href = downloadUrl
    link.download = `${safeBaseName}-documind-brief.md`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
    setMessage('Your document brief was downloaded.')
    setMessageType('success')
  }

  if (!supabaseClient) {
    return <AuthScreen configurationMissing />
  }

  if (!authReady) {
    return <main className="auth-loading" role="status">Checking your sign-in…</main>
  }

  if (!session) {
    return <AuthScreen supabase={supabaseClient} />
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="DocuMind AI home">
          <span className="brand-mark" aria-hidden="true">D</span>
          <span>DocuMind <span className="brand-light">AI</span></span>
        </a>
        <div className="account-menu">
          <span className="private-label"><span aria-hidden="true">●</span> {session.user.email}</span>
          <button type="button" onClick={handleSignOut}>Sign out</button>
        </div>
      </header>

      <section className="upload-layout" aria-labelledby="page-title">
        <div className="intro">
          <p className="eyebrow">YOUR DOCUMENT WORKSPACE</p>
          <h1 id="page-title">Make room for<br /><span>better thinking.</span></h1>
          <p className="intro-copy">Upload a PDF to keep it in private storage, read its text, create a quick summary, and find relevant passages by page.</p>
          <div className="feature-list">
            <div><span className="feature-icon" aria-hidden="true">01</span><span><strong>Private by default</strong><small>Your PDF is stored in a private bucket.</small></span></div>
            <div><span className="feature-icon" aria-hidden="true">02</span><span><strong>Find what matters</strong><small>Quick summaries and page-based search.</small></span></div>
          </div>
        </div>

        <form className="upload-card" onSubmit={handleSubmit}>
          <div className="card-heading">
            <div>
              <p className="eyebrow">FIRST STEP</p>
              <h2>Upload a document</h2>
            </div>
            <span className="pdf-chip">PDF</span>
          </div>

          <label className={`drop-area ${file ? 'has-file' : ''}`} htmlFor="pdf-file">
            <span className="upload-icon" aria-hidden="true">↑</span>
            <strong>{file ? file.name : 'Choose a PDF to get started'}</strong>
            <span className="drop-help">{file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB` : 'Select a file from your device'}</span>
            <span className="browse-button">Browse files</span>
            <input
              ref={inputRef}
              id="pdf-file"
              name="pdf"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              disabled={isUploading}
            />
          </label>

          <p className="file-note">PDF only <span aria-hidden="true">·</span> Up to 10 MB</p>
          <a className="sample-pdf-link" href={sampleGuideUrl} download="documind-synthetic-grant-guide.pdf">Download synthetic demo PDF</a>
          <p className="ocr-note">Scanned PDFs: English OCR for up to 20 pages.</p>
          <button className="upload-button" type="submit" disabled={!file || isUploading}>
            {isUploading ? 'Uploading…' : 'Upload PDF'}
            {!isUploading && <span aria-hidden="true">→</span>}
          </button>
          <p className={`status-message ${messageType}`} role="status" aria-live="polite">{message}</p>
          <section className="saved-documents" aria-labelledby="saved-documents-title">
            <div className="saved-documents-heading">
              <div>
                <p className="eyebrow">YOUR LIBRARY</p>
                <h3 id="saved-documents-title">AI summary</h3>
              </div>
              <span className="summary-chip">LOCAL</span>
            </div>
            <p className="summary-help">Gemini creates a short summary from the PDF text and links each point to its page.</p>
            {documentsError && <p className="summary-error" role="status">{documentsError}</p>}
            {documents.length > 0 ? (
              <>
                <label className="document-select-label" htmlFor="document-search">Find a PDF by name</label>
                <input
                  id="document-search"
                  className="document-search"
                  type="search"
                  value={documentSearch}
                  onChange={(event) => setDocumentSearch(event.target.value)}
                  placeholder="Type part of a file name"
                  maxLength={255}
                />
                {documentSearch.trim() && (
                  <div className="document-search-results" aria-live="polite">
                    {matchingDocuments.length > 0 ? (
                      <>
                        <p>{matchingDocuments.length} matching {matchingDocuments.length === 1 ? 'PDF' : 'PDFs'}</p>
                        <ul>
                          {matchingDocuments.slice(0, 5).map((document) => (
                            <li key={document.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedDocumentId(document.id)
                                  setSummary([])
                                  setSummaryError('')
                                  setKeyDetails(null)
                                  setDetailsError('')
                                  setQuestion('')
                                  setAnswer('')
                                  setAnswerPages([])
                                  setMatches([])
                                  setAskError('')
                                  setPreviewUrl('')
                                  setPreviewError('')
                                }}
                              >
                                {document.fileName}
                              </button>
                            </li>
                          ))}
                        </ul>
                        {matchingDocuments.length > 5 && <small>Showing the first 5 matches. Add more letters to narrow your search.</small>}
                      </>
                    ) : (
                      <p>No saved PDFs match “{documentSearch.trim()}”.</p>
                    )}
                  </div>
                )}
                <label className="document-select-label" htmlFor="saved-document">Saved PDF</label>
                <select
                  id="saved-document"
                  className="document-select"
                  value={selectedDocumentId}
                  onChange={(event) => {
                    setSelectedDocumentId(event.target.value)
                    setSummary([])
                    setSummaryError('')
                    setKeyDetails(null)
                    setDetailsError('')
                    setQuestion('')
                    setAnswer('')
                    setAnswerPages([])
                    setMatches([])
                    setAskError('')
                    setPreviewUrl('')
                    setPreviewError('')
                  }}
                >
                  <option value="">Choose a document</option>
                  {documents.map((document) => (
                    <option key={document.id} value={document.id}>{document.fileName}</option>
                  ))}
                </select>
                <button
                  className="summary-button"
                  type="button"
                  onClick={handleCreateSummary}
                  disabled={!selectedDocumentId || isSummarizing}
                >
                  {isSummarizing ? 'Preparing AI summary…' : 'Create AI summary'}
                </button>
                <button
                  className="summary-button"
                  type="button"
                  onClick={handleExtractKeyDetails}
                  disabled={!selectedDocumentId || isExtractingDetails}
                >
                  {isExtractingDetails ? 'Finding dates and requirements…' : 'Extract dates and requirements'}
                </button>
                <button
                  className="summary-button"
                  type="button"
                  onClick={handleDownloadBrief}
                  disabled={!hasBriefContent || isDeleting}
                  title={hasBriefContent ? 'Save the results shown here as a Markdown file' : 'Create a summary, extract details, or ask a question first'}
                >
                  Download document brief
                </button>
                <button
                  className="delete-document-button"
                  type="button"
                  onClick={handleDeleteDocument}
                  disabled={!selectedDocumentId || isDeleting || isUploading}
                >
                  {isDeleting ? 'Deleting document…' : 'Delete selected PDF'}
                </button>
              </>
            ) : (
              <p className="empty-documents">No searchable PDFs yet. Upload a PDF, or re-upload an older one to extract its text.</p>
            )}
            {summaryError && <p className="summary-error" role="status">{summaryError}</p>}
            {detailsError && <p className="summary-error" role="status">{detailsError}</p>}
            {summary.length > 0 && (
              <div className="summary-result" aria-live="polite">
                <h4>Key sentences</h4>
                <ol>
                  {summary.map((item, index) => (
                    <li key={`${item.page}-${index}`}>
                      <button className="page-reference" type="button" onClick={() => handleOpenPdfPage(item.page)} disabled={isOpeningPreview}>
                        Page {item.page}
                      </button>
                      <p>{item.text}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {keyDetails && (
              <div className="summary-result key-details-result" aria-live="polite">
                <h4>Dates and requirements</h4>
                {keyDetails.dates.length === 0 && keyDetails.eligibility.length === 0 && keyDetails.requiredDocuments.length === 0 && (
                  <p className="key-details-empty">No dates, eligibility rules, or required documents were found in the text provided to Gemini.</p>
                )}
                {keyDetails.dates.length > 0 && (
                  <section>
                    <h5>Dates and deadlines</h5>
                    <ul>{keyDetails.dates.map((item, index) => (
                      <li key={`date-${item.page}-${index}`}>
                        <button className="page-reference" type="button" onClick={() => handleOpenPdfPage(item.page)} disabled={isOpeningPreview}>Page {item.page}</button>
                        <p><strong>{item.date}</strong> · {item.detail}</p>
                      </li>
                    ))}</ul>
                  </section>
                )}
                {keyDetails.eligibility.length > 0 && (
                  <section>
                    <h5>Eligibility</h5>
                    <ul>{keyDetails.eligibility.map((item, index) => (
                      <li key={`eligibility-${item.page}-${index}`}>
                        <button className="page-reference" type="button" onClick={() => handleOpenPdfPage(item.page)} disabled={isOpeningPreview}>Page {item.page}</button>
                        <p>{item.requirement}</p>
                      </li>
                    ))}</ul>
                  </section>
                )}
                {keyDetails.requiredDocuments.length > 0 && (
                  <section>
                    <h5>Required documents</h5>
                    <ul>{keyDetails.requiredDocuments.map((item, index) => (
                      <li key={`document-${item.page}-${index}`}>
                        <button className="page-reference" type="button" onClick={() => handleOpenPdfPage(item.page)} disabled={isOpeningPreview}>Page {item.page}</button>
                        <p><strong>{item.name}</strong>{item.detail ? ` · ${item.detail}` : ''}</p>
                      </li>
                    ))}</ul>
                  </section>
                )}
              </div>
            )}
            {selectedDocumentId && (
              <div className="document-question">
                <h4>Find an answer in this PDF</h4>
                <p>Gemini answers from matching PDF passages and cites their pages. If the text does not support an answer, DocuMind will say so.</p>
                <label className="document-select-label" htmlFor="document-question-input">Your question</label>
                <textarea
                  id="document-question-input"
                  value={question}
                  onChange={(event) => setQuestion(event.target.value)}
                  placeholder="For example: What causes the problem?"
                  maxLength={500}
                  rows={3}
                  disabled={isSearching}
                />
                <button className="summary-button" type="button" onClick={handleAskQuestion} disabled={!question.trim() || isSearching}>
                  {isSearching ? 'Searching the PDF…' : 'Find matching passages'}
                </button>
                {askError && <p className={`question-feedback ${answer ? 'info' : ''}`} role="status">{askError}</p>}
                {answer && (
                  <div className="answer-result" aria-live="polite">
                    <h5>Answer from this PDF</h5>
                    <p>{answer}</p>
                    {answerPages.length > 0 && (
                      <div className="answer-citations" aria-label="Cited pages">
                        {answerPages.map((page) => (
                          <button key={page} className="page-reference" type="button" onClick={() => handleOpenPdfPage(page)} disabled={isOpeningPreview}>
                            Page {page}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {matches.length > 0 && (
                  <div className="question-results" aria-live="polite">
                    <h5>Matching passages</h5>
                    <ol>
                      {matches.map((item, index) => (
                        <li key={`${item.page}-${index}`}>
                          <button className="page-reference" type="button" onClick={() => handleOpenPdfPage(item.page)} disabled={isOpeningPreview}>
                            Page {item.page}
                          </button>
                          <p>{item.text}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}
            {previewError && <p className="summary-error" role="status">{previewError}</p>}
            {previewUrl && (
              <div className="pdf-preview" aria-live="polite">
                <div className="pdf-preview-heading">
                  <h5>PDF preview · Page {previewPage}</h5>
                  <button type="button" onClick={() => setPreviewUrl('')}>Close preview</button>
                </div>
                <iframe
                  title={`Private PDF preview, page ${previewPage}`}
                  src={`${previewUrl}#page=${previewPage}`}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                />
                <p>This temporary private preview link expires after five minutes.</p>
                <a href={`${previewUrl}#page=${previewPage}`} target="_blank" rel="noreferrer">Open this page in a new tab</a>
              </div>
            )}
          </section>
          <p className="privacy-note"><span aria-hidden="true">▣</span> PDFs stay in private storage. Text is sent to Gemini for AI summaries and answers.</p>
        </form>
      </section>
      <footer className="footer"><span>DOCUMIND AI</span><span>Private documents, clearer ideas.</span></footer>
    </main>
  )
}

export default App
