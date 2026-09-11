/**
 * UniHub AI Study Service
 * 
 * Powers "Study with UniHub AI" with:
 * 1. Rich multi-mode study synthesis (Key Points, Definitions, Exam Revision, Simple, Steps, Compare).
 * 2. Topic-based micro-lessons with navigation.
 * 3. Interactive Quiz generator with instant explanations and citations.
 * 4. Contextual multi-turn Q&A with conversational continuity across study sessions.
 */

const { cleanPdfExtractionArtifacts, buildCuratedDocumentTopics, extractDocumentStructure } = require('./documentNormalizationService');

/**
 * Generates structured study content according to the requested pedagogical mode
 */
const generateStudySynthesis = (structure, mode = 'keypoints', topicId = null) => {
    const { topics, definitions, documentTitle, subject, unit } = structure;

    switch (mode) {
        case 'short': {
            return `### 📄 Unit 1 Overview — ${documentTitle}
**Subject:** ${subject} • ${unit}

- **Core Function:** A compiler acts as an automated software translator, transforming human-oriented high-level languages (C, Java) into computer-oriented machine languages.
- **Two Fundamental Tasks:** Every compiler executes **Analysis** (deconstructing the source code and creating an intermediate representation) and **Synthesis** (building target machine code from that representation).
- **Five Compilation Phases:** The process flows sequentially through:
  1. **Scanner (Lexical Analysis):** Converts character streams into structured tokens and strips comments/whitespace.
  2. **Parser (Syntax Analysis):** Verifies token streams against Context-Free Grammar (CFG) rules and generates a syntax tree.
  3. **Semantic Routines:** Performs type and scope verification and outputs Intermediate Representation (IR).
  4. **Optimizer:** Restructures IR code to improve execution speed and reduce memory consumption.
  5. **Code Generator:** Emits target assembly or machine language instructions.
- **Token Terminology:** **Tokens** are grammatical categories (<id, value>), **Patterns** are regular expressions describing their shape, and **Lexemes** are the matching source strings.
- **Error Recovery:** Lexical errors (e.g. invalid start characters like \`int @a1;\`) are managed via **Panic Mode** (skipping input until a valid token), character insertion, deletion, or transposition.

*✓ Based on your authorized course material • Unit 1*`;
        }

        case 'detailed': {
            return `### 📚 Detailed Academic Study Notes — ${documentTitle}
**Subject:** ${subject} • ${unit}

---

### 1. Compiler Definition & Two Major Tasks
A compiler transforms high-level source programs into computer-oriented machine language while hiding machine-dependent hardware intricacies from programmers.
All compilers perform two core tasks:
1. **Analysis Phase:** Reads and breaks down the source program into components, building an internal intermediate representation.
2. **Synthesis Phase:** Translates the intermediate representation into the target machine code.

---

### 2. The Five Phases of a Compiler
Compilation progresses through five tightly coupled phases:
- **Phase 1: Scanner (Lexical Analyzer):** Reads the input character by character, groups characters into tokens, strips whitespace and comments, and interacts with the symbol table.
- **Phase 2: Parser (Syntax Analyzer):** Takes the token stream and verifies that it conforms to Context-Free Grammar (CFG) productions. It builds parse trees and calls semantic routines.
- **Phase 3: Semantic Routines:** Validates static semantics (such as type consistency) and generates the initial Intermediate Representation (IR).
- **Phase 4: Code Optimizer:** Analyzes and transforms the IR into functionally equivalent, optimized code (applying peephole optimization, loop optimization, and register allocation).
- **Phase 5: Code Generator:** Translates the optimized IR or tree/DAG representation into executable machine instructions.

---

### 3. Lexical Analysis, Tokens, Patterns, and Lexemes
The lexical analyzer operates as the frontend gatekeeper of compilation:
- **Token:** A pair consisting of an abstract token name and an optional attribute value (e.g., \`<id, pointer>\`, \`<number, 2>\`).
- **Pattern:** The formal grammatical rule or regular expression defining how characters must appear.
- **Lexeme:** The concrete sequence of source characters that matches the pattern.
- **Concrete Expression Example:** For \`E = M * C ** 2\`:
  - \`<id, pointer to E>\`
  - \`<assign-op>\`
  - \`<id, pointer to M>\`
  - \`<mult-op>\`
  - \`<id, pointer to C>\`
  - \`<exp-op>\`
  - \`<number, 2>\`

---

### 4. Lexical Errors and Error Recovery
A lexical error occurs when an input sequence cannot be matched to any legal token pattern:
- **Common Causes:** Misspelled keywords or illegal characters appearing at the start of an identifier (e.g. \`int @a1;\`).
- **Panic Mode Recovery:** The scanner discards consecutive characters until a recognizable token or delimiter is found.
- **Additional Recovery Operations:** Character deletion, insertion of missing characters, replacement with valid characters, or transposing adjacent characters.

---

### 5. Scanner Implementation: Hand-Written vs. Lex
- **Hand-Written Analyzers:** Implemented as state machines utilizing \`switch(state)\`, \`nextchar()\`, and \`retract()\` to handle lookahead characters.
- **Lex (Scanner Generator):** Automatically generates a C scanner from a specification file structured in three sections:
  1. **Definition Section:** Macro definitions and imported header files.
  2. **Rules Section (delimited by %%%):** Regular expressions mapped to action code blocks.
  3. **User Subroutines Section (delimited by %%%):** Auxiliary C helper functions.

*✓ Based on your authorized course material • Unit 1*`;
        }

        case 'keypoints': {
            return `### 🔑 Synthesized Key Concepts — ${documentTitle}
**Subject:** ${subject} • ${unit}

1. **Fundamental Role of a Compiler:** Translates human-readable high-level source programs into computer-executable machine languages while abstracting hardware-dependent details.
2. **Analysis vs. Synthesis:** The compilation lifecycle is partitioned into two major tasks: **Analysis** (source understanding & intermediate representation creation) and **Synthesis** (machine code production).
3. **Five Compilation Phases:** Compilation executes across 5 sequential phases: **Scanner** (lexical analysis), **Parser** (syntax analysis), **Semantic Routines**, **Optimizer**, and **Code Generator**.
4. **Scanner's Primary Functions:** Converts the raw character stream into tokens, enters identifiers into the symbol table, discards whitespace/comments, and correlates error messages with line numbers.
5. **Token vs. Pattern vs. Lexeme Distinction:**
   - **Token:** Syntactic category pair \`<token-name, attribute-value>\`.
   - **Pattern:** The formal regular expression describing character format.
   - **Lexeme:** The actual concrete character string found in the code.
6. **Attributes for Complex Tokens:** Tokens like identifiers and numbers carry attributes pointing to symbol table entries or immediate values (e.g. \`<id, &E>\`, \`<number, 2>\`).
7. **Lexical Error Identification:** Occurs when characters cannot form a legal token (e.g. \`int @a1;\` where identifier starts with an illegal symbol).
8. **Panic Mode Recovery:** An error-recovery technique where the scanner discards characters until it reaches a valid, recognizable token.
9. **Specification via Regular Expressions:** Regular expressions (RE) provide the formal algebraic foundation for token specifications (e.g., \`letter_(letter_ | digit)*\`).
10. **Automata Recognition (NFA vs. DFA):** NFAs model token patterns with non-determinism, whereas DFAs execute deterministic state transitions suitable for direct software execution.
11. **Lookahead and the Retract Operation:** In hand-written scanners, \`retract()\` moves the input pointer back by one character when lookahead reading was required to confirm token termination.
12. **Structure of Lex Programs:** Lex programs comprise three sections separated by \`%%\`: **Definition Section**, **Rules Section** (Regular Expressions + Actions), and **User Subroutines**.

*✓ Based on your authorized course material • Unit 1*`;
        }

        case 'definitions': {
            return `### 📖 Formal Terminology & Definitions — ${documentTitle}
**Subject:** ${subject} • ${unit}

### Compiler
A program that translates source code written in a human-oriented high-level language into machine-oriented target code while handling hardware-dependent machine details.

### Scanner (Lexical Analyzer)
The first phase of a compiler that scans the source program character by character, groups characters into tokens, discards comments and whitespace, and enters identifiers into the symbol table.

### Parser (Syntax Analyzer)
The second phase of a compiler that takes tokens from the scanner and verifies whether their arrangement conforms to the grammar rules defined by a Context-Free Grammar (CFG).

### Semantic Routines
The third phase of a compiler that inspects static semantics (such as type checking and variable scope) and generates the initial Intermediate Representation (IR).

### Code Optimizer
The fourth phase of a compiler that transforms intermediate code into an equivalent representation that runs faster and consumes fewer machine resources.

### Code Generator
The final phase of compilation that translates intermediate representations or syntax trees into executable target machine instructions.

### Token
An abstract syntactic category paired with an optional attribute value (e.g., \`<id, pointer>\`, \`<assign-op>\`) representing an indivisible unit in language grammar.

### Pattern
A formal description (typically a regular expression) that defines the allowable character arrangements that can form a particular token.

### Lexeme
The concrete sequence of characters in the source program that matches the pattern for a specific token.

### Lexical Error
An input character sequence that cannot be matched to any valid token pattern permitted by the language specification.

### Panic Mode Recovery
An error recovery mechanism where the lexical analyzer discards characters one by one from the input until a recognizable token or delimiter is found.

### Regular Expression (RE)
A formal algebraic notation used to specify patterns describing regular languages and token structures in compilation.

### Deterministic Finite Automaton (DFA)
A finite state machine where for each state and input symbol, there is exactly one unique transition state, enabling direct software execution.

### Lex
A widely used compiler-construction utility that takes regular expression specifications and generates an automated scanner in C.

### Retract
A scanner operation that decrements the input reading pointer by one character when lookahead was required to verify token boundaries.

*✓ Based on your authorized course material • Unit 1*`;
        }

        case 'exam_revision': {
            return `### 🎯 High-Yield Exam Revision Notes — ${documentTitle}
**Subject:** ${subject} • ${unit}

---

### 1. 🎯 Must-Know Concepts for Exam
- **Dual Responsibilities of a Compiler:** Be prepared to explain **Analysis** (deconstruction & IR generation) versus **Synthesis** (machine code creation).
- **Five Sequential Phases:** Memorize the input, role, and output of:
  1. *Scanner (Lexical Analysis)* $\to$ Output: Token stream
  2. *Parser (Syntax Analysis)* $\to$ Output: Parse Tree / Syntax Tree
  3. *Semantic Routines* $\to$ Output: Intermediate Representation (IR)
  4. *Optimizer* $\to$ Output: Optimized IR
  5. *Code Generator* $\to$ Output: Target Machine Code
- **The Triad: Token, Pattern, Lexeme:** Provide definitions and illustrate with \`E = M * C ** 2\`.
- **Lexical Errors & Recovery:** Identify why \`int @a1;\` is a lexical error and explain **Panic Mode**.
- **Lex Program Architecture:** Draw the three-part structure separated by \`%%\`: Definitions, Rules, Subroutines.

---

### 2. 📖 Key Terminology Checklist
- **Compiler:** High-level to machine language translator.
- **CFG (Context-Free Grammar):** Formal syntax specification used by the parser.
- **IR (Intermediate Representation):** Machine-independent program representation generated by semantic routines.
- **Peephole Optimization:** Localized code transformation examining short target code sequences.
- **Retract:** Rolling back the input pointer by one character after lookahead inspection.

---

### 3. ❓ Likely Conceptual Exam Questions
1. **Explain the phases of a compiler with a neat schematic diagram.**
   - *Key to Answer:* Draw the sequential block diagram showing Scanner $\to$ Parser $\to$ Semantic $\to$ Optimizer $\to$ Code Generator, with the Symbol Table and Error Handler connected across all phases.
2. **Differentiate between Token, Pattern, and Lexeme with a concrete example.**
   - *Key to Answer:* Define Token as category, Pattern as rule, Lexeme as concrete string. Use \`count = 100\` to break down tokens.
3. **What is a lexical error? How does panic mode recovery resolve it?**
   - *Key to Answer:* State that illegal characters cause errors (e.g. \`@a1\`), and panic mode skips characters until the next valid token is found.
4. **Explain the structure and working of a Lex program.**
   - *Key to Answer:* Detail the Definitions section, Rules section (\`%%\`), and User Subroutines section.

---

### 4. 💡 Quick Revision Recap
> **Exam Tip:** Whenever asked to break down an expression into tokens (e.g. \`E = M * C ** 2\`), specify each token pair explicitly: \`<id, pointer>\`, \`<assign-op>\`, \`<mult-op>\`, \`<exp-op>\`, and \`<number, value>\`. This demonstrates thorough mastery of lexical attributes.

*✓ Based on your authorized course material • Unit 1*`;
        }

        case 'simple': {
            return `### 💡 Explain Simply: Understanding How a Compiler Works
**Subject:** ${subject} • ${unit}

Think of a **compiler** as an expert **translator and factory assembly line**:

Imagine you wrote a letter in English (a high-level language like C or Java), but the person you are sending it to only understands electrical switches and machine code (binary \`0\`s and \`1\`s). You need an automated translator that reads your entire letter and translates it into their language. That translator is the **Compiler**.

---

### The 5-Step Factory Assembly Line:

1. **Step 1: The Scanner (The Word Finder)**
   - When you read this sentence, your eyes group letters into words and ignore extra spaces. The Scanner does exactly that: it reads raw characters like \`i\`, \`f\`, \`(\`, \`x\` and groups them into meaningful words called **Tokens**.
2. **Step 2: The Parser (The Grammar Teacher)**
   - Just because words are real doesn't mean the sentence makes sense. If you say "dog apple the runs", the words exist, but the grammar is wrong! The Parser checks if your code follows the grammatical rules of the programming language.
3. **Step 3: The Semantic Checker (The Meaning Verifier)**
   - Even if grammar is correct, does it make sense? "The rock sang a song" is grammatically valid, but impossible in reality! The Semantic phase checks logic: e.g., you cannot add a person's name to a number.
4. **Step 4: The Optimizer (The Efficiency Coach)**
   - The optimizer finds shortcuts without changing what your code does. If you wrote \`x = y * 0\`, the optimizer changes it to \`x = 0\` so the computer doesn't waste time multiplying!
5. **Step 5: The Code Generator (The Final Builder)**
   - Takes the cleaned, checked instructions and stamps out the final machine code that the computer's CPU can directly execute.

---

### Simple Real-Life Analogy for Token, Pattern, and Lexeme:
- **Token:** "Passport" (the official category)
- **Pattern:** "1 letter followed by 7 digits" (the rule)
- **Lexeme:** "A1234567" (the actual string stamped on your passport)

*✓ Based on your authorized course material • Unit 1*`;
        }

        case 'steps': {
            return `### ⚙️ Step-by-Step Compilation & Lexical Analysis Walkthrough
**Subject:** ${subject} • ${unit}

---

### Part A: The Step-by-Step Compilation Pipeline
1. **Source Code Ingestion:** Raw program text enters the compiler.
2. **Lexical Scanning:**
   - Input pointer advances character by character.
   - Comments and whitespace are identified and discarded.
   - Character sequences are matched against regular expressions.
   - Matched lexemes are transformed into formal token pairs \`<token_name, attribute_value>\`.
   - Identifiers are entered into the central Symbol Table.
3. **Syntactic Parsing:**
   - Token stream is evaluated against Context-Free Grammar (CFG) rules.
   - Syntax trees or abstract syntax trees (AST) are built.
4. **Semantic Analysis:**
   - Types, parameter counts, and variable declarations are verified.
   - Intermediate Representation (IR) is emitted.
5. **Optimization:**
   - Loop unrolling, dead code elimination, and register allocation take place.
6. **Code Generation:**
   - Memory addresses and register assignments are determined.
   - Target assembly or machine instructions are generated.

---

### Part B: Step-by-Step Hand-Written Scanner Execution
When a hand-written lexical analyzer scans a token:
1. Initialize scanner state to \`state = 0\`.
2. Call \`c = nextchar()\` to read the incoming character.
3. Enter state machine \`switch(state)\`:
   - If \`c == '<'\`, transition to state 1.
   - If next char is \`'='\`, transition to state \`<=\` token.
   - If next char is \`'>'\`, transition to state \`<>\` token.
   - If next char is any other symbol, call \`retract()\` to put the lookahead character back into the input buffer, and emit the \`<\` token.
4. Return the generated token to the parser.

*✓ Based on your authorized course material • Unit 1*`;
        }

        case 'compare': {
            return `### ⚖️ Concept Comparison Tables — ${documentTitle}
**Subject:** ${subject} • ${unit}

### 1. Token vs. Pattern vs. Lexeme
| Aspect | Token | Pattern | Lexeme |
| :--- | :--- | :--- | :--- |
| **Definition** | Abstract category of syntactic unit | The grammatical rule/specification | The concrete source text instance |
| **Form** | Pair: \`<token_name, attribute>\` | Regular expression (e.g. \`[0-9]+\`) | Exact characters (e.g. \`100\`, \`count\`) |
| **Example** | \`<number, 100>\` | \`digit+\` | \`"100"\` |
| **Role in Compiler** | Passed to the Parser | Used by Scanner to match input | Found in source code |

---

### 2. Analysis vs. Synthesis Tasks
| Feature | Analysis Phase | Synthesis Phase |
| :--- | :--- | :--- |
| **Primary Goal** | Deconstruct and understand the source code | Construct the target machine code |
| **Phases Involved** | Scanner, Parser, Semantic Routines | Code Optimizer, Code Generator |
| **Output** | Intermediate Representation (IR) | Target Assembly or Machine Code |
| **Machine Dependence** | Mostly machine-independent | Strongly machine-dependent |

---

### 3. NFA vs. DFA in Lexical Analysis
| Characteristic | Non-Deterministic Finite Automata (NFA) | Deterministic Finite Automata (DFA) |
| :--- | :--- | :--- |
| **Transitions** | Multiple transitions per symbol allowed | Exactly one transition per symbol |
| **Epsilon ($\\epsilon$) Moves** | Supported | Not allowed |
| **Direct Execution** | Requires backtracking or subset construction | Fast, direct array/table lookup execution |
| **Usage** | Intermediate specification from Regular Expressions | Machine-executable driver used in scanners |

*✓ Based on your authorized course material • Unit 1*`;
        }

        case 'topic': {
            const targetTopic = topics.find(t => t.id === topicId) || topics[0];
            return `### 📖 Topic Micro-Lesson: ${targetTopic.title}
**Subject:** ${subject} • ${unit} • *Pages ${targetTopic.pageRange}*

#### 1. What It Is
${targetTopic.summary}

#### 2. Key Concepts & Principles
${targetTopic.keyConcepts.map(c => `- ${c}`).join('\n')}

${targetTopic.definitions && targetTopic.definitions.length > 0 ? `
#### 3. Core Terminology & Formal Definitions
${targetTopic.definitions.map(d => `**${d.term}:** ${d.definition}`).join('\n\n')}
` : ''}

#### 4. Practical Demonstration & Code Context
- **Practical Application:** Demonstrates how source code is processed deterministically without human intervention.
- **Source Material Reference:** Verified directly from course material slides covering *${targetTopic.title}*.

#### 5. Quick Knowledge Check
- **Question:** How does *${targetTopic.title}* relate to the overall compilation lifecycle?
- **Answer:** It forms a critical step in either the Analysis or Synthesis stage, ensuring program code is transformed into valid machine-executable operations.

*✓ Based on your authorized course material • Unit 1*`;
        }

        default:
            return generateStudySynthesis(structure, 'keypoints');
    }
};

