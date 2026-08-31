import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaFilePdf, FaDownload, FaBookOpen, FaSearch, FaCalendarAlt, FaUserTie, FaMagic } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';
import DocumentAiModal from '../../components/AiAssistant/DocumentAiModal';

const StudentAcademics = () => {
    const [notes, setNotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedNoteForAi, setSelectedNoteForAi] = useState(null);
    const [showAiModal, setShowAiModal] = useState(false);
    const { user } = useAuth();

    useEffect(() => {
        fetchNotes();
    }, []);

    const fetchNotes = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/academic/notes');
            setNotes(res.data);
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

    const filteredNotes = notes.filter(note =>
        note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        note.subject.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="max-w-7xl mx-auto py-10 px-4 sm:px-6">
            {/* Page Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 leading-tight">Academic Resources</h1>
                    <p className="text-gray-500 font-medium mt-1 uppercase tracking-widest text-xs">
                        Course Materials for <span className="text-blue-600 font-bold">{user.department || 'Your Department'}</span>
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative group">
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
                        <input
                            type="text"
                            placeholder="Search by title or subject code..."
                            className="pl-12 pr-6 py-4 bg-white border border-gray-100 rounded-2xl shadow-sm focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all outline-none w-full sm:w-80 font-bold text-sm"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>
            </div>

            {/* Content Area */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3, 4, 5, 6].map(i => (
                        <div key={i} className="bg-white p-6 rounded-3xl border border-gray-100 h-64 animate-pulse shadow-sm shadow-gray-100"></div>
                    ))}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredNotes.length === 0 ? (
                        <div className="col-span-full py-20 text-center">
                            <div className="p-6 bg-gray-50 text-gray-300 rounded-full inline-block mb-6">
                                <FaBookOpen size={64} />
                            </div>
                            <h3 className="text-xl font-bold text-gray-900">No resources found</h3>
                            <p className="text-gray-500 font-medium mt-2">Try adjusting your search or check back later for updates.</p>
                        </div>
                    ) : (
                        filteredNotes.map(note => (
                            <div 
                                key={note._id} 
                                className="group bg-white p-6 rounded-3xl border border-gray-100 hover:border-blue-300 hover:shadow-xl hover:shadow-blue-500/5 transition-all duration-300 flex flex-col justify-between h-full relative overflow-hidden"
                            >
                                {/* Top Bar: Document Type Badge + Download Button */}
                                <div>
                                    <div className="flex items-start justify-between mb-4">
                                        <div className="p-3.5 bg-red-50 text-red-500 rounded-2xl group-hover:bg-red-500 group-hover:text-white transition-all duration-300 shadow-sm shadow-red-500/10">
                                            <FaFilePdf size={22} />
                                        </div>
                                        <a
                                            href={note.fileUrl.startsWith('http') ? note.fileUrl : `http://localhost:5001${note.fileUrl}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="p-3 bg-gray-50 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all shadow-xs active:scale-90"
                                            title="Download Resource"
                                            aria-label={`Download ${note.title}`}
                                        >
                                            <FaDownload size={14} />
                                        </a>
                                    </div>

                                    {/* Subject and Title */}
                                    <div className="mb-2">
                                        <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-[10px] font-black uppercase tracking-widest rounded-lg">
                                            {note.subject}
                                        </span>
                                    </div>
                                    <h2 className="text-lg font-black text-gray-900 leading-tight mb-2 group-hover:text-blue-600 transition-colors">
                                        {note.title}
                                    </h2>
                                    <p className="text-gray-500 text-sm font-medium leading-relaxed line-clamp-2 mb-4">
                                        {note.description || 'No description provided for this material.'}
                                    </p>
                                </div>

                                {/* Bottom Section: Single Primary AI Button + Footer Metadata */}
                                <div className="space-y-4 pt-2">
                                    {/* ONE Clear, Primary Contextual AI Button */}
                                    <button
                                        type="button"
                                        onClick={() => handleOpenAi(note)}
                                        className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-indigo-700 hover:from-blue-700 hover:to-indigo-800 text-white rounded-2xl text-xs font-black transition-all shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/30 active:scale-[0.98] flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-blue-500/20 cursor-pointer"
                                    >
                                        <FaMagic className="text-blue-200" size={12} />
                                        <span>Analyze with UniHub AI</span>
                                    </button>

                                    {/* Metadata Footer */}
                                    <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-gray-400">
                                        <div className="flex items-center gap-1.5">
                                            <FaUserTie size={11} className="text-gray-400" />
                                            <span className="text-[10px] font-black uppercase tracking-wider truncate max-w-[130px]">
                                                Prof. {note.faculty?.name || 'Faculty'}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <FaCalendarAlt size={11} className="text-gray-400" />
                                            <span className="text-[10px] font-black uppercase tracking-wider">
                                                {new Date(note.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* Contextual Document AI Modal */}
            <DocumentAiModal 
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
