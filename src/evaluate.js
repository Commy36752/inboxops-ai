// src/evaluate.js
import fs from "fs";
import path from "path";

/* =========================
   FINAL MESSAGE TEMPLATES
   ========================= */

function loadFinalMessages() {
  const p = path.join(process.cwd(), "rules", "final_messages_it.json");
  return JSON.parse(fs.readFileSync(p, "utf-8"));
}

function normalizePriority(priority) {
  const p = (priority || "").toLowerCase();
  if (p === "high" || p === "urgent" || p === "alta") return "high";
  if (p === "low" || p === "bassa") return "low";
  return "normal";
}

function pickFinalMessage(templates, classification, status, priority) {
  const phase = status === "waiting_followup" ? "waiting_followup" : "completed";
  const pr = normalizePriority(priority);

  const intentBlock = templates[classification] || templates["_default"];
  const phaseBlock = intentBlock?.[phase] || templates["_default"]?.[phase] || {};

  return (
    phaseBlock[pr] ||
    phaseBlock.normal ||
    templates["_default"]?.[phase]?.normal ||
    "Ricevuto."
  );
}

// ✅ Carica UNA sola volta
const FINAL_TEMPLATES = loadFinalMessages();

/* =========================
   NORMALIZATION + HELPERS
   ========================= */

function normalizeText(s) {
  return String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
}
function looksLikeAddress(rawText) {
  const t = String(rawText || "").toLowerCase();
  // segnali tipici indirizzo + presenza numeri civico
  const hasStreetWord = /\b(via|viale|piazza|p\.zza|corso|largo|vicolo|strada|st\.)\b/.test(t);
  const hasNumber = /\b\d{1,4}\b/.test(t); // civico
  const hasCityHint = /\b(brescia|milano|bergamo|roma|torino|napoli)\b/.test(t); // opzionale, puoi togliere
  return (hasStreetWord && hasNumber) || (hasStreetWord && hasCityHint);
}

function pruneFollowupsByContext(followups, classification, rawText) {
  if (!Array.isArray(followups) || followups.length === 0) return followups;

  // Solo per guasti: se c'è già un indirizzo, rimuovi la domanda "Dove sei?"
  if (classification === "guasti_urgenze" && looksLikeAddress(rawText)) {
    return followups.filter(q => !/dove\s+sei|indirizzo|zona/i.test(String(q)));
  }

  return followups;
}

function toArray(maybeArray) {
  return Array.isArray(maybeArray) ? maybeArray : [];
}

function stripFollowupQuestionLines(raw) {
  return String(raw || "")
    .split("\n")
    .filter((line) => !/^FOLLOWUP_QUESTION:/i.test(line.trim()))
    .join("\n");
}

function extractExclusions(exclusionsObj) {
  // Caso semplice: array di stringhe
  if (Array.isArray(exclusionsObj) && exclusionsObj.every(x => typeof x === "string")) {
    return exclusionsObj;
  }

  // Caso "rules.exclusions" strutturato (come nel tuo file)
  // dove exclusionsObj.exclusions è un array di oggetti con condition.keywords_any
  const structured = exclusionsObj?.exclusions;
  if (Array.isArray(structured) && structured.length) {
    const out = [];
    for (const rule of structured) {
      const kws = rule?.condition?.keywords_any;
      if (Array.isArray(kws)) {
        for (const k of kws) if (typeof k === "string" && k.trim()) out.push(k);
      }
      // supporto extra eventuale
      const kws2 = rule?.condition?.keywords_all;
      if (Array.isArray(kws2)) {
        for (const k of kws2) if (typeof k === "string" && k.trim()) out.push(k);
      }
    }
    if (out.length) return out;
  }

  // Fallback: vari campi possibili
  const candidates = [
    exclusionsObj?.blocked,
    exclusionsObj?.terms,
    exclusionsObj?.list,
    exclusionsObj?.items,
    exclusionsObj?.keywords,
  ];

  for (const c of candidates) {
    if (Array.isArray(c) && c.every(x => typeof x === "string")) return c;
  }

  return [];
}


