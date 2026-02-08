# InboxOps-AI — One pager (MVP)

## Il problema
Chi lavora su interventi e richieste clienti riceve messaggi disordinati
(WhatsApp, SMS, email).
Risultato: urgenze perse, priorità sbagliate, risposte incoerenti.

## La soluzione
InboxOps-AI analizza un messaggio e restituisce:
- intent (tipo richiesta)
- priorità coerente
- follow-up solo se manca contesto
- risposta finale pronta da copiare

Il tutto con un motore deterministico, non una black box.

## Perché è affidabile
- Regole versionate
- Output prevedibile
- Smoke test automatico (6/6)
- Release GitHub v0.1.0 taggata

## Cosa include l’MVP
- Motore: evaluate.js
- CLI: npm run run
- UI Web MVP (desktop + mobile)
- Esclusione spam/marketing
- Follow-up mirati

## Roadmap
- PRO Local (self-host): storico locale, ricerca, export
- PRO SaaS (successivo): account, sync, notifiche

## Stato
MVP completo e congelato.
