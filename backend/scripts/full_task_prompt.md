<USER_REQUEST>
# CRITICAL ENGINEERING TASK: Rebuild and Correct UniHub AI's Role-Aware Capability Discovery, Information Retrieval, and Action Execution

Work on the existing UniHub MERN application. The current AI assistant remains unreliable despite previous fixes. Do not apply another superficial prompt-only patch. Inspect the actual implementation, identify the root causes, and implement and verify a complete end-to-end correction.

The objective is to make UniHub AI a reliable, role-aware operational assistant that can:

1. Explain its own capabilities accurately for the currently authenticated user's role and position.
2. Answer questions about features and information the user is authorized to access.
3. Retrieve the correct, current information from the actual UniHub database and existing application services.
4. Perform supported feature actions through authorized backend workflows.
5. Ask for missing information when required, confirm consequential actions, and report the actual execution result.
6. Never claim access, features, data, or completed actions that do not exist.

This must work across Super Admin, System Admin, Academic Admin, Department Admin, Students, Teaching Staff, Non-Teaching Staff, HODs, Deans, and every other position actually implemented in the application.

## PHASE 1 — Audit the existing implementation before changing code

Trace the complete AI request lifecycle from the user's message to the rendered response.

Inspect the existing:

- AI chat component and message-state management.
- AI gateway, intent classifier, prompt builder, and conversation-history handling.
- Capability/tool registry and tool schemas.
- Role, position, department, and responsibility authorization services.
- Backend controllers, routes, services, Mongoose models, and database queries.
- RAG/document retrieval pipeline, if implemented.
- Action preparation, confirmation, execution, idempotency, notifications, and audit logging.
- API response contracts, error handling, loading states, and fallback responses.

Locate the source of each failure rather than assuming its cause.

Known failures from actual browser testing:

1. Sending "hii" displays a long generic list of institutional capabilities instead of a short greeting.
2. The initial greeting advertises capabilities without establishing whether those capabilities are actually available to the current user.
3. "Give me the list of students" produces a capability-mapping failure even though student records are visible on the administrator dashboard.
4. "Give me the timetable" produces the same capability-mapping failure.
5. A request for non-teaching staff has previously returned teaching staff workload information.
6. Unrelated follow-up questions have previously returned old notification results.
7. Campus routing has worked, demonstrating that at least one operational tool path is functional.

Do not assume these bugs share one root cause. Investigate each separately and test whether they interact.

Before implementing changes, create a concise internal mapping of existing modules, tools, roles, permissions, supported read operations, supported write operations, and missing integrations. Use the actual source code and database schema as the authority.

## PHASE 2 — Establish one authoritative capability registry

Implement or repair a centralized capability registry based on the application's existing routes, services, permission definitions, and actual implemented functionality.

Every AI capability must have structured metadata, including:

- Stable internal capability identifier.
- Human-readable capability name and description.
- Supported user intents and meaningful example phrasings.
- Applicable roles and positions.
- Department, ownership, and responsibility restrictions where applicable.
- Read permissions and write permissions.
- Required input parameters and validation rules.
- Authoritative backend service or tool handler.
- Expected result type and response schema.
- Whether the operation is read-only, a reversible update, or a consequential mutation.
- Whether confirmation is required.
- Whether the capability is implemented, unavailable, or temporarily disabled.

The registry must describe actual implemented functionality. Do not register a capability simply because it is mentioned in a prompt, README, dashboard card, or marketing description.

Use the existing application permission model wherever possible. Do not create a second, conflicting authorization system.

If a feature exists in the UI but has no working backend integration, do not represent it as an operational AI capability until that integration is completed and tested.

If an authorized capability is missing, implement its integration by reusing the existing module's services and business rules rather than creating duplicate business logic.

## PHASE 3 — Build a live, role-aware capability resolver

Resolve capabilities using the authenticated user context and the authoritative registry.

The effective context must be obtained from the verified server-side session or token and actual user record. It must not be trusted from a role, email, department, or user ID supplied in the chat message.

The resolver must account for:

- Role and exact position.
- Department and permitted organizational scope.
- Resource ownership.
- Relevant academic assignments or operational responsibilities.
- Record-level authorization.
- Current permission configuration.
- Whether the target module and operation are implemented and available.

The assistant must distinguish these questions:

1. "What can I do?" — list only capabilities available to this user.
2. "What is the timetable?" — resolve the correct timetable query and authorized academic scope.
3. "List the students" — resolve the student registry or student-list query available to this user.
4. "Create a building" — resolve the building-creation workflow only if the user is authorized.
5. "Apply for hostel leave" — resolve the existing hostel-leave workflow for the authenticated student, if implemented and available.
6. "Apply for leave" from a teaching staff member — resolve the existing staff-leave workflow, if implemented and available.