/** ✅ Formato reale: keywords.groups = [{ id, label, keywords: [] }, ...] */
function extractKeywordRules(keywordsObj) {
  const groups = Array.isArray(keywordsObj?.groups) ? keywordsObj.groups : [];
  const flat = [];

  for (const g of groups) {
    const intent = g?.id || g?.intent || g?.name || g?.label || null;
    const kws = g?.keywords || [];
    if (intent && Array.isArray(kws)) flat.push({ intent, keywords: kws });
  }
  return flat;
}

function extractScoring(scoringObj) {
  const baseScore =
    typeof scoringObj?.base_score === "number"
      ? scoringObj.base_score
      : typeof scoringObj?.["base_score"] === "number"
      ? scoringObj["base_score"]
      : 0;

  const thresholds = scoringObj?.thresholds || scoringObj?.levels || null;

  const rawRules = scoringObj?.rules;
  let pointsMap = {};

  // supporta sia mappa intent->punti sia array
  if (rawRules && typeof rawRules === "object" && !Array.isArray(rawRules)) {
    pointsMap = rawRules;
  } else if (Array.isArray(rawRules)) {
    for (const r of rawRules) {
      const key = r?.intent || r?.label || r?.name || r?.id;
      const pts = r?.points ?? r?.score ?? r?.value ?? r?.weight;
      if (key && typeof pts === "number") pointsMap[key] = pts;
    }
  }

  return { baseScore, thresholds, pointsMap };
}

function priorityFromScore(score, thresholds) {
  const t = thresholds;

  if (t && typeof t === "object" && !Array.isArray(t)) {
    const high = t.alta ?? t.high ?? t.HIGH ?? t.urgent ?? t.urgente;
    const med = t.media ?? t.medium ?? t.MEDIUM ?? t.normal ?? t.normale;

    if (typeof high === "number" && score >= high) return "alta";
    if (typeof med === "number" && score >= med) return "media";
    return "bassa";
  }

  if (score >= 70) return "alta";
  if (score >= 40) return "media";
  return "bassa";
}

function buildQuestionIndex(questionsObj) {
  const idx = new Map();
  if (!questionsObj || typeof questionsObj !== "object") return idx;

  const groups = toArray(questionsObj.groups);
  for (const g of groups) {
    const id = g?.id || g?.intent || g?.name;
    const qs = g?.questions || g?.items || g?.prompts || g?.followups;
    if (id && Array.isArray(qs)) idx.set(String(id), qs);
  }

  const mapCandidates = [
    questionsObj.intents,
    questionsObj.rules,
    questionsObj.items,
    questionsObj.questions,
  ];

  for (const mc of mapCandidates) {
    if (mc && typeof mc === "object" && !Array.isArray(mc)) {
      for (const [k, v] of Object.entries(mc)) {
        if (Array.isArray(v) && !idx.has(k)) idx.set(k, v);
      }
    }
  }

  const defaultQs =
    questionsObj.default ||
    questionsObj.fallback ||
    questionsObj.generic ||
    questionsObj.clarify ||
    null;

  if (Array.isArray(defaultQs)) idx.set("__default__", defaultQs);

  return idx;
}

function getMaxQuestions(questionsObj) {
  const n = questionsObj?.rules?.max_questions_per_request;
  return typeof n === "number" && n > 0 ? n : 3;
}

function pickFromQuestionSets(questionsObj, classification) {
  const sets = Array.isArray(questionsObj?.question_sets)
    ? questionsObj.question_sets
    : null;
  if (!sets) return null;

  const cd = questionsObj?.context_detection;

  const mapping =
    cd?.intent_to_set || cd?.intentToSet || cd?.map || cd?.mapping || null;

  let setIndex = null;

  if (mapping && typeof mapping === "object" && !Array.isArray(mapping)) {
    const v = mapping[classification];
    if (typeof v === "number") setIndex = v;
    if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v)))
      setIndex = Number(v);
  }

  // fallback mapping minimo (solo se mapping non c’è o non contiene l’intent)
  if (setIndex === null) {
    const fallback = {
      cantiere_attivo: 0,
      richiesta_nuova: 1,
    };
    if (fallback[classification] !== undefined) setIndex = fallback[classification];
  }

  if (setIndex === null) return null;

  const chosen = sets[setIndex];
  if (!chosen) return null;

  if (Array.isArray(chosen)) return chosen;

  if (chosen && typeof chosen === "object" && typeof chosen.question === "string") {
    return [chosen.question];
  }

  if (chosen && typeof chosen === "object") {
    const qs = chosen.questions || chosen.items || chosen.prompts;
    if (Array.isArray(qs)) return qs;

    if (qs && typeof qs === "object") {
      const arr = Object.values(qs).filter((v) => typeof v === "string");
      if (arr.length) return arr;
    }

    const top = Object.values(chosen).filter((v) => typeof v === "string");
    if (top.length) return top;
  }

  return null;
}

