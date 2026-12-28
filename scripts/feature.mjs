// The only thing that changes a feature's state. A feature passes when its command passes.
//   npm run feature:add    -- F40 FR-7 "what a person can do" "npm run test -- tests/test_x.py"
//   npm run feature:start  -- F40            (WIP = 1: refused while another one is active)
//   npm run feature:verify -- F40 [F41 ...]  (runs the command, keeps its output as evidence)
//   npm run feature:block  -- F40 "what it waits for"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { git } from "./lib/green.mjs";
import { run, stop } from "./lib/run.mjs";

const FILE = "feature_list.json";
const [action, id, ...rest] = process.argv.slice(2);
const load = () => JSON.parse(readFileSync(FILE, "utf8"));
const save = (data) => writeFileSync(FILE, `${JSON.stringify(data, null, 2)}\n`);
const find = (data, wanted) =>
  data.features.find((f) => f.id === wanted) ??
  stop(`no feature "${wanted}"`, "every piece of work is one item in feature_list.json", "`npm run feature:add`, or check the id");

const actions = {
  add() {
    const [requirements, behavior, verification] = rest;
    const data = load();
    if (!/^F\d+$/.test(id ?? "") || !verification || data.features.some((f) => f.id === id))
      stop("the feature was not added", "it needs a new id, its requirements, a behaviour and a command", 'npm run feature:add -- F40 FR-7 "what a person can do" "command that proves it"');
    data.features.push({ id, requirements: requirements.split(","), behavior, verification, state: "not_started", evidence: null });
    save(data);
    console.log(`${id} added`);
  },
  start() {
    const data = load();
    const feature = find(data, id);
    const other = data.features.find((f) => f.state === "active" && f.id !== id);
    if (other)
      stop(`${other.id} is still active: ${other.behavior}`, "one feature at a time, so each one really gets finished", `npm run feature:verify -- ${other.id}, or feature:block with the reason`);
    if (feature.state === "passing") stop(`${id} already passes`, "its evidence would be thrown away", "add a new feature for new behaviour");
    feature.state = "active";
    save(data);
    console.log(`${id} active: ${feature.behavior}\nDone when this passes: ${feature.verification}`);
  },
  block() {
    if (!rest[0]) stop("no reason given", "the next session has to know what it waits for", `npm run feature:block -- ${id} "what it waits for"`);
    const data = load();
    Object.assign(find(data, id), { state: "blocked", evidence: rest[0] });
    save(data);
    console.log(`${id} blocked: ${rest[0]}`);
  },
  async verify() {
    const ids = [id, ...rest];
    for (const one of ids) find(load(), one);
    let red = 0;
    const next = async () => {
      for (let one = ids.shift(); one; one = ids.shift()) if (!(await verify(one))) red++;
    };
    await Promise.all([next(), next(), next()]);
    process.exit(red ? 1 : 0);
  },
};

async function verify(one) {
  const command = find(load(), one).verification;
  const { ok, text } = await run(command);
  const tail = text.trim().split("\n").slice(-40).join("\n");
  const data = load();
  const feature = find(data, one);
  if (ok) {
    mkdirSync("evidence", { recursive: true });
    const commit = `${git(["rev-parse", "--short", "HEAD"])}${git(["status", "--porcelain", "--", "backend", "frontend"]) ? " + uncommitted changes" : ""}`;
    writeFileSync(`evidence/${one}.log`, `$ ${command}\n${new Date().toISOString()}  commit ${commit}\n\n${tail}\n`);
    Object.assign(feature, { state: "passing", evidence: `evidence/${one}.log` });
    console.log(`${one} passing, evidence in evidence/${one}.log`);
  } else {
    // It passed before and does not now, so the claim goes.
    if (feature.state === "passing") Object.assign(feature, { state: "not_started", evidence: null });
    console.error(`${tail}\n\n${one} is not passing: ${command}`);
  }
  save(data);
  return ok;
}

await (actions[action] ?? (() => stop(`unknown action "${action}"`, "", "use add, start, verify or block")))();
