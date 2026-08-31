import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
    FaTimes, FaPaperPlane, FaRobot, FaUser, FaTrashAlt, FaLightbulb, 
    FaShieldAlt, FaSpinner, FaBookOpen, FaGraduationCap, FaCalendarAlt, 
    FaFileAlt, FaMapMarkerAlt, FaExclamationCircle
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import ActionConfirmationCard from './ActionConfirmationCard';

// Simple Markdown Renderer for clean formatted responses
const MarkdownMessage = ({ content }) => {
    if (!content) return null;

    const lines = content.split('\n');
    return (
        <div className="space-y-2 text-sm leading-relaxed text-gray-800">
            {lines.map((line, idx) => {
                const trimmed = line.trim();
                if (!trimmed) return <div key={idx} className="h-1" />;

                // Headings
                if (trimmed.startsWith('####')) {
                    return <h5 key={idx} className="font-bold text-gray-900 text-xs uppercase tracking-wider mt-2 mb-1">{trimmed.replace(/^####\s*/, '')}</h5>;
                }
                if (trimmed.startsWith('###')) {
                    return <h4 key={idx} className="font-black text-gray-900 text-sm mt-3 mb-1 flex items-center gap-1.5">{trimmed.replace(/^###\s*/, '')}</h4>;
                }

                // Blockquotes
                if (trimmed.startsWith('>')) {
                    return (
                        <blockquote key={idx} className="border-l-4 border-blue-500 bg-blue-50/50 px-3 py-1.5 rounded-r-xl text-xs text-blue-900 italic font-medium">
                            {trimmed.replace(/^>\s*/, '')}
                        </blockquote>
                    );
                }

                // List items
                if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
                    const text = trimmed.replace(/^[-*]\s*/, '');
                    return (
                        <div key={idx} className="flex items-start gap-2 pl-1">
                            <span className="text-blue-500 font-bold text-xs mt-1">•</span>
                            <div className="flex-1" dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(text) }} />
                        </div>
                    );
                }

                return <p key={idx} dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(trimmed) }} />;
            })}
        </div>
    );
};

