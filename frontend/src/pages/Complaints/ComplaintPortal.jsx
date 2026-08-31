import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaExclamationCircle, FaPaperPlane, FaHistory, FaSearch, 
    FaFilter, FaEye, FaEdit, FaTrash, FaDownload, FaFileUpload,
    FaClock, FaInfoCircle, FaCheckCircle, FaChevronRight
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = "http://localhost:5001/api/complaints";

const ComplaintPortal = () => {
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState('submit');
    const [complaints, setComplaints] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filters, setFilters] = useState({ status: 'All', category: 'All', recipient: 'All' });
    
    // Form State
    const [formData, setFormData] = useState({
        category: '',
        subject: '',
        description: '',
        recipient: '',
        priority: 'Low'
    });
    const [file, setFile] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    // AI Classification State
    const [aiClassification, setAiClassification] = useState(null);
    const [aiClassifying, setAiClassifying] = useState(false);
    const [allowOverride, setAllowOverride] = useState(false);

    // Detail View State
    const [selectedComplaint, setSelectedComplaint] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    // Category Mapping
    const CATEGORY_MAP = {
        'HOD': [
            'Academic Issues',
            'Faculty Teaching Issues',
            'Subject Related Issues',
            'Lab Equipment Issues',
            'Course Content Issues',
            'Internal Marks Issues',
            'Assignment Issues',
            'Department Administration Issues'
        ],
        'Admin': [
            'Infrastructure Issues',
            'Hostel Issues',
            'Transport Issues',
            'Library Issues',
            'IT / Technical Issues',
            'Campus Cleanliness Issues',
            'Security Issues',
            'Other'
        ],
        'Hostel Warden': [
            'Hostel Issues',
            'Infrastructure Issues',
            'Campus Cleanliness Issues',
            'Security Issues',
            'Other'
        ]
    };

    useEffect(() => {
        fetchComplaints();
    }, []);

    // Reset category when recipient changes manually (only if not from AI)
    useEffect(() => {
        if (!isEditing && !aiClassification) {
            setFormData(prev => ({ ...prev, category: '' }));
        }
    }, [formData.recipient]);

    const handleAiClassify = async () => {
        if (!formData.description || formData.description.trim().length < 10) {
            toast.info('Please enter at least 10 characters in the description before AI analysis.');
            return;
        }

        setAiClassifying(true);
        try {
            const token = localStorage.getItem('token');
            const res = await axios.post(
                'http://localhost:5001/api/ai/classify-complaint',
                {
                    subject: formData.subject,
                    description: formData.description,
                    category: formData.category
                },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const aiData = res.data;
            setAiClassification(aiData);

            // Auto-apply AI recommendations to the form
            setFormData(prev => ({
                ...prev,
                recipient: aiData.suggestedRecipient || prev.recipient || 'Admin',
                category: aiData.suggestedCategory || prev.category || 'Other',
                priority: aiData.suggestedPriority || 'Medium'
            }));

            toast.success(`AI Classification: ${aiData.suggestedPriority} Priority (${aiData.suggestedCategory})`);
        } catch (err) {
            console.error('AI classification error:', err);
            toast.error('AI classification temporarily unavailable.');
        } finally {
            setAiClassifying(false);
        }
    };

    const fetchComplaints = async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API}/my`);
            setComplaints(res.data);
        } catch (error) {
            toast.error('Failed to load complaint history');
        } finally {
            setLoading(false);
        }
    };

    const handleFileUpload = (e) => {
        const selectedFile = e.target.files[0];
        if (selectedFile) {
            if (selectedFile.size > 5 * 1024 * 1024) {
                toast.error('File size exceeds 5MB limit');
                return;
            }
            setFile(selectedFile);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validation: Verify category belongs to recipient
        const allowedCategories = CATEGORY_MAP[formData.recipient] || [];
        if (!allowedCategories.includes(formData.category)) {
            toast.error('Please select a valid category for the chosen recipient');
            return;
        }

        setSubmitting(true);

        const data = new FormData();
        Object.keys(formData).forEach(key => data.append(key, formData[key]));
        if (file) data.append('file', file);
        if (aiClassification) {
            data.append('aiClassification', JSON.stringify(aiClassification));
        }

        try {
            if (isEditing && selectedComplaint) {
                await axios.put(`${API}/${selectedComplaint._id}/student`, data);
                toast.success('Complaint updated successfully');
            } else {
                await axios.post(API, data);
                toast.success('Complaint submitted successfully');
            }
            
            setFormData({ category: '', subject: '', description: '', recipient: '', priority: 'Low' });
            setAiClassification(null);
            setAllowOverride(false);
            setFile(null);
            setIsEditing(false);
            setSelectedComplaint(null);
            setActiveTab('history');
            fetchComplaints();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Submission failed');
        } finally {
            setSubmitting(false);
        }
    };

    const canEdit = (createdAt) => {
        const created = new Date(createdAt);
        const now = new Date();
        const diffHours = (now - created) / (1000 * 60 * 60);
        return diffHours <= 24;
    };

    const filteredComplaints = complaints.filter(c => {
        const matchesSearch = c.subject.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             c._id.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesStatus = filters.status === 'All' || c.status === filters.status;
        const matchesCategory = filters.category === 'All' || c.category === filters.category;
        const matchesRecipient = filters.recipient === 'All' || c.recipient === filters.recipient;
        return matchesSearch && matchesStatus && matchesCategory && matchesRecipient;
    });

    const getStatusColor = (status) => {
        switch (status) {
            case 'Pending': return 'bg-amber-100 text-amber-700';
            case 'In Review': return 'bg-blue-100 text-blue-700';
            case 'In Progress': return 'bg-purple-100 text-purple-700';
            case 'Resolved': return 'bg-green-100 text-green-700';
            case 'Rejected': return 'bg-red-100 text-red-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    const getPriorityColor = (priority) => {
        switch (priority) {
            case 'High': return 'text-red-500';
            case 'Medium': return 'text-amber-500';
            default: return 'text-blue-500';
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 tracking-tight">Complaint / Grievance</h1>
                    <p className="text-gray-500 font-medium">Resolution portal with AI-powered urgency & triage classification</p>
                </div>
                <div className="flex bg-gray-100/80 p-1.5 rounded-2xl w-fit">
                    <button 
                        onClick={() => { setActiveTab('submit'); setIsEditing(false); }}
                        className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'submit' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <FaPaperPlane size={14} />
                        Submit New
                    </button>
                    <button 
                        onClick={() => setActiveTab('history')}
                        className={`px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${activeTab === 'history' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                    >
                        <FaHistory size={14} />
                        My History
                    </button>
                </div>
            </header>

            {activeTab === 'submit' ? (
                <div className="max-w-4xl mx-auto">
                    <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden">
                        <div className="p-8 border-b border-gray-50 bg-gray-50/30 flex items-center justify-between">
                            <h2 className="text-xl font-bold flex items-center gap-3">
                                <div className="p-2 bg-blue-100 text-blue-600 rounded-lg">
                                    <FaExclamationCircle size={20} />
                                </div>
                                {isEditing ? 'Edit Complaint' : 'Grievance Submission Form'}
                            </h2>
                            <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                                🤖 AI-Assisted Triage
                            </span>
                        </div>
                        
                        <form onSubmit={handleSubmit} className="p-8 space-y-6">
                            {/* Step 1: Subject */}
                            <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">Subject / Issue Title</label>
                                <input 
                                    type="text"
                                    required
                                    placeholder="Brief title (e.g., Water leakage near electric board in room 616)"
                                    value={formData.subject}
                                    onChange={(e) => setFormData({...formData, subject: e.target.value})}
                                    className="w-full px-5 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm"
                                />
                            </div>

                            {/* Step 2: Description + AI Trigger */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between pl-1">
                                    <label className="text-xs font-black text-gray-400 uppercase tracking-widest">Detailed Description</label>
                                    <button
                                        type="button"
                                        onClick={handleAiClassify}
                                        disabled={aiClassifying || !formData.description || formData.description.length < 10}
                                        className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 disabled:hover:bg-blue-50 px-3 py-1 rounded-xl transition flex items-center gap-1.5"
                                    >
                                        <FaClock size={11} className={aiClassifying ? 'animate-spin' : ''} />
                                        <span>{aiClassifying ? 'Analyzing...' : '✨ Analyze & Classify with AI'}</span>
                                    </button>
                                </div>
                                <textarea 
                                    required
                                    placeholder="Please provide full details of your grievance. Mention location, nature of issue, safety risks, etc..."
                                    value={formData.description}
                                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                                    onBlur={() => {
                                        // Auto-classify on blur if description is substantial and not yet classified
                                        if (formData.description?.length >= 20 && !aiClassification) {
                                            handleAiClassify();
                                        }
                                    }}
                                    className="w-full px-5 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium h-36 resize-none text-sm"
                                />
                            </div>

                            {/* AI Recommendation Card */}
                            {aiClassification && (
                                <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-50 via-indigo-50 to-slate-50 border border-blue-200/80 space-y-3 animate-in fade-in duration-300">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-black text-blue-900 uppercase tracking-widest flex items-center gap-1">
                                                🤖 UniHub AI Classification
                                            </span>
                                            {aiClassification.isSafetyCritical && (
                                                <span className="px-2 py-0.5 bg-red-500 text-white text-[10px] font-black rounded-full uppercase tracking-wider animate-pulse">
                                                    Safety Critical
                                                </span>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setAllowOverride(!allowOverride)}
                                            className="text-[11px] font-bold text-gray-500 hover:text-blue-700 underline"
                                        >
                                            {allowOverride ? 'Lock Recommendations' : 'Customize / Override'}
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="p-3 bg-white rounded-xl border border-gray-100 shadow-2xs">
                                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Assigned Priority</span>
                                            <span className={`text-sm font-black ${
                                                formData.priority === 'High' ? 'text-red-600' :
                                                formData.priority === 'Medium' ? 'text-amber-600' : 'text-blue-600'
                                            }`}>
                                                {formData.priority} Priority
                                            </span>
                                        </div>
                                        <div className="p-3 bg-white rounded-xl border border-gray-100 shadow-2xs">
                                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Category</span>
                                            <span className="text-sm font-black text-gray-800 line-clamp-1">
                                                {formData.category || 'General'}
                                            </span>
                                        </div>
                                        <div className="p-3 bg-white rounded-xl border border-gray-100 shadow-2xs">
                                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest block mb-0.5">Recipient</span>
                                            <span className="text-sm font-black text-gray-800">
                                                {formData.recipient || 'Admin'}
                                            </span>
                                        </div>
                                    </div>

                                    <p className="text-xs text-gray-600 font-medium leading-relaxed bg-white/70 p-3 rounded-xl border border-gray-100">
                                        💡 <span className="font-bold text-gray-800">Reason:</span> {aiClassification.aiReason}
                                    </p>
                                </div>
                            )}

                            {/* Step 3 & 4: Recipient & Category (Editable when override is toggled or not yet classified) */}
                            {(!aiClassification || allowOverride) && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                                    <div className="space-y-2">
                                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">
                                            Recipient {allowOverride && <span className="text-amber-600 text-[10px]">(Manual Override)</span>}
                                        </label>
                                        <select 
                                            required
                                            value={formData.recipient}
                                            onChange={(e) => setFormData({...formData, recipient: e.target.value})}
                                            className="w-full px-5 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm"
                                        >
                                            <option value="">Send To</option>
                                            <option value="Admin">University Administration</option>
                                            <option value="HOD">Department HOD</option>
                                            <option value="Hostel Warden">Hostel Warden</option>
                                        </select>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">
                                            Category {allowOverride && <span className="text-amber-600 text-[10px]">(Manual Override)</span>}
                                        </label>
                                        <select 
                                            required
                                            disabled={!formData.recipient}
                                            value={formData.category}
                                            onChange={(e) => setFormData({...formData, category: e.target.value})}
                                            className="w-full px-5 py-4 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium disabled:opacity-50 text-sm"
                                        >
                                            <option value="">Select Category</option>
                                            {formData.recipient && CATEGORY_MAP[formData.recipient]?.map(cat => (
                                                <option key={cat} value={cat}>{cat}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* Step 5: File Attachment */}
                            <div className="space-y-2">
                                <label className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">Attachment (Optional)</label>
                                <div className="relative group">
                                    <input 
                                        type="file" 
                                        onChange={handleFileUpload}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                        accept="image/*,.pdf"
                                    />
                                    <div className="flex items-center gap-3 px-5 py-3.5 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 group-hover:border-blue-300 transition-all">
                                        <FaFileUpload className="text-gray-400 group-hover:text-blue-500" />
                                        <span className="text-sm font-medium text-gray-500 truncate">
                                            {file ? file.name : 'Click to upload proof (PDF/JPG)'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-4 flex items-center justify-between gap-4">
                                <div className="flex items-center gap-2 text-gray-400">
                                    <FaInfoCircle size={14} />
                                    <p className="text-xs font-medium">Complaints can be edited within 24 hours.</p>
                                </div>
                                <button 
                                    type="submit" 
                                    disabled={submitting}
                                    className="px-10 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest hover:bg-blue-700 transition-all shadow-xl shadow-blue-600/20 flex items-center gap-3 disabled:opacity-50"
                                >
                                    {submitting ? 'Submitting...' : isEditing ? 'Update Grievance' : 'Submit Grievance'}
                                    <FaChevronRight size={12} />
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            ) : (
                <div className="bg-white rounded-[32px] border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden">
                    <div className="p-8 border-b border-gray-50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
                                <FaHistory size={20} />
                            </div>
                            <h2 className="text-xl font-bold">Your Complaint History</h2>
                        </div>
                        <div className="flex flex-col sm:flex-row items-center gap-4">
                            <div className="relative w-full sm:w-64">
                                <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input 
                                    type="text"
                                    placeholder="Search Subject / ID..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm"
                                />
                            </div>
                            <div className="relative w-full sm:w-48">
                                <FaFilter className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                                <select 
                                    value={filters.status}
                                    onChange={(e) => setFilters({...filters, status: e.target.value})}
                                    className="w-full pl-12 pr-4 py-3 bg-gray-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-500/20 transition-all font-medium text-sm appearance-none"
                                >
                                    <option value="All">All Status</option>
                                    <option value="Pending">Pending</option>
                                    <option value="In Review">In Review</option>
                                    <option value="In Progress">In Progress</option>
                                    <option value="Resolved">Resolved</option>
                                    <option value="Rejected">Rejected</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50/50">
                                <tr>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Complaint ID</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Subject & Category</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Recipient</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">Priority</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                                    <th className="px-8 py-5 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredComplaints.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-8 py-20 text-center text-gray-300 font-bold uppercase tracking-widest text-xs">
                                            No complaints found matching your filters
                                        </td>
                                    </tr>
                                ) : (
                                    filteredComplaints.map((c) => (
                                        <tr key={c._id} className="hover:bg-gray-50/50 transition-colors group">
                                            <td className="px-8 py-6">
                                                <span className="font-mono text-xs font-bold text-gray-400 truncate w-24 block">#{c._id.slice(-8).toUpperCase()}</span>
                                            </td>
                                            <td className="px-8 py-6">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-gray-900 line-clamp-1">{c.subject}</span>
                                                    <span className="text-xs font-medium text-gray-400">{c.category}</span>
                                                </div>
                                            </td>
                                            <td className="px-8 py-6">
                                                <span className="text-sm font-bold text-gray-600">{c.recipient}</span>
                                            </td>
                                            <td className="px-8 py-6 text-center">
                                                <span className={`text-xs font-black uppercase tracking-tighter ${getPriorityColor(c.priority)}`}>
                                                    {c.priority}
                                                </span>
                                            </td>
                                            <td className="px-8 py-6">
                                                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${getStatusColor(c.status)}`}>
                                                    {c.status}
                                                </span>
                                            </td>
                                            <td className="px-8 py-6 text-right">
                                                <div className="flex items-center justify-end gap-2 translate-x-4 opacity-0 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                                                    <button 
                                                        onClick={() => { setSelectedComplaint(c); setShowDetailModal(true); }}
                                                        className="p-2.5 bg-gray-50 text-gray-400 rounded-xl hover:bg-blue-50 hover:text-blue-600 transition-all"
                                                        title="View Details"
                                                    >
                                                        <FaEye size={16} />
                                                    </button>
                                                    {!['Resolved', 'Rejected'].includes(c.status) && canEdit(c.createdAt) && (
                                                        <button 
                                                            onClick={() => {
                                                                setFormData({
                                                                    category: c.category,
                                                                    subject: c.subject,
                                                                    description: c.description,
                                                                    recipient: c.recipient,
                                                                    priority: c.priority
                                                                });
                                                                setSelectedComplaint(c);
                                                                setIsEditing(true);
                                                                setActiveTab('submit');
                                                            }}
                                                            className="p-2.5 bg-gray-50 text-gray-400 rounded-xl hover:bg-amber-50 hover:text-amber-600 transition-all"
                                                            title="Edit (24h Window)"
                                                        >
                                                            <FaEdit size={16} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* Detail Modal */}
            {showDetailModal && selectedComplaint && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 lg:p-10 text-left">
                    <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setShowDetailModal(false)}></div>
                    <div className="relative bg-white w-full max-w-2xl rounded-[32px] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in duration-200">
                        <div className="p-8 border-b border-gray-50 flex justify-between items-start">
                            <div className="flex flex-col gap-2">
                                <div className="flex items-center gap-2">
                                    <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${getStatusColor(selectedComplaint.status)}`}>
                                        {selectedComplaint.status}
                                    </span>
                                    <span className="text-xs font-mono font-bold text-gray-300">#{selectedComplaint._id}</span>
                                </div>
                                <h2 className="text-2xl font-black text-gray-900">{selectedComplaint.subject}</h2>
                                <p className="text-xs font-bold text-gray-400 flex items-center gap-2">
                                    <FaClock /> Submitted {new Date(selectedComplaint.createdAt).toLocaleString()}
                                </p>
                            </div>
                        </div>

                        <div className="p-8 h-[50vh] overflow-y-auto space-y-8 custom-scrollbar">
                            <div className="grid grid-cols-2 lg:grid-cols-3 gap-6">
                                <div className="bg-gray-50 p-4 rounded-2xl">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Category</p>
                                    <p className="text-sm font-bold text-gray-700">{selectedComplaint.category}</p>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-2xl">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Recipient</p>
                                    <p className="text-sm font-bold text-gray-700">{selectedComplaint.recipient}</p>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-2xl">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Priority</p>
                                    <p className={`text-sm font-black ${getPriorityColor(selectedComplaint.priority)}`}>{selectedComplaint.priority}</p>
                                </div>
                            </div>

                            <div className="space-y-4">
                                <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
                                    Description
                                </h4>
                                <div className="bg-blue-50/30 p-6 rounded-3xl text-gray-700 font-medium leading-relaxed border border-blue-100/50">
                                    {selectedComplaint.description}
                                </div>
                            </div>

                            {selectedComplaint.attachmentUrl && (
                                <div className="space-y-4">
                                    <h4 className="text-xs font-black text-gray-400 uppercase tracking-widest">Attachment</h4>
                                    <a 
                                        href={`http://localhost:5001${selectedComplaint.attachmentUrl}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-4 p-4 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200 hover:border-blue-400 transition-all"
                                    >
                                        <div className="p-3 bg-white rounded-xl text-blue-500 shadow-sm">
                                            <FaDownload size={20} />
                                        </div>
                                        <div>
                                            <p className="font-bold text-gray-900 text-sm">{selectedComplaint.attachmentName || 'Attachment File'}</p>
                                            <p className="text-xs text-gray-400">Click to view/download original proof</p>
                                        </div>
                                    </a>
                                </div>
                            )}

                            {selectedComplaint.adminResponse && (
                                <div className="space-y-4">
                                    <h4 className="text-xs font-black text-green-600 uppercase tracking-widest">Response from {selectedComplaint.recipient}</h4>
                                    <div className="bg-green-50 p-6 rounded-3xl border-2 border-green-100 flex gap-4">
                                        <div className="p-3 bg-green-100 text-green-600 rounded-xl h-fit">
                                            <FaCheckCircle size={20} />
                                        </div>
                                        <div>
                                            <p className="text-green-800 font-bold mb-1">Administrative Message:</p>
                                            <p className="text-green-700 font-medium">{selectedComplaint.adminResponse}</p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-8 bg-gray-50 flex justify-end">
                            <button 
                                onClick={() => setShowDetailModal(false)}
                                className="px-10 py-3 bg-white border border-gray-200 text-gray-900 rounded-xl font-bold hover:shadow-md transition-all active:scale-95"
                            >
                                Close View
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ComplaintPortal;
