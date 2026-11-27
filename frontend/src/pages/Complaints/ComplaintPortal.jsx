import { useState, useEffect } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import { 
    FaExclamationCircle, FaPaperPlane, FaHistory, FaSearch, 
    FaFilter, FaEye, FaEdit, FaDownload, FaFileUpload,
    FaClock, FaInfoCircle, FaCheckCircle, FaChevronRight, FaTimes,
    FaRobot, FaShieldAlt, FaBuilding, FaUserTie
} from 'react-icons/fa';
import useAuth from '../../hooks/useAuth';

const API = `${API_BASE_URL}/api/complaints`;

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
                `${API_BASE_URL}/api/ai/classify-complaint`,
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

            toast.success(`AI Recommended: ${aiData.suggestedCategory} (${aiData.suggestedPriority} Priority)`);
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
                toast.error('File size exceeds maximum 5MB limit');
                return;
            }
            setFile(selectedFile);
        }
    };

    const handleRemoveFile = () => {
        setFile(null);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validation: Verify category belongs to recipient
        const allowedCategories = CATEGORY_MAP[formData.recipient] || [];
        if (!formData.recipient) {
            toast.error('Please specify the recipient department');
            return;
        }
        if (!formData.category) {
            toast.error('Please specify a grievance category');
            return;
        }
        if (allowedCategories.length > 0 && !allowedCategories.includes(formData.category)) {
            toast.error(`Invalid category for ${formData.recipient}. Please choose a valid category.`);
            return;
        }

        setSubmitting(true);
        try {
            const data = new FormData();
            data.append('subject', formData.subject);
            data.append('description', formData.description);
            data.append('category', formData.category);
            data.append('recipient', formData.recipient);
            data.append('priority', formData.priority);
            if (file) data.append('attachment', file);

            if (isEditing && selectedComplaint) {
                await axios.put(`${API}/${selectedComplaint._id}`, data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                toast.success('Grievance updated successfully');
            } else {
                await axios.post(API, data, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                toast.success('Grievance submitted successfully');
            }

            // Reset form
            setFormData({
                category: '',
                subject: '',
                description: '',
                recipient: '',
                priority: 'Low'
            });
            setFile(null);
            setAiClassification(null);
            setIsEditing(false);
            setActiveTab('history');
            fetchComplaints();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit grievance');
        } finally {
            setSubmitting(false);
        }
    };

    const canEdit = (createdAt) => {
        const diffInHours = (new Date() - new Date(createdAt)) / (1000 * 60 * 60);
        return diffInHours <= 24;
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
            case 'Pending': return 'bg-amber-50 text-amber-700 border-amber-200';
            case 'In Review': return 'bg-blue-50 text-blue-700 border-blue-200';
            case 'In Progress': return 'bg-purple-50 text-purple-700 border-purple-200';
            case 'Resolved': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
            case 'Rejected': return 'bg-rose-50 text-rose-700 border-rose-200';
            default: return 'bg-gray-50 text-gray-700 border-gray-200';
        }
    };

    const getPriorityBadge = (priority) => {
        switch (priority) {
            case 'High': return 'text-rose-600 bg-rose-50 border-rose-200';
            case 'Medium': return 'text-amber-600 bg-amber-50 border-amber-200';
            default: return 'text-blue-600 bg-blue-50 border-blue-200';
        }
    };

    return (
        <div className="max-w-5xl mx-auto py-6 px-4 space-y-6 animate-in fade-in duration-300">
            {/* Page Header */}
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">Grievance & Redressal</h1>
                    <p className="text-gray-500 font-medium text-xs sm:text-sm">
                        Submit and track student concerns with automated AI departmental routing
                    </p>
                </div>
                <div className="flex bg-gray-100/90 p-1 rounded-2xl w-fit">
                    <button 
                        onClick={() => { setActiveTab('submit'); setIsEditing(false); }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                            activeTab === 'submit' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <FaPaperPlane size={12} />
                        <span>Submit New</span>
                    </button>
                    <button 
                        onClick={() => setActiveTab('history')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                            activeTab === 'history' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <FaHistory size={12} />
                        <span>My History ({complaints.length})</span>
                    </button>
                </div>
            </header>

            {activeTab === 'submit' ? (
                <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
                    <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
                                <FaExclamationCircle size={16} />
                            </div>
                            <div>
                                <h2 className="text-sm font-black text-gray-900">
                                    {isEditing ? 'Edit Existing Grievance' : 'Guided Grievance Submission'}
                                </h2>
                                <p className="text-[11px] text-gray-400 font-medium">Step-by-step resolution workflow</p>
                            </div>
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200 flex items-center gap-1.5">
                            <FaRobot size={11} /> AI Assisted
                        </span>
                    </div>
                    
                    <form onSubmit={handleSubmit} className="p-6 space-y-6">
                        {/* Stage 1: Describe Your Issue (Req 14) */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 pb-1 border-b border-gray-100">
                                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-black flex items-center justify-center">1</span>
                                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">Describe Your Issue</h3>
                            </div>

                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-600">Subject / Concise Title</label>
                                <input 
                                    type="text"
                                    required
                                    placeholder="e.g. Water leakage near electrical switchboard in Room 616"
                                    value={formData.subject}
                                    onChange={(e) => setFormData({...formData, subject: e.target.value})}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-xs sm:text-sm outline-none transition"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <label className="text-xs font-bold text-gray-600">Detailed Description</label>
                                    <button
                                        type="button"
                                        onClick={handleAiClassify}
                                        disabled={aiClassifying || !formData.description || formData.description.length < 10}
                                        className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <FaRobot size={11} className={aiClassifying ? 'animate-spin text-blue-600' : ''} />
                                        <span>{aiClassifying ? 'Analyzing...' : 'Analyze with UniHub AI'}</span>
                                    </button>
                                </div>
                                <textarea 
                                    required
                                    placeholder="Provide detailed description: location, nature of grievance, risks, or relevant dates..."
                                    value={formData.description}
                                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                                    onBlur={() => {
                                        if (formData.description?.length >= 20 && !aiClassification) {
                                            handleAiClassify();
                                        }
                                    }}
                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-xs sm:text-sm h-28 resize-none outline-none transition"
                                />
                            </div>
                        </div>

                        {/* Stage 2: Supporting Details & AI Recommendations (Req 15, 16) */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2 pb-1 border-b border-gray-100">
                                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-black flex items-center justify-center">2</span>
                                <h3 className="text-xs font-black uppercase tracking-wider text-gray-700">Supporting Details & Department</h3>
                            </div>

                            {/* Non-dominating AI Summary Card (Req 15) */}
                            {aiClassification && (
                                <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-white border border-blue-200/80 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs font-black text-blue-900 uppercase tracking-wide flex items-center gap-1.5">
                                                <FaRobot className="text-blue-600" /> AI Suggested Classification
                                            </span>
                                            {aiClassification.isSafetyCritical && (
                                                <span className="px-2 py-0.5 bg-rose-500 text-white text-[9px] font-black rounded-full uppercase tracking-wider animate-pulse">
                                                    Safety Critical
                                                </span>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setAllowOverride(!allowOverride)}
                                            className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer"
                                        >
                                            {allowOverride ? 'Lock Suggestions' : 'Adjust / Override'}
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2.5 text-xs">
                                        <div className="p-2.5 bg-white rounded-xl border border-gray-100 shadow-2xs">
                                            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Recommended Recipient</span>
                                            <span className="font-black text-gray-800 text-xs">{formData.recipient || 'Admin'}</span>
                                        </div>
                                        <div className="p-2.5 bg-white rounded-xl border border-gray-100 shadow-2xs">
                                            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Category</span>
                                            <span className="font-black text-gray-800 text-xs truncate block">{formData.category || 'General'}</span>
                                        </div>
                                        <div className="p-2.5 bg-white rounded-xl border border-gray-100 shadow-2xs">
                                            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Priority Level</span>
                                            <span className={`font-black text-xs ${
                                                formData.priority === 'High' ? 'text-rose-600' :
                                                formData.priority === 'Medium' ? 'text-amber-600' : 'text-blue-600'
                                            }`}>
                                                {formData.priority}
                                            </span>
                                        </div>
                                    </div>

                                    {aiClassification.aiReason && (
                                        <p className="text-[11px] text-gray-600 font-medium leading-relaxed bg-white/70 p-2.5 rounded-xl border border-gray-100">
                                            <strong>Reason:</strong> {aiClassification.aiReason}
                                        </p>
                                    )}
                                </div>
                            )}

                            {/* Recipient & Category Selector (Editable if override or before AI) */}
                            {(!aiClassification || allowOverride) && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-600 flex items-center justify-between">
                                            <span>Recommended Recipient</span>
                                            {allowOverride && <span className="text-amber-600 text-[10px] font-bold">(Manual Override)</span>}
                                        </label>
                                        <select 
                                            required
                                            value={formData.recipient}
                                            onChange={(e) => setFormData({...formData, recipient: e.target.value})}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-xs sm:text-sm outline-none transition"
                                        >
                                            <option value="">Select Recipient Department</option>
                                            <option value="Admin">University Administration</option>
                                            <option value="HOD">Department HOD</option>
                                            <option value="Hostel Warden">Hostel Warden</option>
                                        </select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-600 flex items-center justify-between">
                                            <span>Issue Category</span>
                                            {allowOverride && <span className="text-amber-600 text-[10px] font-bold">(Manual Override)</span>}
                                        </label>
                                        <select 
                                            required
                                            disabled={!formData.recipient}
                                            value={formData.category}
                                            onChange={(e) => setFormData({...formData, category: e.target.value})}
                                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 font-medium text-xs sm:text-sm outline-none transition disabled:opacity-50"
                                        >
                                            <option value="">Select Category</option>
                                            {formData.recipient && CATEGORY_MAP[formData.recipient]?.map(cat => (
                                                <option key={cat} value={cat}>{cat}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* Compact File Attachment Dropzone (Req 17) */}
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-gray-600">Supporting Proof (Optional)</label>
                                {!file ? (
                                    <div className="relative group border-2 border-dashed border-gray-200 hover:border-blue-400 bg-gray-50/50 rounded-2xl p-4 transition-all text-center">
                                        <input 
                                            type="file" 
                                            onChange={handleFileUpload}
                                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                            accept="image/png,image/jpeg,application/pdf"
                                        />
                                        <div className="flex flex-col items-center gap-1 text-gray-500">
                                            <FaFileUpload className="text-gray-400 group-hover:text-blue-600 transition" size={20} />
                                            <span className="text-xs font-bold text-gray-700">
                                                Click or drag file to attach proof
                                            </span>
                                            <span className="text-[10px] text-gray-400">PDF, JPG, PNG up to 5MB maximum</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center justify-between p-3 bg-blue-50/60 border border-blue-200 rounded-xl text-xs">
                                        <div className="flex items-center gap-2 truncate">
                                            <FaFileUpload className="text-blue-600 shrink-0" />
                                            <span className="font-bold text-gray-900 truncate">{file.name}</span>
                                            <span className="text-[10px] text-gray-400">({(file.size / 1024).toFixed(0)} KB)</span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={handleRemoveFile}
                                            className="p-1 text-gray-400 hover:text-rose-600 transition"
                                            title="Remove file"
                                        >
                                            <FaTimes size={12} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Stage 3: Review & Submit (Req 18) */}
                        <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                                <FaShieldAlt className="text-blue-600 shrink-0" />
                                <span>Your complaint will be securely routed to the appropriate university department.</span>
                            </div>
                            <button 
                                type="submit" 
                                disabled={submitting}
                                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                            >
                                <span>{submitting ? 'Submitting...' : isEditing ? 'Update Grievance' : 'Submit Grievance'}</span>
                                <FaChevronRight size={10} />
                            </button>
                        </div>
                    </form>
                </div>
            ) : (
                /* My History Table View (Req 19) */
                <div className="bg-white rounded-3xl border border-gray-100 shadow-xs overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-2.5">
                            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                                <FaHistory size={16} />
                            </div>
                            <div>
                                <h2 className="text-sm font-black text-gray-900">Your Grievance History</h2>
                                <p className="text-[11px] text-gray-400 font-medium">Track resolution and department responses</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <div className="relative">
                                <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
                                <input 
                                    type="text"
                                    placeholder="Search by title..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none w-48"
                                />
                            </div>
                            <select 
                                value={filters.status}
                                onChange={(e) => setFilters({...filters, status: e.target.value})}
                                className="px-2.5 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-700 outline-none"
                            >
                                <option value="All">All Statuses</option>
                                <option value="Pending">Pending</option>
                                <option value="In Review">In Review</option>
                                <option value="In Progress">In Progress</option>
                                <option value="Resolved">Resolved</option>
                                <option value="Rejected">Rejected</option>
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50/70 border-b border-gray-100 text-[10px] font-black text-gray-400 uppercase tracking-wider">
                                    <th className="px-4 py-3">Grievance & Category</th>
                                    <th className="px-3 py-3">Recipient</th>
                                    <th className="px-3 py-3 text-center">Priority</th>
                                    <th className="px-3 py-3">Status</th>
                                    <th className="px-3 py-3">Date</th>
                                    <th className="px-4 py-3 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 text-xs font-medium">
                                {filteredComplaints.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-4 py-12 text-center text-gray-400 text-xs font-bold">
                                            No grievance records match your filter
                                        </td>
                                    </tr>
                                ) : (
                                    filteredComplaints.map((c) => (
                                        <tr key={c._id} className="hover:bg-gray-50/50 transition-colors">
                                            <td className="px-4 py-3 max-w-[240px]">
                                                <p className="font-bold text-gray-900 truncate" title={c.subject}>{c.subject}</p>
                                                <p className="text-[10px] text-gray-400">{c.category}</p>
                                            </td>
                                            <td className="px-3 py-3 font-semibold text-gray-700 whitespace-nowrap">{c.recipient}</td>
                                            <td className="px-3 py-3 text-center whitespace-nowrap">
                                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${getPriorityBadge(c.priority)}`}>
                                                    {c.priority}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap">
                                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${getStatusColor(c.status)}`}>
                                                    {c.status}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 text-gray-400 text-[11px] whitespace-nowrap">
                                                {new Date(c.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}
                                            </td>
                                            <td className="px-4 py-3 text-right whitespace-nowrap">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button 
                                                        type="button"
                                                        onClick={() => { setSelectedComplaint(c); setShowDetailModal(true); }}
                                                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                                        title="View Details"
                                                    >
                                                        <FaEye size={13} />
                                                    </button>
                                                    {!['Resolved', 'Rejected'].includes(c.status) && canEdit(c.createdAt) && (
                                                        <button 
                                                            type="button"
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
                                                            className="p-1.5 text-gray-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                                                            title="Edit (within 24h)"
                                                        >
                                                            <FaEdit size={13} />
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
                <div 
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200"
                    onClick={() => setShowDetailModal(false)}
                >
                    <div 
                        className="bg-white w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-gray-100 space-y-4 animate-in zoom-in-95 duration-150"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                            <div className="flex items-center gap-2">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${getStatusColor(selectedComplaint.status)}`}>
                                    {selectedComplaint.status}
                                </span>
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${getPriorityBadge(selectedComplaint.priority)}`}>
                                    {selectedComplaint.priority} Priority
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition"
                            >
                                <FaTimes size={13} />
                            </button>
                        </div>

                        <div>
                            <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 mb-0.5">
                                {selectedComplaint.recipient} • {selectedComplaint.category}
                            </p>
                            <h3 className="text-lg font-black text-gray-900 leading-snug">
                                {selectedComplaint.subject}
                            </h3>
                        </div>

                        <div className="bg-gray-50/70 p-4 rounded-2xl border border-gray-100 text-xs text-gray-700 leading-relaxed max-h-40 overflow-y-auto">
                            {selectedComplaint.description}
                        </div>

                        {selectedComplaint.attachmentUrl && (
                            <a 
                                href={`${API_BASE_URL}${selectedComplaint.attachmentUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between p-3 bg-blue-50/50 border border-blue-200 rounded-xl text-xs hover:bg-blue-50 transition"
                            >
                                <div className="flex items-center gap-2 truncate">
                                    <FaDownload className="text-blue-600 shrink-0" size={12} />
                                    <span className="font-bold text-gray-800 truncate">{selectedComplaint.attachmentName || 'Supporting Proof'}</span>
                                </div>
                                <span className="text-[10px] font-bold text-blue-600 uppercase">View File</span>
                            </a>
                        )}

                        {selectedComplaint.adminResponse && (
                            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
                                <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider flex items-center gap-1">
                                    <FaCheckCircle size={10} /> Official Department Resolution
                                </span>
                                <p className="text-xs font-medium text-emerald-900 leading-relaxed">
                                    {selectedComplaint.adminResponse}
                                </p>
                            </div>
                        )}

                        <div className="pt-2 flex justify-end">
                            <button 
                                type="button"
                                onClick={() => setShowDetailModal(false)}
                                className="px-5 py-2 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-gray-800 transition"
                            >
                                Close Detail
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ComplaintPortal;