A capability that exists for an administrator must not automatically be advertised or exposed to a student. A student must not gain access to another student's private information. A department-scoped administrator must not obtain unrestricted university-wide data unless their permissions allow it.

If the requested operation is unauthorized, explain the restriction clearly. Do not reveal private data or sensitive capability details merely to explain the denial.

## PHASE 4 — Correct greeting and capability-discovery behavior

Implement intent-specific response behavior.

### A. Greetings

For messages such as "hi", "hii", "hello", or "good morning":

- Return a short, natural greeting.
- Identify the assistant appropriately.
- Optionally mention two or three useful capabilities available to the current user.
- Do not automatically return the entire capability catalogue.
- Do not claim to have retrieved records or performed an operation.
- Do not invoke an unrelated database tool.

Example:

"Hello! I'm your UniHub AI assistant. I can help you retrieve authorized university information and use the features available to your account. What would you like to do?"

Personalize the greeting only with verified, non-sensitive account information when appropriate.

### B. Capability questions

When asked "What can you do?", "What are your features?", or "How can you help me?":

- Resolve the user's actual permissions.
- List only implemented and accessible capabilities.
- Organize them into useful categories.
- Explain what information the assistant can retrieve and which actions it can perform.
- Clearly distinguish direct AI operations from features that require opening the regular UI or are not yet integrated.

Never print the same universal administrator capability list to every user.

### C. Ordinary questions

Do not treat every user message as a capability-discovery request. Classify the actual intent and execute the relevant retrieval or action workflow.

Greetings, general help, database questions, document questions, navigation requests, and mutations must have separate intent paths.

## PHASE 5 — Fix intent classification and tool selection

Replace fragile keyword-only routing and overly restrictive hardcoded intent lists with a robust resolver backed by registered tools.

Use the existing LLM and AI gateway where appropriate, but validate the selected tool against the capability registry and server-side authorization before execution.

Each tool must declare:

- Its purpose.
- Its accepted inputs.
- Its required authorization.
- Its authoritative data source.
- Its expected output type.
- Its error and empty-result behavior.

Support natural-language variations, synonyms, spelling errors, and reasonable follow-up questions without routing unrelated intents to the same tool.

Examples:

- "List all students."
- "Show the student registry."
- "How many students are enrolled?"
- "Give me the teaching staff list."
- "List non-teaching employees."
- "Show Finance Officers."
- "Give me the CSE timetable."
- "What notifications have I received?"
- "Show the system configuration."
- "How do I get from L Block to D Block?"
- "Apply for hostel leave."
- "I need leave for tomorrow."

These are different operations and must not all resolve to a generic fallback or unrelated default tool.

Use deterministic mappings for known application operations, with model-assisted classification where useful. Validate the classifier's output against the registry. If confidence is insufficient, ask a focused clarification question instead of executing an unrelated tool.

For a supported query, a missing optional filter should not automatically cause rejection. Apply safe defaults only when those defaults are established by the actual application. Otherwise, ask for the missing required detail.

## PHASE 6 — Make data retrieval accurate and grounded

For structured university information, call the authoritative existing backend service or authorized database query.

Do not rely on the LLM's memory, the conversation history, hardcoded examples, dashboard descriptions, or RAG document text as substitutes for current database records.

Examples:

- Student lists and counts must use actual student records.
- Teaching staff queries must use actual teaching staff records.
- Non-teaching staff queries must use actual non-teaching staff records.
- Timetable queries must use the published or otherwise appropriate timetable version under the application's existing lifecycle.
- Notification queries must use the relevant recipient's notification records and actual read/unread states.
- System configuration queries must use authorized configuration services and exclude secrets.
- Campus navigation must use existing campus location and route services.
- Leave status queries must use the actual leave workflow records.

For document-based questions, use the implemented RAG pipeline to retrieve relevant document content. Do not claim document-grounded answers if only filenames or titles were retrieved.

Use tool-based retrieval for live structured records and controlled actions; use RAG for relevant policy and document content. Combine them when a request genuinely needs both.

Never fabricate names, totals, records, dates, statuses, permissions, distances, or execution results. Distinguish zero records from a failed query, an unavailable module, and an authorization denial.

Format results into concise, readable responses. Do not expose MongoDB internals, raw tool JSON, internal IDs, tokens, stack traces, or sensitive fields in ordinary responses.

## PHASE 7 — Implement complete action execution for existing UniHub features

The assistant must do more than explain features. It must be able to perform supported operations through the same authoritative business services used by the regular application.

