# Phase 3 Verification - LLM Integration Audit Update

## `/lib/game` - Prompt Engine

### [✅ OPERATIONAL] [promptEngine.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/game/promptEngine.ts)

**Category:** Engine (Game Logic / AI Integration)  
**Responsibility Summary:** Compiles deterministic, context-isolated prompts for the LLM narrator by extracting visible game state and engine directives.

**Verification Status:** ✅ Fully Operational (Phase 3 Verified)

**How This File Fits Into the System**

- **Problem Solved:** Ensures the AI narrator sees only validated, relevant game state and receives explicit engine guidance for rejected actions.
- **Layer:** Engine (Authoritative)
- **Why It Exists Separately:** Decouples prompt generation logic from LLM invocation, enabling deterministic testing and context control.

**Who Uses This File**

- **Imported By:** `lib/llm/narratorService.ts`
- **Called By:** AI Chat API (`app/api/chat/route.ts`)
- **Authority:** Read-only view generator (does NOT mutate state)

**Full Function Breakdown**

- **compilePrompt(state: GameState, actorId: string, engineDirective?: EngineDirective)**:
  - **What it does:** Builds the LLM input string from current game state, scoped to the acting player's scene.
  - **Inputs:** GameState, actorId (entity ID), optional engineDirective for rejected actions.
  - **Outputs:** String prompt containing system instructions, scene context, entities, world events, and directives.
  - **Side effects:** None (pure function).
  - **Type:** Deterministic.
  - **Context Scope:**
    - ✅ Current scene details (name, description, goal, danger)
    - ✅ Proximal entities (active + destroyed, filtered by locationId)
    - ✅ Connected scene names (for travel proposal)
    - ✅ World events (last 5 only)
    - ❌ Hidden state (other players' scenes, future nodes, private data)

**Engine Authority Check**

- **Mutates State?** No.
- **Requests Signals?** No.
- **Reads State?** Yes (read-only).
- **AI Control:** Never. This generates the VIEW for the AI, not the DECISION.

**Phase 3 Verification Results**

- **Test 3.1 (Engine Directive):** PASS - Directives correctly injected as `[ENGINE DIRECTIVE]` blocks.
- **Test 3.2 (Multiplayer Isolation):** PASS - Prompts scoped strictly to actor's current scene.
- **Test 3.3 (Context Control):** PASS - Destroyed entities visible, world events included, hidden state excluded.
- **Test 3.5 (Determinism):** PASS - Identical prompts for identical state.

**Guarantees**

- **Determinism:** Given the same state + actorId + directive, output is always identical.
- **Privacy:** Players in different scenes never see each other's context.
- **Authority:** Prompt reflects engine truth, not AI invention.

**Known Edge Cases**

- **Empty World Events:** If `campaignSeed.worldEvents` is empty, the history section is omitted (expected).
- **Adjacent Scene Visibility:** Scene NAMES are visible for travel proposals, but not their internal contents.

**Safe Modification Notes**

- **Safe to change:** System instructions, prompt formatting, context filtering logic.
- **Dangerous to change:** Exposing hidden state (other scenes, private goals), removing engine directive injection.
- **Breaks Engine Authority?** Only if directives are ignored or hidden state is leaked.
- **Multiplayer Desync?** Yes, if context isolation is broken.

---

## `/lib/llm` - LLM Orchestration

### [✅ OPERATIONAL] [orchestrator.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/llm/orchestrator.ts)

**Category:** Integration (AI SDK / External Services)  
**Responsibility Summary:** Provider-agnostic adapter for LLM interactions using Vercel AI SDK.

**Verification Status:** ✅ Fully Operational (Phase 3 Verified)

**How This File Fits Into the System**

- **Problem Solved:** Centralizes LLM provider configuration and API calls, enabling easy switching between OpenAI/Gemini.
- **Layer:** Integration
- **Why It Exists Separately:** Isolates external dependency (AI SDK) from game logic.

**Who Uses This File**

- **Imported By:** `lib/llm/narratorService.ts`
- **Called By:** Narrator service during narration generation.
- **Authority:** No authority (pure I/O adapter).

**Full Function Breakdown**

- **LLMOrchestrator.generateNarration(prompt: string)**:

  - **What it does:** Sends prompt to selected LLM provider, returns full text response.
  - **Inputs:** Prompt string.
  - **Outputs:** Generated narration text (including `__SIGNALS__` block).
  - **Side effects:** External API call.
  - **Type:** Non-deterministic (LLM output varies).

- **LLMOrchestrator.streamNarration(prompt: string)**:
  - **What it does:** Streams LLM response in chunks.
  - **Inputs:** Prompt string.
  - **Outputs:** ReadableStream of text chunks.
  - **Side effects:** External API call.
  - **Type:** Non-deterministic.

**Engine Authority Check**

- **Mutates State?** No.
- **Requests Signals?** No (the AI does, but this is just transport).
- **Reads State?** No.
- **AI Control:** Never. This is infrastructure.

**Configuration**

- **Environment Variables:**
  - `LLM_PROVIDER`: "openai" | "google"
  - `LLM_MODEL`: Model name (e.g., "gemini-2.0-flash", "gpt-4o")

**Safe Modification Notes**

- **Safe to change:** Provider selection logic, retry mechanisms, timeout values.
- **Dangerous to change:** Removing error handling (silent failures), changing response format expectations.
- **Breaks Engine Authority?** No (this layer has no authority).
- **Multiplayer Desync?** No.

---

## `/lib/llm` - Narrator Service

### [✅ OPERATIONAL] [narratorService.ts](file:///d:/Work/Personal/WebDev/dnd-web-game/lib/llm/narratorService.ts)

**Category:** Engine (AI Integration / Validation)  
**Responsibility Summary:** High-level service orchestrating prompt generation, LLM invocation, signal extraction, and validation with retry logic.

**Verification Status:** ✅ Fully Operational (Phase 3 Verified)

**How This File Fits Into the System**

- **Problem Solved:** Enforces the AI-Engine contract by validating all AI responses and implementing the retry-then-pause failure protocol.
- **Layer:** Engine (Authoritative Validation)
- **Why It Exists Separately:** Centralizes the critical "validation before acceptance" pattern.

**Who Uses This File**

- **Imported By:** `app/api/chat/route.ts`
- **Called By:** Chat API for every AI narration request.
- **Authority:** Signal Validation Authority (rejects invalid AI output).

**Full Function Breakdown**

- **generateValidatedNarration(campaignId, state, actorId, engineDirective?, isRetry?)**:
  - **What it does:** Full pipeline: compilePrompt → LLM → extract signals → validate → return or retry.
  - **Inputs:** Campaign ID, GameState, actorId, optional directive, retry flag.
  - **Outputs:** `{ text: string, signals: AIChatSignals, error?: string }`
  - **Side effects:** LLM API call, Firestore logging on failure.
  - **Type:** Non-deterministic (LLM) + Authoritative (validation).
  - **Retry Logic:**
    1. First attempt: Call LLM with normal prompt.
    2. Parse `__SIGNALS__` block and validate.
    3. If invalid: Retry ONCE with explicit correction instruction.
    4. If still invalid: Return `SIGNAL_RETRY_EXHAUSTED` error.

**Engine Authority Check**

- **Mutates State?** No (returns signals for engine to apply).
- **Requests Signals?** Yes (from AI).
- **Reads State?** Yes (via promptEngine).
- **AI Control:** Never. AI proposes, engine validates and decides.

**Phase 3 Verification Results**

- **Test 3.4 (Failure Handling):** PASS - Retry logic executes once, exhaustion returns correct error.
- **Signal Logging:** Confirmed - Failures logged to Firestore `signal_logs` collection with `errorType: "RETRY_EXHAUSTED"`.

**Guarantees**

- **No Silent Failures:** Invalid signals always either retry or trigger campaign pause.
- **Logging:** All retry exhaustions are persisted for host review.
- **Single Retry:** Maximum of 2 LLM calls per narration request.

**Known Edge Cases**

- **Malformed JSON:** If AI returns invalid JSON in `__SIGNALS__`, it's caught and triggers retry.
- **Missing schemaVersion:** Treated as invalid, triggers retry with explicit schema reminder.

**Safe Modification Notes**

- **Safe to change:** Retry count (currently 1), validation error messages, logging details.
- **Dangerous to change:** Removing validation, allowing silent failures, skipping Firestore logging.
- **Breaks Engine Authority?** Yes, if validation is weakened or bypassed.
- **Multiplayer Desync?** Yes, if invalid signals are accepted.

---

## Summary of Phase 3 Verified Files

| File                         | Status         | Authority                | Verified Tests       |
| ---------------------------- | -------------- | ------------------------ | -------------------- |
| `lib/game/promptEngine.ts`   | ✅ OPERATIONAL | Read-only View Generator | 3.1, 3.2, 3.3, 3.5   |
| `lib/llm/orchestrator.ts`    | ✅ OPERATIONAL | None (I/O Adapter)       | N/A (Infrastructure) |
| `lib/llm/narratorService.ts` | ✅ OPERATIONAL | Signal Validation        | 3.4                  |

**Critical Invariants (DO NOT BREAK)**

1. **Prompt = View:** AI sees only what the engine explicitly provides.
2. **Signals = Requests:** AI proposes, engine decides.
3. **No Silent Failures:** Invalid signals must retry or pause.
4. **Multiplayer Privacy:** Players in different scenes must have isolated contexts.
5. **Determinism:** Same state + seed → Same prompt.

---

**Last Updated:** 2026-01-06 (Phase 3 Verification Complete)