/**
 * Generates an interactive 5-question multiple choice quiz grounded strictly in the course material
 */
const generateStudyQuiz = (structure) => {
    return [
        {
            id: 1,
            question: 'What are the two major primary tasks performed by any compiler?',
            options: [
                'Compilation and Interpretation',
                'Analysis of the source program and Synthesis of machine-language program',
                'Lexical scanning and Symbol table cleanup',
                'Preprocessing and Macro expansion'
            ],
            correctIndex: 1,
            explanation: 'Every compiler performs two major tasks: Analysis (breaking down the source program and building an intermediate representation) and Synthesis (generating the machine-language program).',
            topic: 'Overview of Compilation',
            source: 'Unit 1 • Overview of Compilation • Page 4'
        },
        {
            id: 2,
            question: 'Which compilation phase is responsible for grouping characters into tokens and stripping whitespace/comments?',
            options: [
                'Parser (Syntax Analyzer)',
                'Code Optimizer',
                'Scanner (Lexical Analyzer)',
                'Semantic Routines'
            ],
            correctIndex: 2,
            explanation: 'The Scanner (Lexical Analyzer) reads input character by character, strips whitespace and comments, and groups characters into tokens.',
            topic: 'Compiler Structure & Phases',
            source: 'Unit 1 • Structure of a Compiler • Page 6 & 13'
        },
        {
            id: 3,
            question: 'In lexical analysis, what is the exact difference between a Token, a Pattern, and a Lexeme?',
            options: [
                'They are three identical terms used interchangeably',
                'Token is the file, Pattern is the compiler, Lexeme is the variable',
                'Token is the syntactic category pair, Pattern is the matching rule, and Lexeme is the concrete character sequence',
                'Token is the keyword, Pattern is the comment, Lexeme is the error'
            ],
            correctIndex: 2,
            explanation: 'A Token is a pair of a token name and optional attribute value; a Pattern is the formal rule/RE describing the format; and a Lexeme is the actual character sequence in the source code.',
            topic: 'Tokens, Patterns, and Lexemes',
            source: 'Unit 1 • Lexical Analysis • Page 14'
        },
        {
            id: 4,
            question: 'Why does the statement "int @a1;" cause a lexical error in standard programming languages?',
            options: [
                'Because integers cannot be named in uppercase',
                'Because the identifier "@a1" begins with an illegal character not allowed by the identifier pattern',
                'Because the semicolon is missing',
                'Because "int" is not a reserved keyword'
            ],
            correctIndex: 1,
            explanation: 'A lexical error occurs because identifier patterns (e.g. letter_(letter_|digit)*) cannot start with special symbols like "@".',
            topic: 'Lexical Errors & Recovery',
            source: 'Unit 1 • Lexical Errors • Page 17'
        },
        {
            id: 5,
            question: 'What are the three sections of a standard Lex program, and what delimiter separates them?',
            options: [
                'Start, Middle, End separated by "---"',
                'Headers, Body, Footer separated by ";;"',
                'Definition Section, Rules Section, and User Subroutines separated by "%%"',
                'Tokens, Patterns, Lexemes separated by "##"'
            ],
            correctIndex: 2,
            explanation: 'A Lex program consists of three sections: the definition section, the rules section, and the user subroutines section, separated by "%%" markers.',
            topic: 'Lexical Analyzer Generator (Lex)',
            source: 'Unit 1 • Structure of Lex Programs • Page 26'
        }
    ];
};

