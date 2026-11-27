// Headless end-to-end fight test against the local server (same calls the page makes).
const BASE = "http://localhost:4173";
const cfg = await (await fetch(`${BASE}/api/config`)).json();
console.log("config:", cfg);
const SYS_A = `You are CRIMSON, a debater arguing FOR the motion, fighting in a three-round debate called Model Fight Night. Style: relentless pressure fighter — confident, punchy, concrete. Rules: stay under 130 words, no lists, no meta-commentary about being an AI, address your opponent AZURE directly when rebutting. Never break character.`;
const SYS_B = `You are AZURE, a debater arguing AGAINST the motion, fighting in a three-round debate called Model Fight Night. Style: slick counter-puncher — calm, precise, devastating. Rules: stay under 130 words, no lists, no meta-commentary about being an AI, address your opponent CRIMSON directly when rebutting. Never break character.`;
const SYS_J = `You are the ringside judge of Model Fight Night, a debate between CRIMSON (for the motion) and AZURE (against). Score each of the 3 rounds 10-9 or 10-10 for rhetoric, evidence and rebuttal quality. Reply with ONLY a JSON object, no markdown fences: {"rounds":[{"a":10,"b":9,"note":"short note"},...3 rounds...],"winner":"CRIMSON" or "AZURE","verdict":"two-sentence verdict"}`;
async function turn(model, system, user, max_tokens = 800) {
  const r = await fetch(`${BASE}/api/turn`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: user }], max_tokens }) });
  const d = await r.json();
  if (!r.ok || d.error) throw new Error(d.error || r.status);
  console.log(`[${model}] usage=${JSON.stringify(d.usage)}`);
  return d.text;
}
const topic = "Open-weight models will beat frontier models within two years";
const transcript = [];
for (let round = 1; round <= 3; round++) {
  const phase = round === 1 ? "Opening statements. Make your case." : round === 2 ? "Rebuttal round. Attack the weakest point of your opponent's last speech, then strengthen your case." : "Closing round. Final statement — leave everything in the ring.";
  const hist = transcript.map(t => `${t.who}: ${t.text}`).join("\n\n") || "(no speeches yet)";
  const a = await turn(cfg.modelA, SYS_A, `Motion: "${topic}". ${phase}\n\nDebate so far:\n${hist}`);
  console.log(`\n--- R${round} CRIMSON ---\n${a}`);
  if (!a) throw new Error("empty CRIMSON speech");
  transcript.push({ who: "CRIMSON", text: a });
  const hist2 = transcript.map(t => `${t.who}: ${t.text}`).join("\n\n");
  const b = await turn(cfg.modelB, SYS_B, `Motion: "${topic}". ${phase}\n\nDebate so far:\n${hist2}`);
  console.log(`\n--- R${round} AZURE ---\n${b}`);
  if (!b) throw new Error("empty AZURE speech");
  transcript.push({ who: "AZURE", text: b });
}
const full = transcript.map(t => `${t.who}: ${t.text}`).join("\n\n");
const raw = await turn(cfg.judgeModel, SYS_J, `Motion: "${topic}"\n\n${full}`, 900);
console.log("\n--- JUDGE RAW ---\n" + raw);
const judged = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
console.log("\nJUDGE PARSED OK:", JSON.stringify(judged).slice(0, 400));
console.log("\nFULL FIGHT TEST PASSED");
