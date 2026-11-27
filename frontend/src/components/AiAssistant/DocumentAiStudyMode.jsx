import { useState, useEffect, useRef } from 'react';
import API_BASE_URL from '../../config/api.js';
import { 
    FaMagic, FaTimes, FaBookOpen, FaLightbulb, FaCheckCircle, 
    FaListOl, FaGraduationCap, FaQuestionCircle, FaPaperPlane, 
    FaSpinner, FaCopy, FaCheck, FaRedoAlt, FaExclamationTriangle,
    FaArrowRight, FaTrophy, FaRedo, FaInfoCircle, FaLaptopCode,
    FaRegLightbulb, FaBalanceScale, FaListUl
} from 'react-icons/fa';
import axios from 'axios';

// Synthesis Modes Config
const STUDY_MODES = [
    { id: 'keypoints', label: 'Key Points', icon: FaCheckCircle, desc: 'Core synthesized concepts' },
    { id: 'short', label: 'Short Summary', icon: FaBookOpen, desc: 'High-level architectural overview' },
    { id: 'detailed', label: 'Detailed Summary', icon: FaListUl, desc: 'Section-by-section breakdown' },
    { id: 'definitions', label: 'Definitions', icon: FaGraduationCap, desc: 'Formal verified definitions' },
    { id: 'simple', label: 'Explain Simply', icon: FaLightbulb, desc: 'Beginner-friendly analogies' },
    { id: 'steps', label: 'Step-by-Step', icon: FaListOl, desc: 'Phased procedural walkthrough' },
    { id: 'compare', label: 'Compare Concepts', icon: FaBalanceScale, desc: 'Structured comparison tables' }
];

// Contextual Quick Prompt Suggestions
const SUGGESTED_PROMPTS = [
    'Explain compiler phases step by step',
    'Difference between Token and Lexeme',
    'Give me an example with E = M * C ** 2',
    'Explain lexical analysis simply',
    'What should I revise for the exam?',
    'What is the role of a scanner?'
];

// Helper to format inline markdown (bold, italic, inline code)
const formatInline = (text = '') => {
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong class="font-black text-gray-900">$1</strong>')
        .replace(/\*(.*?)\*/g, '<em class="italic text-gray-700">$1</em>')
        .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded text-xs font-mono font-bold">$1</code>');
};