Audit all implemented modules and identify supported read, create, update, submit, approve, reject, cancel, and delete operations according to the actual application and each role's permissions.

Do not invent operations that do not exist.

For each supported mutation, implement the following workflow:

1. Identify the user's intended action.
2. Resolve the capability and verify authorization.
3. Collect all required parameters through natural conversation.
4. Validate parameters using the same backend rules as the regular UI.
5. Resolve the target resource and show a clear summary of the intended action.
6. Request explicit confirmation for consequential mutations, following existing application policy.
7. Revalidate authorization, resource state, and relevant business constraints on the server.
8. Execute the authoritative business service exactly once.
9. Persist the result using existing database and transaction practices.
10. Trigger required notifications and audit logging.
11. Return the actual outcome and any relevant next steps.

Maintain pending-action state using a secure server-side or otherwise properly validated mechanism. Bind confirmation to the exact prepared action and its parameters. Do not let a generic "yes" accidentally confirm an unrelated or expired action.

Use idempotency and duplicate-submission protection where appropriate. Revalidate before execution because permissions or records may change while the assistant is waiting for confirmation.

Never treat the LLM as the security boundary. Every operation must be independently authorized in the backend.

### Example: student hostel leave

Student: "I want to apply for hostel leave."

The assistant must:

- Confirm that the authenticated user is a student and that the existing hostel-leave workflow is available to them.
- Collect required information according to the actual form and backend schema, such as departure date, return date, reason, and destination if required.
- Ask only for missing fields.
- Validate dates, required fields, existing leave requests, and applicable hostel rules.
- Show a summary and obtain confirmation if required.
- Submit through the actual hostel-leave service.
- Return the real request ID or reference only if useful, the actual submission status, and the next step.
- Trigger the existing notification workflow when required.

It must not merely explain how to apply if a supported AI submission flow can be integrated safely.

### Example: teaching staff leave

Teaching staff: "I need leave for tomorrow."

The assistant must resolve the authenticated teaching staff member's actual leave application capability. It must collect the required leave type, date range, reason, and other mandatory fields according to the existing workflow.

It must submit the request through the correct staff-leave service only when the user is authorized and the required information is valid.

Never route staff leave to student hostel leave, or vice versa.

If a required workflow does not exist, state that the operation is not yet available through AI and identify the supported existing route. Do not simulate a successful submission.

### Other supported actions

Apply the same principles to all existing, authorized operations, including relevant academic calendar workflows, hostel operations, campus facilities, timetable workflows, notifications, student services, staff services, and administrative management.

For approval workflows, enforce the actual approver role and scope. The requester must not approve their own request unless the existing policy explicitly allows it.

## PHASE 8 — Fix conversation memory and response association

Every user message must have its own request/turn identifier, selected capability, tool execution record, and final response.

Ensure that:

- Every answer corresponds to the correct current request.
- An old result cannot be reused as the answer to an unrelated query.
- Conversation context is used only for genuine follow-up resolution.
- Concurrent requests cannot overwrite each other's results.
- Failed requests never silently display an earlier successful response.
- The frontend associates asynchronous responses with the correct request.
- Tool errors and timeouts produce explicit, accurate messages.
- A follow-up such as "show me its details" resolves the correct previous entity.
- A new request such as "now show the timetable" executes the timetable operation independently.

Store sufficient execution metadata for debugging without unnecessarily retaining sensitive user content.

## PHASE 9 — Design clean, trustworthy answers

Keep ordinary answers concise and useful. For data-heavy queries, use structured lists or compact tables where appropriate.

Do not expose internal capability identifiers, raw JSON, repeated source headings, debug latency, internal database IDs, or implementation terminology in normal responses.

For a staff-list query, return the relevant staff names and permitted details, not workload analytics for a different category.

For a timetable query, return the correct timetable for the requested academic scope, or ask for the department, semester, division, or academic year if required.

For configuration queries, return only authorized non-secret settings.

For capability questions, describe available operations rather than returning a long generic marketing list.

Keep source attribution when it helps the user understand where information came from, but never use a source label as a substitute for the actual answer.

## PHASE 10 — Mandatory role-based testing

Create automated tests for capability resolution, authorization, data retrieval, conversation context, and action execution.

Use the actual role and position definitions from the codebase. Include at least the following scenarios wherever those roles and capabilities exist.

### Super Administrator

- "Hi" returns a greeting rather than a capability dump.
- "What can you do?" lists only genuinely implemented, authorized capabilities.
- "List students" returns actual authorized student records.
- "How many students are registered?" returns a count derived from the authoritative query.
- "Show teaching staff" returns teaching staff.
- "Show non-teaching staff" returns non-teaching staff.
- "Give me the timetable" returns the appropriate timetable or asks for the required academic scope.
- "Show system configuration" retrieves actual authorized, non-secret settings.
- "Any new notifications?" retrieves the appropriate real notification records.
- An unrelated subsequent question never returns the previous notification response.

