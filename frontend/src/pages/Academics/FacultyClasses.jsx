import { useState, useEffect, useRef } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaCloudUploadAlt, FaFileAlt, FaTrashAlt, FaEdit,
    FaSearch, FaEye, FaBuilding, FaBook, FaInfoCircle,
    FaSpinner, FaCheckCircle, FaExclamationTriangle
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

// ─── SUBCOMPONENT: FileDropzone ─────────────────────────────────────────────
const FileDropzone = ({
    file,
    editingNote,
    fileInputRef,
    handleFileChange,
    handleRemoveFile,
    isDragging,
    setIsDragging
}) => {
    if (editingNote) {
        return (
            <div className="h-10 px-3 bg-amber-50/70 border border-amber-200 rounded-lg flex items-center justify-between text-xs text-amber-800">
                <span className="flex items-center gap-1.5 truncate">
                    <FaInfoCircle className="text-amber-600 flex-shrink-0" />
                    <span className="truncate">Existing file retained. Delete and re-upload to change file.</span>
                </span>
            </div>
        );
    }

    if (file) {
        return (
            <div className="h-10 px-3 bg-blue-50/60 border border-blue-200 rounded-lg flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 truncate pr-2">
                    <FaFileAlt className="text-blue-600 flex-shrink-0" size={13} />
                    <span className="font-semibold text-slate-800 truncate max-w-[200px]">{file.name}</span>
                    <span className="text-[11px] text-slate-500 flex-shrink-0">
                        ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                    </span>
                </div>
                <button
                    type="button"
                    onClick={handleRemoveFile}
                    className="text-red-600 hover:text-red-700 font-semibold text-xs flex items-center gap-1 flex-shrink-0 transition-colors"
                    title="Remove selected file"
                >
                    <FaTrashAlt size={11} /> Remove
                </button>
            </div>
        );
    }

    return (
        <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    handleFileChange({ target: { files: e.dataTransfer.files } });
                }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`h-10 px-3 border border-dashed rounded-lg flex items-center justify-between cursor-pointer transition-all text-xs ${
                isDragging
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-slate-300 bg-slate-50/50 hover:bg-slate-100/70 hover:border-slate-400 text-slate-600'
            }`}
        >
            <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt"
            />
            <div className="flex items-center gap-2 truncate">
                <FaCloudUploadAlt className="text-blue-600 flex-shrink-0" size={16} />
                <span className="truncate">
                    <span className="font-semibold text-blue-600">Click to browse</span> or drag & drop file
                </span>
            </div>
            <span className="text-[10.5px] text-slate-400 flex-shrink-0 ml-2">PDF, DOC, PPT</span>
        </div>
    );
};

