import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';

const ComplaintPortal = () => {
    const [complaints, setComplaints] = useState([]);
    const [newComplaint, setNewComplaint] = useState({ category: '', description: '', priorityScore: 1 });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchComplaints();
    }, []);

    const fetchComplaints = async () => {
        try {
            const res = await axios.get('http://localhost:5001/api/complaints/my');
            setComplaints(res.data);
        } catch (error) {
            toast.error('Failed to load complaints');
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            await axios.post('http://localhost:5001/api/complaints', newComplaint);
            toast.success('Complaint submitted');
            setNewComplaint({ category: '', description: '', priorityScore: 1 });
            fetchComplaints();
        } catch (error) {
            toast.error('Failed to submit complaint');
        }
    };

    return (
        <div className="space-y-8">
            <h1 className="text-3xl font-bold">Complaint Portal</h1>

            {/* New Complaint Form */}
            <div className="bg-white p-6 rounded-xl shadow-md">
                <h2 className="text-xl font-semibold mb-4">Submit a Complaint</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <select
                            value={newComplaint.category}
                            onChange={(e) => setNewComplaint({ ...newComplaint, category: e.target.value })}
                            required
                            className="px-4 py-2 border rounded-lg"
                        >
                            <option value="">Select Category</option>
                            <option value="Academic">Academic</option>
                            <option value="Hostel">Hostel</option>
                            <option value="Mess">Mess</option>
                            <option value="Infrastructure">Infrastructure</option>
                            <option value="Harassment">Harassment</option>
                            <option value="Other">Other</option>
                        </select>

                        <select
                            value={newComplaint.priorityScore}
                            onChange={(e) => setNewComplaint({ ...newComplaint, priorityScore: Number(e.target.value) })}
                            className="px-4 py-2 border rounded-lg"
                        >
                            <option value="1">Low Priority</option>
                            <option value="2">Medium Priority</option>
                            <option value="3">High Priority</option>
                        </select>
                    </div>

                    <textarea
                        placeholder="Describe your issue..."
                        required
                        value={newComplaint.description}
                        onChange={(e) => setNewComplaint({ ...newComplaint, description: e.target.value })}
                        className="w-full px-4 py-2 border rounded-lg h-32"
                    />

                    <button type="submit" className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700">
                        Submit Ticket
                    </button>
                </form>
            </div>

            {/* My Complaints */}
            <div className="bg-white p-6 rounded-xl shadow-md">
                <h2 className="text-xl font-semibold mb-4">My Complaints</h2>
                {loading ? <p>Loading...</p> : (
                    <div className="space-y-4">
                        {complaints.length === 0 ? <p className="text-gray-500">No complaints found.</p> : (
                            complaints.map(ticket => (
                                <div key={ticket._id} className="border-b last:border-0 pb-4">
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <span className={`inline-block px-2 py-1 text-xs rounded-full mb-2 ${ticket.status === 'Resolved' ? 'bg-green-100 text-green-800' :
                                                ticket.status === 'Rejected' ? 'bg-red-100 text-red-800' :
                                                    'bg-yellow-100 text-yellow-800'
                                                }`}>
                                                {ticket.status}
                                            </span>
                                            <h3 className="font-medium text-lg">{ticket.category}</h3>
                                            <p className="text-gray-600">{ticket.description}</p>
                                        </div>
                                        <span className="text-xs text-gray-400">
                                            {new Date(ticket.createdAt).toLocaleDateString()}
                                        </span>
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

export default ComplaintPortal;
