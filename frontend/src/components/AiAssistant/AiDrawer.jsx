import { useState, useEffect, useRef } from 'react';
import API_BASE_URL from '../../config/api.js';
import { createPortal } from 'react-dom';
import { useNavigate, useLocation } from 'react-router-dom';
import { 
    FaTimes, FaPaperPlane, FaUser, FaTrashAlt, FaLightbulb, 
    FaShieldAlt, FaSpinner, FaBookOpen, FaGraduationCap, FaCalendarAlt, 
    FaFileAlt, FaMapMarkerAlt, FaExclamationCircle, FaWalking, FaDirections, FaCompass,
    FaChevronRight
} from 'react-icons/fa';
import axios from 'axios';
import useAuth from '../../hooks/useAuth';
import { useNavigation } from '../../context/NavigationContext';
import ActionConfirmationCard from './ActionConfirmationCard';
import UniHubAIIcon from './UniHubAIIcon';

// Simple Markdown Renderer for clean formatted responses with table support
const MarkdownMessage = ({ content }) => {
    if (!content) return null;

    const rawLines = content.split('\n');
    const elements = [];
    let i = 0;

    while (i < rawLines.length) {
        const line = rawLines[i];
        const trimmed = line.trim();

        if (!trimmed) {
            elements.push(<div key={`space-${i}`} className="h-1" />);
            i++;
            continue;
        }

        // Check if starting a table block (starts and ends with |)
        if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
            const tableLines = [];
            while (i < rawLines.length && rawLines[i].trim().startsWith('|') && rawLines[i].trim().endsWith('|')) {
                tableLines.push(rawLines[i].trim());
                i++;
            }

            if (tableLines.length >= 2) {
                const parseRow = (rowStr) => rowStr.split('|').slice(1, -1).map(c => c.trim());
                const headerCells = parseRow(tableLines[0]);
                const isSeparator = (s) => /^[:\s-]+$/.test(s);
                const secondIsSep = parseRow(tableLines[1]).every(isSeparator);
                const dataLines = secondIsSep ? tableLines.slice(2) : tableLines.slice(1);

                elements.push(
                    <div key={`table-${i}`} className="my-2.5 overflow-x-auto rounded-xl border border-gray-200 shadow-sm">
                        <table className="w-full text-left text-xs border-collapse bg-white">
                            <thead>
                                <tr className="bg-gray-50/80 text-gray-800 font-bold border-b border-gray-200">
                                    {headerCells.map((h, hIdx) => (
                                        <th key={hIdx} className="px-3 py-2 font-black uppercase tracking-wider text-[11px] text-gray-600">
                                            <span dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(h) }} />
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {dataLines.map((rowStr, rIdx) => {
                                    const cells = parseRow(rowStr);
                                    return (
                                        <tr key={rIdx} className="hover:bg-blue-50/40 transition-colors">
                                            {cells.map((cell, cIdx) => (
                                                <td key={cIdx} className="px-3 py-2 text-gray-700">
                                                    <span dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(cell) }} />
                                                </td>
                                            ))}
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                );
                continue;
            }
        }

        // Headings
        if (trimmed.startsWith('####')) {
            elements.push(<h5 key={`h5-${i}`} className="font-bold text-gray-900 text-xs uppercase tracking-wider mt-2 mb-1">{trimmed.replace(/^####\s*/, '')}</h5>);
            i++;
            continue;
        }
        if (trimmed.startsWith('###')) {
            elements.push(<h4 key={`h4-${i}`} className="font-black text-gray-900 text-sm mt-3 mb-1 flex items-center gap-1.5">{trimmed.replace(/^###\s*/, '')}</h4>);
            i++;
            continue;
        }

        // Blockquotes
        if (trimmed.startsWith('>')) {
            elements.push(
                <blockquote key={`quote-${i}`} className="border-l-4 border-blue-500 bg-blue-50/50 px-3 py-1.5 rounded-r-xl text-xs text-blue-900 italic font-medium">
                    {trimmed.replace(/^>\s*/, '')}
                </blockquote>
            );
            i++;
            continue;
        }

        // List items
        if (trimmed.startsWith('-') || trimmed.startsWith('*')) {
            const text = trimmed.replace(/^[-*]\s*/, '');
            elements.push(
                <div key={`li-${i}`} className="flex items-start gap-2 pl-1">
                    <span className="text-blue-500 font-bold text-xs mt-1">•</span>
                    <div className="flex-1" dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(text) }} />
                </div>
            );
            i++;
            continue;
        }

        // Default paragraph
        elements.push(<p key={`p-${i}`} dangerouslySetInnerHTML={{ __html: formatInlineMarkdown(trimmed) }} />);
        i++;
    }

    return (
        <div className="space-y-2 text-sm leading-relaxed text-gray-800">
            {elements}
        </div>
    );
};

// Inline bolding, code tag, and emoji helpers
const formatInlineMarkdown = (text) => {
    if (!text) return '';
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong class="font-black text-gray-900">$1</strong>')
        .replace(/\*(.*?)\*/g, '<em class="italic text-gray-700">$1</em>')
        .replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 bg-gray-100 text-blue-700 rounded text-xs font-mono font-bold">$1</code>');
};

export const getAssistantMeta = (user) => {
    const role = user?.role;
    const pos = user?.facultyPosition || user?.staffPosition || user?.adminRole || '';

    if (role === 'admin') {
        return {
            title: 'UniHub AI Administrator',
            subtitle: 'University Operations & Institutional Intelligence',
            badge: 'Admin AI'
        };
    }
    if (role === 'student') {
        return {
            title: 'UniHub AI Student Assistant',
            subtitle: 'Academic, Timetable & Campus Guide',
            badge: 'Student AI'
        };
    }
    if (role === 'faculty') {
        if (['HOD', 'Dean'].includes(pos)) {
            return {
                title: 'UniHub AI Academic Leadership Assistant',
                subtitle: `${pos} · Department Oversight & Teaching Analytics`,
                badge: `${pos} AI`
            };
        }
        return {
            title: 'UniHub AI Faculty Assistant',
            subtitle: 'Teaching, Course & Classroom Guide',
            badge: 'Faculty AI'
        };
    }
    if (role === 'staff') {
        if (pos === 'Finance Officer') {
            return {
                title: 'UniHub AI Finance Assistant',
                subtitle: 'Fee Analytics & Accounts Management',
                badge: 'Finance AI'
            };
        }
        if (pos === 'Librarian') {
            return {
                title: 'UniHub AI Library Assistant',
                subtitle: 'Library Catalog & Circulation Intelligence',
                badge: 'Library AI'
            };
        }
        if (pos === 'Hostel Warden') {
            return {
                title: 'UniHub AI Hostel Assistant',
                subtitle: 'Hostel Occupancy & Resident Management',
                badge: 'Hostel AI'
            };
        }
        if (pos === 'Security Officer') {
            return {
                title: 'UniHub AI Security Assistant',
                subtitle: 'Campus Security & Safety Operations',
                badge: 'Security AI'
            };
        }
        if (pos === 'Examination Officer') {
            return {
                title: 'UniHub AI Examination Assistant',
                subtitle: 'Exam Schedules & Results Intelligence',
                badge: 'Exam AI'
            };
        }
        if (pos === 'Transport Manager') {
            return {
                title: 'UniHub AI Transport Assistant',
                subtitle: 'Fleet Schedules & Bus Route Operations',
                badge: 'Transport AI'
            };
        }
        if (pos === 'Placement Officer') {
            return {
                title: 'UniHub AI Placement Assistant',
                subtitle: 'Placements, Drives & Recruitment Analytics',
                badge: 'Placement AI'
            };
        }
        if (pos === 'Registrar') {
            return {
                title: 'UniHub AI Registrar Assistant',
                subtitle: 'Academic Records & Document Verification',
                badge: 'Registrar AI'
            };
        }
        return {
            title: 'UniHub AI Staff Assistant',
            subtitle: `${pos || 'Campus Operations'} Support`,
            badge: 'Staff AI'
        };
    }

    return {
        title: 'UniHub AI Assistant',
        subtitle: 'Unified Campus Intelligence',
        badge: 'UniHub AI'
    };
};

const getRoleSuggestions = (user) => {
    const role = user?.role;
    const pos = user?.facultyPosition || user?.staffPosition || '';

    if (role === 'admin') {
        return [
            { label: '🏛️ University Overview', prompt: 'How many students are currently enrolled across all departments?' },
            { label: '⚠️ Student Risk Analysis', prompt: 'Show students below 75% attendance and low performance.' },
            { label: '👥 Student Records', prompt: 'Give me an overview of total enrolled students and academic programs.' },
            { label: '👨‍🏫 Teaching Staff Workload', prompt: 'Show teaching staff workload and assigned subject distributions.' },
            { label: '🛠️ Non-Teaching Staff', prompt: 'Show non-teaching staff distribution across university positions.' },
            { label: '🗓️ Timetable Conflicts', prompt: 'Check for any timetable slot or room assignment conflicts.' },
            { label: '📅 Academic Calendar', prompt: 'What are the upcoming events in the academic calendar?' },
            { label: '🚨 Complaint Analysis', prompt: 'Which student and campus complaints require immediate attention?' },
            { label: '📑 Pending Verifications', prompt: 'Show pending document verification requests requiring review.' },
            { label: '💳 Finance & Fee Overview', prompt: 'Show university-wide fee collection statistics and pending balances.' },
            { label: '📍 Campus Locations', prompt: 'List all approved campus facilities and locations.' },
            { label: '⚡ System Health', prompt: 'Check university database status and system health.' }
        ];
    }

    if (role === 'student') {
        return [
            { label: '📚 My Courses', prompt: 'What course am I enrolled in?' },
            { label: '📊 My Attendance', prompt: 'What is my attendance?' },
            { label: '🗓️ Today\'s Classes', prompt: 'What classes do I have today?' },
            { label: '📝 Upcoming Exams', prompt: 'When is my next exam?' },
            { label: '💰 My Fees', prompt: 'What are my pending fees?' },
            { label: '🚌 Campus Route', prompt: 'Give me the route from L Block to D Block' },
            { label: '🏠 Hostel Leave', prompt: 'I want to apply for hostel leave' },
            { label: '📖 My Library Loans', prompt: 'What books do I currently have?' },
            { label: '📑 Pending Documents', prompt: 'Which documents are still pending?' }
        ];
    }

    if (role === 'faculty') {
        if (['HOD', 'Dean'].includes(pos)) {
            return [
                { label: '📊 Department Attendance', prompt: 'Give me a summary of attendance across our department subjects.' },
                { label: '👨‍🏫 Faculty Workload', prompt: 'What is the faculty workload distribution in our department?' },
                { label: '📚 Course Allocations', prompt: 'Show course and subject allocations in our department.' },
                { label: '🚨 Department Complaints', prompt: 'Show unresolved student complaints in our department.' },
                { label: '📍 Campus Room Finder', prompt: 'Where is Room 101 located?' }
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
        if (pos === 'Security Officer') {
            return [
                { label: '🛡️ Security Overview', prompt: 'Show active security incidents, today gate movements, and visitor logs.' },
                { label: '👥 Active Visitors', prompt: 'Show currently checked-in visitors on campus.' },
                { label: '🚗 Gate Checkpoint', prompt: 'Show today gate entry and exit movement summary.' },
                { label: '🦺 Safety Reports', prompt: 'Show open campus safety hazard reports.' }
            ];
        }
        if (pos === 'Examination Officer') {
            return [
                { label: '📝 Exam Schedules', prompt: 'Show upcoming university examination timetable and hall allocations.' },
                { label: '📊 Internal Marks Status', prompt: 'Show department internal marks submission progress.' }
            ];
        }
        if (pos === 'Transport Manager') {
            return [
                { label: '🚌 Transport Routes', prompt: 'Show all active university bus routes and vehicle allocations.' },
                { label: '🚐 Fleet Status', prompt: 'Show vehicle maintenance status and capacity.' }
            ];
        }
        if (pos === 'Placement Officer') {
            return [
                { label: '💼 Active Placement Drives', prompt: 'List all upcoming and ongoing campus placement drives.' },
                { label: '📊 Placement Statistics', prompt: 'Show placement percentage and average salary package statistics.' }
            ];
        }
        if (pos === 'Registrar') {
            return [
                { label: '📋 Enrolled Students', prompt: 'Show total registered students breakdown across departments.' },
                { label: '📑 Verification Queue', prompt: 'Show pending student document verification statistics.' },
                { label: '✍️ Registration Approvals', prompt: 'Show pending course and semester registration approval requests.' },
                { label: '📅 Academic Calendar', prompt: 'What are the current semester dates and upcoming calendar events?' },
                { label: '📝 Exam Schedules', prompt: 'Show upcoming semester examinations and timetable status.' }
            ];
        }
    }

    return [
        { label: '📅 Academic Calendar', prompt: 'What events are listed in the academic calendar?' },
        { label: '📍 Campus Location', prompt: 'Where is the Central Library located?' },
        { label: '📚 Library Catalog', prompt: 'Search library books' }
    ];
};

const AiDrawer = ({ isOpen, onClose }) => {
    const { user } = useAuth();
    const meta = getAssistantMeta(user);

    const navigate = useNavigate();
    const routerLocation = useLocation();
    const { setNavigationRoute } = useNavigation();

    const [messages, setMessages] = useState([
        {
            id: 'init-1',
            sender: 'ai',
            text: `Hello **${user?.name || 'there'}**! I am **${meta.title}**.\n\nHow can I assist you with your campus operations today?`,
            timestamp: new Date()
        }
    ]);
    const [inputText, setInputText] = useState('');
    const [loading, setLoading] = useState(false);
    const [pendingAction, setPendingAction] = useState(null);
    const messagesEndRef = useRef(null);
    // Monotonic request sequence: guarantees each response is bound to the turn
    // that produced it and that a slower earlier response can never overwrite a
    // newer one (out-of-order / concurrent responses).
    const requestSeqRef = useRef(0);

    const token = localStorage.getItem('token');
    const authConfig = { headers: { Authorization: `Bearer ${token}` } };
    const suggestions = getRoleSuggestions(user);

    useEffect(() => {
        if (isOpen) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen]);

    // Helper to get device geolocation if available
    const getDeviceCoordinates = () => {
        return new Promise((resolve) => {
            if (!navigator.geolocation) return resolve(null);
            navigator.geolocation.getCurrentPosition(
                (pos) => resolve({
                    latitude: pos.coords.latitude,
                    longitude: pos.coords.longitude,
                    accuracy: Math.round(pos.coords.accuracy)
                }),
                () => resolve(null),
                { timeout: 4000, maximumAge: 60000 }
            );
        });
    };

    const handleSendMessage = async (textToSend) => {
        const query = textToSend || inputText;
        if (!query.trim() || loading) return;

        const userMsg = {
            id: 'user-' + Date.now(),
            sender: 'user',
            text: query,
            timestamp: new Date()
        };

        const seq = requestSeqRef.current + 1;
        requestSeqRef.current = seq;

        setMessages(prev => [...prev, userMsg]);
        if (!textToSend) setInputText('');
        setLoading(true);

        try {
            // Check if query is navigation-related and fetch coordinates
            const isNavRelated = /\b(route|directions|walk|navigate|from|to|location|here)\b/i.test(query);
            let userLocation = null;
            if (isNavRelated) {
                userLocation = await getDeviceCoordinates();
            }

            const res = await axios.post(`${API_BASE_URL}/api/ai/chat`, {
                message: query,
                pendingAction: pendingAction,
                userLocation: userLocation,
                conversationHistory: messages.map(m => ({ sender: m.sender, text: m.text }))
            }, authConfig);

            // Ignore responses from superseded turns.
            if (seq !== requestSeqRef.current) return;

            // Update pending action state for multi-turn continuations
            if (res.data.pendingAction !== undefined) {
                setPendingAction(res.data.pendingAction);
            }

            // Sync navigation state with Campus Map if AI provided a route
            if (res.data.navigationRoute) {
                setNavigationRoute(res.data.navigationRoute);
            }

            const isEmpty = !res.data.message || !String(res.data.message).trim();
            const aiMsg = {
                id: 'ai-' + seq + '-' + Date.now(),
                requestId: res.data.requestId,
                sender: 'ai',
                status: isEmpty ? 'empty' : 'success',
                text: isEmpty
                    ? 'UniHub AI returned no content for that request. Please try rephrasing.'
                    : res.data.message,
                intent: res.data.intent,
                toolUsed: res.data.toolUsed,
                resultKind: res.data.resultKind,
                preparedAction: res.data.preparedAction,
                navigationRoute: res.data.navigationRoute,
                authorizationResult: res.data.authorizationResult,
                latencyMs: res.data.latencyMs,
                timestamp: new Date()
            };

            setMessages(prev => [...prev, aiMsg]);
        } catch (error) {
            if (seq !== requestSeqRef.current) return;
            console.error('AI chat failed:', error);
            const errorMsg = {
                id: 'ai-err-' + seq + '-' + Date.now(),
                sender: 'ai',
                status: 'error',
                text: `⚠️ **UniHub AI was unable to process your request.** (${error.response?.data?.message || 'Server error'}). Please try again.`,
                timestamp: new Date()
            };
            setMessages(prev => [...prev, errorMsg]);
        } finally {
            if (seq === requestSeqRef.current) setLoading(false);
        }
    };

    const handleClearHistory = () => {
        setPendingAction(null);
        setMessages([
            {
                id: 'init-' + Date.now(),
                sender: 'ai',
                text: `Conversation cleared. Hello **${user?.name || 'there'}**! I am **${meta.title}**. How can I help you?`,
                timestamp: new Date()
            }
        ]);
    };

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop */}
            <div 
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in"
                onClick={onClose}
            />

            {/* AI Drawer Container */}
            <div className="relative w-full max-w-lg bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-300">
                {/* Header */}
                <div className="px-5 py-4 border-b border-gray-200 bg-white text-gray-900 flex items-center justify-between shadow-2xs">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shadow-2xs shrink-0">
                            <UniHubAIIcon size="header" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="font-bold text-sm sm:text-base text-gray-900 tracking-tight leading-tight">{meta.title}</h3>
                                <span className="px-2 py-0.5 bg-blue-50 border border-blue-200 text-blue-700 text-[10px] font-bold rounded-md uppercase tracking-wider">
                                    {meta.badge}
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 font-medium line-clamp-1 mt-0.5">
                                {meta.subtitle}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={handleClearHistory}
                            title="Clear conversation"
                            aria-label="Clear conversation"
                            className="p-2 text-gray-400 hover:text-red-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                        >
                            <FaTrashAlt size={13} />
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            title="Collapse UniHub AI Assistant"
                            aria-label="Collapse UniHub AI Assistant"
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 rounded-lg border border-gray-200 transition-colors cursor-pointer"
                        >
                            <FaChevronRight size={11} />
                            <span>Collapse</span>
                        </button>
                    </div>
                </div>

                {/* Suggestions Bar */}
                <div className="px-4 py-2.5 bg-slate-50/70 border-b border-gray-200/80 overflow-x-auto whitespace-nowrap custom-scrollbar flex items-center gap-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                        <FaLightbulb className="text-amber-500" /> Prompts:
                    </span>
                    {suggestions.map((s, i) => (
                        <button
                            key={i}
                            type="button"
                            onClick={() => handleSendMessage(s.prompt)}
                            disabled={loading}
                            className="px-3 py-1 bg-white border border-gray-200 hover:border-blue-400 hover:bg-blue-50 text-gray-700 hover:text-blue-700 rounded-lg text-xs font-medium transition shrink-0 shadow-2xs cursor-pointer disabled:opacity-50"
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
                                    <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0 mt-1 shadow-2xs">
                                        <UniHubAIIcon size="small" />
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
                                            {msg.navigationRoute && (
                                                <div className="mt-3 p-3.5 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl shadow-xs space-y-2.5">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-1.5 text-blue-700 font-black text-xs uppercase tracking-wider">
                                                            <FaWalking className="text-blue-600" />
                                                            <span>Campus Route</span>
                                                        </div>
                                                        <span className="px-2 py-0.5 bg-blue-600 text-white rounded-full text-[10px] font-black">
                                                            {msg.navigationRoute.distanceText}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs text-gray-800 space-y-1 font-medium">
                                                        <div className="flex items-center gap-2">
                                                            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                                                            <span className="text-gray-500">From:</span>
                                                            <strong className="text-gray-900">{msg.navigationRoute.origin?.name}</strong>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0"></span>
                                                            <span className="text-gray-500">To:</span>
                                                            <strong className="text-blue-900">{msg.navigationRoute.destination?.name}</strong>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => {
                                                            setNavigationRoute(msg.navigationRoute);
                                                            const mapPath = `/${user?.role || 'student'}/map`;
                                                            if (routerLocation.pathname !== mapPath) {
                                                                navigate(mapPath);
                                                            }
                                                            onClose();
                                                        }}
                                                        className="w-full mt-2 py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 shadow-sm shadow-blue-500/20"
                                                    >
                                                        <FaCompass />
                                                        <span>View on Campus Map</span>
                                                    </button>
                                                </div>
                                            )}
                                            {msg.preparedAction && (
                                                 <ActionConfirmationCard
                                                     action={msg.preparedAction}
                                                     onExecuted={(resData) => {
                                                         setPendingAction(null);
                                                         const successMsg = {
                                                             id: 'ai-exec-' + Date.now(),
                                                             sender: 'ai',
                                                             text: resData.message || '### ✅ Action Executed Successfully\n\nYour application has been submitted and your Hostel Warden has been notified.',
                                                             timestamp: new Date()
                                                         };
                                                         setMessages(prev => [...prev, successMsg]);
                                                     }}
                                                     onCancelled={() => {
                                                         setPendingAction(null);
                                                         const cancelMsg = {
                                                             id: 'ai-cancel-' + Date.now(),
                                                             sender: 'ai',
                                                             text: '❌ **Action cancelled.** How else can I assist you with your campus tasks?',
                                                             timestamp: new Date()
                                                         };
                                                         setMessages(prev => [...prev, cancelMsg]);
                                                     }}
                                                 />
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
                        <div className="flex items-center gap-3 text-gray-500 text-xs font-medium py-2">
                            <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                                <UniHubAIIcon size="small" />
                            </div>
                            <div className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl shadow-2xs flex items-center gap-2">
                                <FaSpinner className="animate-spin text-blue-600" size={13} />
                                <span className="text-gray-600">Retrieving authorized records & analyzing...</span>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-4 border-t border-gray-200 bg-white">
                    <form 
                        onSubmit={(e) => {
                            e.preventDefault();
                            handleSendMessage();
                        }}
                        className="flex items-center gap-2"
                    >
                        <input
                            type="text"
                            placeholder={`Ask ${meta.title}...`}
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            disabled={loading}
                            className="flex-1 px-4 py-2.5 bg-gray-50 border border-gray-200 focus:border-blue-500 focus:bg-white rounded-xl text-sm font-medium text-gray-800 outline-hidden transition placeholder:text-gray-400"
                        />
                        <button
                            type="submit"
                            disabled={loading || !inputText.trim()}
                            title="Send Message"
                            aria-label="Send Message"
                            className="p-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 text-white rounded-xl shadow-xs transition cursor-pointer disabled:cursor-not-allowed"
                        >
                            <FaPaperPlane size={14} />
                        </button>
                    </form>
                    <div className="flex items-center justify-between mt-2.5 px-1 text-[10px] text-gray-400 font-medium">
                        <span className="flex items-center gap-1">
                            <FaShieldAlt className="text-emerald-600" /> Enterprise Role-Level Authorization Active
                        </span>
                        <span>UniHub AI Intelligence</span>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};

export default AiDrawer;
