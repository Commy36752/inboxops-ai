import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import { loadRules } from "./loadRules.js";
import { evaluateMessage } from "./evaluate.js";

function getUserTextFromArgs() {
  return process.argv.slice(2).join(" ").trim();
}

function cleanFollowupAnswer(answer) {
  let s = String(answer || "").trim();
  const m = s.match(/^FOLLOWUP_ANSWER:\s*(.+)$/i);
  if (m && m[1]) s = m[1].trim();
  return s;
}

// NON inseriamo la FOLLOWUP_QUESTION nel testo arricchito (evita keyword sporche)
function buildEnrichedMessage(original, answer) {
  const cleanAnswer = cleanFollowupAnswer(answer);
  return [original, "", `FOLLOWUP_ANSWER: ${cleanAnswer}`].join("\n");
}

async function main() {
  const userText = getUserTextFromArgs();
  if (!userText) {
    console.error('Uso: npm run run -- "testo messaggio cliente"');
    process.exit(1);
  }

  const rules = await loadRules();

  const first = evaluateMessage(userText, rules);

  if (
    first.status !== "waiting_followup" ||
    !Array.isArray(first.followup_questions) ||
    first.followup_questions.length === 0
  ) {
    console.log("\nREPLY READY:\n");
    console.log(first.final_message);
    console.log("\nFULL OUTPUT:\n");
    console.log(JSON.stringify(first, null, 2));
    return;
  }

  const rl = readline.createInterface({ input, output });

  const question = first.followup_questions[0];
  console.log("\nFOLLOW-UP:");
  console.log(question);

  const answerRaw = (await rl.question("> ")).trim();
  rl.close();

  const answerClean = cleanFollowupAnswer(answerRaw);

  const enriched = buildEnrichedMessage(userText, answerClean);
  const second = evaluateMessage(enriched, rules);

  const finalResult = {
    ...second,
    input: userText,
    followup: { question, answer: answerClean },
    followup_questions: [],
    status: "completed"
  };

  console.log("\nREPLY READY:\n");
  console.log(finalResult.final_message);
  console.log("\nFULL OUTPUT:\n");
  console.log(JSON.stringify(finalResult, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