function pickQuestions(questionIndex, questionsObj, classification, needClarification) {
  const byClass = questionIndex.get(classification);
  if (Array.isArray(byClass) && byClass.length) return byClass;

  const def = questionIndex.get("__default__");
  if (Array.isArray(def) && def.length) return def;

  const maxQ = getMaxQuestions(questionsObj);

  const fromSets = pickFromQuestionSets(questionsObj, classification);
  if (Array.isArray(fromSets) && fromSets.length) {
    return fromSets.slice(0, maxQ);
  }

  const fallbackByClass = {
    cantiere_attivo: [
      "Qual è lo stato avanzamento lavori e cosa manca da completare?",
      "Gli extra fuori capitolato sono già concordati (testo/WhatsApp) o vanno formalizzati?",
      "Ci sono scadenze (entro quando) e un budget indicativo?",
    ],
    guasti_urgenze: [
      "Dove sei? (indirizzo / zona)",
      "È scattato il salvavita o un magnetotermico? Resta su o riscatta subito?",
      "Cosa era acceso quando è scattato? Se puoi manda una foto del quadro.",
    ],
    richiesta_nuova: [
      "Che tipo di intervento è? (impianto nuovo, ampliamento, modifica, guasto)",
      "Dove si trova il lavoro e quando ti serve?",
      "Hai foto/schemi o serve sopralluogo?",
    ],
  };

  if (fallbackByClass[classification]) {
    return fallbackByClass[classification].slice(0, maxQ);
  }

// 🚧 Guard rail: cantiere_attivo SOLO se il contesto è davvero un cantiere
if (classification === "cantiere_attivo") {
  const cantiereSignals = [
    "cantiere",
    "fuori capitolato",
    "avanzamento",
    "lavori in corso",
    "completare",
    "capitolato"
  ];

  const hasStrongSignal = cantiereSignals.some(s =>
    text.includes(s)
  );

  if (!hasStrongSignal) {
    classification = "richiesta_nuova";
  }
}

  if (needClarification) {
    const generic = [
      "Mi dici cosa ti serve di preciso?",
      "Dove si trova l’impianto?",
      "È urgente o si può pianificare?",
    ];
    return generic.slice(0, maxQ);
  }

  return [];
}

/* =========================
   MAIN
   ========================= */