// Inline bolding, code tag, and emoji helpers
const formatInlineMarkdown = (text) => {
    if (!text) return '';
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong className="font-black text-gray-900">$1</strong>')
        .replace(/\*(.*?)\*/g, '<em className="italic text-gray-700">$1</em>')
        .replace(/`([^`]+)`/g, '<code className="px-1.5 py-0.5 bg-gray-100 text-blue-700 rounded text-xs font-mono font-bold">$1</code>');
};

const getRoleSuggestions = (user) => {
    const role = user?.role;
    const pos = user?.facultyPosition || user?.staffPosition || '';

    if (role === 'student') {
        return [
            { label: '🎓 My Course & Profile', prompt: 'What course am I enrolled in?' },
            { label: '📚 My Subjects', prompt: 'What subjects am I studying?' },
            { label: '📊 My Attendance', prompt: 'What is my attendance?' },
            { label: '🗓️ My Timetable', prompt: 'What is my timetable today?' },
            { label: '📍 Next Class', prompt: 'Where is my next class?' },
            { label: '📝 Next Exam', prompt: 'When is my next exam?' },
            { label: '💳 My Fees', prompt: 'What are my pending fees?' },
            { label: '📖 My Library Loans', prompt: 'What books do I currently have?' },
            { label: '🏠 My Hostel', prompt: 'Which hostel and room am I assigned to?' },
            { label: '✍️ Apply Hostel Leave', prompt: 'Apply for hostel leave' }
        ];
    }

    if (role === 'faculty') {
        if (pos === 'HOD' || pos === 'Dean') {
            return [
                { label: '📊 Department Attendance', prompt: 'Give me a summary of attendance across our department subjects.' },
                { label: '👨‍🏫 Faculty Workload', prompt: 'What is the faculty workload distribution in our department?' },
                { label: '📍 Campus Room Finder', prompt: 'Where is Room 101 located?' },
                { label: '📄 Syllabus Overview', prompt: 'Summarize the syllabus notes for our core subjects.' }
            ];
        }
        return [
            { label: '🗓️ My Timetable', prompt: 'What are my assigned teaching slots for the week?' },
            { label: '📊 Class Attendance', prompt: 'Show attendance summary for my conducted classes.' },
            { label: '📚 Assigned Subjects', prompt: 'Which subjects and divisions are currently assigned to me?' },
            { label: '📍 Find Classroom', prompt: 'Where is Classroom D-204 located?' }
        ];
    }

    if (role === 'staff') {
        if (pos === 'Finance Officer') {
            return [
                { label: '💳 Fee Collection Report', prompt: 'Show overall university fee collection summary and pending dues.' },
                { label: '📊 Accounts Overview', prompt: 'What is the total fee receivable vs collected for this semester?' }
            ];
        }
        if (pos === 'Librarian') {
            return [
                { label: '📚 Library Inventory', prompt: 'Show total book catalog count, active loans, and overdue books.' },
                { label: '🔍 Search Book', prompt: 'Search library catalog for Database Systems books.' }
            ];
        }
        if (pos === 'Hostel Warden') {
            return [
                { label: '🏠 Hostel Occupancy', prompt: 'Show total hostel resident count and pending leave applications.' },
                { label: '📝 Pending Leaves', prompt: 'Show pending hostel leaves requiring warden approval.' }
            ];
        }
        if (pos === 'Transport Manager') {
            return [
                { label: '🚌 Transport Routes', prompt: 'Show all active university bus routes and vehicle allocations.' }
            ];
        }
        if (pos === 'Placement Officer') {
            return [
                { label: '💼 Active Placement Drives', prompt: 'List all upcoming and ongoing campus placement drives.' }
            ];
        }
    }

    return [
        { label: '📊 Attendance & Academics', prompt: 'What academic analytics can you assist me with?' },
        { label: '📍 Campus Location', prompt: 'Where is the Central Library located?' },
        { label: '📚 Library Catalog', prompt: 'Search library books' }
    ];
};

const AiDrawer = ({ isOpen, onClose }) => {
    const { user } = useAuth();
    const [messages, setMessages] = useState([
        {
            id: 'init-1',
            sender: 'ai',
            text: `Hello **${user?.name || 'there'}**! I am **UniHub AI**, your role-aware campus assistant. How can I help you today?`,
            timestamp: new Date()
        }
    ]);
    const [inputText, setInputText] = useState('');
    const [loading, setLoading] = useState(false);
    const [pendingAction, setPendingAction] = useState(null);
    const messagesEndRef = useRef(null);

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };
    const suggestions = getRoleSuggestions(user);

    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen]);

    const handleSendMessage = async (textToSend) => {
        const query = textToSend || inputText;
        if (!query.trim() || loading) return;

        const userMsg = {
            id: 'user-' + Date.now(),
            sender: 'user',
            text: query,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMsg]);
        if (!textToSend) setInputText('');
        setLoading(true);

        try {
            const res = await axios.post('http://localhost:5001/api/ai/chat', {
                message: query,
                pendingAction: pendingAction,
                conversationHistory: messages.map(m => ({ sender: m.sender, text: m.text }))
            }, authConfig);

            // Update pending action state for multi-turn continuations
            if (res.data.pendingAction !== undefined) {
                setPendingAction(res.data.pendingAction);
            }

            const aiMsg = {
                id: 'ai-' + Date.now(),
                sender: 'ai',
                text: res.data.message,
                intent: res.data.intent,
                preparedAction: res.data.preparedAction,
                authorizationResult: res.data.authorizationResult,
                latencyMs: res.data.latencyMs,
                timestamp: new Date()
            };

            setMessages(prev => [...prev, aiMsg]);
        } catch (error) {
            console.error('AI chat failed:', error);
            const errorMsg = {
                id: 'ai-err-' + Date.now(),
                sender: 'ai',
                text: `⚠️ **UniHub AI was unable to process your request.** (${error.response?.data?.message || 'Server error'}). Please try again.`,
                timestamp: new Date()
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            setLoading(false);
        }
    };

    const handleClearHistory = () => {
        setPendingAction(null);
        setMessages([
            {
                id: 'init-fresh',
                sender: 'ai',
                text: `Conversation cleared. Ready for your next question, **${user?.name}**!`,
                timestamp: new Date()
            }
        ]);
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[1050] flex justify-end">
            {/* Backdrop */}
            <div 
                className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity" 
                onClick={onClose} 
            />

            {/* AI Drawer Container */}
            <div className="relative w-full max-w-lg bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-300">
                {/* Header */}
                <div className="p-5 border-b border-gray-100 bg-gradient-to-r from-blue-900 to-indigo-900 text-white flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center text-blue-300 border border-white/20 shadow-inner">
                            <FaRobot size={20} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="font-black text-base tracking-tight">Ask UniHub AI</h3>
                                <span className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black rounded-full uppercase tracking-wider">
                                    Active
                                </span>
                            </div>
                            <p className="text-xs text-blue-200 font-medium">
                                {user?.facultyPosition || user?.staffPosition || user?.role?.toUpperCase()} · {user?.department || 'Main Campus'}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1">
                        <button
                            onClick={handleClearHistory}
                            title="Clear conversation"
                            className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition"
                        >
                            <FaTrashAlt size={14} />
                        </button>
                        <button
                            onClick={onClose}
                            title="Close drawer"
                            className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-xl transition"
                        >
                            <FaTimes size={16} />
                        </button>
                    </div>
                </div>

                {/* Suggestions Bar */}
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-100 overflow-x-auto whitespace-nowrap custom-scrollbar flex items-center gap-2">
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-1 shrink-0">
                        <FaLightbulb className="text-amber-500" /> Prompts:
                    </span>
                    {suggestions.map((s, i) => (
                        <button
                            key={i}
                            onClick={() => handleSendMessage(s.prompt)}
                            disabled={loading}
                            className="px-3 py-1 bg-white border border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-gray-700 hover:text-blue-700 rounded-full text-xs font-bold transition shrink-0 shadow-2xs"
                        >
                            {s.label}
                        </button>
                    ))}
                </div>

                {/* Messages Body */}
                <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-gray-50/40">
                    {messages.map((msg) => {
                        const isUser = msg.sender === 'user';
                        return (
                            <div key={msg.id} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                                {!isUser && (
                                    <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 mt-1 shadow-sm shadow-blue-500/20">
                                        <FaRobot size={14} />
                                    </div>
                                )}

                                <div className={`max-w-[85%] rounded-2xl p-4 shadow-sm ${
                                    isUser 
                                        ? 'bg-blue-600 text-white rounded-tr-xs font-medium text-sm' 
                                        : 'bg-white border border-gray-100 text-gray-800 rounded-tl-xs'
                                }`}>
                                    {isUser ? (
                                        <p className="whitespace-pre-wrap">{msg.text}</p>
                                    ) : (
                                        <>
                                            <MarkdownMessage content={msg.text} />
                                            {msg.preparedAction && (
                                                <ActionConfirmationCard action={msg.preparedAction} />
                                            )}
                                        </>
                                    )}

                                    <div className={`mt-2 text-[10px] font-bold ${isUser ? 'text-blue-200 text-right' : 'text-gray-400 flex items-center justify-between'}`}>
                                        {!isUser && msg.latencyMs && <span>⚡ {msg.latencyMs}ms</span>}
                                        <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>
                                </div>

                                {isUser && (
                                    <div className="w-8 h-8 rounded-xl bg-gray-900 text-white flex items-center justify-center shrink-0 mt-1 shadow-sm">
                                        <FaUser size={12} />
                                    </div>
                                )}
                            </div>
                        );
                    })}

                    {loading && (
                        <div className="flex items-center gap-3 text-gray-400 text-xs font-bold py-2">
                            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                                <FaSpinner className="animate-spin" size={14} />
                            </div>
                            <div className="px-4 py-3 bg-white border border-gray-100 rounded-2xl shadow-sm flex items-center gap-2">
                                <span className="animate-pulse">Retrieving authorized records & analyzing...</span>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input Footer */}
                <div className="p-4 bg-white border-t border-gray-100">
                    <form 
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleSendMessage();
                        }}
                        className="flex items-center gap-2 bg-gray-50 p-2 rounded-2xl border border-gray-200 focus-within:border-blue-500 focus-within:bg-white transition-all shadow-inner"
                    >
                        <input
                            type="text"
                            placeholder="Ask attendance, timetable, notes, campus location..."
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            disabled={loading}
                            className="flex-1 bg-transparent px-3 py-2 text-sm text-gray-800 placeholder-gray-400 outline-none font-medium"
                        />
                        <button
                            type="submit"
                            disabled={!inputText.trim() || loading}
                            className="p-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl transition shadow-sm shadow-blue-500/30 flex items-center justify-center shrink-0"
                        >
                            {loading ? <FaSpinner className="animate-spin" size={14} /> : <FaPaperPlane size={14} />}
                        </button>
                    </form>
                    <div className="flex items-center justify-center gap-2 mt-2 text-[10px] font-bold text-gray-400">
                        <FaShieldAlt className="text-blue-500" />
                        <span>UniHub Server-Enforced Data Privacy & Role Boundaries</span>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default AiDrawer;
