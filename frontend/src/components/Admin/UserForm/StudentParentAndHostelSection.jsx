import React, { useMemo } from 'react';
import { FaUserFriends, FaHotel } from 'react-icons/fa';

const StudentParentAndHostelSection = ({
    formData,
    setFormData,
    mode = 'create',
    hostelTree = []
}) => {
    const handleChange = (field, value) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    // Filter available blocks from selected hostel
    const selectedHostelObj = useMemo(() => {
        return hostelTree.find(h => h.name === formData.hostelName) || null;
    }, [hostelTree, formData.hostelName]);

    const availableBlocks = useMemo(() => {
        return selectedHostelObj?.blocks || [];
    }, [selectedHostelObj]);

    const selectedBlockObj = useMemo(() => {
        return availableBlocks.find(b => b.name === formData.hostelBlock) || null;
    }, [availableBlocks, formData.hostelBlock]);

    const availableFloors = useMemo(() => {
        return selectedBlockObj?.floors || [];
    }, [selectedBlockObj]);

    const selectedFloorObj = useMemo(() => {
        return availableFloors.find(f => String(f.number) === String(formData.hostelFloor)) || null;
    }, [availableFloors, formData.hostelFloor]);

    const availableRooms = useMemo(() => {
        return selectedFloorObj?.rooms || [];
    }, [selectedFloorObj]);

    const selectedRoomObj = useMemo(() => {
        return availableRooms.find(r => String(r.number) === String(formData.roomNumber)) || null;
    }, [availableRooms, formData.roomNumber]);

    const availableBeds = useMemo(() => {
        return selectedRoomObj?.beds || [];
    }, [selectedRoomObj]);

    // Handle Hostel Name Change
    const handleHostelChange = (name) => {
        setFormData(prev => ({
            ...prev,
            hostelName: name,
            hostelBlock: '',
            hostelFloor: '',
            roomNumber: '',
            bedNumber: ''
        }));
    };

    // Handle Block Change
    const handleBlockChange = (block) => {
        setFormData(prev => ({
            ...prev,
            hostelBlock: block,
            hostelFloor: '',
            roomNumber: '',
            bedNumber: ''
        }));
    };

    // Handle Floor Change
    const handleFloorChange = (floor) => {
        setFormData(prev => ({
            ...prev,
            hostelFloor: floor,
            roomNumber: '',
            bedNumber: ''
        }));
    };

    // Handle Room Change
    const handleRoomChange = (room) => {
        setFormData(prev => ({
            ...prev,
            roomNumber: room,
            bedNumber: ''
        }));
    };

    return (
        <div className="space-y-6">
            {/* SECTION 4: Parent & Guardian Details */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
                    <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                        <FaUserFriends size={14} />
                    </div>
                    <div>
                        <h3 className="text-sm font-black text-gray-900">Parent / Guardian Information</h3>
                        <p className="text-xs text-gray-500 font-medium">Family contacts and designated emergency emergency personnel.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Father's Name */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Father's Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required={formData.role === 'student'}
                            value={formData.fatherName || ''}
                            onChange={(e) => handleChange('fatherName', e.target.value)}
                            placeholder="e.g. Robert Doe"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Mother's Name */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Mother's Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required={formData.role === 'student'}
                            value={formData.motherName || ''}
                            onChange={(e) => handleChange('motherName', e.target.value)}
                            placeholder="e.g. Mary Doe"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Parent Phone */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Parent Phone Number <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="tel"
                            required={formData.role === 'student'}
                            value={formData.parentPhoneNumber || ''}
                            onChange={(e) => handleChange('parentPhoneNumber', e.target.value)}
                            placeholder="e.g. +91 9876501234"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Parent Alternate Phone */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Parent Alternate Phone
                        </label>
                        <input
                            type="tel"
                            value={formData.parentAlternatePhone || ''}
                            onChange={(e) => handleChange('parentAlternatePhone', e.target.value)}
                            placeholder="e.g. +91 9876505678"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Parent Email */}
                    <div className="lg:col-span-2">
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Parent Email Address
                        </label>
                        <input
                            type="email"
                            value={formData.parentEmail || ''}
                            onChange={(e) => handleChange('parentEmail', e.target.value)}
                            placeholder="e.g. parent@example.com"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Emergency Contact Name */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Emergency Contact Name
                        </label>
                        <input
                            type="text"
                            value={formData.emergencyContactName || ''}
                            onChange={(e) => handleChange('emergencyContactName', e.target.value)}
                            placeholder="e.g. Guardian Name"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>

                    {/* Emergency Contact Phone */}
                    <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                            Emergency Contact Phone
                        </label>
                        <input
                            type="tel"
                            value={formData.emergencyContact || ''}
                            onChange={(e) => handleChange('emergencyContact', e.target.value)}
                            placeholder="e.g. +91 9998887776"
                            className="w-full px-3.5 py-2.5 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                        />
                    </div>
                </div>
            </div>

            {/* SECTION 5: Hostel Information */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-gray-200/80 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-teal-50 text-teal-600 rounded-xl">
                            <FaHotel size={14} />
                        </div>
                        <div>
                            <h3 className="text-sm font-black text-gray-900">Hostel & Accommodation</h3>
                            <p className="text-xs text-gray-500 font-medium">Campus residency and room assignment.</p>
                        </div>
                    </div>

                    {/* Accommodation Needed Toggle */}
                    <div className="flex items-center gap-3 bg-gray-50 px-3.5 py-2 rounded-xl border border-gray-200/80">
                        <label className="text-xs font-bold text-gray-700 cursor-pointer">
                            Hostel Accommodation Needed?
                        </label>
                        <button
                            type="button"
                            onClick={() => {
                                const nextState = !formData.isHostelite;
                                setFormData(prev => ({
                                    ...prev,
                                    isHostelite: nextState,
                                    hostelName: nextState ? prev.hostelName : '',
                                    hostelBlock: nextState ? prev.hostelBlock : '',
                                    hostelFloor: nextState ? prev.hostelFloor : '',
                                    roomNumber: nextState ? prev.roomNumber : '',
                                    bedNumber: nextState ? prev.bedNumber : '',
                                    hostelStatus: nextState ? (prev.hostelStatus || 'Allocated') : ''
                                }));
                            }}
                            className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                formData.isHostelite ? 'bg-blue-600' : 'bg-gray-300'
                            }`}
                        >
                            <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                                    formData.isHostelite ? 'translate-x-5' : 'translate-x-0'
                                }`}
                            />
                        </button>
                        <span className={`text-xs font-black ${formData.isHostelite ? 'text-blue-600' : 'text-gray-500'}`}>
                            {formData.isHostelite ? 'Yes' : 'No'}
                        </span>
                    </div>
                </div>

                {!formData.isHostelite ? (
                    <div className="p-4 bg-gray-50/70 rounded-xl border border-dashed border-gray-200 text-center">
                        <p className="text-xs font-bold text-gray-600">Student is designated as a Day Scholar.</p>
                        <p className="text-[11px] text-gray-400 font-medium mt-0.5">Hostel room allocation and residential campus services are not required.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                        {/* Hostel Name */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Hostel <span className="text-red-500">*</span>
                            </label>
                            <select
                                required={formData.isHostelite}
                                value={formData.hostelName || ''}
                                onChange={(e) => handleHostelChange(e.target.value)}
                                className="w-full px-3 py-2 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                            >
                                <option value="">Select Hostel</option>
                                {hostelTree.length > 0 ? (
                                    hostelTree.map(h => <option key={h._id || h.name} value={h.name}>{h.name}</option>)
                                ) : (
                                    <>
                                        <option value="Hostel A">Hostel A (Boys)</option>
                                        <option value="Hostel B">Hostel B (Girls)</option>
                                        <option value="Hostel C">Hostel C (PG / Research)</option>
                                    </>
                                )}
                            </select>
                        </div>

                        {/* Block */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Block <span className="text-red-500">*</span>
                            </label>
                            <select
                                required={formData.isHostelite}
                                value={formData.hostelBlock || ''}
                                onChange={(e) => handleBlockChange(e.target.value)}
                                className="w-full px-3 py-2 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                            >
                                <option value="">Select Block</option>
                                {availableBlocks.length > 0 ? (
                                    availableBlocks.map(b => <option key={b.name} value={b.name}>{b.name}</option>)
                                ) : (
                                    <>
                                        <option value="Block A">Block A</option>
                                        <option value="Block B">Block B</option>
                                        <option value="Block C">Block C</option>
                                    </>
                                )}
                            </select>
                        </div>

                        {/* Floor */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Floor <span className="text-red-500">*</span>
                            </label>
                            <select
                                required={formData.isHostelite}
                                value={formData.hostelFloor || ''}
                                onChange={(e) => handleFloorChange(e.target.value)}
                                className="w-full px-3 py-2 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                            >
                                <option value="">Select Floor</option>
                                {availableFloors.length > 0 ? (
                                    availableFloors.map(f => <option key={f.number} value={f.number}>Floor {f.number}</option>)
                                ) : (
                                    <>
                                        <option value="1">1st Floor</option>
                                        <option value="2">2nd Floor</option>
                                        <option value="3">3rd Floor</option>
                                        <option value="4">4th Floor</option>
                                    </>
                                )}
                            </select>
                        </div>

                        {/* Room Number */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Room <span className="text-red-500">*</span>
                            </label>
                            <select
                                required={formData.isHostelite}
                                value={formData.roomNumber || ''}
                                onChange={(e) => handleRoomChange(e.target.value)}
                                className="w-full px-3 py-2 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                            >
                                <option value="">Select Room</option>
                                {availableRooms.length > 0 ? (
                                    availableRooms.map(r => <option key={r.number} value={r.number}>Room {r.number}</option>)
                                ) : (
                                    <>
                                        <option value="101">Room 101</option>
                                        <option value="102">Room 102</option>
                                        <option value="201">Room 201</option>
                                        <option value="202">Room 202</option>
                                    </>
                                )}
                            </select>
                        </div>

                        {/* Bed Number (Real available beds) */}
                        <div>
                            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                                Bed <span className="text-red-500">*</span>
                            </label>
                            <select
                                required={formData.isHostelite}
                                value={formData.bedNumber || ''}
                                onChange={(e) => handleChange('bedNumber', e.target.value)}
                                className="w-full px-3 py-2 bg-gray-50/50 hover:bg-white focus:bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition outline-none"
                            >
                                <option value="">Select Bed</option>
                                {availableBeds.length > 0 ? (
                                    availableBeds.map(b => (
                                        <option
                                            key={b.number}
                                            value={b.number}
                                            disabled={b.isOccupied && b.number !== formData.bedNumber}
                                        >
                                            Bed {b.number} {b.isOccupied && b.number !== formData.bedNumber ? '(Occupied)' : '(Available)'}
                                        </option>
                                    ))
                                ) : (
                                    <>
                                        <option value="Bed A">Bed A</option>
                                        <option value="Bed B">Bed B</option>
                                        <option value="Bed C">Bed C</option>
                                    </>
                                )}
                            </select>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default StudentParentAndHostelSection;
