![release](https://img.shields.io/github/v/release/commy36752/inboxops-ai)

# InboxOps-AI
Smart message triage & reply generator per artigiani e professionisti.

InboxOps-AI analizza messaggi (WhatsApp, SMS, email incollati), li classifica, assegna una priorità e genera una risposta professionale pronta da copiare e inviare.

È un sistema **deterministico**: regole, keyword e template.  
Niente chatbot generici, niente risposte casuali.

---

## Per chi è
- Artigiani (elettricisti, idraulici, imprese edili)
- Professionisti che ricevono molte richieste e vogliono rispondere in modo coerente e veloce

---

## Cosa fa (MVP)
- Classifica i messaggi in intent:
  - `guasti_urgenze`
  - `richiesta_nuova`
  - `cantiere_attivo`
  - `generico`
  - `excluded`
- Assegna una priorità
- Genera una risposta pronta (`final_message`)
- Propone follow-up solo quando servono
- Include una UI web minimale (PC + iPhone)

---

## Demo rapida (3 minuti)

### 1) Installazione
```bash
npm install
