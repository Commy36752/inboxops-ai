# InboxOps-AI — Demo video (45–60s)

## Obiettivo
Mostrare come InboxOps-AI trasforma messaggi disordinati in:
- intent (tipo richiesta)
- priorità
- follow-up solo quando serve
- risposta pronta da copiare

## Setup (prima di registrare)
- Apri UI Web (desktop o iPhone)
- Zoom browser 110–125%
- Nessuna musica
- Se possibile: cursore ben visibile

## Script (timeline)
0–5s — Hook  
"Ricevo molti messaggi al giorno. Voglio capire subito le urgenze e rispondere in modo coerente."

5–20s — Caso 1: guasto urgente  
- Incolla:  
  "È saltato il salvavita e sento odore di bruciato, potete venire subito?"
- Mostra:
  - intent: guasti_urgenze
  - priorità: alta
  - risposta finale pronta

20–40s — Caso 2: ambiguità / cantiere  
- Incolla:  
  "Il cantiere è in corso, ci sono extra fuori capitolato e va completato"
- Mostra:
  - intent rilevato
  - follow-up attivato
  - risposta con domanda di chiarimento

40–55s — Affidabilità  
- Motore deterministico
- Regole versionate
- Smoke test 6/6
- Release v0.1.0

55–60s — Chiusura  
"Prossimo step: storico locale e ricerca."
