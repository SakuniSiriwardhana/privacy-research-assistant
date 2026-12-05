"use client";

import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";

type Citation = {
  reference: string;
  source: string;
  chunk: number | null;
  page?: number | null;
  contentType?: string | null;
  excerpt: string;
};

type ChatResult = {
  citations?: Citation[];
  answer?: string;
  sources?: string[];
  error?: string;
};

type Message = {
  id: number;
  question: string;
  answer: string;
  sources: string[];
  citations?: Citation[];
  error?: boolean;
};

type UploadedFile = {
  name: string;
  chunks: number;
};

export default function Home() {
  const [openCitations, setOpenCitations] = useState<Record<string, boolean>>({});

  function showCitation(messageId: number, reference: string) {
    const key = `${messageId}-${reference}`;
    setOpenCitations(previous => ({ ...previous, [key]: true }));
    requestAnimationFrame(() => {
      document.getElementById(`citation-${key}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  const [health, setHealth] = useState<{ollama: boolean; chroma: boolean} | null>(null);
  const [actionStatus, setActionStatus] = useState("");
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const response = await fetch("/api/health", {cache: "no-store"});
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (active) setHealth(data);
      } catch { if (active) setHealth(null); }
    }
    void check();
    const timer = setInterval(check, 15000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  async function copyAnswer(answer: string) {
    try { await navigator.clipboard.writeText(answer); setActionStatus("Answer copied."); }
    catch { setActionStatus("Copy failed. Select and copy the answer manually."); }
  }
  function exportAnswer(message: Message) {
    const evidence = (message.citations ?? []).map(c => `### ${c.reference} — ${c.source}\nPage: ${c.page ?? "Unavailable"}; Chunk: ${c.chunk ?? "Unavailable"}\n\n${c.excerpt}`).join("\n\n");
    const blob = new Blob([`# Research answer\n\n## Question\n${message.question}\n\n## Answer\n${message.answer}\n\n## Evidence\n${evidence}`], {type: "text/markdown;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = "research-answer.md"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setActionStatus("Export requested.");
  }
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  const [file, setFile] = useState<File | null>(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState("");
  const [uploadError, setUploadError] = useState(false);

  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState(true);
  const [documentsError, setDocumentsError] = useState("");
  const [deletingDocument, setDeletingDocument] = useState<string | null>(null);
  const [deleteMessage, setDeleteMessage] = useState("");
  const [deleteError, setDeleteError] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Load all indexed documents from ChromaDB
  async function loadDocuments() {
    try {
      setDocumentsError("");

      const response = await fetch("/api/documents", {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load documents.");
      }

      setUploadedFiles(data.documents || []);

      // Remove selections for documents that are no longer available.
      setSelectedDocuments((previous) =>
        previous.filter((name) =>
          (data.documents || []).some(
            (document: UploadedFile) => document.name === name
          )
        )
      );
    } catch (error) {
      setDocumentsError(
        error instanceof Error
          ? error.message
          : "Could not load documents."
      );
    } finally {
      setDocumentsLoading(false);
    }
  }

  // Automatically load documents when the page opens
  useEffect(() => {
    void loadDocuments();
  }, []);

  // Ask a question using the local RAG backend
  async function askQuestion() {
    const submittedQuestion = question.trim();

    if (!submittedQuestion || chatLoading || uploadLoading || deletingDocument) return;

    setChatLoading(true);
    setQuestion("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: submittedQuestion,
          selectedDocuments,
        }),
      });

      const data: ChatResult = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not get an answer.");
      }

      setMessages((previous) => [
        ...previous,
        {
          id: Date.now(),
          question: submittedQuestion,
          answer: data.answer || "No answer was returned.",
          sources: data.sources || [],
          citations: data.citations || [],
        },
      ]);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          id: Date.now(),
          question: submittedQuestion,
          answer:
            error instanceof Error
              ? error.message
              : "Something went wrong.",
          sources: [],
          error: true,
        },
      ]);
    } finally {
      setChatLoading(false);

      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({
          behavior: "smooth",
        });
      }, 100);
    }
  }

  // Upload and index a PDF or image
  async function uploadDocument() {
    if (!file || uploadLoading || chatLoading || deletingDocument) return;

    if (file.size > 10 * 1024 * 1024) {
      setUploadError(true);
      setUploadMessage("Maximum file size is 10 MB.");
      return;
    }

    setUploadLoading(true);
    setUploadMessage("");
    setUploadError(false);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const responseText = await response.text();

      let data;

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Upload failed (HTTP ${response.status}). Check the VS Code terminal.`
        );
      }

      if (!response.ok) {
        throw new Error(data.error || "Upload failed.");
      }

      setUploadMessage(
        `${data.filename} uploaded successfully. ${data.chunks} chunks indexed.`
      );

      setFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // Refresh the document list from ChromaDB
      await loadDocuments();
    } catch (error) {
      setUploadError(true);

      setUploadMessage(
        error instanceof Error ? error.message : "Upload failed."
      );
    } finally {
      setUploadLoading(false);
    }
  }

  // Delete indexed document data
  async function deleteDocument(filename: string) {
    if (deletingDocument || uploadLoading || chatLoading) return;
    if (!window.confirm(`Delete "${filename}" from your knowledge base?`)) return;
    setDeletingDocument(filename);
    setDeleteMessage("");
    setDeleteError(false);
    try {
      const response = await fetch("/api/documents", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to delete document.");
      setUploadedFiles(previous => previous.filter(item => item.name !== filename));
      setSelectedDocuments(previous => previous.filter(name => name !== filename));
      setDeleteMessage(`${filename} deleted successfully.`);
      await loadDocuments();
    } catch (error) {
      setDeleteError(true);
      setDeleteMessage(error instanceof Error ? error.message : "Failed to delete document.");
    } finally {
      setDeletingDocument(null);
    }
  }

  // Add or remove a document from the selection
  function toggleDocumentSelection(documentName: string) {
    setSelectedDocuments((previous) =>
      previous.includes(documentName)
        ? previous.filter((name) => name !== documentName)
        : [...previous, documentName]
    );
  }

  return (
    <main className="min-h-screen bg-[#080e1b] text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-[1600px] flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="flex w-full shrink-0 flex-col border-b border-white/10 bg-[#0e1729] p-6 lg:min-h-screen lg:w-72 lg:border-b-0 lg:border-r">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-400 text-xl font-black text-slate-950">
              R
            </div>

            <div>
              <h1 className="text-lg font-bold tracking-tight">
                Research AI
              </h1>

              <p className="text-xs text-slate-400">
                Privacy-First Assistant
              </p>
            </div>
          </div>

          {/* Local AI information */}
          <div className="mt-9 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Local AI Workspace
            </div>

            <p className="mt-2 text-xs leading-5 text-slate-400">
              Document processing uses your local Ollama
              and ChromaDB services.
            </p>
          </div>

          {/* Workspace navigation labels */}
          <div className="mt-9">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500">
              Your workspace
            </h2>

            <div className="mt-4 rounded-xl bg-emerald-400/10 px-4 py-3 text-sm font-medium text-emerald-300">
              AI Research Chat
            </div>

            <div className="mt-3 rounded-xl border border-white/10 px-4 py-3 text-sm text-slate-300">
              Knowledge Base
            </div>
          </div>

          {deleteMessage && (
            <div role="status" className={`mt-4 break-words rounded-lg border p-3 text-xs ${deleteError ? "border-red-500/20 bg-red-500/10 text-red-300" : "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"}`}>
              {deleteMessage}
            </div>
          )}

          {/* Persistent document list */}
          <div className="mt-9">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500">
                Your documents
              </h2>

              <span className="text-xs text-slate-500">
                {uploadedFiles.length}
              </span>
            </div>

            <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {documentsLoading ? (
                <p className="text-xs text-slate-400">
                  Loading your documents...
                </p>
              ) : documentsError ? (
                <p className="text-xs text-red-400">
                  {documentsError}
                </p>
              ) : uploadedFiles.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No documents indexed yet.
                </p>
              ) : (
                uploadedFiles.map((item) => (
                  <div
                    key={item.name}
                    className="rounded-lg border border-white/10 bg-white/5 p-3 transition hover:bg-white/10"
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-sm">📄</span>

                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm text-slate-200">
                          {item.name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {item.chunks} chunks indexed
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteDocument(item.name)}
                        disabled={deletingDocument !== null || uploadLoading || chatLoading}
                        title="Delete document"
                        aria-label={`Delete ${item.name}`}
                        className="shrink-0 rounded-lg p-2 text-red-400 transition hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50"
                      >
                        {deletingDocument === item.name ? "..." : "🗑"}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-auto pt-10 text-xs text-slate-500">
            Powered by Ollama + ChromaDB
          </div>
        </aside>

        {/* Main content */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Header */}
          <header className="border-b border-white/10 px-5 py-6 sm:px-9">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                  Your private research space
                </p>

                <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  Research Assistant
                </h2>

                <p className="mt-2 text-sm text-slate-400">
                  Explore your documents. Ask questions.
                  Find answers.
                </p>
              </div>

              <div className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-300">
                LOCAL AI
              </div>
            </div>
          </header>

          <div className="mx-auto w-full max-w-5xl flex-1 space-y-7 px-5 py-7 sm:px-9">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[ ["Indexed documents", documentsLoading || documentsError ? "—" : uploadedFiles.length], ["Knowledge chunks", documentsLoading || documentsError ? "—" : uploadedFiles.reduce((sum, item) => sum + item.chunks, 0)], ["Processing", "Local"] ].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-[#121e32] p-4"><p className="text-xs text-slate-400">{label}</p><p className="mt-2 text-2xl font-bold text-emerald-300">{value}</p></div>)}
            </div>
            <div className="flex flex-wrap gap-3 text-xs" aria-live="polite">
              {([ ["Ollama", health?.ollama], ["ChromaDB", health?.chroma] ] as const).map(([label, online]) => <span key={label} className={`rounded-full border border-white/10 px-3 py-2 ${online === true ? "text-emerald-300" : online === false ? "text-red-300" : "text-slate-400"}`}>{label}: {online === true ? "Online" : online === false ? "Unavailable" : "Unknown"}</span>)}
            </div>
            {/* Upload section */}
            <section className="rounded-3xl border border-white/10 bg-[#121e32] p-6 shadow-xl shadow-black/10 sm:p-7">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-400/10 text-2xl">
                  📄
                </div>

                <div>
                  <h3 className="text-lg font-bold">
                    Your Knowledge Base
                  </h3>

                  <p className="mt-1 text-sm leading-6 text-slate-400">
                    Add lecture notes, research papers,
                    scanned PDFs, or images.
                  </p>
                </div>
              </div>

              <div onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!uploadLoading) { setFile(event.dataTransfer.files[0] ?? null); if (fileInputRef.current) fileInputRef.current.value = ""; } }} className="mt-6 rounded-2xl border border-dashed border-slate-600 bg-[#0b1425] p-6 text-center">
                <div className="text-3xl">📁</div>

                <p className="mt-3 text-sm font-semibold">
                  Choose or drop a document to upload
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  PDF, JPG, JPEG, PNG — maximum 10 MB
                </p>

                <input
                  ref={fileInputRef}
                  id="pdf-file"
                  type="file"
                  disabled={uploadLoading}
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={(event) =>
                    setFile(event.target.files?.[0] || null)
                  }
                  className="mt-5 block w-full cursor-pointer rounded-lg border border-slate-700 bg-[#121e32] p-3 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-400 file:px-4 file:py-2 file:font-semibold file:text-slate-950"
                />

                {file && (
                  <p className="mt-3 break-words text-sm text-emerald-300">
                    Selected: {file.name}
                  </p>
                )}

                <button
                  onClick={uploadDocument}
                  disabled={!file || uploadLoading || chatLoading || deletingDocument !== null}
                  className="mt-5 w-full rounded-xl bg-emerald-400 px-5 py-3 font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {uploadLoading
                    ? "Processing document..."
                    : "Upload & Index Document"}
                </button>
              </div>

              {uploadLoading && <div role="status" className="mt-4"><div className="research-progress"/><p className="mt-2 text-xs text-slate-400">Extracting and indexing locally. Visual pages may take several minutes.</p></div>}
              {uploadMessage && (
                <div
                  role="status"
                  className={`mt-4 rounded-xl border p-4 text-sm ${
                    uploadError
                      ? "border-red-500/20 bg-red-500/10 text-red-300"
                      : "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                  }`}
                >
                  {uploadMessage}
                </div>
              )}

              <p className="mt-4 text-xs text-slate-500">
                Scanned PDF analysis may take longer
                on your local AI model.
              </p>
            </section>

            {/* Chat section */}
            <section className="overflow-hidden rounded-3xl border border-white/10 bg-[#121e32] shadow-xl shadow-black/10">
              <div className="flex items-center gap-3 border-b border-white/10 p-6">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/10 text-xl">
                  ✦
                </div>

                <div>
                  <h3 className="font-bold">
                    Ask Your Research Assistant
                  </h3>

                  <p className="mt-1 text-xs text-slate-400">
                    Answers grounded in your indexed documents
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4"><p className="text-xs text-slate-400" role="status">{actionStatus}</p><button type="button" disabled={chatLoading || !messages.length} onClick={() => { if (window.confirm("Clear this conversation? Indexed documents will remain.")) { setMessages([]); setOpenCitations({}); setActionStatus(""); } }} className="rounded-lg border border-slate-600 px-3 py-2 text-xs disabled:opacity-40">Clear conversation</button></div>
              <div className="min-h-[260px] space-y-7 p-5 sm:p-7">
                {messages.length === 0 && !chatLoading && (
                  <div className="py-8 text-center">
                    <div className="text-4xl">✦</div>

                    <h4 className="mt-4 text-xl font-bold">
                      What would you like to explore?
                    </h4>

                    <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
                      Ask about your lecture notes,
                      summarize a research paper,
                      or explain a topic from your
                      uploaded documents.
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">{["Summarize the selected documents", "Explain the main concepts", "Compare the selected documents"].map(text => <button key={text} type="button" onClick={() => { setQuestion(text); document.getElementById("question")?.focus(); }} className="rounded-lg border border-slate-600 px-3 py-2 text-xs hover:border-emerald-400">{text}</button>)}</div>
                  </div>
                )}

                {messages.map((message) => (
                  <div
                    key={message.id}
                    className="space-y-4"
                  >
                    {/* User question */}
                    <div className="flex justify-end">
                      <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-emerald-400 px-5 py-3 text-sm font-medium leading-6 text-slate-950">
                        {message.question}
                      </div>
                    </div>

                    {/* AI answer */}
                    <div className="rounded-2xl rounded-tl-sm border border-white/10 bg-[#0b1425] p-5">
                      <p className="mb-4 text-xs font-bold uppercase tracking-widest text-emerald-400">
                        AI Response
                      </p>

                      <div
                        className={`research-markdown text-sm leading-7 ${
                          message.error
                            ? "text-red-300"
                            : "text-slate-200"
                        }`}
                      >
                        <ReactMarkdown
                          components={{
                            a: ({ href, children }) => {
                              const reference = href?.match(/^#evidence-(S\d+)$/)?.[1];
                              if (reference && message.citations?.some(c => c.reference === reference)) {
                                return <button type="button" onClick={() => showCitation(message.id, reference)} className="mx-1 inline rounded border border-emerald-400/30 bg-emerald-400/10 px-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-400/20">{children}</button>;
                              }
                              return <span>{children}</span>;
                            },
                            img: () => null,
                          }}
                        >
                          {message.answer.replace(/\[S(\d+)\]/g, (match, number) =>
                            message.citations?.some(c => c.reference === `S${number}`)
                              ? `[S${number}](#evidence-S${number})`
                              : match
                          )}
                        </ReactMarkdown>
                      </div>

                      {!message.error && <div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => void copyAnswer(message.answer)} className="rounded-lg border border-slate-600 px-3 py-2 text-xs hover:border-emerald-400">Copy answer</button><button type="button" onClick={() => exportAnswer(message)} className="rounded-lg border border-slate-600 px-3 py-2 text-xs hover:border-emerald-400">Download Markdown</button></div>}
                      {/* Sources */}
                      {!!message.citations?.length && (
                        <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
                          <p className="text-xs font-semibold text-slate-400">Supporting evidence · Click a reference to inspect</p>
                          {message.citations.map(citation => {
                            const key = `${message.id}-${citation.reference}`;
                            const expanded = !!openCitations[key];
                            return (
                              <div key={key} id={`citation-${key}`} className="rounded-xl border border-white/10 bg-white/5">
                                <button type="button" aria-expanded={expanded} onClick={() => setOpenCitations(previous => ({ ...previous, [key]: !expanded }))} className="flex w-full items-start gap-3 p-3 text-left hover:bg-white/5">
                                  <span className="text-emerald-300">[{citation.reference}]</span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block break-words text-sm text-slate-200">{citation.source}</span>
                                    <span className="mt-1 block text-xs text-slate-400">{citation.page ? `Page ${citation.page}` : "Page unavailable"} · {citation.chunk != null ? `Chunk ${citation.chunk}` : "Chunk unavailable"} · {citation.contentType === "visual" ? "AI-extracted visual content" : citation.contentType === "text" ? "Selectable text" : "Content type unavailable"}</span>
                                  </span>
                                  <span aria-hidden="true">{expanded ? "▴" : "▾"}</span>
                                </button>
                                {expanded && <div className="border-t border-white/10 p-4"><p className="mb-2 text-xs font-semibold text-emerald-300">Indexed excerpt</p><p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-300">{citation.excerpt}</p></div>}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {!message.citations?.length && message.sources.length > 0 && (
                        <div className="mt-5 border-t border-white/10 pt-4">
                          <p className="mb-3 text-xs font-semibold text-slate-400">
                            Sources retrieved
                          </p>

                          <div className="flex flex-wrap gap-2">
                            {message.sources.map((source) => (
                              <span
                                key={source}
                                className="max-w-full break-words rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300"
                              >
                                📄 {source}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {chatLoading && (
                  <div
                    role="status"
                    className="rounded-xl border border-white/10 bg-[#0b1425] p-5 text-sm text-emerald-300"
                  >
                    ✦ Thinking with local AI...
                    This may take a moment.
                  </div>
                )}

                <div ref={chatEndRef} />
              </div>

              {/* Multiple document selection */}
              <div className="border-t border-white/10 bg-[#0b1425] px-5 py-5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-slate-300">
                      Select documents
                    </label>

                    <p className="mt-1 text-xs text-slate-500">
                      Choose one or more documents for your AI search.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedDocuments([])}
                    className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-emerald-300 transition hover:bg-white/5"
                  >
                    Search all
                  </button>
                </div>

                <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
                  {documentsLoading ? (
                    <p className="text-xs text-slate-400">
                      Loading documents...
                    </p>
                  ) : documentsError ? (
                    <p className="text-xs text-red-400">
                      {documentsError}
                    </p>
                  ) : uploadedFiles.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No documents available.
                    </p>
                  ) : (
                    uploadedFiles.map((item) => {
                      const isSelected = selectedDocuments.includes(
                        item.name
                      );

                      return (
                        <label
                          key={item.name}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            isSelected
                              ? "border-emerald-400/40 bg-emerald-400/10"
                              : "border-white/10 bg-white/5 hover:bg-white/10"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={!isSelected && selectedDocuments.length >= 12}
                            onChange={() =>
                              toggleDocumentSelection(item.name)
                            }
                            className="mt-1 h-4 w-4 accent-emerald-400"
                          />

                          <div className="min-w-0 flex-1">
                            <p className="break-words text-sm text-slate-200">
                              {item.name}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              {item.chunks} chunks indexed
                            </p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                <p className="mt-3 text-xs text-emerald-300">
                  {selectedDocuments.length === 0
                    ? "All documents will be searched."
                    : `${selectedDocuments.length} document(s) selected.`}
                </p>
              </div>

              {/* Question input */}
              <div className="border-t border-white/10 p-5 sm:p-6">
                <label
                  htmlFor="question"
                  className="mb-3 block text-sm font-semibold text-slate-300"
                >
                  Your question
                </label>

                <textarea
                  id="question"
                  value={question}
                  onChange={(event) =>
                    setQuestion(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      void askQuestion();
                    }
                  }}
                  placeholder="Ask a question about your documents..."
                  rows={3}
                  maxLength={4000}
                  className="w-full resize-none rounded-xl border border-slate-700 bg-[#0b1425] p-4 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400"
                />

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    Enter to send · Shift + Enter for a new line
                  </p>

                  <button
                    onClick={askQuestion}
                    disabled={!question.trim() || chatLoading || uploadLoading || deletingDocument !== null}
                    className="rounded-xl bg-emerald-400 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {chatLoading ? "Thinking..." : "Ask AI →"}
                  </button>
                </div>
              </div>
            </section>

            <footer className="pb-4 text-center text-xs text-slate-500">
              Privacy-First Research Assistant ·
              Ollama · ChromaDB
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}