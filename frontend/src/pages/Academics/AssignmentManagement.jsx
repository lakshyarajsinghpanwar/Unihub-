import React, { useState, useEffect, useCallback } from 'react';
import API_BASE_URL from '../../config/api.js';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
    FaTasks, FaPlus, FaUpload, FaClipboardList, FaChalkboardTeacher,
    FaFlask, FaTimes, FaSearch, FaTrash, FaEye,
    FaCheckCircle, FaSpinner, FaExclamationCircle, FaSync,
    FaBookOpen, FaFile
} from 'react-icons/fa';

const API = `${API_BASE_URL}/api/assignments`;

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const StatusBadge = ({ status }) => {
    const map = {
        Submitted: 'bg-blue-50 text-blue-700 border-blue-200',
        Evaluated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        Pending: 'bg-rose-50 text-rose-700 border-rose-200',
        Checked: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        Unchecked: 'bg-amber-50 text-amber-700 border-amber-200',
    };
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${map[status] || 'bg-slate-50 text-slate-500 border-slate-200'}`}>
            {status === 'Checked' && <FaCheckCircle size={9} />}
            {status}
        </span>
    );
};

const TableSkeleton = ({ cols = 5, rows = 3 }) => (
    <div className="p-3 space-y-2">
        {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="animate-pulse flex gap-3">
                {Array.from({ length: cols }).map((_, j) => (
                    <div key={j} className={`h-7 bg-slate-100 rounded flex-1 ${j === 0 ? 'max-w-[60px]' : ''}`} />
                ))}
            </div>
        ))}
    </div>
);

const EmptyTableRow = ({ cols, icon: Icon, title, subtitle }) => (
    <tr>
        <td colSpan={cols} className="py-10 text-center">
            <div className="flex flex-col items-center gap-2">
                {Icon && <Icon className="text-slate-300" size={22} />}
                <p className="text-sm font-semibold text-slate-500">{title}</p>
                {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
            </div>
        </td>
    </tr>
);

// ─── Sub-components ──────────────────────────────────────────────────────────

/** Compact module header */
const AssignmentHeader = ({ uniqueSubjects, mySubjects }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center flex-shrink-0">
                <FaTasks size={14} />
            </div>
            <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Assignment Management</h1>
                <p className="text-xs text-slate-500 font-medium">
                    {mySubjects.length === 0
                        ? 'No subjects assigned via timetable yet'
                        : `Managing ${uniqueSubjects.length} subject${uniqueSubjects.length !== 1 ? 's' : ''} across ${mySubjects.length} division${mySubjects.length !== 1 ? 's' : ''}`}
                </p>
            </div>
        </div>
    </div>
);

/** Compact segmented tab bar */
const AssignmentTabs = ({ tabs, activeTab, onSelect }) => (
    <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 w-full overflow-x-auto mb-4 gap-0.5">
        {tabs.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
                <button
                    key={tab.id}
                    onClick={() => onSelect(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all flex-1 justify-center ${
                        active
                            ? 'bg-white text-blue-700 shadow-sm border border-slate-200'
                            : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                    }`}
                >
                    <Icon size={11} />
                    {tab.label}
                </button>
            );
        })}
    </div>
);

/** Compact select/filter toolbar row */
const FilterToolbar = ({ children }) => (
    <div className="flex flex-wrap gap-2 items-end p-3 bg-slate-50/60 border border-slate-200 rounded-lg mb-3">
        {children}
    </div>
);

const FilterSelect = ({ label, value, onChange, disabled, children, width = 'w-44' }) => (
    <div className="flex flex-col gap-1">
        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</label>
        <select
            value={value}
            onChange={onChange}
            disabled={disabled}
            className={`${width} h-8 px-2.5 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed`}
        >
            {children}
        </select>
    </div>
);

const SearchInput = ({ value, onChange, placeholder }) => (
    <div className="flex flex-col gap-1">
        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Search</label>
        <div className="relative">
            <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={10} />
            <input
                type="text"
                value={value}
                onChange={e => onChange(e.target.value)}
                placeholder={placeholder}
                className="h-8 pl-7 pr-3 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors w-40"
            />
        </div>
    </div>
);

/** Table chrome wrapper */
const DataTable = ({ children }) => (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
                {children}
            </table>
        </div>
    </div>
);

const Th = ({ children, width }) => (
    <th className={`py-2 px-3 text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-50 border-b border-slate-200 ${width || ''}`}>
        {children}
    </th>
);

const Td = ({ children, className = '' }) => (
    <td className={`py-2 px-3 text-xs border-b border-slate-100 ${className}`}>
        {children}
    </td>
);

