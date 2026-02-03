# InboxOps-AI – Project State

## Repo path
C:\Users\matte\Desktop\inboxops-ai

## Entry point (CLI interattiva)
npm run run -- "testo"

## Core files
- src/index.js  -> runner interattivo (FOLLOW-UP prompt, poi FINAL JSON)
- src/evaluate.js -> motore (keywords + scoring + follow-up questions + status)

## Rules
- rules/keywords_elettrico_it.json
  - aggiunto intent: richiesta_nuova (keywords: "richiesta nuova", ecc.)
- rules/questions_elettrico_it.json
  - question_sets: aggiunto set new_request_details (indice 1)
  - context_detection.intent_to_set: { cantiere_attivo: 0, richiesta_nuova: 1 }
- rules/scoring.json
  - regole formato when/score_delta; aggiunta regola new_request (score_delta 0) senza impatti

## Output contract (STABLE)
evaluateMessage returns:
- input: string
- classification: string
- priority: string
- score: number
- matched_intents: string[]
- actions: string[]
- followup_questions: string[]
- status: "waiting_followup" | "completed"
- explain: object

## Verified behavior (as of now)
1) Test keyword:
npm run run -- "Ho una richiesta nuova per un impianto"
-> FOLLOW-UP con domande del set new_request_details

2) Test disambiguation via follow-up:
npm run run -- "Il cantiere è in corso, ci sono extra fuori capitolato e va completato"
Answer: "richiesta nuova"
-> FINAL.classification = "richiesta_nuova"
Note: matched_intents shows ["cantiere_attivo","richiesta_nuova"] (order cleanup pending)

## Pending micro-fix
- In evaluate.js: when follow-up overrides classification, ensure matched_intents order starts with classification (remove/rehydrate array so classification is first).
