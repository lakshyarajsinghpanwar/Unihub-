/**
 * Comprehensive Automated Verification Suite for Security Officer Implementation
 */

const mongoose = require('mongoose');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');
const Notification = require('../models/Notification');
const SecurityIncident = require('../models/SecurityIncident');
const VisitorLog = require('../models/VisitorLog');
const GateLog = require('../models/GateLog');
const SecurityAlert = require('../models/SecurityAlert');
const LostFoundItem = require('../models/LostFoundItem');
const SafetyReport = require('../models/SafetyReport');
const TransportRoute = require('../models/TransportRoute');
const TransportRegistration = require('../models/TransportRegistration');

const { processAiMessage } = require('../services/aiGatewayService');

const API_BASE = 'http://localhost:5001/api';

async function api(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const res = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...(options.headers || {})
        },
        body: options.body ? JSON.stringify(options.body) : undefined
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, ok: res.ok, data };
}

async function runTests() {
    console.log('================================================================');
    console.log('🚀 UNIHUB — SECURITY OFFICER COMPREHENSIVE VERIFICATION SUITE');
    console.log('================================================================\n');

    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unihub');

    let passed = 0;
    let failed = 0;

    const assert = (condition, testName, details = '') => {
        if (condition) {
            console.log(`  ✅ PASS: ${testName}`);
            passed++;
        } else {
            console.error(`  ❌ FAIL: ${testName} — ${details}`);
            failed++;
        }
    };

    try {
        // 1. Auth & Login Verification
        console.log('--- 1. Security Officer Authentication & Token Generation ---');
        const secUser = await User.findOne({ email: '20041090001@university.edu' });
        assert(secUser !== null, 'Security Officer user exists in DB');
        assert(secUser.role === 'staff' && secUser.staffPosition === 'Security Officer', 'Role and staffPosition are valid');

        const token = jwt.sign(
            { id: secUser._id, role: secUser.role, staffPosition: secUser.staffPosition },
            process.env.JWT_SECRET || 'fallback_secret',
            { expiresIn: '1d' }
        );
        const authHeader = { Authorization: `Bearer ${token}` };

        // 2. Incident Reports API
        console.log('\n--- 2. Incident Reports API & Lifecycle ---');
        const incRes = await api('/security/incidents', {
            method: 'POST',
            headers: authHeader,
            body: {
                title: 'Test Unauthorized Access at Gate 3',
                incidentType: 'Unauthorized Access',
                location: 'Gate 3 (Service Gate)',
                severity: 'High',
                description: 'Individual attempted entry without valid credentials.',
                peopleInvolved: 'Unknown individual',
                immediateActionTaken: 'Escorted off premises by security guard.'
            }
        });

        assert(incRes.status === 201, 'Incident report created (201 Created)');
        assert(incRes.data?.incidentNumber && incRes.data.incidentNumber.startsWith('INC-'), `Incident ID assigned: ${incRes.data?.incidentNumber}`);
        const incidentId = incRes.data?._id;

        // Update incident
        const updateIncRes = await api(`/security/incidents/${incidentId}`, {
            method: 'PATCH',
            headers: authHeader,
            body: {
                status: 'Resolved',
                resolutionNotes: 'Identity checked, warning issued, perimeter patrol conducted.'
            }
        });
        assert(updateIncRes.data?.status === 'Resolved', 'Incident status updated to Resolved');
        assert(updateIncRes.data?.timeline?.length >= 2, 'Timeline recorded audit events');

        // 3. Visitor Management API & Duplicate Prevention
        console.log('\n--- 3. Visitor Management API & Duplicate Prevention ---');
        const visitorPayload = {
            visitorName: 'Harish Mehta',
            phoneNumber: '9876543210',
            idProofType: 'Aadhaar Card',
            idProofNumber: '1234-5678-9012',
            personToVisit: 'Registrar',
            hostDepartment: 'Administration',
            purpose: 'Official Meeting',
            gateNumber: 'Gate 1 (Main Gate)',
            badgeNumber: 'V-101'
        };

        // Ensure clean state for test
        await VisitorLog.deleteMany({ phoneNumber: visitorPayload.phoneNumber });

        const visRes = await api('/security/visitors/check-in', {
            method: 'POST',
            headers: authHeader,
            body: visitorPayload
        });
        assert(visRes.status === 201, 'Visitor check-in successful (Pass issued)');
        assert(visRes.data?.passNumber && visRes.data.passNumber.startsWith('VP-'), `Pass number generated: ${visRes.data?.passNumber}`);
        const visitorId = visRes.data?._id;

        // Duplicate active check-in prevention test
        const dupRes = await api('/security/visitors/check-in', {
            method: 'POST',
            headers: authHeader,
            body: visitorPayload
        });
        assert(dupRes.status === 400, 'Duplicate active visitor check-in blocked by server');

        // Check out visitor
        const checkOutRes = await api(`/security/visitors/${visitorId}/check-out`, {
            method: 'POST',
            headers: authHeader
        });
        assert(checkOutRes.data?.status === 'Checked Out', 'Visitor checked out successfully');

        // 4. Gate Entry / Exit Logs
        console.log('\n--- 4. Gate Entry / Exit Logs ---');
        const gateLogRes = await api('/security/gate-logs', {
            method: 'POST',
            headers: authHeader,
            body: {
                gate: 'Gate 1 (Main Gate)',
                entryType: 'Entry',
                personCategory: 'Student',
                personName: 'Test Student',
                personId: '20261050001',
                vehicleType: 'Two Wheeler',
                vehicleNumber: 'GJ-01-AB-9999',
                purpose: 'Attending Morning Lab'
            }
        });
        assert(gateLogRes.status === 201, 'Gate entry movement recorded');

        const gateLogsList = await api('/security/gate-logs', { headers: authHeader });
        assert(Array.isArray(gateLogsList.data) && gateLogsList.data.length > 0, `Gate logs retrieved (${gateLogsList.data?.length} records)`);

        // 5. Security Alerts & Targeted Notifications
        console.log('\n--- 5. Security Alerts & Targeted Scoped Notifications ---');
        const alertRes = await api('/security/alerts', {
            method: 'POST',
            headers: authHeader,
            body: {
                title: 'Heavy Rainfall & Speed Limit Advisory',
                message: 'Campus internal roads are slippery. Drive under 20 km/h.',
                severity: 'Medium',
                category: 'Weather Warning',
                affectedLocation: 'Entire Campus',
                targetAudience: 'All Campus'
            }
        });
        assert(alertRes.status === 201, 'Security alert published');
        const alertId = alertRes.data?._id;

        // Resolve alert
        const resolveAlertRes = await api(`/security/alerts/${alertId}`, {
            method: 'PATCH',
            headers: authHeader,
            body: {
                status: 'Resolved',
                resolutionNotes: 'Weather cleared. Normal speed regulations resumed.'
            }
        });
        assert(resolveAlertRes.data?.status === 'Resolved', 'Alert resolved successfully');

        // 6. Lost & Found Custody Workflow
        console.log('\n--- 6. Lost & Found Custody Workflow ---');
        const lfRes = await api('/security/lost-found', {
            method: 'POST',
            headers: authHeader,
            body: {
                itemName: 'HP Scientific Calculator',
                category: 'Electronics & Gadgets',
                foundLocation: 'Science Block Lab 2',
                description: 'Black scientific calculator with name initial "SK".',
                finderName: 'Lab Assistant'
            }
        });
        assert(lfRes.status === 201, 'Lost item logged in custody');
        const itemId = lfRes.data?._id;

        // Claim item
        const claimRes = await api(`/security/lost-found/${itemId}`, {
            method: 'PATCH',
            headers: authHeader,
            body: {
                status: 'Claimed',
                claimantName: 'Sameer Kumar',
                claimantContact: '9876543299',
                claimantIdProof: 'Student ID 20261050022',
                handoverRemarks: 'Verified student name match and calculator serial number.'
            }
        });
        assert(claimRes.data?.status === 'Claimed', 'Item claim and custody handover recorded');

        // 7. Safety & Hazard Reports
        console.log('\n--- 7. Safety Hazard Reports & Corrective Action ---');
        const safetyRes = await api('/security/safety-reports', {
            method: 'POST',
            headers: authHeader,
            body: {
                title: 'Exposed Electrical Wire near Hostel C Water Cooler',
                hazardType: 'Electrical Hazard / Exposed Wiring',
                location: 'Hostel Block C Ground Floor',
                severity: 'High',
                description: 'Insulation damaged on power cord feeding the water cooler.',
                recommendedAction: 'Isolate power and replace wiring harness.'
            }
        });
        assert(safetyRes.status === 201, 'Safety hazard report logged');
        const reportId = safetyRes.data?._id;

        const resolveSafetyRes = await api(`/security/safety-reports/${reportId}`, {
            method: 'PATCH',
            headers: authHeader,
            body: {
                status: 'Resolved',
                correctiveActionTaken: 'Campus electrician replaced wiring harness and installed protective conduit.'
            }
        });
        assert(resolveSafetyRes.data?.status === 'Resolved', 'Safety hazard marked as remediated');

        // 8. Shared Transport Request & Policy Enforcement
        console.log('\n--- 8. Shared Transport Request & Policies ---');
        let sampleRoute = await TransportRoute.findOne().lean();
        if (!sampleRoute) {
            sampleRoute = await TransportRoute.create({
                routeNumber: 'R-101',
                routeName: 'City Center Express',
                origin: 'City Center',
                destination: 'University Campus',
                stops: [{ stopName: 'Market Circle', order: 1 }]
            });
        }

        // 8.1 Security Officer can request transport
        await TransportRegistration.deleteMany({ user: secUser._id, route: sampleRoute._id });
        const trRes = await api('/transport/registrations', {
            method: 'POST',
            headers: authHeader,
            body: {
                route: sampleRoute._id,
                stop: sampleRoute.stops[0]?.stopName || 'Main Gate'
            }
        });
        assert(trRes.status === 201, 'Security Officer can submit personal transport request');

        // 8.2 Transport Manager receives notification for the request
        const tmNotif = await Notification.findOne({
            targetRole: 'staff',
            targetPosition: 'Transport Manager',
            source: 'transport'
        }).sort({ createdAt: -1 });
        assert(tmNotif !== null, 'Transport Manager received notification for new transport request');

        // 8.3 Transport Manager cannot self-request on personal endpoint
        const tmUser = await User.findOne({ role: 'staff', staffPosition: 'Transport Manager' });
        if (tmUser) {
            const tmToken = jwt.sign(
                { id: tmUser._id, role: tmUser.role, staffPosition: tmUser.staffPosition },
                process.env.JWT_SECRET || 'fallback_secret',
                { expiresIn: '1d' }
            );
            const tmRes = await api('/transport/registrations', {
                method: 'POST',
                headers: { Authorization: `Bearer ${tmToken}` },
                body: {
                    route: sampleRoute._id,
                    stop: 'Market Circle'
                }
            });
            assert(tmRes.status === 400, 'Transport Manager blocked from personal self-request (400 Bad Request)');
        }

        // 9. Notification Isolation Verification
        console.log('\n--- 9. Notification Recipient Isolation ---');
        const secNotifsRes = await api('/notifications/staff', { headers: authHeader });
        const financeBleed = (secNotifsRes.data || []).filter(n =>
            (n.source === 'finance') ||
            (n.title && n.title.toLowerCase().includes('finance deadline')) ||
            (n.title && n.title.toLowerCase().includes('fee payment'))
        );
        assert(financeBleed.length === 0, `Security Officer feed is isolated from Finance notifications (${financeBleed.length} bleed found)`);

        // 10. Academic Calendar Access
        console.log('\n--- 10. Academic Calendar Read-Only Enforcement ---');
        const calRes = await api('/calendar/events/student', { headers: authHeader });
        assert(Array.isArray(calRes.data?.data), 'Security Officer can read published academic calendar');

        const calCreateRes = await api('/calendar/events', {
            method: 'POST',
            headers: authHeader,
            body: {
                title: 'Unauthorized Security Event',
                eventCategory: 'University',
                startDate: new Date()
            }
        });
        assert(calCreateRes.status === 403, 'Security Officer blocked from creating calendar events (403 Forbidden)');

        // 11. Security Officer AI Tools
        console.log('\n--- 11. Security Officer AI Queries & Execution ---');
        const aiRes = await api('/ai/chat', {
            method: 'POST',
            headers: authHeader,
            body: { message: 'What is the current campus security overview?' }
        });

        console.log('AI Response status:', aiRes.status);
        console.log('AI Response data:', JSON.stringify(aiRes.data, null, 2));

        const reply = aiRes.data?.message || aiRes.data?.response || '';
        assert(
            aiRes.status === 200 && (reply.includes('Security') || reply.includes('incident') || reply.includes('visitor') || reply.includes('gate') || reply.includes('alert') || reply.includes('Operational') || reply.includes('active') || reply.includes('overview')),
            `AI Assistant answers security overview queries accurately: "${reply.slice(0, 80)}..."`
        );

        console.log('\n================================================================');
        console.log(`🏁 VERIFICATION COMPLETE: ${passed} PASSED, ${failed} FAILED`);
        console.log('================================================================\n');

        process.exit(failed > 0 ? 1 : 0);
    } catch (err) {
        console.error('Fatal test error:', err);
        process.exit(1);
    }
}

runTests();
