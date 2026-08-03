import React, { useState, useEffect, useRef } from 'react';
import { CanvasDocument, CanvasTemplate, CanvasDocStatus, BrandKit, UserRole } from '../types';
import {
  FileText,
  Sparkles,
  Download,
  CheckCircle2,
  Tag,
  BookOpen,
  Plus,
  Trash2,
  Heading1,
  Heading2,
  List,
  Table as TableIcon,
  GitBranch,
  Wand2,
  Languages,
  ShieldCheck,
  ChevronRight,
  Clock,
  User,
  ArrowLeft,
  Search,
  Eye,
  Save,
  Building2,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  X
} from 'lucide-react';
import mermaid from 'mermaid';
import html2pdf from 'html2pdf.js';
import { useToast } from '../context/ToastContext';

interface AICanvasViewProps {
  brandKit: BrandKit;
  role: UserRole;
}

// Mermaid diagram rendering component
const MermaidDiagram: React.FC<{ code: string }> = ({ code }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'loose' });
    const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`;

    mermaid.render(id, code.trim())
      .then(({ svg }) => {
        setSvg(svg);
        setError(null);
      })
      .catch(err => {
        console.warn('Mermaid render error:', err);
        setError('Nepodarilo sa vykresliť diagram');
      });
  }, [code]);

  if (error) {
    return (
      <div className="p-3 my-2 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-mono">
        <pre>{code}</pre>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="my-4 p-4 bg-stone-50 border border-[#E8E1D5] rounded-2xl flex justify-center overflow-x-auto shadow-inner"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
};

export const AICanvasView: React.FC<AICanvasViewProps> = ({ brandKit, role }) => {
  const { showToast } = useToast();
  const [documents, setDocuments] = useState<CanvasDocument[]>([]);
  const [templates, setTemplates] = useState<CanvasTemplate[]>([]);
  const [activeDoc, setActiveDoc] = useState<CanvasDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Editor states
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [status, setStatus] = useState<CanvasDocStatus>('draft');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [useBrandContext, setUseBrandContext] = useState(true);
  const [saving, setSaving] = useState(false);

  // Zen Mode State
  const [zenMode, setZenMode] = useState(false);

  // AI Prompt bar state
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [showAiBar, setShowAiBar] = useState(false);

  // Text selection toolbar state
  const [selectedText, setSelectedText] = useState('');
  const [selectionPosition, setSelectionPosition] = useState<{ top: number; left: number } | null>(null);

  // Template modal
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  // Export PDF ref
  const pdfExportRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchDocumentsAndTemplates();
  }, []);

  const fetchDocumentsAndTemplates = async () => {
    setLoading(true);
    try {
      const [docsRes, tplsRes] = await Promise.all([
        fetch('/api/canvas/documents'),
        fetch('/api/canvas/templates')
      ]);
      const docsData = await docsRes.json();
      const tplsData = await tplsRes.json();

      setDocuments(docsData);
      setTemplates(tplsData);

      if (docsData.length > 0 && !activeDoc) {
        selectDocument(docsData[0]);
      }
    } catch (err) {
      console.error('Failed to load canvas data:', err);
    }
    setLoading(false);
  };

  const selectDocument = (doc: CanvasDocument) => {
    setActiveDoc(doc);
    setTitle(doc.title);
    setContent(doc.content);
    setStatus(doc.status);
    setTags(doc.tags || []);
    setShowAiBar(false);
  };

  const handleCreateNewDoc = async (templateContent?: string, templateTitle?: string) => {
    const newDocTitle = templateTitle || 'Nové usmernenie / SOP';
    const newDocContent = templateContent || '<h1>Nové usmernenie</h1><p>Začnite písať alebo použite AI Co-pilot...</p>';

    try {
      const res = await fetch('/api/canvas/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newDocTitle,
          content: newDocContent,
          status: 'draft',
          tags: ['Nový', 'SOP'],
          authorName: role === 'approver' ? 'Manažér Praxe' : 'Službukonajúci Vet'
        })
      });
      const data = await res.json();
      setDocuments([data, ...documents]);
      selectDocument(data);
      setShowTemplateModal(false);
      showToast('Dokument Vytvorený', `Nový dokument "${data.title}" bol pridaný.`);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveDoc = async (newStatus?: CanvasDocStatus) => {
    if (!activeDoc) return;
    setSaving(true);
    const updatedStatus = newStatus || status;

    try {
      const res = await fetch(`/api/canvas/documents/${activeDoc.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          status: updatedStatus,
          tags
        })
      });
      const data = await res.json();
      setDocuments(documents.map(d => (d.id === data.id ? data : d)));
      setActiveDoc(data);
      setStatus(data.status);
      showToast(
        updatedStatus === 'published' ? 'Interný Predpis Schválený' : 'Dokument Uložený',
        `Zmeny v "${title}" boli úspešne zapísané.`
      );
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  const handleDeleteDoc = async (id: string) => {
    if (!confirm('Naozaj chcete vymazať tento dokument?')) return;
    try {
      await fetch(`/api/canvas/documents/${id}`, { method: 'DELETE' });
      const filtered = documents.filter(d => d.id !== id);
      setDocuments(filtered);
      if (filtered.length > 0) {
        selectDocument(filtered[0]);
      } else {
        setActiveDoc(null);
      }
      showToast('Dokument Vymazaný', 'Dokument bol odstránený.');
    } catch (err) {
      console.error(err);
    }
  };

  // AI Co-Pilot Execution
  const handleAiAction = async (actionType: 'draft' | 'improve' | 'fear_free' | 'summarize' | 'translate_hu', promptOverride?: string) => {
    setIsAiGenerating(true);
    try {
      const res = await fetch('/api/canvas/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptOverride || aiPrompt,
          contextText: selectedText || content,
          actionType,
          brandKit,
          useBrandContext
        })
      });
      const data = await res.json();
      if (data.success && data.content) {
        if (selectedText && editorRef.current) {
          const updatedContent = content.replace(selectedText, data.content);
          setContent(updatedContent);
        } else {
          if (actionType === 'draft' && !content.trim()) {
            setContent(data.content);
          } else {
            setContent(prev => prev + '\n' + data.content);
          }
        }
        setAiPrompt('');
        setShowAiBar(false);
        setSelectedText('');
        setSelectionPosition(null);
        showToast('AI Text Spracovaný', 'Výstup AI bol pridaný na plátno.');
      }
    } catch (err) {
      console.error('AI Generation error:', err);
    }
    setIsAiGenerating(false);
  };

  // Insert HTML blocks
  const insertBlock = (type: string) => {
    let blockHtml = '';
    switch (type) {
      case 'h1':
        blockHtml = '<h1>Nový Nadpis 1</h1>';
        break;
      case 'h2':
        blockHtml = '<h2>Sekcia Nadpis 2</h2>';
        break;
      case 'list':
        blockHtml = '<ul><li>Prvý bod postupu...</li><li>Druhý bod postupu...</li></ul>';
        break;
      case 'table':
        blockHtml = `<table border="1" style="width:100%; border-collapse: collapse; margin: 16px 0;">
  <thead>
    <tr style="background-color: #f1f5f9;">
      <th style="padding: 8px;">Kritérium / Ukazovateľ</th>
      <th style="padding: 8px;">Cieľová Hodnota</th>
      <th style="padding: 8px;">Zodpovedná Osoba</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="padding: 8px;">Spokojnosť Klienta (NPS)</td>
      <td style="padding: 8px;">&gt; 92%</td>
      <td style="padding: 8px;">Recepcia</td>
    </tr>
    <tr>
      <td style="padding: 8px;">Fear-Free Skóre Stresu</td>
      <td style="padding: 8px;">Stupeň 0-1</td>
      <td style="padding: 8px;">Celý Tím</td>
    </tr>
  </tbody>
</table>`;
        break;
      case 'mermaid':
        blockHtml = `<pre class="mermaid">
graph TD
    A[Príjem Pacienta] --> B[Fear-Free Triage]
    B --> C[Klinické Vyšetrenie]
    C --> D[Plán Starostlivosti]
</pre>`;
        break;
      default:
        blockHtml = '<p>Nová odsek textu...</p>';
    }

    setContent(prev => prev + '\n' + blockHtml);
  };

  // Handle text selection in editor
  const handleTextSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim().length > 3) {
      const text = selection.toString().trim();
      setSelectedText(text);

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelectionPosition({
        top: rect.top - 45,
        left: Math.max(10, rect.left)
      });
    } else {
      setSelectedText('');
      setSelectionPosition(null);
    }
  };

  // Export to PDF using html2pdf
  const handleExportPDF = () => {
    if (!pdfExportRef.current || !activeDoc) return;

    const element = pdfExportRef.current;
    const opt = {
      margin: 15,
      filename: `${title.replace(/[^a-zA-Z0-9 Slovak-]/g, '_')}_OpenVPM.pdf`,
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const }
    };

    html2pdf().set(opt).from(element).save();
    showToast('PDF Vygenerované', 'Súbor sa sťahuje do vášho zariadenia.');
  };

  const addTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const removeTag = (t: string) => {
    setTags(tags.filter(tag => tag !== t));
  };

  const renderDocumentBlocks = (rawHtml: string) => {
    const parts = rawHtml.split(/(<pre class="mermaid">[\s\S]*?<\/pre>)/gi);

    return parts.map((part, i) => {
      if (part.startsWith('<pre class="mermaid">')) {
        const code = part.replace('<pre class="mermaid">', '').replace('</pre>', '');
        return <MermaidDiagram key={i} code={code} />;
      } else {
        return (
          <div
            key={i}
            className="prose max-w-none prose-headings:text-[#2D3748] prose-h1:text-2xl prose-h1:font-bold prose-h2:text-xl prose-h2:font-semibold prose-p:text-stone-800 prose-li:text-stone-800 leading-relaxed"
            dangerouslySetInnerHTML={{ __html: part }}
          />
        );
      }
    });
  };

  const filteredDocs = documents.filter(d => {
    const matchesSearch = d.title.toLowerCase().includes(searchQuery.toLowerCase()) || d.tags?.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || d.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* ZEN MODE FULLSCREEN OVERLAY */}
      {zenMode && activeDoc && (
        <div className="fixed inset-0 z-50 bg-[#FAF8F5] overflow-y-auto p-4 sm:p-8 animate-in fade-in duration-300 flex flex-col items-center">
          {/* Zen Top Header */}
          <div className="w-full max-w-4xl bg-white p-4 rounded-2xl border border-[#E8E1D5] shadow-md flex items-center justify-between mb-6 sticky top-4 z-20">
            <div className="flex items-center gap-3">
              <span className="text-xs font-black uppercase text-[#134027] bg-[#134027]/10 px-2.5 py-1 rounded-full flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" /> Zen Mode Písania
              </span>
              <h3 className="font-extrabold text-sm text-[#2D3748] truncate max-w-md">{title}</h3>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleSaveDoc()}
                className="bg-[#134027] text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer hover:bg-teal-900 transition-colors"
              >
                Uložiť
              </button>
              <button
                onClick={handleExportPDF}
                className="bg-stone-800 text-white px-4 py-2 rounded-xl text-xs font-bold cursor-pointer hover:bg-black transition-colors"
              >
                Export PDF
              </button>
              <button
                onClick={() => setZenMode(false)}
                className="p-2 text-stone-400 hover:text-stone-800 rounded-xl cursor-pointer"
                title="Opustiť Zen Mode"
              >
                <Minimize2 className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Centered Zen Sheet */}
          <div className="w-full max-w-4xl bg-white p-8 sm:p-12 rounded-2xl border border-[#E8E1D5] shadow-xl space-y-6">
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full text-3xl font-extrabold text-[#2D3748] border-b border-stone-200 pb-3 focus:outline-none"
              placeholder="Názov dokumentu..."
            />

            <textarea
              rows={20}
              value={content}
              onChange={e => setContent(e.target.value)}
              className="w-full p-4 bg-[#FAF8F5] border border-[#E8E1D5] rounded-xl text-xs font-mono text-stone-800 leading-relaxed focus:ring-2 focus:ring-[#134027]"
            />

            <div className="pt-6 border-t border-stone-100">
              <div className="text-xs font-bold text-stone-400 uppercase mb-3">Živý náhľad</div>
              <div className="p-6 bg-white border border-stone-200 rounded-xl">
                {renderDocumentBlocks(content)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Standard View Top Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#E8E1D5] shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-[#134027] uppercase tracking-wider">
            <BookOpen className="w-4 h-4 text-[#D4AF37]" />
            Dokumentačné Centrum & AI Canvas Engine
          </div>
          <h2 className="text-2xl font-bold text-[#2D3748] mt-1">
            AI Canvas predpisy & SOP
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            Vytvárajte, spolupíšte s AI a publikujte interné klinické predpisy, SOP a vzdelávacie letáky.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {activeDoc && (
            <button
              onClick={() => setZenMode(true)}
              className="flex items-center gap-1.5 bg-[#FAF8F5] hover:bg-stone-200 text-[#134027] px-4 py-2.5 rounded-xl text-xs font-bold border border-[#E8E1D5] transition-all cursor-pointer"
            >
              <Maximize2 className="w-4 h-4 text-[#D4AF37]" />
              Zen Mode
            </button>
          )}

          <button
            onClick={() => setShowTemplateModal(true)}
            className="flex items-center gap-1.5 bg-[#F5F1EB] hover:bg-stone-200 text-stone-800 px-4 py-2.5 rounded-xl text-xs font-bold border border-[#E8E1D5] transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#134027]" />
            Šablóny ({templates.length})
          </button>

          <button
            onClick={() => handleCreateNewDoc()}
            className="flex items-center gap-1.5 bg-[#134027] hover:bg-teal-900 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nový dokument
          </button>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Documents Selector */}
        <div className="lg:col-span-3 bg-white p-4 rounded-2xl border border-[#E8E1D5] shadow-xs space-y-4">
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-stone-400" />
              <input
                type="text"
                placeholder="Hľadať predpisy..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-[#F5F1EB] border border-[#E8E1D5] rounded-xl text-xs text-stone-800 focus:ring-2 focus:ring-[#134027]"
              />
            </div>

            <div className="flex gap-1 overflow-x-auto pb-1 text-[10px] font-bold">
              {['all', 'draft', 'published', 'archived'].map(f => (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === f ? 'bg-[#134027] text-white' : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                  }`}
                >
                  {f === 'all' && 'Všetky'}
                  {f === 'draft' && 'Koncepty'}
                  {f === 'published' && 'Schválené'}
                  {f === 'archived' && 'Archív'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 max-h-[550px] overflow-y-auto pr-1 custom-scrollbar">
            {loading ? (
              <div className="p-4 text-center text-xs text-stone-400 animate-pulse">Načítavam predpisy...</div>
            ) : filteredDocs.length === 0 ? (
              <div className="p-4 text-center text-xs text-stone-400">Žiadne dokumenty sa nenašli</div>
            ) : (
              filteredDocs.map(doc => (
                <div
                  key={doc.id}
                  onClick={() => selectDocument(doc)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                    activeDoc?.id === doc.id
                      ? 'bg-[#134027]/10 border-[#134027] shadow-xs'
                      : 'bg-white border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-[#2D3748] text-xs line-clamp-2 leading-snug">
                      {doc.title}
                    </h4>
                    <span
                      className={`text-[9px] font-extrabold px-2 py-0.5 rounded-full uppercase shrink-0 ${
                        doc.status === 'published'
                          ? 'bg-emerald-100 text-emerald-900'
                          : doc.status === 'draft'
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {doc.status === 'published' ? 'Schválený' : doc.status === 'draft' ? 'Koncept' : 'Archív'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-stone-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(doc.updatedAt).toLocaleDateString('sk-SK')}
                    </span>
                    <span className="truncate">{doc.authorName || 'Autor'}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Center: Main Editor & Preview Workspace */}
        <div className="lg:col-span-6 space-y-4">
          {activeDoc ? (
            <div className="bg-white p-6 rounded-2xl border border-[#E8E1D5] shadow-xs space-y-6 relative min-h-[650px]">
              {/* Publishing & Export Controls */}
              <div className="flex flex-wrap items-center justify-between pb-4 border-b border-[#E8E1D5] gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-stone-400 font-medium">Stav:</span>
                  <select
                    value={status}
                    onChange={e => setStatus(e.target.value as CanvasDocStatus)}
                    className="p-1.5 bg-[#F5F1EB] border border-[#E8E1D5] rounded-xl text-xs font-bold text-[#2D3748]"
                  >
                    <option value="draft">Koncept (Draft)</option>
                    <option value="published">Interný predpis (Publikovaný)</option>
                    <option value="archived">Archivovaný</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSaveDoc('published')}
                    disabled={saving}
                    className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                    Schváliť ako predpis
                  </button>

                  <button
                    onClick={handleExportPDF}
                    className="flex items-center gap-1.5 bg-stone-800 hover:bg-black text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-emerald-300" />
                    PDF
                  </button>
                </div>
              </div>

              {/* Title */}
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Názov predpisu..."
                className="w-full text-2xl font-bold text-[#2D3748] border-b border-stone-200 pb-2 focus:outline-none focus:border-[#134027]"
              />

              {/* Sticky Formatting Toolbar */}
              <div className="sticky top-16 z-10 flex items-center justify-between bg-[#FAF8F5]/95 backdrop-blur-md p-2 rounded-xl border border-[#E8E1D5] text-xs shadow-2xs">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => insertBlock('h1')}
                    className="p-1.5 hover:bg-white rounded-lg text-stone-700 font-bold cursor-pointer"
                    title="Nadpis 1"
                  >
                    <Heading1 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => insertBlock('h2')}
                    className="p-1.5 hover:bg-white rounded-lg text-stone-700 font-bold cursor-pointer"
                    title="Nadpis 2"
                  >
                    <Heading2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => insertBlock('list')}
                    className="p-1.5 hover:bg-white rounded-lg text-stone-700 cursor-pointer"
                    title="Zoznam"
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => insertBlock('table')}
                    className="p-1.5 hover:bg-white rounded-lg text-stone-700 cursor-pointer"
                    title="Tabuľka"
                  >
                    <TableIcon className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => insertBlock('mermaid')}
                    className="p-1.5 hover:bg-white rounded-lg text-stone-700 cursor-pointer"
                    title="Mermaid Flowchart"
                  >
                    <GitBranch className="w-4 h-4 text-purple-700" />
                  </button>
                </div>

                <button
                  onClick={() => setShowAiBar(!showAiBar)}
                  className="flex items-center gap-1.5 bg-[#134027] hover:bg-teal-900 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  AI Co-Pilot
                </button>
              </div>

              {/* Inline AI Prompt Bar */}
              {showAiBar && (
                <div className="bg-amber-50/90 p-4 rounded-xl border border-amber-200/90 space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-950">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                      Napíšte požiadavku pre AI na rozšírenie alebo úpravu...
                    </span>
                    <button onClick={() => setShowAiBar(false)} className="text-amber-800 hover:text-amber-950 font-bold">✕</button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Napr: Napíš sekciu o protokoloch anestézie u mačiek..."
                      value={aiPrompt}
                      onChange={e => setAiPrompt(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleAiAction('draft');
                      }}
                      className="flex-1 p-2.5 bg-white border border-amber-300 rounded-xl text-xs focus:ring-2 focus:ring-amber-500"
                    />
                    <button
                      onClick={() => handleAiAction('draft')}
                      disabled={isAiGenerating || !aiPrompt.trim()}
                      className="bg-amber-700 hover:bg-amber-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer flex items-center gap-1.5 shrink-0"
                    >
                      {isAiGenerating ? (
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <Wand2 className="w-4 h-4" />
                      )}
                      Vygenerovať
                    </button>
                  </div>
                </div>
              )}

              {/* Floating Selection Toolbar */}
              {selectionPosition && selectedText && (
                <div
                  style={{ top: `${selectionPosition.top}px`, left: `${selectionPosition.left}px` }}
                  className="fixed z-50 bg-[#134027] text-white p-1.5 rounded-xl shadow-xl border border-[#D4AF37]/30 flex items-center gap-1 animate-in zoom-in-95 duration-150"
                >
                  <button
                    onClick={() => handleAiAction('improve')}
                    className="px-2.5 py-1 hover:bg-[#1B5E3A] rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-[#D4AF37]" /> Vylepšiť
                  </button>
                  <button
                    onClick={() => handleAiAction('fear_free')}
                    className="px-2.5 py-1 hover:bg-[#1B5E3A] rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" /> Fear-Free
                  </button>
                  <button
                    onClick={() => handleAiAction('summarize')}
                    className="px-2.5 py-1 hover:bg-[#1B5E3A] rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    ✂️ Skrátiť
                  </button>
                  <button
                    onClick={() => handleAiAction('translate_hu')}
                    className="px-2.5 py-1 hover:bg-[#1B5E3A] rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Languages className="w-3.5 h-3.5 text-blue-300" /> HU Preklad
                  </button>
                </div>
              )}

              {/* Text Area Code Editor */}
              <div className="space-y-4">
                <textarea
                  rows={12}
                  value={content}
                  onChange={e => setContent(e.target.value)}
                  onMouseUp={handleTextSelection}
                  onKeyUp={handleTextSelection}
                  className="w-full p-4 bg-[#FAF8F5] border border-[#E8E1D5] rounded-xl text-xs font-mono text-stone-800 leading-relaxed focus:ring-2 focus:ring-[#134027]"
                  placeholder="Zadajte text alebo HTML kód predpisu..."
                />

                {/* Rendered Live Preview */}
                <div className="pt-4 border-t border-[#E8E1D5] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#134027]">
                    <Eye className="w-4 h-4" /> Live Náhľad Návrhu
                  </div>

                  <div
                    ref={editorRef}
                    className="p-6 bg-white border border-stone-200 rounded-2xl shadow-2xs space-y-4"
                  >
                    {renderDocumentBlocks(content)}
                  </div>
                </div>
              </div>

              {/* Hidden PDF Export Container */}
              <div className="hidden">
                <div ref={pdfExportRef} className="p-10 bg-white font-sans text-stone-900 space-y-6">
                  <div className="flex justify-between items-center pb-6 border-b-2 border-[#134027]">
                    <div>
                      <h1 className="text-2xl font-bold text-[#134027]">{brandKit.clinicName}</h1>
                      <p className="text-xs text-stone-500">{brandKit.address} | Tel: {brandKit.phone}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#134027] bg-[#134027]/10 px-3 py-1 rounded-full border border-[#134027]/20">
                        {status === 'published' ? 'Interný Predpis' : 'Pracovný Návrh'}
                      </span>
                      <p className="text-[10px] text-stone-400 mt-1">Dátum: {new Date().toLocaleDateString('sk-SK')}</p>
                    </div>
                  </div>

                  <div className="my-4">
                    <h2 className="text-2xl font-extrabold text-stone-800">{title}</h2>
                    <div className="flex gap-2 mt-2">
                      {tags.map((t, i) => (
                        <span key={i} className="text-[10px] bg-stone-100 text-stone-600 px-2 py-0.5 rounded font-semibold">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="py-2 text-sm leading-relaxed space-y-4">
                    {renderDocumentBlocks(content)}
                  </div>

                  <div className="pt-8 mt-12 border-t border-stone-200 text-center text-[10px] text-stone-400 space-y-1">
                    <p>{brandKit.clinicName} — Systém OpenVPM Social Studio</p>
                    <p className="italic">{brandKit.disclaimerText}</p>
                  </div>
                </div>
              </div>

              {/* Bottom Actions Bar */}
              <div className="flex items-center justify-between pt-4 border-t border-[#E8E1D5]">
                <button
                  onClick={() => handleDeleteDoc(activeDoc.id)}
                  className="text-xs font-bold text-rose-700 hover:text-rose-900 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" /> Vymazať dokument
                </button>

                <button
                  onClick={() => handleSaveDoc()}
                  disabled={saving}
                  className="flex items-center gap-2 bg-[#134027] hover:bg-teal-900 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4 text-[#D4AF37]" />
                  {saving ? 'Ukladám...' : 'Uložiť zmeny'}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-white p-12 rounded-2xl border border-[#E8E1D5] text-center text-stone-500 space-y-3">
              <FileText className="w-12 h-12 text-[#134027] mx-auto opacity-40" />
              <h3 className="font-bold text-[#2D3748]">Vyberte alebo vytvorte dokument</h3>
              <p className="text-xs">Kliknite na predpis vľavo alebo vytvorte nový dokument.</p>
            </div>
          )}
        </div>

        {/* Right Sidebar: Context & Metadata */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-[#E8E1D5] shadow-xs space-y-4">
            <h3 className="text-xs font-bold text-[#2D3748] uppercase tracking-wider flex items-center gap-1.5">
              <Tag className="w-4 h-4 text-[#134027]" /> Metadata & Značky
            </h3>

            <div className="space-y-2">
              <label className="text-xs font-medium text-stone-600">Značky predpisu:</label>
              <div className="flex flex-wrap gap-1.5">
                {tags.map(t => (
                  <span
                    key={t}
                    className="bg-[#F5F1EB] text-stone-800 text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-[#E8E1D5] flex items-center gap-1"
                  >
                    #{t}
                    <button onClick={() => removeTag(t)} className="text-stone-400 hover:text-rose-600 font-bold">×</button>
                  </span>
                ))}
              </div>

              <div className="flex gap-1 pt-1">
                <input
                  type="text"
                  placeholder="Pridať značku..."
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') addTag(); }}
                  className="flex-1 p-1.5 bg-[#FAF8F5] border border-[#E8E1D5] rounded-lg text-xs"
                />
                <button
                  onClick={addTag}
                  className="bg-[#134027] text-white text-xs px-3 py-1.5 rounded-lg font-bold hover:bg-teal-900 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#E8E1D5] shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2D3748] flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-[#134027]" />
                Brand Context AI
              </span>
              <input
                type="checkbox"
                checked={useBrandContext}
                onChange={e => setUseBrandContext(e.target.checked)}
                className="w-4 h-4 text-emerald-800 rounded border-gray-300 focus:ring-emerald-700 cursor-pointer"
              />
            </div>

            <p className="text-[11px] text-stone-500 leading-relaxed">
              AI automaticky do predpisu zakomponuje názov ambulancie a garanciu "Fear-Free" tónu.
            </p>

            <div className="bg-[#FAF8F5] p-3 rounded-xl border border-[#E8E1D5] text-[11px] space-y-1 text-stone-700">
              <div className="font-bold text-[#2D3748]">{brandKit.clinicName}</div>
              <div className="text-stone-500">Tón: {brandKit.toneOfVoice}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Template Chooser Modal */}
      {showTemplateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-[#E8E1D5] shadow-2xl space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center pb-4 border-b border-[#E8E1D5]">
              <div>
                <h3 className="text-xl font-bold text-[#2D3748] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#134027]" />
                  Knižnica Predpisových Šablón
                </h3>
                <p className="text-xs text-stone-500 mt-1">Vyberte šablónu pre okamžité predvyplnenie AI Canvas plátna.</p>
              </div>
              <button onClick={() => setShowTemplateModal(false)} className="text-stone-400 hover:text-stone-700 font-bold text-lg cursor-pointer">✕</button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {templates.map(tpl => (
                <div
                  key={tpl.id}
                  onClick={() => handleCreateNewDoc(tpl.contentSkeleton, tpl.name)}
                  className="p-4 bg-[#FAF8F5] hover:bg-[#134027]/10 border border-[#E8E1D5] hover:border-[#134027] rounded-2xl cursor-pointer transition-all space-y-2"
                >
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 uppercase">
                    {tpl.category}
                  </span>
                  <h4 className="font-bold text-[#2D3748] text-sm">{tpl.name}</h4>
                  <p className="text-xs text-stone-500 leading-relaxed">{tpl.description}</p>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setShowTemplateModal(false)}
                className="px-5 py-2.5 bg-stone-100 hover:bg-stone-200 text-[#2D3748] rounded-xl text-xs font-bold cursor-pointer"
              >
                Zatvoriť
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