// ────────────────────────────────────────────────────────────────────────────
// TAB 1 — UPLOAD ASSIGNMENT
// ────────────────────────────────────────────────────────────────────────────
const UploadAssignmentTab = ({
    assignments, loadingAssignments, filteredAssignments,
    searchAssignment, setSearchAssignment,
    mySubjects, setShowCreateModal,
    handleDeleteAssignment, fetchAssignments
}) => (
    <div>
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700">Assignments</span>
                <span className="px-2 py-0.5 bg-slate-200 text-slate-700 text-[11px] font-bold rounded-full">
                    {assignments.length}
                </span>
            </div>
            <div className="flex items-center gap-2">
                <div className="relative">
                    <FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={10} />
                    <input
                        type="text"
                        placeholder="Search assignments..."
                        value={searchAssignment}
                        onChange={e => setSearchAssignment(e.target.value)}
                        className="h-8 pl-7 pr-3 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors w-48"
                    />
                </div>
                <button
                    type="button"
                    onClick={fetchAssignments}
                    disabled={loadingAssignments}
                    className="h-8 w-8 flex items-center justify-center rounded-md border border-slate-300 bg-white text-slate-500 hover:text-blue-600 hover:border-blue-400 transition-colors disabled:opacity-50"
                    title="Refresh"
                >
                    <FaSync size={11} className={loadingAssignments ? 'animate-spin' : ''} />
                </button>
                <button
                    type="button"
                    onClick={() => setShowCreateModal(true)}
                    disabled={mySubjects.length === 0}
                    className="flex items-center gap-1.5 h-8 px-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-md transition-colors"
                >
                    <FaPlus size={10} /> Create Assignment
                </button>
            </div>
        </div>

        {mySubjects.length === 0 && (
            <div className="flex items-start gap-2 p-3 mb-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                <FaExclamationCircle className="text-amber-600 flex-shrink-0 mt-0.5" size={12} />
                No subjects found from published timetable. Ask your HOD to publish the timetable with your assignments first.
            </div>
        )}

        {loadingAssignments ? (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <TableSkeleton cols={7} rows={4} />
            </div>
        ) : (
            <DataTable>
                <thead>
                    <tr>
                        <Th>Assignment</Th>
                        <Th>Subject</Th>
                        <Th width="w-20">Division</Th>
                        <Th width="w-20">Max Marks</Th>
                        <Th width="w-28">Due Date</Th>
                        <Th width="w-12">File</Th>
                        <Th width="w-20">Actions</Th>
                    </tr>
                </thead>
                <tbody>
                    {filteredAssignments.length === 0 ? (
                        <EmptyTableRow
                            cols={7}
                            icon={FaBookOpen}
                            title={searchAssignment ? 'No assignments match your search' : 'No assignments yet'}
                            subtitle={searchAssignment ? 'Try a different search term.' : "Click 'Create Assignment' to upload your first one."}
                        />
                    ) : filteredAssignments.map((a, idx) => (
                        <tr key={a._id} className={`hover:bg-slate-50/70 transition-colors ${idx % 2 === 0 ? '' : 'bg-slate-50/30'}`}>
                            <Td>
                                <div className="font-semibold text-slate-900 text-xs">{a.title}</div>
                                {a.description && (
                                    <div className="text-[11px] text-slate-400 truncate max-w-[180px]" title={a.description}>
                                        {a.description}
                                    </div>
                                )}
                            </Td>
                            <Td>
                                <span className="text-xs text-slate-700 font-medium">{a.subject || '—'}</span>
                            </Td>
                            <Td>
                                <span className="inline-flex px-1.5 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                    {a.division || '—'}
                                </span>
                            </Td>
                            <Td className="text-slate-700 font-medium">{a.maxMarks}</Td>
                            <Td className="text-slate-600 whitespace-nowrap">{fmtDate(a.deadline)}</Td>
                            <Td>
                                {a.fileUrl ? (
                                    <FaFile className="text-blue-500" size={13} title="File attached" />
                                ) : (
                                    <span className="text-slate-300 text-[11px]">—</span>
                                )}
                            </Td>
                            <Td>
                                <div className="flex items-center gap-1">
                                    {a.fileUrl && (
                                        <a
                                            href={`${API_BASE_URL}${a.fileUrl}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="h-7 w-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300 transition-colors"
                                            title="View File"
                                            aria-label="View File"
                                        >
                                            <FaEye size={11} />
                                        </a>
                                    )}
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteAssignment(a._id)}
                                        className="h-7 w-7 flex items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-300 transition-colors"
                                        title="Delete Assignment"
                                        aria-label="Delete Assignment"
                                    >
                                        <FaTrash size={10} />
                                    </button>
                                </div>
                            </Td>
                        </tr>
                    ))}
                </tbody>
            </DataTable>
        )}
    </div>
);

// ────────────────────────────────────────────────────────────────────────────
// TAB 2 — SUBMISSION TRACKING
// ────────────────────────────────────────────────────────────────────────────
const SubmissionTrackingTab = ({
    uniqueNonLabSubjects, mySubjects, divisionsForSubject,
    trackingSubjectFilter, setTrackingSubjectFilter,
    trackingDivisionFilter, setTrackingDivisionFilter,
    filteredAssignmentsForTracking,
    selectedAssignmentId, setSelectedAssignmentId,
    selectedAssignmentInfo, submissionRoster, filteredRoster,
    loadingRoster, submissionSearch, setSubmissionSearch,
    updateRosterItem, handleSaveEvaluation
}) => (
    <div>
        {/* Filter toolbar */}
        <FilterToolbar>
            <FilterSelect
                label="Subject"
                value={trackingSubjectFilter}
                onChange={e => { setTrackingSubjectFilter(e.target.value); setTrackingDivisionFilter(''); setSelectedAssignmentId(''); }}
            >
                <option value="">All Subjects</option>
                {uniqueNonLabSubjects.map(s => <option key={s} value={s}>{s}</option>)}
            </FilterSelect>

            <FilterSelect
                label="Division"
                value={trackingDivisionFilter}
                onChange={e => { setTrackingDivisionFilter(e.target.value); setSelectedAssignmentId(''); }}
            >
                <option value="">All Divisions</option>
                {(trackingSubjectFilter ? divisionsForSubject(trackingSubjectFilter) : [...new Set(mySubjects.map(c => c.division))]).map(d => (
                    <option key={d} value={d}>{d}</option>
                ))}
            </FilterSelect>

            <FilterSelect
                label="Assignment *"
                value={selectedAssignmentId}
                onChange={e => setSelectedAssignmentId(e.target.value)}
                width="w-60"
            >
                <option value="">— Select assignment —</option>
                {filteredAssignmentsForTracking.map(a => (
                    <option key={a._id} value={a._id}>{a.title} ({a.subject} / {a.division})</option>
                ))}
            </FilterSelect>

            {selectedAssignmentId && (
                <SearchInput
                    value={submissionSearch}
                    onChange={setSubmissionSearch}
                    placeholder="Search student..."
                />
            )}
        </FilterToolbar>

        {!selectedAssignmentId ? (
            <div className="bg-white border border-slate-200 rounded-lg py-10 text-center">
                <FaClipboardList className="text-slate-300 mx-auto mb-2" size={22} />
                <p className="text-sm font-semibold text-slate-500">Select an assignment</p>
                <p className="text-xs text-slate-400">Choose a subject, division and assignment above.</p>
            </div>
        ) : loadingRoster ? (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <TableSkeleton cols={6} rows={4} />
            </div>
        ) : (
            <div>
                {/* Summary bar */}
                {selectedAssignmentInfo && (
                    <div className="flex flex-wrap items-center gap-4 py-2 px-3 mb-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                        <div>
                            <span className="font-bold text-slate-900">{selectedAssignmentInfo.title}</span>
                            <span className="text-slate-500 ml-1.5">
                                {selectedAssignmentInfo.subject} • {selectedAssignmentInfo.division} • Max {selectedAssignmentInfo.maxMarks}
                            </span>
                        </div>
                        <div className="ml-auto flex items-center gap-3 text-xs font-semibold">
                            <span className="text-slate-600">{submissionRoster.length} Total</span>
                            <span className="text-blue-700">{submissionRoster.filter(s => s.status !== 'Pending').length} Submitted</span>
                            <span className="text-rose-700">{submissionRoster.filter(s => s.status === 'Pending').length} Pending</span>
                        </div>
                    </div>
                )}

                <DataTable>
                    <thead>
                        <tr>
                            <Th width="w-16">Roll No</Th>
                            <Th>Student</Th>
                            <Th width="w-24">Status</Th>
                            <Th width="w-28">Marks</Th>
                            <Th width="w-36">Remarks</Th>
                            <Th width="w-16">Action</Th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredRoster.length === 0 ? (
                            <EmptyTableRow cols={6} icon={FaClipboardList} title="No students found" subtitle="No students match your search." />
                        ) : filteredRoster.map((item, idx) => {
                            const realIdx = submissionRoster.findIndex(s => s.studentId === item.studentId);
                            return (
                                <tr key={item.studentId} className={`hover:bg-slate-50/70 transition-colors ${idx % 2 === 0 ? '' : 'bg-slate-50/30'}`}>
                                    <Td className="text-slate-500 font-medium">{item.rollNumber || '—'}</Td>
                                    <Td>
                                        <div className="font-semibold text-slate-900 text-xs">{item.name}</div>
                                        <div className="text-[11px] text-slate-400">{item.enrollmentNo}</div>
                                    </Td>
                                    <Td><StatusBadge status={item.status} /></Td>
                                    <Td>
                                        <div className="flex items-center gap-1">
                                            <input
                                                type="number"
                                                min={0}
                                                max={selectedAssignmentInfo?.maxMarks}
                                                placeholder="—"
                                                value={item.marks ?? ''}
                                                onChange={e => updateRosterItem(realIdx, 'marks', e.target.value === '' ? null : Number(e.target.value))}
                                                className="w-14 h-7 px-2 bg-white border border-slate-300 rounded-md text-center text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                                            />
                                            <span className="text-[11px] text-slate-400">/{selectedAssignmentInfo?.maxMarks}</span>
                                        </div>
                                    </Td>
                                    <Td>
                                        <input
                                            type="text"
                                            placeholder="Remarks..."
                                            value={item.remarks || ''}
                                            onChange={e => updateRosterItem(realIdx, 'remarks', e.target.value)}
                                            className="w-32 h-7 px-2 bg-white border border-slate-300 rounded-md text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                                        />
                                    </Td>
                                    <Td>
                                        <button
                                            type="button"
                                            onClick={() => handleSaveEvaluation(item)}
                                            className="flex items-center gap-1 h-7 px-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold rounded-md transition-colors"
                                        >
                                            Save
                                        </button>
                                    </Td>
                                </tr>
                            );
                        })}
                    </tbody>
                </DataTable>
            </div>
        )}
    </div>
);

// ────────────────────────────────────────────────────────────────────────────
// TAB 3 — MID-SEMESTER MARKS
// ────────────────────────────────────────────────────────────────────────────
const MidSemesterMarksTab = ({
    uniqueNonLabSubjects, divisionsForSubject,
    midSubject, setMidSubject, midDivision, setMidDivision,
    setMidRoster, midRoster, filteredMidRoster,
    loadingMid, midSearch, setMidSearch,
    updateMidItem, handleSaveMidSem, savingMid
}) => (
    <div>
        <FilterToolbar>
            <FilterSelect
                label="Subject *"
                value={midSubject}
                onChange={e => { setMidSubject(e.target.value); setMidDivision(''); setMidRoster([]); }}
            >
                <option value="">Select Subject</option>
                {uniqueNonLabSubjects.map(s => <option key={s} value={s}>{s}</option>)}
            </FilterSelect>

            <FilterSelect
                label="Division *"
                value={midDivision}
                onChange={e => setMidDivision(e.target.value)}
                disabled={!midSubject}
            >
                <option value="">Select Division</option>
                {divisionsForSubject(midSubject).map(d => <option key={d} value={d}>{d}</option>)}
            </FilterSelect>

            {midSubject && midDivision && (
                <SearchInput
                    value={midSearch}
                    onChange={setMidSearch}
                    placeholder="Search student..."
                />
            )}

            {midSubject && midDivision && !loadingMid && (
                <div className="ml-auto self-end flex items-center gap-2 text-xs text-slate-500 font-medium pb-0.5">
                    {midRoster.length} student{midRoster.length !== 1 ? 's' : ''}
                </div>
            )}
        </FilterToolbar>

        {!midSubject || !midDivision ? (
            <div className="bg-white border border-slate-200 rounded-lg py-10 text-center">
                <FaChalkboardTeacher className="text-slate-300 mx-auto mb-2" size={22} />
                <p className="text-sm font-semibold text-slate-500">Select subject &amp; division</p>
                <p className="text-xs text-slate-400">Choose a subject and division to load the student roster.</p>
            </div>
        ) : loadingMid ? (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <TableSkeleton cols={5} rows={4} />
            </div>
        ) : (
            <DataTable>
                <thead>
                    <tr>
                        <Th width="w-16">Roll No</Th>
                        <Th>Student</Th>
                        <Th width="w-32">Marks Obtained</Th>
                        <Th width="w-28">Maximum Marks</Th>
                        <Th width="w-16">Action</Th>
                    </tr>
                </thead>
                <tbody>
                    {filteredMidRoster.length === 0 ? (
                        <EmptyTableRow cols={5} icon={FaChalkboardTeacher} title="No students found" subtitle="No students match your search, or none are enrolled in this division." />
                    ) : filteredMidRoster.map((item) => {
                        const realIdx = midRoster.findIndex(s => s.studentId === item.studentId);
                        return (
                            <tr key={item.studentId} className={`hover:bg-slate-50/70 transition-colors ${realIdx % 2 === 0 ? '' : 'bg-slate-50/30'}`}>
                                <Td className="text-slate-500 font-medium">{item.rollNumber || '—'}</Td>
                                <Td>
                                    <div className="font-semibold text-slate-900 text-xs">{item.name}</div>
                                    <div className="text-[11px] text-slate-400">{item.enrollmentNo}</div>
                                </Td>
                                <Td>
                                    <input
                                        type="number"
                                        min={0}
                                        max={item.midSemMaxMarks}
                                        placeholder="—"
                                        value={item.midSemMarks ?? ''}
                                        onChange={e => updateMidItem(realIdx, 'midSemMarks', e.target.value === '' ? null : Number(e.target.value))}
                                        className="w-16 h-7 px-2 bg-white border border-slate-300 rounded-md text-center text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                                    />
                                </Td>
                                <Td>
                                    <input
                                        type="number"
                                        min={1}
                                        value={item.midSemMaxMarks || 40}
                                        onChange={e => updateMidItem(realIdx, 'midSemMaxMarks', Number(e.target.value))}
                                        className="w-14 h-7 px-2 bg-white border border-slate-300 rounded-md text-center text-xs font-medium text-slate-700 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                                    />
                                </Td>
                                <Td>
                                    <button
                                        type="button"
                                        onClick={() => handleSaveMidSem(item, realIdx)}
                                        disabled={!!savingMid[realIdx]}
                                        className="flex items-center gap-1 h-7 px-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-[11px] font-bold rounded-md transition-colors"
                                    >
                                        {savingMid[realIdx] ? <FaSpinner className="animate-spin" size={9} /> : 'Save'}
                                    </button>
                                </Td>
                            </tr>
                        );
                    })}
                </tbody>
            </DataTable>
        )}
    </div>
);

// ────────────────────────────────────────────────────────────────────────────
// TAB 4 — LAB MANUAL
// ────────────────────────────────────────────────────────────────────────────
const LabManualTab = ({
    uniqueLabSubjects, labSubjects,
    labSubject, setLabSubject, labDivision, setLabDivision,
    setLabRoster, labRoster, filteredLabRoster,
    loadingLab, labSearch, setLabSearch,
    handleToggleLabManual, savingLab
}) => (
    <div>
        {uniqueLabSubjects.length === 0 && (
            <div className="flex items-start gap-2 p-3 mb-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                <FaExclamationCircle className="text-amber-600 flex-shrink-0 mt-0.5" size={12} />
                No lab subjects found in your timetable. Lab subjects are marked as "Lab" in the published timetable.
            </div>
        )}

        <FilterToolbar>
            <FilterSelect
                label="Lab Subject *"
                value={labSubject}
                onChange={e => { setLabSubject(e.target.value); setLabDivision(''); setLabRoster([]); }}
                width="w-56"
            >
                <option value="">Select Lab Subject</option>
                {uniqueLabSubjects.map(s => <option key={s} value={s}>{s}</option>)}
            </FilterSelect>

            <FilterSelect
                label="Division *"
                value={labDivision}
                onChange={e => setLabDivision(e.target.value)}
                disabled={!labSubject}
            >
                <option value="">Select Division</option>
                {labSubjects.filter(c => c.subject === labSubject).map(c => (
                    <option key={c.division} value={c.division}>{c.division}</option>
                ))}
            </FilterSelect>

            {labSubject && labDivision && (
                <SearchInput
                    value={labSearch}
                    onChange={setLabSearch}
                    placeholder="Search student..."
                />
            )}

            {labSubject && labDivision && !loadingLab && labRoster.length > 0 && (
                <div className="ml-auto self-end flex items-center gap-3 text-xs font-semibold pb-0.5">
                    <span className="text-emerald-700">
                        {labRoster.filter(s => s.labManualStatus === 'Checked').length} Checked
                    </span>
                    <span className="text-amber-700">
                        {labRoster.filter(s => s.labManualStatus !== 'Checked').length} Pending
                    </span>
                </div>
            )}
        </FilterToolbar>

        {!labSubject || !labDivision ? (
            <div className="bg-white border border-slate-200 rounded-lg py-10 text-center">
                <FaFlask className="text-slate-300 mx-auto mb-2" size={22} />
                <p className="text-sm font-semibold text-slate-500">Select lab subject &amp; division</p>
                <p className="text-xs text-slate-400">Choose a lab subject and division to track manual submissions.</p>
            </div>
        ) : loadingLab ? (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <TableSkeleton cols={4} rows={4} />
            </div>
        ) : (
            <DataTable>
                <thead>
                    <tr>
                        <Th width="w-16">Roll No</Th>
                        <Th>Student</Th>
                        <Th width="w-28">Manual Status</Th>
                        <Th width="w-20">Toggle</Th>
                    </tr>
                </thead>
                <tbody>
                    {filteredLabRoster.length === 0 ? (
                        <EmptyTableRow cols={4} icon={FaFlask} title="No students found" subtitle="No students match your search." />
                    ) : filteredLabRoster.map((item) => {
                        const realIdx = labRoster.findIndex(s => s.studentId === item.studentId);
                        const isChecked = item.labManualStatus === 'Checked';
                        return (
                            <tr key={item.studentId} className={`hover:bg-slate-50/70 transition-colors ${realIdx % 2 === 0 ? '' : 'bg-slate-50/30'}`}>
                                <Td className="text-slate-500 font-medium">{item.rollNumber || '—'}</Td>
                                <Td>
                                    <div className="font-semibold text-slate-900 text-xs">{item.name}</div>
                                    <div className="text-[11px] text-slate-400">{item.enrollmentNo}</div>
                                </Td>
                                <Td><StatusBadge status={isChecked ? 'Checked' : 'Unchecked'} /></Td>
                                <Td>
                                    <button
                                        type="button"
                                        onClick={() => handleToggleLabManual(item, realIdx)}
                                        disabled={!!savingLab[realIdx]}
                                        aria-label={isChecked ? 'Mark as Unchecked' : 'Mark as Checked'}
                                        title={isChecked ? 'Mark as Unchecked' : 'Mark as Checked'}
                                        className={`relative w-10 h-5 rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${isChecked ? 'bg-emerald-500' : 'bg-slate-300'} disabled:opacity-60`}
                                    >
                                        <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all duration-200 ${isChecked ? 'left-5' : 'left-0.5'}`} />
                                    </button>
                                </Td>
                            </tr>
                        );
                    })}
                </tbody>
            </DataTable>
        )}
    </div>
);

// ────────────────────────────────────────────────────────────────────────────
// CREATE ASSIGNMENT MODAL
// ────────────────────────────────────────────────────────────────────────────
const CreateAssignmentModal = ({
    onClose, onSubmit, creating,
    newAssignment, setNewAssignment,
    selectedFile, setSelectedFile,
    uniqueNonLabSubjects, divisionsForSubject,
    handleSubjectChange, handleDivisionChange
}) => (
    <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
    >
        <div
            className="bg-white rounded-xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
        >
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50/60 flex-shrink-0">
                <div className="flex items-center gap-2.5">
                    <FaUpload className="text-blue-600" size={14} />
                    <div>
                        <h2 className="text-sm font-bold text-slate-900">Create Assignment</h2>
                        <p className="text-[11px] text-slate-400">Fill in the assignment details</p>
                    </div>
                </div>
                <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700 transition-colors">
                    <FaTimes size={16} />
                </button>
            </div>

            {/* Form */}
            <form onSubmit={onSubmit} className="px-5 py-4 space-y-4 overflow-y-auto flex-1">
                {/* Title */}
                <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                        Assignment Title <span className="text-rose-500">*</span>
                    </label>
                    <input
                        required
                        type="text"
                        placeholder="e.g. Assignment 1 — Unit 3"
                        value={newAssignment.title}
                        onChange={e => setNewAssignment(p => ({ ...p, title: e.target.value }))}
                        className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                    />
                </div>

                {/* Subject + Division */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                            Subject <span className="text-rose-500">*</span>
                        </label>
                        <select
                            required
                            value={newAssignment.subject}
                            onChange={e => handleSubjectChange(e.target.value)}
                            className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                        >
                            <option value="">Select Subject</option>
                            {uniqueNonLabSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                            Division <span className="text-rose-500">*</span>
                        </label>
                        <select
                            required
                            value={newAssignment.division}
                            onChange={e => handleDivisionChange(e.target.value)}
                            disabled={!newAssignment.subject}
                            className="w-full h-9 px-2.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <option value="">Select Division</option>
                            {divisionsForSubject(newAssignment.subject).map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                </div>

                {/* Auto-filled Semester + Dept info */}
                {newAssignment.semester && (
                    <div className="flex gap-4 py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                        <div>
                            <span className="text-slate-400 font-medium">Semester: </span>
                            <span className="text-slate-800 font-semibold">{newAssignment.semester}</span>
                        </div>
                        <div>
                            <span className="text-slate-400 font-medium">Department: </span>
                            <span className="text-slate-800 font-semibold">{newAssignment.department}</span>
                        </div>
                    </div>
                )}

                {/* Description */}
                <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                        Description
                    </label>
                    <textarea
                        placeholder="Brief description of the assignment..."
                        value={newAssignment.description}
                        onChange={e => setNewAssignment(p => ({ ...p, description: e.target.value }))}
                        rows={3}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors resize-none"
                    />
                </div>

                {/* Max Marks + Deadline */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                            Max Marks <span className="text-rose-500">*</span>
                        </label>
                        <input
                            required
                            type="number"
                            min={1}
                            value={newAssignment.maxMarks}
                            onChange={e => setNewAssignment(p => ({ ...p, maxMarks: e.target.value }))}
                            className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                            Deadline <span className="text-rose-500">*</span>
                        </label>
                        <input
                            required
                            type="date"
                            value={newAssignment.deadline}
                            onChange={e => setNewAssignment(p => ({ ...p, deadline: e.target.value }))}
                            className="w-full h-9 px-3 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition-colors"
                        />
                    </div>
                </div>

                {/* File attachment */}
                <div>
                    <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1.5">
                        Attachment <span className="text-slate-400 font-normal normal-case">(PDF / DOC)</span>
                    </label>
                    <label className="flex items-center justify-between h-9 px-3 bg-white border border-slate-300 rounded-lg cursor-pointer hover:border-blue-400 hover:bg-blue-50/30 transition-colors">
                        <span className={`text-xs ${selectedFile ? 'text-slate-800 font-medium' : 'text-slate-400'}`}>
                            {selectedFile ? selectedFile.name : 'Click to select file...'}
                        </span>
                        <FaUpload className={selectedFile ? 'text-blue-600' : 'text-slate-400'} size={12} />
                        <input
                            type="file"
                            accept=".pdf,.doc,.docx"
                            className="hidden"
                            onChange={e => setSelectedFile(e.target.files[0])}
                        />
                    </label>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-2 pt-1">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={creating}
                        className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors"
                    >
                        {creating ? (
                            <><FaSpinner className="animate-spin" size={11} /> Publishing...</>
                        ) : (
                            <><FaUpload size={11} /> Publish Assignment</>
                        )}
                    </button>
                </div>
            </form>
        </div>
    </div>
);

// ────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ────────────────────────────────────────────────────────────────────────────
const AssignmentManagement = () => {
    const token = localStorage.getItem('token');
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const [activeTab, setActiveTab] = useState('upload');
    const [mySubjects, setMySubjects] = useState([]);
    const [loadingSubjects, setLoadingSubjects] = useState(true);

    // Tab 1
    const [assignments, setAssignments] = useState([]);
    const [loadingAssignments, setLoadingAssignments] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [selectedFile, setSelectedFile] = useState(null);
    const [newAssignment, setNewAssignment] = useState({
        title: '', description: '', subject: '', division: '',
        semester: '', department: '', maxMarks: 10, deadline: ''
    });
    const [creating, setCreating] = useState(false);
    const [searchAssignment, setSearchAssignment] = useState('');

    // Tab 2
    const [selectedAssignmentId, setSelectedAssignmentId] = useState('');
    const [submissionRoster, setSubmissionRoster] = useState([]);
    const [selectedAssignmentInfo, setSelectedAssignmentInfo] = useState(null);
    const [loadingRoster, setLoadingRoster] = useState(false);
    const [submissionSearch, setSubmissionSearch] = useState('');
    const [trackingSubjectFilter, setTrackingSubjectFilter] = useState('');
    const [trackingDivisionFilter, setTrackingDivisionFilter] = useState('');

    // Tab 3
    const [midSubject, setMidSubject] = useState('');
    const [midDivision, setMidDivision] = useState('');
    const [midRoster, setMidRoster] = useState([]);
    const [loadingMid, setLoadingMid] = useState(false);
    const [midSearch, setMidSearch] = useState('');
    const [savingMid, setSavingMid] = useState({});

    // Tab 4
    const [labSubject, setLabSubject] = useState('');
    const [labDivision, setLabDivision] = useState('');
    const [labRoster, setLabRoster] = useState([]);
    const [loadingLab, setLoadingLab] = useState(false);
    const [labSearch, setLabSearch] = useState('');
    const [savingLab, setSavingLab] = useState({});

    // ── Fetch subjects ──────────────────────────────────────────────────────
    useEffect(() => {
        const load = async () => {
            setLoadingSubjects(true);
            try {
                const res = await axios.get(`${API}/my-subjects`, config);
                setMySubjects(res.data || []);
            } catch {
                toast.error('Failed to load assigned subjects');
            } finally {
                setLoadingSubjects(false);
            }
        };
        load();
    }, []);

    // ── Derived helpers ─────────────────────────────────────────────────────
    const uniqueSubjects = [...new Set(mySubjects.map(c => c.subject))];
    const nonLabSubjects = mySubjects.filter(c => !c.isLab);
    const uniqueNonLabSubjects = [...new Set(nonLabSubjects.map(c => c.subject))];
    const labSubjects = mySubjects.filter(c => c.isLab);
    const uniqueLabSubjects = [...new Set(labSubjects.map(c => c.subject))];

    const divisionsForSubject = (subj) =>
        mySubjects.filter(c => c.subject === subj).map(c => c.division);

    const comboFor = (subj, div) =>
        mySubjects.find(c => c.subject === subj && c.division === div);

    // ── Tab 1 logic ─────────────────────────────────────────────────────────
    const fetchAssignments = useCallback(async () => {
        setLoadingAssignments(true);
        try {
            const res = await axios.get(`${API}/faculty`, config);
            setAssignments(res.data || []);
        } catch {
            toast.error('Failed to load assignments');
        } finally {
            setLoadingAssignments(false);
        }
    }, []);

    useEffect(() => {
        if (activeTab === 'upload') fetchAssignments();
    }, [activeTab]);

    const handleSubjectChange = (subj) => {
        const combo = mySubjects.find(c => c.subject === subj);
        const div = combo ? combo.division : '';
        setNewAssignment(prev => ({
            ...prev, subject: subj, division: div,
            semester: combo ? String(combo.semester) : '',
            department: combo ? combo.department : ''
        }));
    };

    const handleDivisionChange = (div) => {
        const combo = comboFor(newAssignment.subject, div);
        setNewAssignment(prev => ({
            ...prev, division: div,
            semester: combo ? String(combo.semester) : prev.semester,
            department: combo ? combo.department : prev.department
        }));
    };

    const handleCreateAssignment = async (e) => {
        e.preventDefault();
        if (!newAssignment.title || !newAssignment.subject || !newAssignment.division || !newAssignment.deadline) {
            toast.error('Please fill all required fields');
            return;
        }
        setCreating(true);
        try {
            const formData = new FormData();
            Object.keys(newAssignment).forEach(k => formData.append(k, newAssignment[k]));
            if (selectedFile) formData.append('file', selectedFile);
            await axios.post(API, formData, {
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
            });
            toast.success('Assignment created successfully!');
            setShowCreateModal(false);
            setNewAssignment({ title: '', description: '', subject: '', division: '', semester: '', department: '', maxMarks: 10, deadline: '' });
            setSelectedFile(null);
            fetchAssignments();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create assignment');
        } finally {
            setCreating(false);
        }
    };

    const handleDeleteAssignment = async (id) => {
        if (!window.confirm('Delete this assignment and all its student submissions?')) return;
        try {
            await axios.delete(`${API}/${id}`, config);
            toast.success('Assignment deleted');
            fetchAssignments();
        } catch {
            toast.error('Failed to delete assignment');
        }
    };

    const filteredAssignments = assignments.filter(a =>
        a.title.toLowerCase().includes(searchAssignment.toLowerCase()) ||
        (a.subject || '').toLowerCase().includes(searchAssignment.toLowerCase())
    );

    // ── Tab 2 logic ─────────────────────────────────────────────────────────
    const filteredAssignmentsForTracking = assignments.filter(a =>
        (!trackingSubjectFilter || a.subject === trackingSubjectFilter) &&
        (!trackingDivisionFilter || a.division === trackingDivisionFilter)
    );

    const fetchSubmissionRoster = async (assignmentId) => {
        if (!assignmentId) return;
        setLoadingRoster(true);
        try {
            const res = await axios.get(`${API}/${assignmentId}/submission-roster`, config);
            setSubmissionRoster(res.data.roster || []);
            setSelectedAssignmentInfo(res.data.assignment);
        } catch {
            toast.error('Failed to load student roster');
        } finally {
            setLoadingRoster(false);
        }
    };

    useEffect(() => { fetchSubmissionRoster(selectedAssignmentId); }, [selectedAssignmentId]);
    useEffect(() => { if (activeTab === 'tracking') fetchAssignments(); }, [activeTab]);

    const handleSaveEvaluation = async (item) => {
        try {
            await axios.post(`${API}/${selectedAssignmentId}/evaluate`, {
                studentId: item.studentId,
                marks: item.marks,
                remarks: item.remarks,
                status: item.marks !== null && item.marks !== '' ? 'evaluated' : 'submitted'
            }, config);
            toast.success(`Saved for ${item.name}`);
            fetchSubmissionRoster(selectedAssignmentId);
        } catch {
            toast.error('Failed to save evaluation');
        }
    };

    const updateRosterItem = (idx, field, value) => {
        setSubmissionRoster(prev => {
            const next = [...prev];
            next[idx] = { ...next[idx], [field]: value };
            return next;
        });
    };

    const filteredRoster = submissionRoster.filter(s =>
        s.name?.toLowerCase().includes(submissionSearch.toLowerCase()) ||
        String(s.rollNumber || '').includes(submissionSearch) ||
        (s.enrollmentNo || '').toLowerCase().includes(submissionSearch.toLowerCase())
    );

    // ── Tab 3 logic ─────────────────────────────────────────────────────────
    const fetchMidRoster = async () => {
        if (!midSubject || !midDivision) return;
        setLoadingMid(true);
        try {
            const res = await axios.get(`${API}/mid-sem-roster?subject=${encodeURIComponent(midSubject)}&division=${encodeURIComponent(midDivision)}`, config);
            setMidRoster(res.data.roster || []);
        } catch {
            toast.error('Failed to load mid-sem roster');
        } finally {
            setLoadingMid(false);
        }
    };

    useEffect(() => { fetchMidRoster(); }, [midSubject, midDivision]);

    const handleSaveMidSem = async (item, idx) => {
        const combo = comboFor(midSubject, midDivision);
        setSavingMid(prev => ({ ...prev, [idx]: true }));
        try {
            await axios.post(`${API}/mid-sem`, {
                studentId: item.studentId,
                subject: midSubject,
                division: midDivision,
                semester: combo?.semester,
                department: combo?.department,
                marks: item.midSemMarks,
                maxMarks: item.midSemMaxMarks || 40
            }, config);
            toast.success(`Saved for ${item.name}`);
        } catch {
            toast.error('Failed to save mid-sem marks');
        } finally {
            setSavingMid(prev => ({ ...prev, [idx]: false }));
        }
    };

    const updateMidItem = (idx, field, value) => {
        setMidRoster(prev => {
            const next = [...prev];
            next[idx] = { ...next[idx], [field]: value };
            return next;
        });
    };

    const filteredMidRoster = midRoster.filter(s =>
        s.name?.toLowerCase().includes(midSearch.toLowerCase()) ||
        String(s.rollNumber || '').includes(midSearch)
    );

    // ── Tab 4 logic ─────────────────────────────────────────────────────────
    const fetchLabRoster = async () => {
        if (!labSubject || !labDivision) return;
        setLoadingLab(true);
        try {
            const res = await axios.get(`${API}/lab-manual-roster?subject=${encodeURIComponent(labSubject)}&division=${encodeURIComponent(labDivision)}`, config);
            setLabRoster(res.data.roster || []);
        } catch {
            toast.error('Failed to load lab roster');
        } finally {
            setLoadingLab(false);
        }
    };

    useEffect(() => { fetchLabRoster(); }, [labSubject, labDivision]);

    const handleToggleLabManual = async (item, idx) => {
        const nextStatus = item.labManualStatus === 'Checked' ? 'Unchecked' : 'Checked';
        const combo = comboFor(labSubject, labDivision);
        setSavingLab(prev => ({ ...prev, [idx]: true }));
        try {
            await axios.put(`${API}/lab-manual`, {
                studentId: item.studentId,
                subject: labSubject,
                division: labDivision,
                semester: combo?.semester,
                department: combo?.department,
                status: nextStatus
            }, config);
            setLabRoster(prev => {
                const next = [...prev];
                next[idx] = { ...next[idx], labManualStatus: nextStatus };
                return next;
            });
            toast.success(`Marked as ${nextStatus}`);
        } catch {
            toast.error('Failed to update lab manual status');
        } finally {
            setSavingLab(prev => ({ ...prev, [idx]: false }));
        }
    };

    const filteredLabRoster = labRoster.filter(s =>
        s.name?.toLowerCase().includes(labSearch.toLowerCase()) ||
        String(s.rollNumber || '').includes(labSearch)
    );

    // ── Tabs config ─────────────────────────────────────────────────────────
    const tabs = [
        { id: 'upload', label: 'Upload Assignment', icon: FaUpload },
        { id: 'tracking', label: 'Submission Tracking', icon: FaClipboardList },
        { id: 'mid-sem', label: 'Mid-Semester Marks', icon: FaChalkboardTeacher },
        { id: 'lab-manual', label: 'Lab Manual', icon: FaFlask },
    ];

    // ── Loading state ────────────────────────────────────────────────────────
    if (loadingSubjects) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
                <FaSpinner className="text-blue-600 animate-spin" size={24} />
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Loading assigned subjects...</p>
            </div>
        );
    }

    // ── Render ───────────────────────────────────────────────────────────────
    return (
        <div className="max-w-7xl mx-auto py-5 px-4 pb-24 font-sans text-slate-800">
            <AssignmentHeader uniqueSubjects={uniqueSubjects} mySubjects={mySubjects} />
            <AssignmentTabs tabs={tabs} activeTab={activeTab} onSelect={setActiveTab} />

            {/* Tab 1 */}
            {activeTab === 'upload' && (
                <UploadAssignmentTab
                    assignments={assignments}
                    loadingAssignments={loadingAssignments}
                    filteredAssignments={filteredAssignments}
                    searchAssignment={searchAssignment}
                    setSearchAssignment={setSearchAssignment}
                    mySubjects={mySubjects}
                    setShowCreateModal={setShowCreateModal}
                    handleDeleteAssignment={handleDeleteAssignment}
                    fetchAssignments={fetchAssignments}
                />
            )}

            {/* Tab 2 */}
            {activeTab === 'tracking' && (
                <SubmissionTrackingTab
                    uniqueNonLabSubjects={uniqueNonLabSubjects}
                    mySubjects={mySubjects}
                    divisionsForSubject={divisionsForSubject}
                    trackingSubjectFilter={trackingSubjectFilter}
                    setTrackingSubjectFilter={setTrackingSubjectFilter}
                    trackingDivisionFilter={trackingDivisionFilter}
                    setTrackingDivisionFilter={setTrackingDivisionFilter}
                    filteredAssignmentsForTracking={filteredAssignmentsForTracking}
                    selectedAssignmentId={selectedAssignmentId}
                    setSelectedAssignmentId={setSelectedAssignmentId}
                    selectedAssignmentInfo={selectedAssignmentInfo}
                    submissionRoster={submissionRoster}
                    filteredRoster={filteredRoster}
                    loadingRoster={loadingRoster}
                    submissionSearch={submissionSearch}
                    setSubmissionSearch={setSubmissionSearch}
                    updateRosterItem={updateRosterItem}
                    handleSaveEvaluation={handleSaveEvaluation}
                />
            )}

            {/* Tab 3 */}
            {activeTab === 'mid-sem' && (
                <MidSemesterMarksTab
                    uniqueNonLabSubjects={uniqueNonLabSubjects}
                    divisionsForSubject={divisionsForSubject}
                    midSubject={midSubject}
                    setMidSubject={setMidSubject}
                    midDivision={midDivision}
                    setMidDivision={setMidDivision}
                    setMidRoster={setMidRoster}
                    midRoster={midRoster}
                    filteredMidRoster={filteredMidRoster}
                    loadingMid={loadingMid}
                    midSearch={midSearch}
                    setMidSearch={setMidSearch}
                    updateMidItem={updateMidItem}
                    handleSaveMidSem={handleSaveMidSem}
                    savingMid={savingMid}
                />
            )}

            {/* Tab 4 */}
            {activeTab === 'lab-manual' && (
                <LabManualTab
                    uniqueLabSubjects={uniqueLabSubjects}
                    labSubjects={labSubjects}
                    labSubject={labSubject}
                    setLabSubject={setLabSubject}
                    labDivision={labDivision}
                    setLabDivision={setLabDivision}
                    setLabRoster={setLabRoster}
                    labRoster={labRoster}
                    filteredLabRoster={filteredLabRoster}
                    loadingLab={loadingLab}
                    labSearch={labSearch}
                    setLabSearch={setLabSearch}
                    handleToggleLabManual={handleToggleLabManual}
                    savingLab={savingLab}
                />
            )}

            {/* Create Assignment Modal */}
            {showCreateModal && (
                <CreateAssignmentModal
                    onClose={() => setShowCreateModal(false)}
                    onSubmit={handleCreateAssignment}
                    creating={creating}
                    newAssignment={newAssignment}
                    setNewAssignment={setNewAssignment}
                    selectedFile={selectedFile}
                    setSelectedFile={setSelectedFile}
                    uniqueNonLabSubjects={uniqueNonLabSubjects}
                    divisionsForSubject={divisionsForSubject}
                    handleSubjectChange={handleSubjectChange}
                    handleDivisionChange={handleDivisionChange}
                />
            )}
        </div>
    );
};

export default AssignmentManagement;
