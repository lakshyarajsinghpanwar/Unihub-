import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { FaCloudUploadAlt, FaFileAlt, FaCheckCircle, FaTrashAlt, FaBook, FaLayerGroup, FaHeading, FaFilter, FaEdit, FaSearch } from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const FacultyClasses = () => {
    const { user } = useAuth();
    const [noteData, setNoteData] = useState({
        title: '', description: '', subject: '', department: user?.department || ''
    });
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [myMaterials, setMyMaterials] = useState([]);
    const [fetchingMaterials, setFetchingMaterials] = useState(true);
    const [editingNote, setEditingNote] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');

    const fileInputRef = useRef(null);

    useEffect(() => {
        fetchMyMaterials();
    }, []);

    const fetchMyMaterials = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/academic/notes?mine=true');
            setMyMaterials(res.data);
        } catch (error) {
            console.error(error);
        } finally {
            setFetchingMaterials(false);
        }
    };

    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            setFile(selectedFile);
        }
    };

    const handleRemoveFile = (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        setFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (editingNote) {
            handleUpdate();
            return;
        }

        if (!file) {
            toast.error('Please select a file to upload');
            return;
        }

        setLoading(true);
        const formData = new FormData();
        formData.append('title', noteData.title);
        formData.append('description', noteData.description);
        formData.append('subject', noteData.subject);
        formData.append('department', noteData.department);
        formData.append('file', file);

        try {
            await axios.post('http://localhost:5001/api/academic/notes', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                onUploadProgress: (progressEvent) => {
                    const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setUploadProgress(progress);
                }
            });
            toast.success('Material uploaded successfully');
            setNoteData({ title: '', description: '', subject: '', department: user?.department || '' });
            handleRemoveFile(); // Clear file and input
            setUploadProgress(0);
            fetchMyMaterials();
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || 'Failed to upload material');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdate = async () => {
        setLoading(true);
        try {
            await axios.put(`http://localhost:5001/api/academic/notes/${editingNote._id}`, noteData);
            toast.success('Material updated successfully');
            setEditingNote(null);
            setNoteData({ title: '', description: '', subject: '', department: user?.department || '' });
            fetchMyMaterials();
        } catch (error) {
            toast.error('Failed to update material');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this material?')) return;
        try {
            await axios.delete(`http://localhost:5001/api/academic/notes/${id}`);
            toast.success('Material deleted');
            fetchMyMaterials();
        } catch (error) {
            toast.error('Failed to delete material');
        }
    };

    const startEditing = (note) => {
        setEditingNote(note);
        setNoteData({
            title: note.title,
            description: note.description || '',
            subject: note.subject,
            department: note.department
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const departments = user?.department ? [user.department] : [
        'Computer Science Engineering', 'Artificial Intelligence', 'Machine Learning',
        'Data Science', 'Information Technology', 'Electronics Engineering',
        'Mechanical Engineering', 'Civil Engineering'
    ];

    const filteredMaterials = myMaterials.filter(m =>
        m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.subject.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <div className="max-w-6xl mx-auto py-10 px-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-6">
                <div>
                    <h1 className="text-4xl font-black text-gray-900 leading-tight">Upload Materials</h1>
                    <p className="text-gray-500 font-medium mt-1 uppercase tracking-widest text-xs">
                        {editingNote ? 'Modify existing resource' : 'Upload resources for your students'}
                    </p>
                </div>
                {editingNote && (
                    <button
                        onClick={() => { setEditingNote(null); setNoteData({ title: '', description: '', subject: '', department: user?.department || '' }); }}
                        className="px-6 py-3 bg-gray-100 text-gray-600 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-gray-200 transition-all"
                    >
                        Cancel Editing
                    </button>
                )}
            </div>

            {(user?.facultyPosition || user?.staffPosition) !== 'Teaching Assistant' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 mb-20">
                    {/* Upload Form */}
                    <div className="lg:col-span-7 bg-white p-8 rounded-3xl shadow-xl shadow-gray-200/50 border border-gray-100 flex flex-col">
                        <h2 className="text-xl font-black mb-8 flex items-center gap-3">
                            <span className="p-2 bg-blue-600 text-white rounded-xl shadow-lg shadow-blue-500/20"><FaBook size={16} /></span>
                            {editingNote ? 'Edit Resource' : 'New Resource Details'}
                        </h2>

                        <form onSubmit={handleSubmit} className="space-y-6 flex-1">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Title</label>
                                    <div className="relative group">
                                        <FaHeading className="absolute left-4 top-4 text-gray-300 group-focus-within:text-blue-500 transition-colors" />
                                        <input
                                            type="text" required
                                            className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none font-bold text-gray-800"
                                            placeholder="e.g. Advanced Algorithms"
                                            value={noteData.title}
                                            onChange={(e) => setNoteData({ ...noteData, title: e.target.value })}
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Subject</label>
                                    <div className="relative group">
                                        <FaLayerGroup className="absolute left-4 top-4 text-gray-300 group-focus-within:text-blue-500 transition-colors" />
                                        <select
                                            required
                                            className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none font-bold text-gray-800 appearance-none bg-no-repeat bg-[right_1.2rem_center]"
                                            value={noteData.subject}
                                            onChange={(e) => setNoteData({ ...noteData, subject: e.target.value })}
                                        >
                                            <option value="">Select Subject</option>
                                            {user?.subjects?.map(sub => (
                                                <option key={sub} value={sub}>{sub}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Target Department</label>
                                <div className="relative group">
                                    <FaFilter className="absolute left-4 top-4 text-gray-300 group-focus-within:text-blue-500 transition-colors" />
                                    <select
                                        required
                                        className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none font-bold text-gray-800 appearance-none bg-no-repeat bg-[right_1.2rem_center]"
                                        value={noteData.department}
                                        onChange={(e) => setNoteData({ ...noteData, department: e.target.value })}
                                    >
                                        <option value="">Select Department</option>
                                        {departments.map(d => <option key={d} value={d}>{d}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest ml-1">Description (Optional)</label>
                                <textarea
                                    className="w-full px-4 py-4 bg-gray-50 border border-transparent rounded-2xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 transition-all outline-none font-bold text-gray-800 min-h-[120px]"
                                    placeholder="Provide context about this material..."
                                    value={noteData.description}
                                    onChange={(e) => setNoteData({ ...noteData, description: e.target.value })}
                                />
                            </div>

                            <button
                                type="submit"
                                disabled={loading || (!editingNote && !file)}
                                className={`w-full py-5 rounded-3xl font-black uppercase tracking-widest text-sm transition-all shadow-xl active:scale-[0.98] ${loading || (!editingNote && !file) ? 'bg-gray-100 text-gray-400 cursor-not-allowed shadow-none' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-500/20'
                                    }`}
                            >
                                {loading ? `Processing ${uploadProgress > 0 ? `${uploadProgress}%` : ''}...` : (editingNote ? 'Save Changes' : 'Publish to Portal')}
                            </button>
                        </form>
                    </div>

                    {/* File Dropzone area */}
                    <div className="lg:col-span-5 flex flex-col gap-6">
                        {editingNote ? (
                            <div className="bg-blue-50 p-8 rounded-3xl border-2 border-dashed border-blue-200 flex flex-col items-center justify-center min-h-[300px] text-center">
                                <div className="p-6 bg-blue-100 text-blue-600 rounded-3xl mb-4">
                                    <FaEdit size={48} />
                                </div>
                                <h3 className="font-black text-blue-900 uppercase tracking-widest text-sm">Editing Mode</h3>
                                <p className="text-blue-700 text-xs mt-2 font-medium px-4">You are updating the metadata for an existing file. To change the actual file, please delete and re-upload.</p>
                            </div>
                        ) : (
                            <div className="bg-white p-8 rounded-3xl border-2 border-dashed border-gray-200 hover:border-blue-400 transition-colors flex flex-col items-center justify-center min-h-[300px] text-center relative group">
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                    onChange={handleFileChange}
                                />
                                {file ? (
                                    <div className="space-y-4">
                                        <div className="p-6 bg-green-50 text-green-600 rounded-3xl inline-block mx-auto relative">
                                            <FaFileAlt size={48} />
                                            <div className="absolute -top-2 -right-2 bg-green-500 text-white rounded-full p-1 border-4 border-white">
                                                <FaCheckCircle size={16} />
                                            </div>
                                        </div>
                                        <div>
                                            <p className="font-bold text-gray-900 max-w-[200px] truncate mx-auto">{file.name}</p>
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mt-1">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleRemoveFile}
                                            className="p-3 bg-red-50 text-red-500 hover:bg-red-500 hover:text-white rounded-xl transition-all flex items-center gap-2 mx-auto text-xs font-black uppercase tracking-widest relative z-20"
                                        >
                                            <FaTrashAlt /> Remove File
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="p-6 bg-gray-50 text-gray-300 rounded-3xl inline-block mx-auto group-hover:bg-blue-50 group-hover:text-blue-400 transition-all duration-500 scale-100 group-hover:scale-110">
                                            <FaCloudUploadAlt size={48} />
                                        </div>
                                        <div>
                                            <p className="font-black text-gray-900 uppercase tracking-widest text-sm">Upload Material</p>
                                            <p className="text-gray-400 text-xs mt-1 font-medium px-4">Drag and drop your PDF or any file here, or click to browse</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="p-6 bg-blue-600 rounded-3xl text-white shadow-xl shadow-blue-500/20 relative overflow-hidden group">
                            <FaBook className="absolute -right-6 -bottom-6 text-white/5 group-hover:scale-125 transition-transform duration-700" size={140} />
                            <h4 className="font-black text-lg mb-2 relative z-10">Pro Tip</h4>
                            <p className="text-blue-100 text-sm font-medium leading-relaxed relative z-10">
                                Upload high-quality PDFs for better readability. Your students will be notified once the material is published.
                            </p>
                        </div>
                    </div>
                </div>
            )}

            <div className="border-t border-gray-100 pt-16">
                <div className="flex flex-col md:flex-row items-baseline justify-between mb-10 gap-4">
                    <div>
                        <h2 className="text-3xl font-black text-gray-900">Uploaded Notes</h2>
                        <p className="text-gray-400 font-bold text-xs uppercase tracking-[0.2em] mt-2">Your published academic resources</p>
                    </div>
                    <div className="relative group w-full md:w-80">
                        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300 group-focus-within:text-blue-500 transition-colors" />
                        <input
                            type="text"
                            placeholder="Search your materials..."
                            className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-2xl outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 font-bold text-sm transition-all"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                </div>

                {fetchingMaterials ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="h-48 bg-gray-50 rounded-3xl border border-gray-100"></div>
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredMaterials.length === 0 ? (
                            <div className="col-span-full py-20 bg-gray-50 rounded-[40px] border-2 border-dashed border-gray-200 text-center">
                                <div className="p-6 bg-white text-gray-200 rounded-full inline-block mb-4 shadow-sm">
                                    <FaFileAlt size={48} />
                                </div>
                                <h3 className="text-xl font-bold text-gray-400">No materials found</h3>
                                <p className="text-gray-400 text-sm font-medium mt-1">Start by uploading your first resource above</p>
                            </div>
                        ) : (
                            filteredMaterials.map(note => (
                                <div key={note._id} className="group bg-white p-6 rounded-[32px] border border-gray-100 hover:border-blue-500 hover:shadow-2xl hover:shadow-blue-500/5 transition-all flex flex-col relative overflow-hidden">
                                    <div className="flex items-start justify-between mb-6">
                                        <div className="p-4 bg-blue-50 text-blue-600 rounded-2xl group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                                            <FaFileAlt size={24} />
                                        </div>
                                        {(user?.facultyPosition || user?.staffPosition) !== 'Teaching Assistant' && (
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => startEditing(note)}
                                                    className="p-2.5 bg-gray-50 text-gray-400 hover:bg-blue-50 hover:text-blue-600 rounded-xl transition-all"
                                                    title="Edit Material"
                                                >
                                                    <FaEdit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(note._id)}
                                                    className="p-2.5 bg-gray-50 text-gray-400 hover:bg-red-50 hover:text-red-600 rounded-xl transition-all"
                                                    title="Delete Material"
                                                >
                                                    <FaTrashAlt size={16} />
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex-1">
                                        <span className="px-3 py-1 bg-gray-100 text-gray-500 text-[10px] font-black uppercase tracking-widest rounded-lg mb-3 inline-block">
                                            {note.subject}
                                        </span>
                                        <h3 className="text-lg font-black text-gray-900 leading-tight mb-2 group-hover:text-blue-600 transition-colors">
                                            {note.title}
                                        </h3>
                                        <p className="text-gray-500 text-sm font-medium line-clamp-2 leading-relaxed">
                                            {note.description || 'No description provided.'}
                                        </p>
                                    </div>

                                    <div className="mt-6 pt-6 border-t border-gray-50 flex items-center justify-between">
                                        <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                                            {note.department}
                                        </span>
                                        <a
                                            href={note.fileUrl.startsWith('http') ? note.fileUrl : `http://localhost:5001${note.fileUrl}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-[10px] font-black text-blue-600 uppercase tracking-widest hover:underline"
                                        >
                                            View File
                                        </a>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default FacultyClasses;