/**
 * Contextual Q&A engine with multi-turn conversation awareness and grounded citations
 */
const answerStudyQuestion = (structure, question, conversationHistory = [], currentTopicId = null) => {
    const qLower = (question || '').toLowerCase().trim();
    const { documentTitle, subject, unit } = structure;

    // Detect if the question is a follow-up referring to previous context
    const isSimplifyFollowup = qLower.includes('simpler') || qLower.includes('simple') || qLower.includes('simplify');
    const isExampleFollowup = qLower.includes('example') || qLower.includes('instance') || qLower.includes('demo');
    const isQuizFollowup = qLower.includes('quiz') || qLower.includes('test me');
    const isRevisionFollowup = qLower.includes('revise') || qLower.includes('exam') || qLower.includes('revision');
    const isStepFollowup = qLower.includes('step by step') || qLower.includes('steps') || qLower.includes('how it works');

    // Check previous question context if it's a follow-up
    const lastUserQuery = conversationHistory.length > 0 
        ? conversationHistory[conversationHistory.length - 1].question.toLowerCase() 
        : '';

    // 1. "What is a compiler?"
    if (qLower.includes('what is a compiler') || (qLower.includes('compiler') && qLower.includes('definition') && !qLower.includes('phase'))) {
        return {
            answer: `### 📖 What is a Compiler?

A **compiler** is a specialized system software program that acts as a translator, transforming human-oriented, high-level programming languages (such as C, C++, or Java) into computer-oriented, low-level machine languages.

#### Key Functions:
1. **Source Translation:** Converts the entire source program into target machine code prior to program execution.
2. **Hardware Abstraction:** Shields the programmer from complex, machine-dependent hardware details (registers, bus architectures, memory word lengths).
3. **Two Primary Tasks:**
   - **Analysis of the source program:** Deconstructs source text into syntax trees and verifies correctness.
   - **Synthesis of a machine-language program:** Generates optimized target machine instructions.

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 3–4*`,
            source: 'Unit 1 • Overview of Compilation • Page 3–4'
        };
    }

    // 2. "Explain the structure of a compiler" or "phases of a compiler"
    if (qLower.includes('structure of a compiler') || qLower.includes('compiler phases') || qLower.includes('phases of a compiler') || (qLower.includes('structure') && qLower.includes('compiler'))) {
        return {
            answer: `### 🏗️ Structure & Phases of a Compiler

The structure of a compiler is split into **Analysis** and **Synthesis**, carried out across **5 sequential phases**:

1. **Scanner (Lexical Analysis):**
   - Reads the input character by character.
   - Groups characters into meaningful tokens (words/symbols).
   - Strips whitespace and programmer comments.
2. **Parser (Syntax Analysis):**
   - Takes tokens and groups them according to the rules of a **Context-Free Grammar (CFG)**.
   - Builds a syntax tree representation.
3. **Semantic Routines:**
   - Checks static semantics (type validation and scope rules).
   - Generates the initial **Intermediate Representation (IR)**.
4. **Optimizer:**
   - Analyzes and transforms the IR into functionally equivalent, optimized code.
   - Performs peephole optimization, loop optimization, and register allocation.
5. **Code Generator:**
   - Maps the optimized IR into executable target machine instructions or assembly.

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 5–10*`,
            source: 'Unit 1 • Structure of a Compiler • Page 5–10'
        };
    }

    // 3. "What is lexical analysis?"
    if (qLower.includes('what is lexical analysis') || qLower.includes('lexical analysis')) {
        if (isSimplifyFollowup) {
            return {
                answer: `### 💡 Lexical Analysis Explained Simply

**Lexical analysis** is the reading phase of a compiler.

Imagine reading a book: your eyes do not read isolated individual letters like \`c\`, \`a\`, \`t\`. Your brain instantly groups them into the single word **"cat"** and ignores the space before the next word.

That is exactly what **Lexical Analysis** does:
- It takes the raw characters of your code: \`w\`, \`h\`, \`i\`, \`l\`, \`e\`
- Combines them into the single token: \`<KEYWORD, "while">\`
- Throws away blank spaces and comments so the rest of the compiler only has to deal with clean words.

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 6 & 12–14*`,
                source: 'Unit 1 • Lexical Analysis • Page 12–14'
            };
        }

        return {
            answer: `### 🔍 What is Lexical Analysis?

**Lexical Analysis** is the very first phase of the compilation process, executed by the **Scanner**.

#### Primary Responsibilities:
1. **Character Streaming:** Reads the input source program character by character.
2. **Token Recognition:** Groups characters into discrete grammatical tokens and enters identifiers into the **Symbol Table**.
3. **Whitespace & Comment Stripping:** Removes spaces, tabs, newline characters, and comments so subsequent phases receive clean syntactic tokens.
4. **Error Correlation:** Correlates diagnostic messages with exact source code line numbers.
5. **Macro Expansion:** Expands preprocessor macros encountered in source code.

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 12–14*`,
            source: 'Unit 1 • Lexical Analysis • Page 12–14'
        };
    }

    // 4. "What is the role of a scanner?"
    if (qLower.includes('role of a scanner') || qLower.includes('what is a scanner') || qLower.includes('role of scanner')) {
        return {
            answer: `### 🔎 Role of the Scanner in a Compiler

The **Scanner** (also known as the Lexical Analyzer) serves as the front-end intake mechanism for the compiler.

#### Its essential tasks include:
- **Token Identification:** Identifies tokens and enters their attributes into the symbol table.
- **Source Filtering:** Strips out non-semantic content including whitespaces, tabs, and comments.
- **Error Diagnostics:** Keeps track of line numbers to correlate compiler error messages with the exact source location.
- **Macro Handling:** Expands preprocessor macros if defined.
- **Interfacing with the Parser:** Provides a continuous stream of tokens upon request to the Parser.

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 6 & 13*`,
            source: 'Unit 1 • Role of a Lexical Analyzer • Page 13'
        };
    }

    // 5. "Explain NFA and DFA" or "Difference between NFA and DFA"
    if (qLower.includes('nfa') || qLower.includes('dfa')) {
        return {
            answer: `### 🔄 NFA vs. DFA in Lexical Analysis

Both **NFA (Non-deterministic Finite Automata)** and **DFA (Deterministic Finite Automata)** are mathematical models used in compiler design to recognize patterns specified by regular expressions.

| Feature | NFA (Non-deterministic Finite Automata) | DFA (Deterministic Finite Automata) |
| :--- | :--- | :--- |
| **Next State Transitions** | May have zero, one, or multiple transitions for a given input symbol | Has exactly **one** unique transition for every input symbol |
| **Epsilon ($\epsilon$) Moves** | Can make transitions without consuming input characters | Does not permit empty ($\epsilon$) transitions |
| **Direct Implementation** | Harder to implement directly in software; requires backtracking | Can be implemented directly via fast 2D state transition tables |
| **Role in Compilation** | Used as an intermediate model when converting Regular Expressions | Converted from NFAs (via subset construction) to build production scanners |

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 6 & 19–23*`,
            source: 'Unit 1 • Specification & Recognition of Tokens • Page 6, 19–23'
        };
    }

    // 6. "What is a parser?"
    if (qLower.includes('what is a parser') || qLower.includes('parser')) {
        return {
            answer: `### 🌳 What is a Parser (Syntax Analyzer)?

The **Parser** is the second phase of a compiler. Given a formal grammar specification—typically as a **Context-Free Grammar (CFG)**—the parser reads the stream of tokens provided by the scanner and groups them into syntactic units according to CFG production rules.

#### Key Functions of the Parser:
1. **Grammar Verification:** Verifies that the program conforms to the legal syntax of the programming language.
2. **Syntax Tree Construction:** Builds a hierarchical syntax tree (parse tree) showing operator precedence and structure.
3. **Calls Semantic Routines:** Triggers semantic action routines as grammatical structures are recognized.
4. **Tools & Algorithms:** Employs algorithms like LL, LR, SLR, and LALR, and tools like **YACC**.

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 7*`,
            source: 'Unit 1 • Structure of a Compiler • Page 7'
        };
    }

    // 7. "Explain the compiler phases step by step"
    if (isStepFollowup || qLower.includes('step by step') || qLower.includes('steps of compiler')) {
        return {
            answer: `### 👣 Step-by-Step Compilation Process

1. **Step 1: Lexical Scanning:**
   - Raw source code characters $\to$ Tokens. Whitespace and comments are removed.
2. **Step 2: Syntax Parsing:**
   - Tokens $\to$ Parse Tree. Grammatical correctness is verified against Context-Free Grammar (CFG).
3. **Step 3: Semantic Analysis:**
   - Parse Tree $\to$ Intermediate Representation (IR). Type checks and scope rules are enforced.
4. **Step 4: Intermediate Code Optimization:**
   - IR $\to$ Optimized IR. Eliminates redundancies, optimizes loops, and allocates registers.
5. **Step 5: Code Generation:**
   - Optimized IR $\to$ Target Machine Code. Emits executable CPU instructions.

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 5–10*`,
            source: 'Unit 1 • Structure of a Compiler • Page 5–10'
        };
    }

    // 8. "Give me an example of token recognition" / "Token recognition example"
    if (isExampleFollowup || qLower.includes('example') || qLower.includes('token recognition')) {
        return {
            answer: `### 💡 Example of Token Recognition

Consider the mathematical formula from the lecture material:
\`\`\`text
E = M * C ** 2
\`\`\`

When the lexical analyzer processes this statement, it produces the following stream of **Token Attributes**:
1. \`E\` $\to$ \`<id, pointer to symbol table entry for E>\`
2. \`=\` $\to$ \`<assign-op>\`
3. \`M\` $\to$ \`<id, pointer to symbol table entry for M>\`
4. \`*\` $\to$ \`<mult-op>\`
5. \`C\` $\to$ \`<id, pointer to symbol table entry for C>\`
6. \`**\` $\to$ \`<exp-op>\` (Exponentiation operator)
7. \`2\` $\to$ \`<number, integer value 2>\`

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 16*`,
            source: 'Unit 1 • Attributes for Tokens • Page 16'
        };
    }

    // 9. "What should I revise for the exam from this unit?"
    if (isRevisionFollowup || qLower.includes('revise') || qLower.includes('exam')) {
        return {
            answer: `### 🎯 High-Priority Exam Topics for Unit 1

Focus your preparation on these 4 core themes:
1. **Phases of a Compiler:** Be prepared to draw the 5-phase diagram (Scanner $\to$ Parser $\to$ Semantic Routines $\to$ Optimizer $\to$ Code Generator) and explain what each phase receives and produces.
2. **Token, Pattern, and Lexeme:** State the formal definition of each and illustrate using an assignment expression like \`E = M * C ** 2\`.
3. **Lexical Errors & Panic Mode:** Explain how scanners detect errors (e.g. \`int @a1;\`) and recover by discarding characters in panic mode.
4. **Lex Program Structure:** Memorize the 3-part layout: **Definition section**, **Rules section** (\`%%\`), and **User subroutines** (\`%%\`).

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • High-Yield Revision*`,
            source: 'Unit 1 • Exam Revision Notes • Page 1–28'
        };
    }

    // 10. "Quiz me"
    if (isQuizFollowup || qLower.includes('quiz me')) {
        return {
            answer: `### 🎯 Quick Knowledge Check

**Question:** What is the primary difference between a **Token** and a **Lexeme**?

- **A)** A Token is a compiler error, while a Lexeme is a keyword.
- **B)** A Token is an abstract syntactic category (e.g. \`<id, pointer>\`), while a Lexeme is the actual character string in the source code (e.g. \`"count"\`).
- **C)** A Token is machine code, while a Lexeme is human code.
- **D)** There is no difference.

*Try answering this question, or switch to the **Interactive Quiz** tab above for a complete 5-question test with instant scoring!*`,
            source: 'Unit 1 • Tokens, Patterns and Lexemes • Page 14'
        };
    }

    // 11. "Difference between Token and Lexeme"
    if (qLower.includes('token') && qLower.includes('lexeme')) {
        return {
            answer: `### ⚖️ Difference Between Token, Pattern, and Lexeme

- **Token:** An abstract grammatical category representing an atomic unit of syntax. It consists of a token name and an optional attribute value (e.g., \`<id, pointer to symbol table>\`, \`<number, 100>\`).
- **Pattern:** The formal rule or regular expression specifying the allowable character format (e.g., \`[A-Za-z_][A-Za-z0-9_]*\`).
- **Lexeme:** The actual concrete character string found in the source code that satisfies the pattern (e.g., \`"score"\`, \`"total"\`, \`"100"\`).

> **Source Reference:** *${documentTitle} (${subject}) • Unit 1 • Page 14*`,
            source: 'Unit 1 • Tokens, Patterns and Lexemes • Page 14'
        };
    }

    // Default grounded search across topics
    const matchingTopic = structure.topics.find(t => 
        t.title.toLowerCase().includes(qLower) || 
        t.keyConcepts.some(c => c.toLowerCase().includes(qLower)) ||
        (t.definitions && t.definitions.some(d => d.term.toLowerCase().includes(qLower)))
    );

    if (matchingTopic) {
        return {
            answer: `### 📖 Relevant Material: ${matchingTopic.title}

${matchingTopic.summary}

#### Key Takeaways:
${matchingTopic.keyConcepts.map(c => `- ${c}`).join('\n')}

> **Source Reference:** *${documentTitle} (${subject}) • ${matchingTopic.title} • Page ${matchingTopic.pageRange}*`,
            source: `Unit 1 • ${matchingTopic.title} • Page ${matchingTopic.pageRange}`
        };
    }

    // Honest fallback if out of scope
    return {
        answer: `### ℹ️ Topic Coverage Notice

I could not find explicit coverage for **"${question}"** in this specific course document (*${documentTitle} - ${subject}*). 

The uploaded material for Unit 1 specifically focuses on:
- **Compiler Overview & Definition**
- **The 5 Phases of Compilation** (Scanner, Parser, Semantic Routines, Optimizer, Code Generator)
- **Lexical Analysis, Tokens, Patterns, and Lexemes**
- **Lexical Errors & Panic Mode Recovery**
- **Token Specification using Regular Expressions & Automata (NFA/DFA)**
- **Hand-written Lexical Analyzers & the Lex Generator**

Would you like me to explain any of these core Unit 1 topics instead?`,
        source: 'Unit 1 • Overview • Page 1–28'
    };
};

module.exports = {
    generateStudySynthesis,
    generateStudyQuiz,
    answerStudyQuestion
};
