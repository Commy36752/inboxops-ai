import fs from "fs";
import path from "path";

export function loadRules() {
  const base = process.cwd();
  const rulesDir = path.join(base, "rules");

  const files = {
    exclusions: "exclusions.json",
    keywords: "keywords_elettrico_it.json",
    questions: "questions_elettrico_it.json",
    scoring: "scoring.json"
  };

  const rules = {};

  for (const key in files) {
    const filePath = path.join(rulesDir, files[key]);

    if (!fs.existsSync(filePath)) {
      throw new Error(`Manca il file rules/${files[key]}`);
    }

    try {
      const raw = fs.readFileSync(filePath, "utf-8");
      rules[key] = JSON.parse(raw);
    } catch (err) {
      throw new Error(`Errore nel file ${files[key]}: ${err.message}`);
    }
  }

  return rules;
}
