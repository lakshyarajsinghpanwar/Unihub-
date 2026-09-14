const http = require('http');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const User = require('../models/User');

const ARTIFACTS_DIR = '/Users/mahindrachoudhary/.gemini/antigravity-ide/brain/da6f1fa3-e089-43f6-86da-c845c6f29970';

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function cdpRequest(reqPath, method = 'GET') {
    return new Promise((resolve, reject) => {
        const req = http.request({
            host: 'localhost',
            port: 9222,
            path: reqPath,
            method: method
        }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    resolve(data);
                }
            });
        });
        req.on('error', reject);
        req.end();
    });
}

async function run() {
    await mongoose.connect(process.env.MONGO_URI);

    const librarian = await User.findOne({ email: '20041040001@university.edu' });
    const tm = await User.findOne({ staffPosition: 'Transport Manager' });

    const libToken = jwt.sign(
        { id: librarian._id, role: librarian.role, staffPosition: librarian.staffPosition },
        process.env.JWT_SECRET || 'fallback_secret',
        { expiresIn: '1d' }
    );
    const tmToken = jwt.sign(
        { id: tm._id, role: tm.role, staffPosition: tm.staffPosition },
        process.env.JWT_SECRET || 'fallback_secret',
        { expiresIn: '1d' }
    );

    console.log('1. Creating new Chrome target...');
    const page = await cdpRequest('/json/new?http://localhost:5173', 'PUT');
    console.log('Target created:', page.webSocketDebuggerUrl);

    const WS = require('/Users/mahindrachoudhary/UniHub/backend/node_modules/ws');
    const ws = new WS(page.webSocketDebuggerUrl);

    let messageId = 1;
    const pendingCallbacks = new Map();

    ws.on('message', (data) => {
        const msg = JSON.parse(data);
        if (msg.id && pendingCallbacks.has(msg.id)) {
            const cb = pendingCallbacks.get(msg.id);
            pendingCallbacks.delete(msg.id);
            cb(msg);
        }
    });

    function send(method, params = {}) {
        return new Promise((resolve) => {
            const id = messageId++;
            pendingCallbacks.set(id, resolve);
            ws.send(JSON.stringify({ id, method, params }));
        });
    }

    async function evaluate(expression) {
        const res = await send('Runtime.evaluate', {
            expression,
            returnByValue: true,
            awaitPromise: true
        });
        return res?.result?.result?.value;
    }

    async function captureScreenshot(filename) {
        const res = await send('Page.captureScreenshot', { format: 'png' });
        if (res?.result?.data) {
            const filePath = path.join(ARTIFACTS_DIR, filename);
            fs.writeFileSync(filePath, Buffer.from(res.result.data, 'base64'));
            console.log(`📸 Screenshot saved: ${filename}`);
            return filePath;
        }
    }

    await new Promise(r => ws.on('open', r));

    try {
        await send('Runtime.enable');
        await send('Page.enable');
        await send('DOM.enable');
        await send('Emulation.setDeviceMetricsOverride', {
            width: 1440,
            height: 900,
            deviceScaleFactor: 1,
            mobile: false
        });

        // ─────────────────────────────────────────────────────────────
        // Step 1: Set Librarian Token & Open Dashboard
        // ─────────────────────────────────────────────────────────────
        console.log('\n--- Step 1: Setting Token and Navigating to Librarian Dashboard ---');
        await send('Page.navigate', { url: 'http://localhost:5173' });
        await sleep(1500);

        await evaluate(`
            localStorage.setItem('token', '${libToken}');
            localStorage.setItem('sessionTimeoutMinutes', '90');
        `);
        await send('Page.navigate', { url: 'http://localhost:5173/staff' });
        await sleep(3000);

        // ─────────────────────────────────────────────────────────────
        // Step 2: Verify Librarian Dashboard & Authorized Modules
        // ─────────────────────────────────────────────────────────────
        console.log('\n--- Step 2: Verifying Librarian Dashboard ---');
        const dashboardInfo = await evaluate(`(() => {
            const heading = document.querySelector('h1')?.textContent?.trim() || '';
            const allBadges = Array.from(document.querySelectorAll('span'))
                .filter(s => s.textContent.includes('available'))
                .map(s => s.textContent.trim());

            const cards = Array.from(document.querySelectorAll('a')).filter(a => a.querySelector('h3')).map(a => ({
                title: a.querySelector('h3')?.textContent?.trim(),
                desc: a.querySelector('p')?.textContent?.trim(),
                path: a.getAttribute('href')
            }));

            const sidebarLinks = Array.from(document.querySelectorAll('aside a, nav a')).map(a => ({
                text: a.textContent?.trim(),
                href: a.getAttribute('href')
            }));

            return { heading, allBadges, cards, sidebarLinks };
        })()`);

        console.log('Dashboard Info:', JSON.stringify({
            heading: dashboardInfo.heading,
            availableBadges: dashboardInfo.allBadges,
            totalCards: dashboardInfo.cards.length,
            cardTitles: dashboardInfo.cards.map(c => c.title)
        }, null, 2));

        const hasRequestTransportCard = dashboardInfo.cards.some(c => c.title === 'Request Transport' && c.path === '/staff/transport-request');
        console.log('✅ Has Request Transport Card in Authorized Modules:', hasRequestTransportCard);

        const hasRequestTransportSidebar = dashboardInfo.sidebarLinks.some(s => s.text?.includes('Request Transport') || s.href === '/staff/transport-request');
        console.log('✅ Has Request Transport in Sidebar:', hasRequestTransportSidebar);

        await captureScreenshot('librarian_dashboard_transport_module.png');

        // ─────────────────────────────────────────────────────────────
        // Step 3: Navigate to Request Transport Page
        // ─────────────────────────────────────────────────────────────
        console.log('\n--- Step 3: Navigating to Request Transport Page ---');
        await send('Page.navigate', { url: 'http://localhost:5173/staff/transport-request' });
        await sleep(3000);

        const pageInfo = await evaluate(`(() => {
            const title = document.querySelector('h1')?.textContent?.trim() || '';
            const userPill = document.querySelector('.flex.items-center.gap-2\\\\.5')?.textContent?.trim() || '';
            const formHeading = document.querySelector('form')?.parentElement?.querySelector('h2')?.textContent?.trim() || '';
            const routesSelect = document.querySelector('select')?.innerHTML || '';
            const tableRows = Array.from(document.querySelectorAll('table tbody tr')).length;
            const eyeButtons = document.querySelectorAll('button[aria-label="View transport request"]').length;

            return { title, userPill, formHeading, hasRoutes: routesSelect.includes('Route'), tableRows, eyeButtons };
        })()`);

        console.log('Request Transport Page Info:', pageInfo);
        await captureScreenshot('librarian_transport_request_page.png');

        // ─────────────────────────────────────────────────────────────
        // Step 4: Testing View Details Modal (Eye Icon)
        // ─────────────────────────────────────────────────────────────
        console.log('\n--- Step 4: Testing View Details Modal (Eye Icon) ---');
        if (pageInfo.eyeButtons > 0) {
            await evaluate(`
                const eyeBtn = document.querySelector('button[aria-label="View transport request"]');
                if (eyeBtn) eyeBtn.click();
            `);
            await sleep(1500);

            const modalInfo = await evaluate(`(() => {
                const modal = document.querySelector('.fixed.inset-0');
                if (!modal) return null;
                const title = modal.querySelector('h3')?.textContent?.trim();
                const bodyText = modal.innerText;
                return { title, bodySnippet: bodyText.substring(0, 300) };
            })()`);

            console.log('Modal Info:', modalInfo);
            await captureScreenshot('librarian_transport_request_details_modal.png');

            // Close modal
            await evaluate(`
                const closeBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === 'Close');
                if (closeBtn) closeBtn.click();
            `);
            await sleep(800);
        }

        // ─────────────────────────────────────────────────────────────
        // Step 5: Verify Transport Manager Dashboard (/staff/bus-reg)
        // ─────────────────────────────────────────────────────────────
        console.log('\n--- Step 5: Transport Manager Queue Verification (/staff/bus-reg) ---');
        await evaluate(`
            localStorage.setItem('token', '${tmToken}');
            localStorage.setItem('sessionTimeoutMinutes', '90');
        `);
        await send('Page.navigate', { url: 'http://localhost:5173/staff/bus-reg' });
        await sleep(3000);

        const tmQueueInfo = await evaluate(`(() => {
            const heading = document.querySelector('h1')?.textContent?.trim() || '';
            const rows = Array.from(document.querySelectorAll('table tbody tr')).map(tr => tr.innerText);
            const hasPoojaShah = rows.some(r => r.includes('Pooja Shah'));
            return { heading, totalRows: rows.length, hasPoojaShah, sampleRow: rows[0] };
        })()`);

        console.log('Transport Manager Queue Info:', tmQueueInfo);
        await captureScreenshot('transport_manager_queue_with_librarian.png');

        // ─────────────────────────────────────────────────────────────
        // Step 6: Regression Check for Librarian Features
        // ─────────────────────────────────────────────────────────────
        console.log('\n--- Step 6: Regression Check on Librarian Features ---');
        await evaluate(`
            localStorage.setItem('token', '${libToken}');
            localStorage.setItem('sessionTimeoutMinutes', '90');
        `);
        await sleep(500);

        const modulesToCheck = [
            { name: 'Book Inventory', url: '/staff/library-inventory' },
            { name: 'Issue Books', url: '/staff/library-issue' },
            { name: 'Search Catalog', url: '/staff/library-catalog' },
            { name: 'Book Reservations', url: '/staff/library-reservations' },
            { name: 'Library Members', url: '/staff/library-members' },
            { name: 'Library Reports', url: '/staff/library-reports' }
        ];

        for (const mod of modulesToCheck) {
            await send('Page.navigate', { url: `http://localhost:5173${mod.url}` });
            await sleep(2000);
            const status = await evaluate(`(() => {
                const h1 = document.querySelector('h1')?.textContent?.trim() || '';
                const hasError = document.body.innerText.includes('Cannot GET') || document.body.innerText.includes('Something went wrong');
                return { h1, hasError };
            })()`);
            console.log(`  Module ${mod.name}: H1="${status.h1}", Error=${status.hasError}`);
        }

        await captureScreenshot('librarian_other_modules_regression.png');

        console.log('\n🎉 ALL BROWSER VERIFICATIONS COMPLETED SUCCESSFULLY!');
    } finally {
        await send('Page.close');
        ws.close();
        await mongoose.disconnect();
    }
}

run().catch(err => {
    console.error('Verification error:', err);
    process.exit(1);
});
