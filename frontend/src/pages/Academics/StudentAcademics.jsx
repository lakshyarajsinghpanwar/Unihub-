import { useState, useEffect } from 'react';
import axios from 'axios';
import { FaFilePdf, FaDownload, FaBookOpen, FaSearch, FaFilter, FaCalendarAlt, FaUserTie } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const StudentAcademics = () => {
    const [notes, setNotes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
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

    const filteredNotes = notes.filter(note =>
        note.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        note.subject.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="max-w-7xl mx-auto py-10">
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

            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3, 4, 5, 6].map(i => (
                        <div key={i} className="bg-white p-6 rounded-3xl border border-gray-100 h-48 animate-pulse shadow-sm shadow-gray-100"></div>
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
                            <div key={note._id} className="group bg-white p-6 rounded-3xl border border-gray-100 hover:border-blue-500 hover:shadow-2xl hover:shadow-blue-500/5 transition-all flex flex-col h-full relative overflow-hidden">
                                {/* Decorative elements */}
                                <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-bl-[100px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 -z-0"></div>

                                <div className="flex items-start justify-between mb-6 relative z-10">
                                    <div className="p-4 bg-red-50 text-red-500 rounded-2xl group-hover:bg-red-500 group-hover:text-white transition-all duration-300 rotate-0 group-hover:rotate-6 shadow-red-500/5">
                                        <FaFilePdf size={24} />
                                    </div>
                                    <a
                                        href={note.fileUrl.startsWith('http') ? note.fileUrl : `http://localhost:5001${note.fileUrl}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="p-3 bg-blue-50 text-blue-600 rounded-xl hover:bg-blue-600 hover:text-white transition-all shadow-blue-500/5 active:scale-90"
                                    >
                                        <FaDownload size={16} />
                                    </a>
                                </div>

                                <div className="flex-1 relative z-10">
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-[10px] font-black uppercase tracking-widest rounded-lg">
                                            {note.subject}
                                        </span>
                                    </div>
                                    <h3 className="text-lg font-black text-gray-900 leading-tight mb-3 group-hover:text-blue-600 transition-colors">
                                        {note.title}
                                    </h3>
                                    <p className="text-gray-500 text-sm font-medium leading-relaxed line-clamp-2">
                                        {note.description || 'No description provided for this material.'}
                                    </p>
                                </div>

                                <div className="mt-8 pt-6 border-t border-gray-50 flex items-center justify-between relative z-10">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-gray-50 text-gray-400 rounded-lg">
                                            <FaUserTie size={12} />
                                        </div>
                                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                            Prof. {note.faculty?.name}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 bg-gray-50 text-gray-400 rounded-lg">
                                            <FaCalendarAlt size={12} />
                                        </div>
                                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">
                                            {new Date(note.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};

export default StudentAcademics;