// Rich Markdown Study Note Renderer (Headings, Tables, Lists, Callouts, Code Blocks)
const FormattedStudyContent = ({ content }) => {
    if (!content) return null;

    const lines = content.split('\n');
    let inTable = false;
    let tableRows = [];
    const elements = [];

    const flushTable = (key) => {
        if (tableRows.length > 0) {
            const headerRow = tableRows[0];
            const dataRows = tableRows.slice(1).filter(r => !r.every(c => c.replace(/[-:]/g, '').trim() === ''));

            elements.push(
                <div key={`table-${key}`} className="overflow-x-auto my-4 rounded-xl border border-gray-200 shadow-2xs">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-blue-50/80 border-b border-gray-200">
                                {headerRow.map((cell, cIdx) => (
                                    <th key={cIdx} className="p-3 font-extrabold text-blue-950 uppercase tracking-wider">
                                        <span dangerouslySetInnerHTML={{ __html: formatInline(cell.trim()) }} />
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {dataRows.map((row, rIdx) => (
                                <tr key={rIdx} className="hover:bg-gray-50/60 transition-colors">
                                    {row.map((cell, cIdx) => (
                                        <td key={cIdx} className="p-3 text-gray-700 font-medium leading-relaxed">
                                            <span dangerouslySetInnerHTML={{ __html: formatInline(cell.trim()) }} />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
            tableRows = [];
            inTable = false;
        }
    };

    lines.forEach((line, idx) => {
        const trimmed = line.trim();

        // Table row detection (| Cell | Cell |)
        if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
            inTable = true;
            const cells = trimmed.slice(1, -1).split('|');
            tableRows.push(cells);
            return;
        } else if (inTable) {
            flushTable(idx);
        }

        if (!trimmed) {
            elements.push(<div key={idx} className="h-1" />);
            return;
        }

        // H4 Header (#### )
        if (trimmed.startsWith('####')) {
            elements.push(
                <h5 key={idx} className="text-xs font-black text-gray-800 uppercase tracking-wider mt-4 mb-1.5 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                    <span>{trimmed.replace(/^####\s*/, '')}</span>
                </h5>
            );
            return;
        }

        // H3 Header (### )
        if (trimmed.startsWith('###')) {
            elements.push(
                <h4 key={idx} className="text-base sm:text-lg font-black text-gray-900 tracking-tight mt-5 mb-2 pb-1.5 border-b border-gray-100 flex items-center gap-2">
                    <span>{trimmed.replace(/^###\s*/, '')}</span>
                </h4>
            );
            return;
        }

        // Blockquotes (> )
        if (trimmed.startsWith('>')) {
            const text = trimmed.replace(/^>\s*/, '');
            elements.push(
                <blockquote key={idx} className="p-3.5 bg-blue-50/70 border-l-4 border-blue-600 rounded-r-2xl text-xs text-blue-950 font-medium my-2.5 shadow-2xs">
                    <div dangerouslySetInnerHTML={{ __html: formatInline(text) }} />
                </blockquote>
            );
            return;
        }

        // Numbered list items (1. , 2. )
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
        if (numMatch) {
            elements.push(
                <div key={idx} className="flex items-start gap-3 pl-1 py-1">
                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                        {numMatch[1]}
                    </span>
                    <div className="flex-1 text-sm text-gray-800 font-medium leading-relaxed" dangerouslySetInnerHTML={{ __html: formatInline(numMatch[2]) }} />
                </div>
            );
            return;
        }

        // Bullet points (- or *)
        if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
            const text = trimmed.replace(/^[-*]\s*/, '');
            elements.push(
                <div key={idx} className="flex items-start gap-2.5 pl-2 py-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-2"></span>
                    <div className="flex-1 text-sm text-gray-700 leading-relaxed font-normal" dangerouslySetInnerHTML={{ __html: formatInline(text) }} />
                </div>
            );
            return;
        }

        // Normal paragraph
        elements.push(
            <p key={idx} className="text-sm text-gray-700 leading-relaxed font-normal my-1" dangerouslySetInnerHTML={{ __html: formatInline(trimmed) }} />
        );
    });

    if (inTable) {
        flushTable('final');
    }

    return <div className="space-y-1">{elements}</div>;
};

const DocumentAiStudyMode = ({ isOpen, onClose, note }) => {
    // Primary Tab: 'notes' | 'topics' | 'quiz' | 'revision'
    const [mainTab, setMainTab] = useState('notes');
    const [studyMode, setStudyMode] = useState('keypoints');
    const [selectedTopicId, setSelectedTopicId] = useState('topic_1');

    // Data States
    const [structure, setStructure] = useState(null);
    const [loadingStructure, setLoadingStructure] = useState(false);
    const [studyContent, setStudyContent] = useState(null);
    const [loadingStudy, setLoadingStudy] = useState(false);

    // Quiz States
    const [quizQuestions, setQuizQuestions] = useState([]);
    const [loadingQuiz, setLoadingQuiz] = useState(false);
    const [quizCurrentIndex, setQuizCurrentIndex] = useState(0);
    const [quizSelectedOption, setQuizSelectedOption] = useState(null);
    const [quizAnswered, setQuizAnswered] = useState(false);
    const [quizScore, setQuizScore] = useState(0);
    const [quizCompleted, setQuizCompleted] = useState(false);
    const [quizAnswersRecord, setQuizAnswersRecord] = useState([]);

    // AI Chat & Conversational Memory States
    const [chatHistory, setChatHistory] = useState([]);
    const [questionInput, setQuestionInput] = useState('');
    const [loadingChat, setLoadingChat] = useState(false);
    const [copied, setCopied] = useState(false);

    const chatEndRef = useRef(null);

    const token = localStorage.getItem('token');
    const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

    // Load Document Structure & Initial Keypoints on open
    useEffect(() => {
        if (isOpen && note?._id) {
            setMainTab('notes');
            setStudyMode('keypoints');
            setChatHistory([]);
            setQuizCompleted(false);
            setQuizCurrentIndex(0);
            setQuizScore(0);

            // Fetch topics structure
            const fetchStructure = async () => {
                setLoadingStructure(true);
                try {
                    const res = await axios.get(
                        `${API_BASE_URL}/api/ai/document/${note._id}/topics`,
                        authHeaders
                    );
                    if (res.data.success) {
                        setStructure(res.data);
                        if (res.data.topics?.length > 0) {
                            setSelectedTopicId(res.data.topics[0].id);
                        }
                    }
                } catch (err) {
                    console.error('Failed to load document structure:', err);
                } finally {
                    setLoadingStructure(false);
                }
            };

            fetchStructure();
            loadStudySynthesis('keypoints');
        }
    }, [isOpen, note?._id]);

    // Auto-scroll chat
    useEffect(() => {
        if (chatEndRef.current) {
            chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [chatHistory, loadingChat]);

    if (!isOpen || !note) return null;

    // Load pedagogical study content for selected mode
    const loadStudySynthesis = async (mode, topicId = null) => {
        setLoadingStudy(true);
        setStudyContent(null);
        try {
            const res = await axios.post(
                `${API_BASE_URL}/api/ai/document/${note._id}/summarize`,
                { mode, topicId },
                authHeaders
            );
            if (res.data.success) {
                setStudyContent(res.data.summary);
            }
        } catch (err) {
            setStudyContent('Unable to generate study notes right now. Please try again.');
        } finally {
            setLoadingStudy(false);
        }
    };

    // Switch synthesis mode
    const handleSelectMode = (modeId) => {
        setStudyMode(modeId);
        loadStudySynthesis(modeId);
    };

    // Load Topic Micro-Lesson
    const handleSelectTopic = (topicId) => {
        setSelectedTopicId(topicId);
        loadStudySynthesis('topic', topicId);
    };

    // Initialize or Reset Quiz
    const handleStartQuiz = async () => {
        setLoadingQuiz(true);
        setQuizCompleted(false);
        setQuizCurrentIndex(0);
        setQuizScore(0);
        setQuizSelectedOption(null);
        setQuizAnswered(false);
        setQuizAnswersRecord([]);

        try {
            const res = await axios.get(
                `${API_BASE_URL}/api/ai/document/${note._id}/quiz`,
                authHeaders
            );
            if (res.data.success && Array.isArray(res.data.questions)) {
                setQuizQuestions(res.data.questions);
            }
        } catch (err) {
            console.error('Failed to load quiz:', err);
        } finally {
            setLoadingQuiz(false);
        }
    };

    // Handle Quiz Option Selection
    const handleSelectQuizOption = (optionIndex) => {
        if (quizAnswered) return;
        const currentQ = quizQuestions[quizCurrentIndex];
        const isCorrect = optionIndex === currentQ.correctIndex;

        setQuizSelectedOption(optionIndex);
        setQuizAnswered(true);

        if (isCorrect) {
            setQuizScore(prev => prev + 1);
        }

        setQuizAnswersRecord(prev => [
            ...prev,
            {
                questionId: currentQ.id,
                selectedOption: optionIndex,
                isCorrect,
                topic: currentQ.topic
            }
        ]);
    };

    // Next Quiz Question
    const handleNextQuizQuestion = () => {
        if (quizCurrentIndex + 1 < quizQuestions.length) {
            setQuizCurrentIndex(prev => prev + 1);
            setQuizSelectedOption(null);
            setQuizAnswered(false);
        } else {
            setQuizCompleted(true);
        }
    };

    // Send Q&A message with multi-turn history
    const handleSendQuestion = async (customQ = null) => {
        const query = customQ || questionInput;
        if (!query.trim() || loadingChat) return;

        const newStudentMsg = { role: 'student', question: query };
        setChatHistory(prev => [...prev, newStudentMsg]);
        setQuestionInput('');
        setLoadingChat(true);

        try {
            const res = await axios.post(
                `${API_BASE_URL}/api/ai/document/${note._id}/ask`,
                {
                    question: query,
                    conversationHistory: chatHistory,
                    currentTopicId: selectedTopicId
                },
                authHeaders
            );

            if (res.data.success) {
                setChatHistory(prev => [
                    ...prev,
                    {
                        role: 'ai',
                        answer: res.data.answer,
                        source: res.data.source
                    }
                ]);
            }
        } catch (err) {
            setChatHistory(prev => [
                ...prev,
                {
                    role: 'ai',
                    answer: 'I could not process this question right now. Please try again.',
                    source: null
                }
            ]);
        } finally {
            setLoadingChat(false);
        }
    };

    const handleCopyContent = () => {
        if (!studyContent) return;
        navigator.clipboard.writeText(studyContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const currentQuizQ = quizQuestions[quizCurrentIndex];

    return (
        <div className="fixed inset-0 z-50 bg-gray-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in duration-200">
            {/* Workspace Container */}
            <div className="relative w-full max-w-7xl h-[94vh] bg-white rounded-3xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col">
                
                {/* ── Top Workspace Bar: Branding, Course Metadata & Trust Indicator ── */}
                <div className="p-4 sm:p-5 bg-gradient-to-r from-blue-50/90 via-indigo-50/70 to-slate-50 border-b border-gray-200 text-gray-900 flex items-center justify-between gap-4 shrink-0">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
                            <FaMagic size={17} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-black uppercase tracking-widest text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-md border border-blue-200">
                                    UniHub AI • Study Mode
                                </span>
                                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    <span>Study Session Active</span>
                                </span>
                            </div>
                            <h2 className="text-base sm:text-lg font-black text-gray-900 leading-tight truncate mt-0.5">
                                {note.title} — <span className="text-blue-700 font-extrabold">{note.subject}</span>
                            </h2>
                            <p className="text-xs text-gray-500 font-medium flex items-center gap-2 truncate">
                                <span>Prof. {note.faculty?.name || 'Faculty'}</span>
                                <span>•</span>
                                <span className="text-emerald-700 font-bold flex items-center gap-1">
                                    <FaCheckCircle size={10} />
                                    <span>✓ Based on your authorized course material</span>
                                </span>
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        className="p-2.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-2xl transition-all cursor-pointer active:scale-95 shrink-0"
                        title="Close Study Workspace"
                        aria-label="Close Study Workspace"
                    >
                        <FaTimes size={18} />
                    </button>
                </div>

                {/* ── Main Workspace Body: 2-Column Desktop Grid ── */}
                <div className="flex-1 flex flex-col lg:flex-row overflow-hidden bg-slate-50/40">
                    
                    {/* ════ LEFT COLUMN: Study Content Workspace (65% Width) ════ */}
                    <div className="flex-1 lg:w-[63%] flex flex-col border-r border-gray-200/80 bg-white overflow-hidden">
                        
                        {/* 1. Main Navigation Tabs */}
                        <div className="flex border-b border-gray-200 bg-gray-50/80 px-4 sm:px-6 pt-2.5 gap-2 shrink-0 overflow-x-auto">
                            <button
                                onClick={() => {
                                    setMainTab('notes');
                                    loadStudySynthesis(studyMode);
                                }}
                                className={`px-4 py-2.5 rounded-t-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                                    mainTab === 'notes'
                                        ? 'bg-white text-blue-700 border-t-2 border-blue-600 shadow-xs'
                                        : 'text-gray-500 hover:text-gray-800'
                                }`}
                            >
                                <FaBookOpen size={12} />
                                <span>Study Notes</span>
                            </button>

                            <button
                                onClick={() => {
                                    setMainTab('topics');
                                    handleSelectTopic(selectedTopicId || 'topic_1');
                                }}
                                className={`px-4 py-2.5 rounded-t-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                                    mainTab === 'topics'
                                        ? 'bg-white text-blue-700 border-t-2 border-blue-600 shadow-xs'
                                        : 'text-gray-500 hover:text-gray-800'
                                }`}
                            >
                                <FaLaptopCode size={12} />
                                <span>Topic Lessons</span>
                            </button>

                            <button
                                onClick={() => {
                                    setMainTab('quiz');
                                    if (quizQuestions.length === 0) {
                                        handleStartQuiz();
                                    }
                                }}
                                className={`px-4 py-2.5 rounded-t-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                                    mainTab === 'quiz'
                                        ? 'bg-white text-blue-700 border-t-2 border-blue-600 shadow-xs'
                                        : 'text-gray-500 hover:text-gray-800'
                                }`}
                            >
                                <FaTrophy size={12} />
                                <span>Interactive Quiz</span>
                            </button>

                            <button
                                onClick={() => {
                                    setMainTab('revision');
                                    loadStudySynthesis('exam_revision');
                                }}
                                className={`px-4 py-2.5 rounded-t-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                                    mainTab === 'revision'
                                        ? 'bg-white text-blue-700 border-t-2 border-blue-600 shadow-xs'
                                        : 'text-gray-500 hover:text-gray-800'
                                }`}
                            >
                                <FaGraduationCap size={13} />
                                <span>Revision Sheet</span>
                            </button>
                        </div>

                        {/* 2. Sub-Bar: Synthesis Mode Switcher (When in Notes Mode) */}
                        {mainTab === 'notes' && (
                            <div className="p-3 sm:px-6 bg-slate-50/70 border-b border-gray-100 flex items-center justify-between gap-2 overflow-x-auto shrink-0">
                                <div className="flex items-center gap-1.5 flex-nowrap">
                                    {STUDY_MODES.map((m) => {
                                        const Icon = m.icon;
                                        const isSelected = studyMode === m.id;
                                        return (
                                            <button
                                                key={m.id}
                                                type="button"
                                                onClick={() => handleSelectMode(m.id)}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95 ${
                                                    isSelected
                                                        ? 'bg-blue-600 text-white shadow-xs shadow-blue-500/20'
                                                        : 'bg-white text-gray-600 border border-gray-200/80 hover:border-blue-300 hover:text-blue-600'
                                                }`}
                                            >
                                                <Icon size={11} />
                                                <span>{m.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        onClick={handleCopyContent}
                                        className="p-1.5 px-2.5 bg-white border border-gray-200 hover:border-blue-300 text-gray-600 hover:text-blue-600 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                                        title="Copy Notes"
                                    >
                                        {copied ? <FaCheck className="text-emerald-500" size={11} /> : <FaCopy size={11} />}
                                        <span>{copied ? 'Copied' : 'Copy'}</span>
                                    </button>
                                    <button
                                        onClick={() => loadStudySynthesis(studyMode)}
                                        className="p-1.5 px-2 bg-white border border-gray-200 hover:border-blue-300 text-gray-600 hover:text-blue-600 rounded-xl text-xs transition cursor-pointer"
                                        title="Regenerate"
                                    >
                                        <FaRedoAlt size={11} />
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* 3. Main Display Area: Notes / Lessons / Quiz / Revision */}
                        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                            
                            {/* TAB 1: Study Notes Content */}
                            {mainTab === 'notes' && (
                                <div>
                                    {loadingStudy ? (
                                        <div className="py-20 flex flex-col items-center justify-center text-center space-y-3">
                                            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/20">
                                                <FaSpinner className="animate-spin" size={20} />
                                            </div>
                                            <h4 className="font-bold text-gray-900 text-sm">
                                                Reading course material & synthesizing study notes...
                                            </h4>
                                            <p className="text-xs text-gray-400 max-w-sm">
                                                Removing PDF noise and organizing concepts according to authorized syllabus standards.
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-2xs">
                                            <FormattedStudyContent content={studyContent} />
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* TAB 2: Topic Navigator & Structured Micro-Lessons */}
                            {mainTab === 'topics' && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full">
                                    {/* Topic Navigation Sidebar */}
                                    <div className="md:col-span-1 space-y-2">
                                        <div className="text-[10px] font-black uppercase tracking-wider text-gray-400 px-1">
                                            Table of Contents (8 Topics)
                                        </div>
                                        <div className="space-y-1.5 max-h-[60vh] overflow-y-auto pr-1">
                                            {(structure?.topics || []).map((t, idx) => (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => handleSelectTopic(t.id)}
                                                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                                                        selectedTopicId === t.id
                                                            ? 'bg-blue-50/90 border-blue-500 text-blue-950 font-bold shadow-xs'
                                                            : 'bg-white border-gray-200/80 hover:border-blue-300 text-gray-700'
                                                    }`}
                                                >
                                                    <div className="text-[10px] font-bold text-blue-600 uppercase">
                                                        Topic {idx + 1}
                                                    </div>
                                                    <h5 className="text-xs font-bold truncate mt-0.5">
                                                        {t.title}
                                                    </h5>
                                                    <span className="text-[10px] text-gray-400 mt-1 block">
                                                        Pages {t.pageRange}
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Selected Topic Content */}
                                    <div className="md:col-span-2 bg-white rounded-2xl border border-gray-100 p-5 shadow-2xs overflow-y-auto max-h-[70vh]">
                                        {loadingStudy ? (
                                            <div className="py-20 flex flex-col items-center justify-center text-center space-y-2">
                                                <FaSpinner className="animate-spin text-blue-600 text-xl" />
                                                <p className="text-xs text-gray-500 font-medium">Generating structured lesson...</p>
                                            </div>
                                        ) : (
                                            <FormattedStudyContent content={studyContent} />
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* TAB 3: Interactive Quiz Mode */}
                            {mainTab === 'quiz' && (
                                <div className="max-w-2xl mx-auto py-2">
                                    {loadingQuiz ? (
                                        <div className="py-20 text-center space-y-3">
                                            <FaSpinner className="animate-spin text-blue-600 text-2xl mx-auto" />
                                            <p className="text-xs text-gray-500 font-bold">Generating grounded study questions...</p>
                                        </div>
                                    ) : quizCompleted ? (
                                        /* Quiz Results Scorecard */
                                        <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 text-center space-y-5 shadow-sm">
                                            <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-amber-400 to-amber-500 text-white flex items-center justify-center text-2xl mx-auto shadow-lg shadow-amber-500/20">
                                                <FaTrophy />
                                            </div>
                                            <div>
                                                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                                    Quiz Completed!
                                                </span>
                                                <h3 className="text-2xl font-black text-gray-900 mt-1">
                                                    Your Score: {quizScore} / {quizQuestions.length} ({Math.round((quizScore / quizQuestions.length) * 100)}%)
                                                </h3>
                                                <p className="text-xs text-gray-500 mt-1">
                                                    {quizScore >= 4 
                                                        ? 'Outstanding mastery of Unit 1 course concepts!' 
                                                        : 'Good attempt. Review the recommended sections below to reinforce key concepts.'
                                                    }
                                                </p>
                                            </div>

                                            {/* Review Recommendations */}
                                            <div className="text-left bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-2">
                                                <div className="text-xs font-bold text-gray-700">Question Summary:</div>
                                                <div className="space-y-1.5">
                                                    {quizAnswersRecord.map((ans, idx) => (
                                                        <div key={idx} className="flex items-center justify-between text-xs py-1 border-b border-gray-200/60 last:border-b-0">
                                                            <span className="text-gray-600 font-medium">Question {idx + 1} ({ans.topic})</span>
                                                            <span className={`font-bold px-2 py-0.5 rounded-md text-[10px] ${
                                                                ans.isCorrect 
                                                                    ? 'bg-emerald-100 text-emerald-800' 
                                                                    : 'bg-rose-100 text-rose-800'
                                                            }`}>
                                                                {ans.isCorrect ? '✓ Correct' : '✕ Missed'}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <button
                                                onClick={handleStartQuiz}
                                                className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl font-bold text-xs shadow-md transition flex items-center gap-2 mx-auto cursor-pointer"
                                            >
                                                <FaRedo size={11} />
                                                <span>Retake Quiz</span>
                                            </button>
                                        </div>
                                    ) : currentQuizQ ? (
                                        /* Question Card */
                                        <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 space-y-5 shadow-sm">
                                            {/* Question Progress Header */}
                                            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                                                        Question {quizCurrentIndex + 1} of {quizQuestions.length}
                                                    </span>
                                                    <span className="text-xs text-gray-400 font-medium">
                                                        Topic: {currentQuizQ.topic}
                                                    </span>
                                                </div>
                                                <span className="text-xs font-bold text-gray-500">
                                                    Score: {quizScore}
                                                </span>
                                            </div>

                                            {/* Question Text */}
                                            <h4 className="text-base sm:text-lg font-black text-gray-900 leading-snug">
                                                {currentQuizQ.question}
                                            </h4>

                                            {/* Options List */}
                                            <div className="space-y-2.5">
                                                {currentQuizQ.options.map((option, optIdx) => {
                                                    const isSelected = quizSelectedOption === optIdx;
                                                    const isCorrect = optIdx === currentQuizQ.correctIndex;
                                                    
                                                    let optionStyle = 'bg-white border-gray-200 hover:border-blue-400 hover:bg-blue-50/30 text-gray-800';
                                                    if (quizAnswered) {
                                                        if (isCorrect) {
                                                            optionStyle = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold ring-2 ring-emerald-400/20';
                                                        } else if (isSelected && !isCorrect) {
                                                            optionStyle = 'bg-rose-50 border-rose-400 text-rose-950 font-bold';
                                                        } else {
                                                            optionStyle = 'bg-gray-50 border-gray-200 text-gray-400 opacity-60';
                                                        }
                                                    }

                                                    return (
                                                        <button
                                                            key={optIdx}
                                                            type="button"
                                                            disabled={quizAnswered}
                                                            onClick={() => handleSelectQuizOption(optIdx)}
                                                            className={`w-full text-left p-3.5 sm:p-4 rounded-2xl border transition-all flex items-start gap-3 cursor-pointer ${optionStyle}`}
                                                        >
                                                            <span className={`w-6 h-6 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 mt-0.5 ${
                                                                quizAnswered && isCorrect 
                                                                    ? 'bg-emerald-600 text-white' 
                                                                    : isSelected && !isCorrect 
                                                                    ? 'bg-rose-600 text-white' 
                                                                    : 'bg-gray-100 text-gray-700'
                                                            }`}>
                                                                {['A', 'B', 'C', 'D'][optIdx]}
                                                            </span>
                                                            <span className="text-xs sm:text-sm font-medium leading-relaxed flex-1">
                                                                {option}
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {/* Feedback & Explanation (revealed after answer) */}
                                            {quizAnswered && (
                                                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-200 space-y-2 animate-in fade-in duration-200">
                                                    <div className="flex items-center gap-2">
                                                        {quizSelectedOption === currentQuizQ.correctIndex ? (
                                                            <span className="text-xs font-black text-emerald-700 flex items-center gap-1.5">
                                                                <FaCheckCircle /> Correct Answer!
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs font-black text-rose-700 flex items-center gap-1.5">
                                                                <FaExclamationTriangle /> Not quite right.
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-gray-700 leading-relaxed font-normal">
                                                        {currentQuizQ.explanation}
                                                    </p>
                                                    <div className="text-[11px] font-bold text-gray-400 pt-1 border-t border-gray-200/60">
                                                        Source: {currentQuizQ.source}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Next Question CTA */}
                                            {quizAnswered && (
                                                <button
                                                    onClick={handleNextQuizQuestion}
                                                    className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl font-bold text-xs transition shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                                                >
                                                    <span>{quizCurrentIndex + 1 < quizQuestions.length ? 'Next Question' : 'View Final Score'}</span>
                                                    <FaArrowRight size={11} />
                                                </button>
                                            )}
                                        </div>
                                    ) : null}
                                </div>
                            )}

                            {/* TAB 4: Revision Sheet */}
                            {mainTab === 'revision' && (
                                <div>
                                    {loadingStudy ? (
                                        <div className="py-20 text-center space-y-2">
                                            <FaSpinner className="animate-spin text-blue-600 text-xl mx-auto" />
                                            <p className="text-xs text-gray-400 font-medium">Compiling exam revision sheet...</p>
                                        </div>
                                    ) : (
                                        <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-2xs">
                                            <FormattedStudyContent content={studyContent} />
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ════ RIGHT COLUMN: Conversational AI Study Panel (35% Width) ════ */}
                    <div className="lg:w-[37%] flex flex-col bg-slate-50/70 border-t lg:border-t-0 border-gray-200">
                        
                        {/* Panel Header */}
                        <div className="px-5 py-3.5 border-b border-gray-200 bg-white flex items-center justify-between shrink-0">
                            <div className="flex items-center gap-2 font-bold text-gray-900 text-xs">
                                <FaQuestionCircle className="text-blue-600" />
                                <span>Ask UniHub AI Study Companion</span>
                            </div>
                            {chatHistory.length > 0 && (
                                <button
                                    onClick={() => setChatHistory([])}
                                    className="text-[11px] font-bold text-gray-400 hover:text-gray-600 transition"
                                >
                                    Clear Chat
                                </button>
                            )}
                        </div>

                        {/* Chat Messages Feed */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                            {chatHistory.length === 0 ? (
                                <div className="py-8 text-center space-y-3">
                                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                                        <FaRegLightbulb size={18} />
                                    </div>
                                    <div>
                                        <h5 className="font-bold text-xs text-gray-800">
                                            Have questions about this material?
                                        </h5>
                                        <p className="text-[11px] text-gray-400 max-w-xs mx-auto mt-0.5">
                                            Ask anything from Unit 1. UniHub AI answers strictly using your authorized course content.
                                        </p>
                                    </div>

                                    {/* Clickable Suggested Question Chips */}
                                    <div className="pt-2 text-left space-y-1.5">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-1 block">
                                            Suggested Questions:
                                        </span>
                                        <div className="space-y-1.5">
                                            {SUGGESTED_PROMPTS.map((prompt, pIdx) => (
                                                <button
                                                    key={pIdx}
                                                    type="button"
                                                    onClick={() => handleSendQuestion(prompt)}
                                                    className="w-full text-left p-2.5 bg-white border border-gray-200/80 hover:border-blue-400 rounded-xl text-xs font-semibold text-gray-700 hover:text-blue-700 transition shadow-2xs flex items-center justify-between group cursor-pointer"
                                                >
                                                    <span className="truncate">{prompt}</span>
                                                    <FaArrowRight size={10} className="text-gray-300 group-hover:text-blue-600 shrink-0 ml-1 transition-transform group-hover:translate-x-0.5" />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                chatHistory.map((msg, idx) => (
                                    <div key={idx} className={`space-y-1 ${msg.role === 'student' ? 'text-right' : 'text-left'}`}>
                                        {msg.role === 'student' ? (
                                            <div className="inline-block bg-blue-600 text-white rounded-2xl rounded-tr-xs px-4 py-2.5 text-xs font-medium text-left max-w-[88%] shadow-xs">
                                                {msg.question}
                                            </div>
                                        ) : (
                                            <div className="bg-white border border-gray-200/80 rounded-2xl rounded-tl-xs p-4 text-xs space-y-2 text-left shadow-2xs max-w-[96%]">
                                                <FormattedStudyContent content={msg.answer} />
                                                {msg.source && (
                                                    <div className="text-[10px] font-bold text-gray-400 pt-1.5 border-t border-gray-100 flex items-center gap-1">
                                                        <FaInfoCircle size={9} />
                                                        <span>{msg.source}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))
                            )}

                            {loadingChat && (
                                <div className="bg-white border border-gray-200/80 rounded-2xl p-3.5 text-xs text-gray-500 flex items-center gap-2 w-fit shadow-2xs">
                                    <FaSpinner className="animate-spin text-blue-600" size={12} />
                                    <span>Reviewing Unit 1 course notes...</span>
                                </div>
                            )}

                            <div ref={chatEndRef} />
                        </div>

                        {/* Chat Input Bar */}
                        <div className="p-3 bg-white border-t border-gray-200 shrink-0">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    handleSendQuestion();
                                }}
                                className="flex gap-2"
                            >
                                <input
                                    type="text"
                                    placeholder="Ask anything about this document..."
                                    value={questionInput}
                                    onChange={(e) => setQuestionInput(e.target.value)}
                                    disabled={loadingChat}
                                    className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 font-medium transition"
                                />
                                <button
                                    type="submit"
                                    disabled={!questionInput.trim() || loadingChat}
                                    className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs transition shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                                >
                                    <FaPaperPlane size={11} />
                                    <span className="hidden sm:inline">Ask</span>
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DocumentAiStudyMode;
