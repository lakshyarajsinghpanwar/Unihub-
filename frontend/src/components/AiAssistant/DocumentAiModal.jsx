import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { 
    FaTimes, FaBook, FaMagic, FaFileAlt, FaSpinner, 
    FaLightbulb, FaKey, FaListUl, FaGraduationCap, FaQuestionCircle,
    FaPaperPlane, FaCopy, FaCheck, FaRedoAlt, FaLock, FaExclamationTriangle,
    FaRobot, FaUserTie
} from 'react-icons/fa';

// 6 Structured Summary Modes
const SUMMARY_MODES = [
    { 
        id: 'short', 
        label: 'Short Summary', 
        icon: FaFileAlt, 
        desc: 'Quick 3–5 sentence high-level overview' 
    },
    { 
        id: 'detailed', 
        label: 'Detailed Summary', 
        icon: FaBook, 
        desc: 'Section-by-section comprehensive breakdown' 
    },
    { 
        id: 'keypoints', 
        label: 'Key Points', 
        icon: FaListUl, 
        desc: 'High-value facts, principles, and concepts' 
    },
    { 
        id: 'definitions', 
        label: 'Important Definitions', 
        icon: FaKey, 
        desc: 'Core terminology, formulas, and definitions' 
    },
    { 
        id: 'exam_revision', 
        label: 'Exam Revision Notes', 
        icon: FaGraduationCap, 
        desc: 'High-yield points for quick exam preparation' 
    },
    { 
        id: 'simple', 
        label: 'Explain Simply', 
        icon: FaLightbulb, 
        desc: 'Beginner-friendly conceptual explanation' 
    },
];

// Clickable Prompt Suggestions for Q&A
const QUICK_QUESTIONS = [
    'What are the main concepts?',
    'Explain Unit 1 simply.',
    'What should I study for the exam?'
];

// Helper function to format inline markdown (bold, italic, code)
const formatInlineText = (text = '') => {
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-gray-900">$1</strong>')
        .replace(/\*(.*?)\*/g, '<em class="italic text-gray-700">$1</em>')
        .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-mono font-bold">$1</code>');
};