### Student

- Can ask about their own profile, timetable, attendance, fees, notifications, and other genuinely authorized student features.
- Can request a hostel leave application only if the applicable workflow exists and is available to that student.
- Cannot retrieve another student's private information.
- Cannot execute administrator or staff-only operations.

### Teaching Staff

- Can retrieve assigned classes, subjects, timetable, attendance, assignments, and other implemented capabilities permitted to that staff member.
- Can initiate a leave application if the real staff-leave workflow is available.
- Cannot use student hostel leave workflows in place of staff leave.
- Cannot access another department's restricted data without permission.

### Non-Teaching Staff

- Can access capabilities applicable to their actual position and responsibilities.
- Position-specific tools remain inaccessible to unrelated positions.
- A query for non-teaching staff never returns teaching staff workload data.

### HOD, Dean, and other authorized approvers

- Can retrieve data within their actual academic scope.
- Can perform only the approval, publication, or management operations assigned to their role.
- Approval and publication workflows preserve their existing state transitions and audit trail.

### Cross-role security

Attempt unauthorized operations directly against the backend, not just through the chat UI. Verify that authorization cannot be bypassed by prompt wording, tool arguments, manipulated role fields, stale tokens, or conversation context.

## PHASE 11 — End-to-end browser verification

Use the real running application and database. Execute the tests in an authenticated browser session.

At minimum, run this sequential conversation:

1. "hii"
2. "What features can I use?"
3. "Give me the list of students."
4. "Give me the list of non-teaching staff."
5. "Give me the teaching staff list."
6. "Give me the timetable."
7. "Any new notifications?"
8. "Give me the system configuration."
9. "Show me the details of the first non-teaching staff member."

Verify each selected tool, API request, authorization decision, returned data type, response contents, and rendered message. Test rapid consecutive requests and errors as well.

Then test real action flows for student hostel leave and teaching staff leave if the corresponding backend workflows exist. Complete the confirmation process in the test environment and verify actual persisted status, notifications, and audit records.

Do not create fake production records, reset the database, alter existing user credentials, or claim a successful action based only on a generated response.

## PHASE 12 — Preserve existing functionality and report actual results

- Preserve existing users, credentials, database records, IDs, academic data, financial transactions, notifications, and history.
- Do not reset or reseed the database.
- Do not bypass authentication, authorization, or approval workflows.
- Do not remove existing AI tools that already work.
- Preserve campus navigation and its working routing integration.
- Reuse existing business services instead of duplicating business logic.
- Keep changes focused on the AI architecture and the integrations genuinely required to make supported capabilities work.
- Run the production build, automated tests, and real browser regression tests.
- Fix regressions caused by the implementation.

At completion, report:

1. The confirmed root cause of each observed failure.
2. The files and services changed.
3. The authoritative capability registry and authorization strategy.
4. The tools and data sources used for each tested query.
5. Which read and write operations are actually supported.
6. Which workflows remain unavailable and why.
7. The automated test and browser-test results.
8. Any remaining limitations.

Do not mark this task complete just because the prompt changed, the build passed, or one example worked. Completion requires verified role-specific information retrieval, correct tool routing, secure action execution, and regression testing.
</USER_REQUEST>
<ADDITIONAL_METADATA>
The current local time is: 2026-10-09T19:41:23+05:30.

The user's current state is as follows:
Active Document: /Users/mahindrachoudhary/UniHub/backend/services/aiGatewayService.js (LANGUAGE_JAVASCRIPT)
Cursor is on line: 1
Other open documents:
- /Users/mahindrachoudhary/UniHub/backend/services/aiGatewayService.js (LANGUAGE_JAVASCRIPT)
- /Users/mahindrachoudhary/UniHub/backend/services/aiToolRegistry.js (LANGUAGE_JAVASCRIPT)
- /Users/mahindrachoudhary/UniHub/backend/scripts/test_ai_intelligence_suite.js (LANGUAGE_JAVASCRIPT)
Running terminal commands:
- opencode (in /Users/mahindrachoudhary/UniHub, running for 6h12m56s)
</ADDITIONAL_METADATA>
<USER_SETTINGS_CHANGE>
The user changed setting `Model Selection` from Gemini 3.8 Flash (Medium) to Claude Sonnet 4.6 (Thinking). No need to comment on this change if the user doesn't ask about it. If reporting what model you are, please use a human readable name instead of the exact string.
</USER_SETTINGS_CHANGE>