// ─── SUBCOMPONENT: ResourceForm ─────────────────────────────────────────────
const ResourceForm = ({
    noteData,
    setNoteData,
    file,
    editingNote,
    setEditingNote,
    handleSubmit,
    loading,
    uploadProgress,
    user,
    fileInputRef,
    handleFileChange,
    handleRemoveFile,
    isDragging,
    setIsDragging
}) => {
    return (
        <div className="bg-white border border-slate-200 rounded-xl p-5 mb-6 shadow-sm">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center text-xs">
                        <FaBook />
                    </div>
                    <div>
                        <h2 className="text-sm font-bold text-slate-800 tracking-wide uppercase">
                            {editingNote ? 'Modify Resource' : 'New Material'}
                        </h2>
                    </div>
                </div>

                {editingNote && (
                    <button
                        type="button"
                        onClick={() => {
                            setEditingNote(null);
                            setNoteData({ title: '', description: '', subject: '', department: user?.department || '' });
                            handleRemoveFile();
                        }}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 transition-colors"
                    >
                        Cancel Editing
                    </button>
                )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* Row 1: Title & Subject */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Title <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            placeholder="e.g. Unit 1 - Introduction to Algorithms"
                            value={noteData.title}
                            onChange={(e) => setNoteData({ ...noteData, title: e.target.value })}
                            className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Subject <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={noteData.subject}
                            onChange={(e) => setNoteData({ ...noteData, subject: e.target.value })}
                            className="w-full h-10 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                        >
                            <option value="">Select Subject</option>
                            {user?.subjects && user.subjects.length > 0 ? (
                                user.subjects.map(sub => (
                                    <option key={sub} value={sub}>{sub}</option>
                                ))
                            ) : (
                                <option value="" disabled>No assigned subjects found</option>
                            )}
                        </select>
                    </div>
                </div>

                {/* Row 2: Description */}
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Description <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <textarea
                        rows="2"
                        placeholder="Provide brief context, syllabus units, or instructions for students..."
                        value={noteData.description}
                        onChange={(e) => setNoteData({ ...noteData, description: e.target.value })}
                        className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors resize-none"
                    />
                </div>

                {/* Row 3: Target Department (read-only context) & File Upload */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Target Department
                        </label>
                        <div className="h-10 px-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-2 text-xs font-semibold text-slate-700 select-none">
                            <FaBuilding className="text-slate-400" size={13} />
                            <span className="truncate">{user?.department || noteData.department || 'Academic Department'}</span>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            {editingNote ? 'Attached File' : 'Upload File'} <span className="text-red-500">*</span>
                        </label>
                        <FileDropzone
                            file={file}
                            editingNote={editingNote}
                            fileInputRef={fileInputRef}
                            handleFileChange={handleFileChange}
                            handleRemoveFile={handleRemoveFile}
                            isDragging={isDragging}
                            setIsDragging={setIsDragging}
                        />
                    </div>
                </div>

                {/* Bottom Bar: Pro Tip Callout + Publish Button */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-lg w-full sm:w-auto">
                        <FaInfoCircle className="text-blue-600 flex-shrink-0" size={12} />
                        <span><strong>Tip:</strong> Upload clear, high-quality PDFs for optimal student readability.</span>
                    </div>

                    <div className="w-full sm:w-auto flex justify-end">
                        <button
                            type="submit"
                            disabled={loading || (!editingNote && !file) || !noteData.title.trim() || !noteData.subject}
                            className="w-full sm:w-auto h-10 px-6 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-lg transition-all shadow-sm flex items-center justify-center gap-2"
                        >
                            {loading && <FaSpinner className="animate-spin text-xs" />}
                            <span>
                                {loading
                                    ? `Uploading ${uploadProgress > 0 ? `${uploadProgress}%` : ''}...`
                                    : (editingNote ? 'Save Changes' : 'Publish Material')}
                            </span>
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

// ─── SUBCOMPONENT: MaterialActions ──────────────────────────────────────────
const MaterialActions = ({ note, user, startEditing, handleDelete }) => {
    const isTeachingAssistant = (user?.facultyPosition || user?.staffPosition) === 'Teaching Assistant';
    const fileUrl = note.fileUrl.startsWith('http') ? note.fileUrl : `${API_BASE_URL}${note.fileUrl}`;

    return (
        <div className="flex items-center justify-end gap-1.5">
            {/* View action: ONLY eye icon, no visible text, proper title & aria-label */}
            <a
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="View File"
                aria-label="View File"
                className="w-8 h-8 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-blue-600 flex items-center justify-center transition-colors"
            >
                <FaEye size={12} />
            </a>

            {/* Edit action */}
            {!isTeachingAssistant && (
                <button
                    type="button"
                    onClick={() => startEditing(note)}
                    title="Edit Material"
                    aria-label="Edit Material"
                    className="w-8 h-8 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-amber-600 flex items-center justify-center transition-colors"
                >
                    <FaEdit size={12} />
                </button>
            )}

            {/* Delete action */}
            {!isTeachingAssistant && (
                <button
                    type="button"
                    onClick={() => handleDelete(note._id)}
                    title="Delete Material"
                    aria-label="Delete Material"
                    className="w-8 h-8 rounded-md bg-white hover:bg-red-50 border border-slate-200 text-slate-600 hover:text-red-600 flex items-center justify-center transition-colors"
                >
                    <FaTrashAlt size={11} />
                </button>
            )}
        </div>
    );
};

// ─── SUBCOMPONENT: MaterialRow ──────────────────────────────────────────────
const MaterialRow = ({ note, user, startEditing, handleDelete, isEven }) => {
    const extension = note.originalFileName
        ? note.originalFileName.split('.').pop()?.toUpperCase()
        : note.fileUrl.split('.').pop()?.toUpperCase() || 'FILE';

    return (
        <tr className={`border-b border-slate-100 hover:bg-slate-50/80 transition-colors text-xs ${isEven ? 'bg-white' : 'bg-slate-50/30'}`}>
            {/* Material Title & Description */}
            <td className="py-3 px-4">
                <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center flex-shrink-0">
                        <FaFileAlt size={12} />
                    </div>
                    <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate max-w-xs">{note.title}</div>
                        {note.description && (
                            <div className="text-[11px] text-slate-500 truncate max-w-xs">{note.description}</div>
                        )}
                    </div>
                </div>
            </td>

            {/* Subject */}
            <td className="py-3 px-4">
                <span className="inline-block px-2.5 py-0.5 bg-slate-100 text-slate-700 font-semibold rounded text-[11px] border border-slate-200/60">
                    {note.subject}
                </span>
            </td>

            {/* Department */}
            <td className="py-3 px-4 text-slate-600 font-medium">
                {note.department}
            </td>

            {/* Upload Date */}
            <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                {note.createdAt
                    ? new Date(note.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
                    : '—'}
            </td>

            {/* File Type */}
            <td className="py-3 px-4 whitespace-nowrap">
                <span className="inline-block px-2 py-0.5 bg-blue-50 text-blue-700 font-bold rounded text-[10px] border border-blue-200/70">
                    {extension}
                </span>
            </td>

            {/* Actions */}
            <td className="py-3 px-4 text-right">
                <MaterialActions
                    note={note}
                    user={user}
                    startEditing={startEditing}
                    handleDelete={handleDelete}
                />
            </td>
        </tr>
    );
};

// ─── SUBCOMPONENT: MaterialList ─────────────────────────────────────────────
const MaterialList = ({
    materials,
    searchTerm,
    setSearchTerm,
    fetchingMaterials,
    user,
    startEditing,
    handleDelete
}) => {
    return (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            {/* Header & Search Toolbar */}
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50">
                <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-800 tracking-wide uppercase">
                        Uploaded Materials
                    </h2>
                    <span className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[11px] font-bold rounded-full">
                        {materials.length}
                    </span>
                </div>

                <div className="relative w-full sm:w-64">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                        type="text"
                        placeholder="Search materials..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full h-8 pl-8 pr-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                    />
                </div>
            </div>

            {/* Table */}
            {fetchingMaterials ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400 text-xs">
                    <FaSpinner className="animate-spin text-blue-600" size={20} />
                    <span>Loading resources...</span>
                </div>
            ) : materials.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                    <FaFileAlt className="mx-auto text-slate-300 mb-2" size={24} />
                    <div className="font-semibold text-slate-700">No materials found</div>
                    <p className="text-slate-400 mt-0.5">
                        {searchTerm ? 'No resources match your search query.' : 'Upload your first academic material using the form above.'}
                    </p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                <th className="py-2.5 px-4">Material</th>
                                <th className="py-2.5 px-4">Subject</th>
                                <th className="py-2.5 px-4">Department</th>
                                <th className="py-2.5 px-4">Uploaded</th>
                                <th className="py-2.5 px-4">File</th>
                                <th className="py-2.5 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {materials.map((note, index) => (
                                <MaterialRow
                                    key={note._id}
                                    note={note}
                                    user={user}
                                    startEditing={startEditing}
                                    handleDelete={handleDelete}
                                    isEven={index % 2 === 0}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

// ─── MAIN COMPONENT: FacultyClasses (Teaching Staff Upload Materials) ────────
const FacultyClasses = () => {
    const { user } = useAuth();
    const [noteData, setNoteData] = useState({
        title: '',
        description: '',
        subject: '',
        department: user?.department || ''
    });
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [myMaterials, setMyMaterials] = useState([]);
    const [fetchingMaterials, setFetchingMaterials] = useState(true);
    const [editingNote, setEditingNote] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [isDragging, setIsDragging] = useState(false);

    const fileInputRef = useRef(null);

    useEffect(() => {
        fetchMyMaterials();
    }, []);

    // Sync user department if updated
    useEffect(() => {
        if (user?.department && !noteData.department) {
            setNoteData(prev => ({ ...prev, department: user.department }));
        }
    }, [user]);

    const fetchMyMaterials = async () => {
        try {
            const res = await axios.get(`${API_BASE_URL}/api/academic/notes?mine=true`);
            setMyMaterials(res.data || []);
        } catch (error) {
            console.error('Failed to fetch materials:', error);
        } finally {
            setFetchingMaterials(false);
        }
    };

    const handleFileChange = (e) => {
        const selectedFile = e.target.files?.[0];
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
        formData.append('title', noteData.title.trim());
        formData.append('description', noteData.description.trim());
        formData.append('subject', noteData.subject);
        formData.append('department', noteData.department || user?.department || '');
        formData.append('file', file);

        try {
            await axios.post(`${API_BASE_URL}/api/academic/notes`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                onUploadProgress: (progressEvent) => {
                    const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setUploadProgress(progress);
                }
            });
            toast.success('Material uploaded successfully');
            setNoteData({ title: '', description: '', subject: '', department: user?.department || '' });
            handleRemoveFile();
            setUploadProgress(0);
            fetchMyMaterials();
        } catch (error) {
            console.error('Upload error:', error);
            toast.error(error.response?.data?.message || 'Failed to upload material');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdate = async () => {
        setLoading(true);
        try {
            await axios.put(`${API_BASE_URL}/api/academic/notes/${editingNote._id}`, noteData);
            toast.success('Material updated successfully');
            setEditingNote(null);
            setNoteData({ title: '', description: '', subject: '', department: user?.department || '' });
            fetchMyMaterials();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update material');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this material?')) return;
        try {
            await axios.delete(`${API_BASE_URL}/api/academic/notes/${id}`);
            toast.success('Material deleted successfully');
            fetchMyMaterials();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete material');
        }
    };

    const startEditing = (note) => {
        setEditingNote(note);
        setNoteData({
            title: note.title,
            description: note.description || '',
            subject: note.subject,
            department: note.department || user?.department || ''
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const filteredMaterials = myMaterials.filter(m =>
        m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.subject.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const isTeachingAssistant = (user?.facultyPosition || user?.staffPosition) === 'Teaching Assistant';

    return (
        <div className="max-w-6xl mx-auto py-6 px-4 pb-24 font-sans text-slate-800">
            {/* Page Header */}
            <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Upload Materials</h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {editingNote ? 'Modify and update academic resources' : 'Upload resources for your students'}
                    </p>
                </div>
                <div className="text-xs text-slate-500 font-medium">
                    {user?.name && <span className="font-semibold text-slate-700">{user.name}</span>}
                    {user?.facultyPosition && <span> • {user.facultyPosition}</span>}
                    {user?.department && <span> • {user.department}</span>}
                </div>
            </div>

            {/* Creation Form (unless Teaching Assistant has view-only role) */}
            {!isTeachingAssistant && (
                <ResourceForm
                    noteData={noteData}
                    setNoteData={setNoteData}
                    file={file}
                    editingNote={editingNote}
                    setEditingNote={setEditingNote}
                    handleSubmit={handleSubmit}
                    loading={loading}
                    uploadProgress={uploadProgress}
                    user={user}
                    fileInputRef={fileInputRef}
                    handleFileChange={handleFileChange}
                    handleRemoveFile={handleRemoveFile}
                    isDragging={isDragging}
                    setIsDragging={setIsDragging}
                />
            )}

            {/* Uploaded Materials List / Table */}
            <MaterialList
                materials={filteredMaterials}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                fetchingMaterials={fetchingMaterials}
                user={user}
                startEditing={startEditing}
                handleDelete={handleDelete}
            />
        </div>
    );
};

export default FacultyClasses;
