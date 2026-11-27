import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { 
    FaFilePdf, FaFileWord, FaFileAlt, FaDownload, 
    FaBookOpen, FaSearch, FaCalendarAlt, FaUserTie, 
    FaMagic, FaFilter 
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import DocumentAiStudyMode from '../../components/AiAssistant/DocumentAiStudyMode';

const StudentAcademics = () => {
    const [notes, setNotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedSubject, setSelectedSubject] = useState('All');
    const [selectedNoteForAi, setSelectedNoteForAi] = useState(null);
    const [showAiModal, setShowAiModal] = useState(false);
    const { user } = useAuth();

    useEffect(() => {
        fetchNotes();
    }, []);

    const fetchNotes = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/api/academic/notes`);
            setNotes(res.data || []);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenAi = (note) => {
        setSelectedNoteForAi(note);
        setShowAiModal(true);
    };

    const subjects = ['All', ...new Set(notes.map(n => n.subject).filter(Boolean))];

    const filteredNotes = notes.filter(note => {
        const matchesSearch = (note.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
                              (note.subject || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesSubject = selectedSubject === 'All' || note.subject === selectedSubject;
        return matchesSearch && matchesSubject;
    });

    const getFileIcon = (fileUrl = '') => {
        const lower = fileUrl.toLowerCase();
        if (lower.endsWith('.pdf')) {
            return <FaFilePdf size={18} className="text-rose-500" />;
        }
        if (lower.endsWith('.doc') || lower.endsWith('.docx')) {
            return <FaFileWord size={18} className="text-blue-500" />;
        }
        return <FaFileAlt size={18} className="text-amber-500" />;
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                <div>
                    <h1 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">
                        <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                            <FaBookOpen size={20} />
                        </div>
                        Academic Resources
                    </h1>
                    <p className="text-gray-500 text-xs font-medium mt-1">
                        Course handouts, lecture notes, and study materials for <span className="text-blue-600 font-bold">{user?.department || 'Your Department'}</span>.
                    </p>
                </div>

                {/* Filter and Search Bar */}
                <div className="flex flex-col sm:flex-row items-center gap-3">
                    <div className="relative w-full sm:w-64">
                        <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                        <input
                            type="text"
                            placeholder="Search by title or subject..."
                            className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 placeholder-gray-400 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 outline-none transition-all"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    {subjects.length > 1 && (
                        <div className="relative w-full sm:w-44">
                            <FaFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                            <select
                                value={selectedSubject}
                                onChange={(e) => setSelectedSubject(e.target.value)}
                                className="w-full pl-8 pr-6 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:bg-white focus:border-blue-500 outline-none appearance-none transition-all cursor-pointer"
                            >
                                {subjects.map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="hidden lg:flex px-3 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold border border-blue-100 whitespace-nowrap">
                        {filteredNotes.length} Materials
                    </div>
                </div>
            </div>

            {/* Resources Grid */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[1, 2, 3, 4, 5, 6].map(i => (
                        <div key={i} className="bg-white p-5 rounded-2xl border border-gray-100 h-52 animate-pulse shadow-sm">
                            <div className="h-4 bg-gray-200 rounded w-1/3 mb-3"></div>
                            <div className="h-5 bg-gray-200 rounded w-3/4 mb-2"></div>
                            <div className="h-10 bg-gray-100 rounded mb-4"></div>
                            <div className="h-8 bg-gray-200 rounded"></div>
                        </div>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredNotes.length === 0 ? (
                        <div className="col-span-full py-16 text-center bg-white rounded-2xl border-2 border-dashed border-gray-200 p-8">
                            <FaBookOpen size={36} className="text-gray-300 mx-auto mb-3" />
                            <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider">No Resources Found</h3>
                            <p className="text-gray-400 text-xs mt-1">Try adjusting your search query or subject filter.</p>
                        </div>
                    ) : (
                        filteredNotes.map(note => {
                            const dateStr = note.createdAt 
                                ? new Date(note.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
                                : 'Recent';
                            const fileExt = (note.fileUrl || '').split('.').pop().toUpperCase();
                            const typeLabel = fileExt ? `${fileExt} • ${dateStr}` : dateStr;

                            return (
                                <div 
                                    key={note._id} 
                                    className="group bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/80 hover:border-blue-300 hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                                >
                                    <div>
                                        {/* Row 1: Subject Header + Type/Date Badge + Download */}
                                        <div className="flex items-start justify-between gap-2 mb-2.5">
                                            <div className="min-w-0">
                                                <span className="inline-block text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 truncate max-w-[200px]">
                                                    {note.subject}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                                <span className="text-[11px] font-semibold text-gray-500 flex items-center gap-1 bg-gray-50 px-2 py-0.5 rounded-md border border-gray-100">
                                                    {getFileIcon(note.fileUrl)}
                                                    <span>{typeLabel}</span>
                                                </span>
                                                <a
                                                    href={note.fileUrl?.startsWith('http') ? note.fileUrl : `${API_BASE_URL}${note.fileUrl}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    download
                                                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                                    title="Download Resource"
                                                    aria-label={`Download ${note.title}`}
                                                >
                                                    <FaDownload size={12} />
                                                </a>
                                            </div>
                                        </div>

                                        {/* Row 2: Resource Title */}
                                        <h2 className="text-sm font-bold text-gray-900 leading-snug mb-1 line-clamp-2 group-hover:text-blue-600 transition-colors">
                                            {note.title}
                                        </h2>

                                        {/* Row 3: Faculty */}
                                        <div className="flex items-center gap-1.5 text-xs text-gray-500 font-medium mb-3">
                                            <FaUserTie size={11} className="text-gray-400 shrink-0" />
                                            <span className="truncate">Prof. {note.faculty?.name || 'Faculty'}</span>
                                        </div>

                                        {/* Description */}
                                        {note.description && (
                                            <p className="text-gray-500 text-xs leading-relaxed line-clamp-2 mb-3 font-normal">
                                                {note.description}
                                            </p>
                                        )}
                                    </div>

                                    {/* Row 4: Primary Actions Bar - Compact AI Action */}
                                    <div className="pt-3 border-t border-gray-100 flex items-center justify-between gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleOpenAi(note)}
                                            className="flex-1 py-2 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow-sm hover:shadow-blue-500/20 transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                                        >
                                            <FaMagic className="text-blue-200" size={11} />
                                            <span>✨ Study with UniHub AI</span>
                                        </button>

                                        <a
                                            href={note.fileUrl?.startsWith('http') ? note.fileUrl : `${API_BASE_URL}${note.fileUrl}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            download
                                            className="py-2 px-3 bg-gray-50 hover:bg-gray-100 text-gray-700 hover:text-gray-900 rounded-xl text-xs font-bold border border-gray-200 transition-all flex items-center gap-1.5 active:scale-95 shrink-0"
                                        >
                                            <FaDownload size={10} className="text-gray-500" />
                                            <span>Download</span>
                                        </a>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* Contextual Document AI Study Mode Workspace */}
            <DocumentAiStudyMode 
                isOpen={showAiModal}
                onClose={() => {
                    setShowAiModal(false);
                    setSelectedNoteForAi(null);
                }}
                note={selectedNoteForAi}
            />
        </div>
    );
};

export default StudentAcademics;
