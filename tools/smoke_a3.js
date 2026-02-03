// tools/smoke_a3.js
import { loadRules } from "../src/loadRules.js";
import { evaluateMessage } from "../src/evaluate.js";

const rules = loadRules();

const cases = [
  {
    id: "T1_urgenza",
    expected: "guasti_urgenze",
    text: "URGENTE 😱 sono senza corrente, salvavita giù e non si rialza. Via Roma 12, Brescia.",
  },
  {
    id: "T2_nuova_richiesta",
    expected: "richiesta_nuova",
    text: "Ciao! vorrei fare 6 nuove prese in taverna + 2 punti luce. Quando potresti passare? Budget indicativo?",
  },
  {
    id: "T3_cantiere",
    expected: "cantiere_attivo",
    text: "Cantiere: appartamento 2° piano\nmanca collegare cucina e completare quadro\nci sono extra fuori capitolato, come ci muoviamo?",
  },
  {
    id: "T4_generico",
    expected: "generico",
    text: "Mi dai un contatto? numero? grazie",
  },
  {
    id: "T5_spam",
    expected: "excluded",
    text: "Offerta imperdibile! Vuoi guadagnare 3000€ al mese? clicca qui",
  },
  {
    id: "T6_audio_trascritto",
    expected: "guasti_urgenze",
    text: "eh ciao senti allora praticamente mi salta la luce quando accendo il forno e anche la lavatrice insieme e boh non so se è il salvavita comunque puoi venire",
  },
];

// stampa “prima riga” del messaggio finale
function firstLine(s) {
  const t = String(s || "").trim();
  if (!t) return "";
  return t.split("\n")[0].slice(0, 140);
}

function fmtHits(hits) {
  if (!Array.isArray(hits) || hits.length === 0) return "-";
  // max 3 hits per non fare muro di testo
  return hits
    .slice(0, 3)
    .map((h) => `${h.intent}:${String(h.keyword).replace(/\s+/g, " ")}`)
    .join(" | ");
}

let ok = 0;

for (const c of cases) {
  const res = evaluateMessage(c.text, rules);

  const got = res.classification;
  const pass = got === c.expected;

  if (pass) ok++;

  console.log(
    [
      `${pass ? "✅" : "❌"} ${c.id}`,
      `expected=${c.expected}`,
      `got=${got}`,
      `priority=${res.priority}`,
      `status=${res.status}`,
      `hits=${fmtHits(res.explain?.hits)}`,
      `final="${firstLine(res.final_message)}"`,
    ].join(" | ")
  );
}

console.log(`\nRESULT: ${ok}/${cases.length} passed`);
process.exit(ok === cases.length ? 0 : 1);
