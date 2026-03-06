import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { FaExclamationCircle, FaTimes, FaTrash } from 'react-icons/fa';

const ComplaintManagement = () => {
    const [complaints, setComplaints] = useState([]);
    const [filteredComplaints, setFilteredComplaints] = useState([]);
    const [selectedStatus, setSelectedStatus] = useState('all');
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [selectedComplaint, setSelectedComplaint] = useState(null);
    const [responseData, setResponseData] = useState({
        status: '',
        adminResponse: ''
    });

    useEffect(() => {
        fetchComplaints();
    }, []);

    useEffect(() => {
        if (selectedStatus === 'all') {
            setFilteredComplaints(complaints);
        } else {
            setFilteredComplaints(complaints.filter(c => c.status === selectedStatus));
        }
    }, [selectedStatus, complaints]);

    const fetchComplaints = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/complaints');
            setComplaints(res.data);
            setFilteredComplaints(res.data);
        } catch (error) {
            toast.error('Failed to fetch complaints');
        } finally {
            setLoading(false);
        }
    };

    const openResponseModal = (complaint) => {
        setSelectedComplaint(complaint);
        setResponseData({
            status: complaint.status,
            adminResponse: complaint.adminResponse || ''
        });
        setShowModal(true);
    };

    const closeModal = () => {
        setShowModal(false);
        setSelectedComplaint(null);
        setResponseData({ status: '', adminResponse: '' });
    };

    const handleSubmitResponse = async (e) => {
        e.preventDefault();

        if (!responseData.status) {
            toast.error('Please select a status');
            return;
        }

        try {
            await axios.put(`http://localhost:5001/api/complaints/${selectedComplaint._id}`, responseData);
            toast.success(`Complaint marked as ${responseData.status}. Student notified!`);
            fetchComplaints();
            closeModal();
        } catch (error) {
            toast.error('Failed to update complaint');
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('Are you sure you want to delete this complaint?')) {
            try {
                await axios.delete(`http://localhost:5001/api/complaints/${id}`);
                toast.success('Complaint deleted successfully');
                fetchComplaints();
            } catch (error) {
                toast.error('Failed to delete complaint');
            }
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'Pending': return 'bg-yellow-100 text-yellow-800';
            case 'In Progress': return 'bg-blue-100 text-blue-800';
            case 'Resolved': return 'bg-green-100 text-green-800';
            case 'Rejected': return 'bg-red-100 text-red-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    const getPriorityColor = (priority) => {
        switch (priority) {
            case 3: return 'text-red-600';
            case 2: return 'text-orange-600';
            case 1: return 'text-gray-600';
            default: return 'text-gray-600';
        }
    };

    const statusCounts = {
        all: complaints.length,
        Pending: complaints.filter(c => c.status === 'Pending').length,
        'In Progress': complaints.filter(c => c.status === 'In Progress').length,
        Resolved: complaints.filter(c => c.status === 'Resolved').length,
        Rejected: complaints.filter(c => c.status === 'Rejected').length
    };

    return (
        <div>
            <ToastContainer />
            <h1 className="text-3xl font-bold mb-8 flex items-center gap-2">
                <FaExclamationCircle className="text-primary" />
                Student Complaints
            </h1>

            {/* Status Filter Cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
                {['all', 'Pending', 'In Progress', 'Resolved', 'Rejected'].map((status) => (
                    <div
                        key={status}
                        onClick={() => setSelectedStatus(status)}
                        className={`cursor-pointer p-4 rounded-xl shadow-md transition-all hover:scale-105 ${selectedStatus === status
                            ? 'bg-primary text-white ring-4 ring-offset-2 ring-blue-400'
                            : 'bg-white text-gray-700'
                            }`}
                    >
                        <div className="text-2xl font-bold">{statusCounts[status]}</div>
                        <div className="text-sm font-medium capitalize">{status === 'all' ? 'All Complaints' : status}</div>
                    </div>
                ))}
            </div>

            {/* Complaints Table */}
            <div className="bg-white rounded-xl shadow-md overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Description</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Priority</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredComplaints.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="px-6 py-8 text-center text-gray-500">
                                        No complaints found
                                    </td>
                                </tr>
                            ) : (
                                filteredComplaints.map(complaint => (
                                    <tr key={complaint._id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="text-sm font-medium text-gray-900">{complaint.student?.name}</div>
                                            <div className="text-sm text-gray-500">{complaint.student?.email}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="text-sm font-medium text-gray-900">{complaint.category}</span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm text-gray-900 max-w-xs truncate">{complaint.description}</div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`text-sm font-semibold ${getPriorityColor(complaint.priorityScore)}`}>
                                                {complaint.priorityScore === 3 ? 'High' : complaint.priorityScore === 2 ? 'Medium' : 'Low'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(complaint.status)}`}>
                                                {complaint.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                            {new Date(complaint.createdAt).toLocaleDateString()}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => openResponseModal(complaint)}
                                                    className="bg-primary text-white px-3 py-1 rounded hover:bg-blue-700"
                                                >
                                                    Respond
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(complaint._id)}
                                                    className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600 flex items-center justify-center"
                                                    title="Delete Complaint"
                                                >
                                                    <FaTrash size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Response Modal */}
            {showModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl shadow-2xl p-8 max-w-2xl w-full mx-4">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold">Respond to Complaint</h2>
                            <button onClick={closeModal} className="text-gray-500 hover:text-gray-700">
                                <FaTimes size={24} />
                            </button>
                        </div>

                        <div className="mb-4 p-4 bg-gray-50 rounded-lg">
                            <p className="text-sm text-gray-600 mb-1">Student: <span className="font-semibold">{selectedComplaint?.student?.name}</span></p>
                            <p className="text-sm text-gray-600 mb-1">Category: <span className="font-semibold">{selectedComplaint?.category}</span></p>
                            <p className="text-sm text-gray-600">Description: <span className="font-semibold">{selectedComplaint?.description}</span></p>
                        </div>

                        <form onSubmit={handleSubmitResponse} className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Admin Response</label>
                                <textarea
                                    rows="4"
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary"
                                    placeholder="Write your response to the student..."
                                    value={responseData.adminResponse}
                                    onChange={(e) => setResponseData({ ...responseData, adminResponse: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Update Status *</label>
                                <select
                                    required
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-primary focus:border-primary bg-white"
                                    value={responseData.status}
                                    onChange={(e) => setResponseData({ ...responseData, status: e.target.value })}
                                >
                                    <option value="">Select Status</option>
                                    <option value="Pending">Pending</option>
                                    <option value="In Progress">In Progress</option>
                                    <option value="Resolved">Resolved</option>
                                    <option value="Rejected">Rejected</option>
                                </select>
                            </div>

                            <div className="flex gap-4">
                                <button
                                    type="submit"
                                    className="flex-1 bg-primary text-white py-3 rounded-lg hover:bg-blue-700 font-medium"
                                >
                                    Submit Response
                                </button>
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="flex-1 bg-gray-200 text-gray-700 py-3 rounded-lg hover:bg-gray-300 font-medium"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ComplaintManagement;