export function evaluateMessage(message, rules) {
  // testo pulito: rimuove eventuali linee FOLLOWUP_QUESTION dal messaggio “composito”
  const cleaned = stripFollowupQuestionLines(message);
  const text = normalizeText(cleaned);

  // 0) FOLLOWUP OVERRIDE (supporta sia inline che ENV)
  const inlineMatch = String(message || "").match(/FOLLOWUP_ANSWER:\s*(.+)/i);
  const inlineAnswer = inlineMatch && inlineMatch[1] ? inlineMatch[1].trim() : "";

  const envAnswer =
    process.env.FOLLOWUP_ANSWER && String(process.env.FOLLOWUP_ANSWER).trim()
      ? String(process.env.FOLLOWUP_ANSWER).trim()
      : "";

  const rawFollowup = inlineAnswer || envAnswer;
  const hasFollowupAnswer = Boolean(rawFollowup);

  // 1) Esclusioni
  const exclusions = extractExclusions(rules.exclusions);
  for (const w of exclusions) {
    const word = normalizeText(w);
    if (word && text.includes(word)) {
      const final_message = pickFinalMessage(
        FINAL_TEMPLATES,
        "excluded",
        "completed",
        "low"
      );

      return {
        input: message,
        classification: "excluded",
        priority: "none",
        score: 0,
        matched_intents: [],
        actions: ["ignore"],
        followup_questions: [],
        status: "completed",
        final_message,
        explain: { reason: `Matched exclusion: "${w}"` },
      };
    }
  }

  // 2) Keyword match
  const keywordRules = extractKeywordRules(rules.keywords);

  const hits = [];
  const matchedIntents = [];

  for (const rule of keywordRules) {
    const intent = rule.intent;
    const kws = toArray(rule.keywords);

    for (const kw of kws) {
      const k = normalizeText(kw);
      if (k && text.includes(k)) {
        matchedIntents.push(intent);
        hits.push({ intent, keyword: kw });
        break;
      }
    }
  }

  // 3) Scoring provvisorio
  const { baseScore, thresholds, pointsMap } = extractScoring(rules.scoring);

  const provisionalIntent =
    matchedIntents.length > 0 ? matchedIntents[0] : "generico";

  let score = baseScore;
  const provisionalPts = pointsMap[provisionalIntent];
  if (typeof provisionalPts === "number") score += provisionalPts;

  // 4) Priority provvisoria
  let priority = priorityFromScore(score, thresholds);

  // 5) Classification
  const needClarification = matchedIntents.length === 0;
  let classification = needClarification ? "generico" : matchedIntents[0];

  // ✅ Precedenza intent critici: se c'è un guasto, non farlo perdere contro intent tecnici
if (matchedIntents.includes("guasti_urgenze")) {
  classification = "guasti_urgenze";
}

  // 🔁 Normalizzazione intent tecnici → richiesta_nuova
  const technicalToNewRequest = [
    "illuminazione",
    "prese_frutti",
    "quadri",
    "domotica",
    "citofonia",
    "videosorveglianza",
  ];

  if (technicalToNewRequest.includes(classification)) {
    classification = "richiesta_nuova";
  }

  // ✅ Follow-up answer can override classification (se presente: inline o ENV)
  if (hasFollowupAnswer) {
    const ans = normalizeText(rawFollowup);

    if (ans.includes("richiesta nuova") || ans.includes("nuova") || ans.includes("nuovo")) {
      classification = "richiesta_nuova";
      if (!matchedIntents.includes("richiesta_nuova")) matchedIntents.unshift("richiesta_nuova");
    }

    if (ans.includes("in corso") || ans.includes("avviato") || ans.includes("già") || ans.includes("gia") || ans.includes("cantiere") || ans.includes("extra")) {
      classification = "cantiere_attivo";
      if (!matchedIntents.includes("cantiere_attivo")) matchedIntents.unshift("cantiere_attivo");
    }
  }

  // ✅ Re-score coerente con classification finale
  score = baseScore;
  const finalPts = pointsMap[classification];
  if (typeof finalPts === "number") score += finalPts;

  priority = priorityFromScore(score, thresholds);

  // 6) Questions
  const qIndex = buildQuestionIndex(rules.questions);
  let followups = pickQuestions(qIndex, rules.questions, classification, needClarification);
  followups = pruneFollowupsByContext(followups, classification, message);


  // ✅ Se abbiamo già una risposta di follow-up, CHIUDI: niente altre domande
  if (hasFollowupAnswer) followups = [];

  const normalizedIntents = [classification, ...matchedIntents.filter((i) => i !== classification)];

  const status =
    Array.isArray(followups) && followups.length > 0
      ? "waiting_followup"
      : "completed";

  // ✅ final_message coerente con status
  const final_message = pickFinalMessage(FINAL_TEMPLATES, classification, status, priority);

  const out = {
    input: message,
    classification,
    priority,
    score,
    matched_intents: normalizedIntents,
    actions: needClarification ? ["reply", "ask_clarification"] : ["reply"],
    followup_questions: followups,
    status,
    final_message,
    explain: {
      baseScore,
      usedThresholds: thresholds ? true : false,
      hits,
    },
  };

  // (opzionale) includi followup diagnostic se c’è override
  if (hasFollowupAnswer) {
    out.followup = {
      question: "FOLLOWUP_ANSWER (override)",
      answer: rawFollowup,
      source: inlineAnswer ? "inline" : "env",
    };
  }

  return out;
}