// Formatted Markdown Study Note Renderer
const FormattedStudyNote = ({ content }) => {
    if (!content) return null;

    const lines = content.split('\n');
    return (
        <div className="space-y-3 text-sm text-gray-800 leading-relaxed font-sans">
            {lines.map((line, idx) => {
                const trimmed = line.trim();
                if (!trimmed) return <div key={idx} className="h-1" />;

                // H4 Subheader (#### )
                if (trimmed.startsWith('####')) {
                    const text = trimmed.replace(/^####\s*/, '');
                    return (
                        <h5 key={idx} className="text-xs font-black text-gray-800 uppercase tracking-wider mt-4 mb-1 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                            {text}
                        </h5>
                    );
                }

                // H3 Header (### )
                if (trimmed.startsWith('###')) {
                    const text = trimmed.replace(/^###\s*/, '');
                    return (
                        <h4 key={idx} className="text-base font-black text-gray-900 tracking-tight mt-4 mb-2 pb-1.5 border-b border-gray-100 flex items-center gap-2">
                            {text}
                        </h4>
                    );
                }

                // Blockquotes (> )
                if (trimmed.startsWith('>')) {
                    const text = trimmed.replace(/^>\s*/, '');
                    return (
                        <blockquote key={idx} className="p-3 bg-blue-50/60 border-l-4 border-blue-600 rounded-r-2xl text-xs text-blue-950 font-medium my-2">
                            <div dangerouslySetInnerHTML={{ __html: formatInlineText(text) }} />
                        </blockquote>
                    );
                }

                // Numbered lists (1. , 2. )
                const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
                if (numMatch) {
                    const num = numMatch[1];
                    const itemText = numMatch[2];
                    return (
                        <div key={idx} className="flex items-start gap-3 pl-1 py-0.5">
                            <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                                {num}
                            </span>
                            <div className="flex-1 text-sm font-medium text-gray-800" dangerouslySetInnerHTML={{ __html: formatInlineText(itemText) }} />
                        </div>
                    );
                }

                // Bullet points (- or *)
                if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
                    const text = trimmed.replace(/^[-*]\s*/, '');
                    return (
                        <div key={idx} className="flex items-start gap-2.5 pl-2 py-0.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-2"></span>
                            <div className="flex-1 text-sm text-gray-700" dangerouslySetInnerHTML={{ __html: formatInlineText(text) }} />
                        </div>
                    );
                }

                // Normal Paragraph
                return (
                    <p key={idx} className="text-gray-700 leading-relaxed font-normal" dangerouslySetInnerHTML={{ __html: formatInlineText(trimmed) }} />
                );
            })}
        </div>
    );
};

const DocumentAiModal = ({ isOpen, onClose, note }) => {
    const [activeTab, setActiveTab] = useState('summarize'); // 'summarize' | 'ask'
    const [selectedMode, setSelectedMode] = useState('keypoints');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const [questionInput, setQuestionInput] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (isOpen && note) {
            setResult(null);
            setError(null);
            setQuestionInput('');
            setSelectedMode('keypoints');
            // Automatically trigger keypoints summary on modal open
            handleSummarize('keypoints');
        }
    }, [isOpen, note?._id]);

    if (!isOpen || !note) return null;

    const token = localStorage.getItem('token');
    const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

    const handleSummarize = async (modeToUse) => {
        const mode = modeToUse || selectedMode;
        setSelectedMode(mode);
        setLoading(true);
        setError(null);
        setResult(null);

        try {
            const res = await axios.post(
                `${API_BASE_URL}/api/ai/document/${note._id}/summarize`,
                { mode },
                authHeaders
            );

            if (!res.data.success) {
                setError(res.data.error || 'Unable to read this document right now.');
            } else {
                setResult({
                    type: 'summary',
                    mode,
                    title: res.data.title,
                    subject: res.data.subject,
                    content: res.data.summary
                });
            }
        } catch (err) {
            const msg = err.response?.data?.message || err.response?.data?.error || 'Unable to read this document right now.';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleAskQuestion = async (customQuestion) => {
        const q = customQuestion || questionInput;
        if (!q.trim() || loading) return;

        setLoading(true);
        setError(null);
        setResult(null);

        try {
            const res = await axios.post(
                `${API_BASE_URL}/api/ai/document/${note._id}/ask`,
                { question: q },
                authHeaders
            );

            if (!res.data.success) {
                setError(res.data.error || 'Unable to read this document right now.');
            } else {
                setResult({
                    type: 'answer',
                    question: res.data.question,
                    content: res.data.answer
                });
            }
        } catch (err) {
            const msg = err.response?.data?.message || err.response?.data?.error || 'Unable to process your question.';
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleCopy = () => {
        if (!result?.content) return;
        // Strip markdown header symbols for clean plain text copy if desired, or copy raw text
        navigator.clipboard.writeText(result.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleRegenerate = () => {
        if (activeTab === 'summarize') {
            handleSummarize(selectedMode);
        } else if (activeTab === 'ask' && questionInput.trim()) {
            handleAskQuestion(questionInput);
        }
    };

    return (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-3 sm:p-6">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-gray-950/70 backdrop-blur-sm transition-opacity"
                onClick={onClose}
                aria-hidden="true"
            />

            {/* Modal Window Container */}
            <div className="relative w-full max-w-3xl bg-white rounded-[28px] sm:rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col max-h-[92vh] z-10 animate-in zoom-in-95 duration-200">
                
                {/* ── Modal Header: Structured Document Context ── */}
                <div className="p-5 sm:p-6 bg-gradient-to-r from-blue-50/90 via-indigo-50/70 to-slate-50 border-b border-gray-200 text-gray-900 flex items-start justify-between relative overflow-hidden shrink-0">
                    <div className="flex items-start gap-3.5 z-10 max-w-[88%]">
                        <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-xs shrink-0 mt-0.5">
                            <FaMagic size={16} />
                        </div>
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-black uppercase tracking-widest text-blue-700">
                                    UniHub AI • Academic Resource Assistant
                                </span>
                                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full border transition-all ${
                                    loading 
                                        ? 'bg-blue-100 text-blue-800 border-blue-200 animate-pulse' 
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}>
                                    {loading ? '● Analyzing document' : '● Ready'}
                                </span>
                            </div>
                            <h2 className="text-lg sm:text-xl font-black text-gray-900 leading-tight truncate">
                                {note.title}
                            </h2>
                            <p className="text-xs text-gray-500 font-medium flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-gray-800">{note.subject}</span>
                                <span>•</span>
                                <span>Prof. {note.faculty?.name || 'Faculty'}</span>
                                {note.department && (
                                    <>
                                        <span>•</span>
                                        <span className="text-gray-600">{note.department}</span>
                                    </>
                                )}
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-xl transition z-10 active:scale-90"
                        title="Close Assistant"
                        aria-label="Close Assistant"
                    >
                        <FaTimes size={16} />
                    </button>
                </div>

                {/* ── Tab Navigation: 2 Clear Primary Capabilities ── */}
                <div className="flex border-b border-gray-200 bg-gray-50/90 px-6 pt-2.5 gap-2 shrink-0">
                    <button
                        onClick={() => { 
                            setActiveTab('summarize');
                            if (!result || result.type !== 'summary') {
                                handleSummarize(selectedMode);
                            }
                        }}
                        className={`px-4 py-2.5 rounded-t-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                            activeTab === 'summarize'
                                ? 'bg-white text-blue-700 border-t-2 border-blue-600 shadow-xs'
                                : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100/60'
                        }`}
                    >
                        <FaFileAlt size={12} />
                        <span>Summarize Document</span>
                    </button>
                    <button
                        onClick={() => { 
                            setActiveTab('ask');
                        }}
                        className={`px-4 py-2.5 rounded-t-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer ${
                            activeTab === 'ask'
                                ? 'bg-white text-blue-700 border-t-2 border-blue-600 shadow-xs'
                                : 'text-gray-500 hover:text-gray-800 hover:bg-gray-100/60'
                        }`}
                    >
                        <FaQuestionCircle size={12} />
                        <span>Ask About Document</span>
                    </button>
                </div>

                {/* ── Main Modal Body ── */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/30">
                    
                    {/* TAB 1: Summarize Document Mode Options */}
                    {activeTab === 'summarize' && (
                        <div className="space-y-3">
                            <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block">
                                Select Summary Mode
                            </label>
                            
                            {/* 2-Column Desktop / 1-Column Mobile Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {SUMMARY_MODES.map((m) => {
                                    const Icon = m.icon;
                                    const isSelected = selectedMode === m.id;
                                    return (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => handleSummarize(m.id)}
                                            disabled={loading}
                                            className={`p-3.5 rounded-2xl text-left border transition-all duration-200 flex items-start gap-3 cursor-pointer ${
                                                isSelected
                                                    ? 'bg-blue-50/90 border-blue-500 text-blue-950 shadow-sm shadow-blue-500/10 ring-2 ring-blue-500/20'
                                                    : 'bg-white border-gray-200/80 hover:border-blue-300 text-gray-700 hover:bg-gray-50/80'
                                            }`}
                                        >
                                            <div className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                                                isSelected ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500'
                                            }`}>
                                                <Icon size={14} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between">
                                                    <span className="font-bold text-xs text-gray-900 block truncate">
                                                        {m.label}
                                                    </span>
                                                    {isSelected && (
                                                        <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                                                    )}
                                                </div>
                                                <p className="text-[11px] text-gray-500 font-medium leading-snug mt-0.5">
                                                    {m.desc}
                                                </p>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* TAB 2: Ask About Document Q&A */}
                    {activeTab === 'ask' && (
                        <div className="space-y-4">
                            {/* Input Form */}
                            <form 
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleAskQuestion();
                                }}
                                className="space-y-2"
                            >
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 block">
                                    Ask a Question About This Document
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        placeholder="Ask anything about this document..."
                                        value={questionInput}
                                        onChange={(e) => setQuestionInput(e.target.value)}
                                        disabled={loading}
                                        className="flex-1 px-4 py-3 bg-white border border-gray-200 rounded-2xl text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 font-medium transition shadow-xs"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!questionInput.trim() || loading}
                                        className="px-5 py-3 bg-gradient-to-r from-blue-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 disabled:opacity-50 text-white rounded-2xl font-bold text-xs transition shadow-md shadow-blue-500/20 flex items-center gap-2 shrink-0 cursor-pointer"
                                    >
                                        {loading ? <FaSpinner className="animate-spin" size={13} /> : <FaPaperPlane size={12} />}
                                        <span>Ask UniHub AI</span>
                                    </button>
                                </div>
                            </form>

                            {/* Clickable Quick Question Prompts */}
                            <div className="space-y-1.5 pt-1">
                                <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1 flex items-center gap-1.5">
                                    <FaLightbulb className="text-amber-500" size={11} /> Suggested Questions
                                </span>
                                <div className="flex flex-wrap gap-2">
                                    {QUICK_QUESTIONS.map((q, idx) => (
                                        <button
                                            key={idx}
                                            type="button"
                                            onClick={() => {
                                                setQuestionInput(q);
                                                handleAskQuestion(q);
                                            }}
                                            disabled={loading}
                                            className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white border border-gray-200 hover:border-blue-300 text-blue-700 hover:bg-blue-50/70 transition shadow-2xs cursor-pointer active:scale-95 text-left"
                                        >
                                            {q}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* ── AI Output / Loading / Error Display ── */}
                    <div className="pt-2">
                        {/* Loading State */}
                        {loading && (
                            <div className="py-12 px-6 flex flex-col items-center justify-center text-center space-y-3 bg-white rounded-3xl border border-gray-100 shadow-sm animate-pulse">
                                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/20">
                                    <FaSpinner className="animate-spin" size={20} />
                                </div>
                                <h4 className="font-black text-gray-900 text-sm">
                                    UniHub AI is analyzing your document...
                                </h4>
                                <p className="text-xs text-gray-400 max-w-sm font-medium">
                                    Extracting text directly from the uploaded file and generating verified study insights.
                                </p>
                            </div>
                        )}

                        {/* Error State */}
                        {error && !loading && (
                            <div className="p-5 bg-amber-50/90 border border-amber-200 rounded-2xl flex items-start gap-3.5 text-amber-900 shadow-sm">
                                <FaExclamationTriangle className="text-amber-600 shrink-0 mt-0.5" size={18} />
                                <div className="space-y-1">
                                    <h5 className="font-black text-xs uppercase tracking-wider text-amber-800">
                                        Unable to Analyze Document
                                    </h5>
                                    <p className="text-xs font-medium leading-relaxed text-amber-900">
                                        {error}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Formatted Output Card */}
                        {result && !loading && (
                            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 space-y-4 animate-in fade-in duration-300">
                                {/* Output Actions Bar: Title + Copy & Regenerate */}
                                <div className="flex items-center justify-between border-b border-gray-100 pb-3 flex-wrap gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg">
                                        {result.type === 'summary' 
                                            ? `✨ ${SUMMARY_MODES.find(m => m.id === result.mode)?.label || 'Study Summary'}` 
                                            : `💬 Q&A Answer`
                                        }
                                    </span>
                                    
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={handleRegenerate}
                                            className="text-xs font-bold text-gray-500 hover:text-blue-600 transition flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 hover:bg-blue-50 rounded-xl border border-gray-100 cursor-pointer"
                                            title="Regenerate Output"
                                        >
                                            <FaRedoAlt size={10} />
                                            <span>Regenerate</span>
                                        </button>
                                        <button
                                            onClick={handleCopy}
                                            className="text-xs font-bold text-gray-500 hover:text-blue-600 transition flex items-center gap-1.5 px-2.5 py-1.5 bg-gray-50 hover:bg-blue-50 rounded-xl border border-gray-100 cursor-pointer"
                                            title="Copy to Clipboard"
                                        >
                                            {copied ? <FaCheck className="text-emerald-500" size={11} /> : <FaCopy size={11} />}
                                            <span>{copied ? 'Copied!' : 'Copy'}</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Formatted Content */}
                                <div className="pt-1">
                                    <FormattedStudyNote content={result.content} />
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* ── Modal Footer: Authorization Indicator & Close ── */}
                <div className="px-6 py-3.5 bg-gray-50/90 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500 shrink-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100">
                        <FaCheck size={10} className="text-emerald-600" />
                        <span>✓ Based on your authorized course material</span>
                    </div>
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-gray-200/80 hover:bg-gray-300 text-gray-700 font-bold rounded-xl transition text-xs cursor-pointer active:scale-95"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DocumentAiModal;
