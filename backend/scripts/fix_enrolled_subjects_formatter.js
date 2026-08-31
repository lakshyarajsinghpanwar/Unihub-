const fs = require('fs');
const path = '/Users/mahindrachoudhary/UniHub/backend/services/aiGatewayService.js';
let content = fs.readFileSync(path, 'utf8');

// Find the exact case block using a simpler marker
const startMarker = "case 'getMyEnrolledSubjects': {";
const startIdx = content.indexOf(startMarker);
if (startIdx === -1) { console.error('START MARKER NOT FOUND'); process.exit(1); }

// Find the closing brace of this case block — it ends with `        }` then a blank line
// Walk forward to find the balanced `}` for this case block
let braceDepth = 0;
let i = startIdx;
let caseEnd = -1;
while (i < content.length) {
    if (content[i] === '{') braceDepth++;
    if (content[i] === '}') {
        braceDepth--;
        if (braceDepth === 0) {
            caseEnd = i;
            break;
        }
    }
    i++;
}

if (caseEnd === -1) { console.error('END BRACE NOT FOUND'); process.exit(1); }

const oldBlock = content.slice(startIdx, caseEnd + 1);
console.log('=== OLD BLOCK ===');
console.log(oldBlock);
console.log('=== OLD BLOCK END ===');

const newBlock = `case 'getMyEnrolledSubjects': {
            if (data.message) return data.message;
            const subjects = data.subjects || [];
            const count = data.count || subjects.length;
            const courseLabel = (data.student && data.student.course) ? data.student.course : 'B.Tech';
            let md = \`### 📚 Your Enrolled Subjects (Sem \${data.semester}, Div \${data.division})\\n\\n\`;
            md += \`**FACT:** You are currently enrolled in **\${count} subject\${count !== 1 ? 's' : ''}** \`;
            md += \`in **\${data.department}** (\${courseLabel}, Semester \${data.semester}, Division \${data.division}):\\n\\n\`;
            if (subjects.length > 0) {
                subjects.forEach((s, idx) => {
                    const code = s.code ? \` (\\\`\${s.code}\\\`)\` : '';
                    const credits = s.credits != null ? \` — \${s.credits} Credits\` : '';
                    const facultyText = s.faculty ? \`*\${s.faculty}*\` : '*(Not yet assigned)*';
                    md += \`**\${idx + 1}. \${s.name}**\${code}\\n\`;
                    md += \`   - Type: \${s.type}\${credits}\\n\`;
                    md += \`   - Faculty: \${facultyText}\\n\`;
                });
            } else {
                md += \`No active enrolled subjects were found for your current semester and division.\\n\`;
                md += \`This may mean your course allocation has not been finalized yet. Please contact your department office.\\n\`;
            }
            md += \`\\n**SOURCE:** UniHub Course Allocation Registry — Semester \${data.semester}, Division \${data.division}.\`;
            return md;
        }`;

const newContent = content.slice(0, startIdx) + newBlock + content.slice(caseEnd + 1);
fs.writeFileSync(path, newContent, 'utf8');
console.log('SUCCESS: aiGatewayService.js updated');
