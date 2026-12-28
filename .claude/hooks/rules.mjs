// Pure rules, tested in rules.test.mjs. A rule is here because it happened, or because it cannot be undone.
// They stop accidents. They are not a sandbox.
const problem = (what, why, fix) => `ERROR  blocked: ${what}\nWHY    ${why}\nFIX    ${fix}`;

// `~` stands for "anything in the same command", so one command in a chain never triggers on the next.
const rule = (source, flags = "") => new RegExp(source.replaceAll("~", "[^;&|\\n]*"), flags);
const SECRET = String.raw`(?:\.env(?!(?:\.\w+)*\.example)(?:\.\w+)*|\.dokploy\.key|firebase-service-account\.json)`;

const BASH = [
  [
    rule(String.raw`(?:^|[\s;&|("'])rm\s+(?=~(?<=\s)(?:-\w*[rR]|--recursive))(?=~(?<=\s)(?:-\w*f|--force))`),
    "recursive force delete",
    "it cannot be undone, and git may not have a copy",
    "look inside first, then `rm -r <folder>` on that one folder, or ask the owner",
  ],
  [
    rule(String.raw`\bgit\b~\breset\b~--hard|\bgit\b~\b(?:checkout|restore)\s+(?:\S+\s+)?(?:--\s+)?\.(?=\s|$|[;&|])(?<!--staged\s+\.)`),
    "throwing away all uncommitted work",
    "changes that were never committed are gone for good",
    "`git stash`, or `git restore <file>` for one file you made yourself",
  ],
  [
    rule(String.raw`\bgit\b~\bpush\b~(?:\s--force(?:-with-lease)?\b|\s-\w*f\b|\s\+\S)`),
    "force push",
    "it rewrites history that production and other people build on",
    "push normally, or ask the owner",
  ],
  [
    rule(String.raw`\bgit\b~\bclean\b~\s(?:-\w*f|--force)`),
    "git clean",
    "it deletes files git has no copy of",
    "remove the files by name",
  ],
  [
    rule(String.raw`\bdocker[\s-]compose\b~\bdown\b~\s(?:-v|--volumes)\b|\bdocker\s+volume\s+rm\b`),
    "deleting a database volume",
    "it holds the local data and uploaded photos",
    "`npm run down` stops everything and keeps the data",
  ],
  [
    rule(String.raw`\bdocker\s+(?:system|volume|container|image|network|builder)\s+prune\b`),
    "docker prune",
    "other projects run on this machine and on the server",
    "remove one container or image by name",
  ],
  [
    rule(String.raw`\bpsql\b[\s\S]*\b(?:DROP\s+(?:TABLE|DATABASE|SCHEMA|TYPE)|TRUNCATE)\b`, "i"),
    "DROP or TRUNCATE",
    "it destroys data, and other databases would not follow",
    "write a migration: skill `new-migration`",
  ],
  [
    rule(
      String.raw`(?:^|[;&|(]\s*|\bexec\s+(?:-\S+\s+)*\S+\s+|\bxargs\s+)(?:sudo\s+)?(?:cat|less|more|bat|head|tail|e?grep|rg|sed|awk|cut|sort|strings|od|xxd|base64|jq|source|\.)\s~(?<=[\s/])${SECRET}(?=$|[\s;&|)"'])`,
    ),
    "reading a secrets file",
    "its values would land in the transcript",
    "read the matching `.example` file; ask the owner for anything else",
  ],
  [
    rule(String.raw`\bdocker[\s-]compose\b(?!~compose\.check\.yml)~\sconfig\b(?!~\s(?:-q|--quiet|--services|--images|--volumes|--profiles)\b)`),
    "docker compose config",
    "it prints every value of the env files",
    "`docker compose config --quiet` checks the file without printing it",
  ],
  [
    rule(String.raw`\beslint\b~--suppress-(?:all|rule)\b`),
    "hiding lint errors",
    "frontend/eslint-suppressions.json holds old errors only, and may only get shorter",
    "repair the code; after repairing an old one, `npx eslint . --prune-suppressions`",
  ],
  [
    rule(String.raw`\bshadcn(?:@\S+)?\s+(?:init\b|~\s(?:-o|--overwrite)\b)`),
    "shadcn overwriting files",
    "it once replaced frontend/lib/utils.ts, and it would replace our own components and tokens",
    "`npx shadcn@latest add <name>` without overwriting, then adapt the new file to docs/Design.md",
  ],
];

/**
 * The commit a command would put live, or null. A push to `main` deploys at once, whatever CI says.
 * `branch` is the branch that is checked out.
 */
export function goesLive(command, branch) {
  for (const part of command.split(/&&|\|\||[;|\n]/)) {
    if (/\bgh\s+pr\s+merge\b/.test(part)) return "HEAD";
    const push = /\bgit\b(?:\s+-\S+(?:\s+[^-\s]\S*)??)*\s+push\b(.*)$/.exec(part);
    if (!push || /\s(?:-n|--dry-run)\b/.test(push[1])) continue;
    if (/\s--(?:all|mirror|branches)\b/.test(push[1])) return "main";
    const [, ...refs] = push[1].trim().split(/\s+/).filter((word) => word && !word.startsWith("-"));
    if (!refs.length && branch === "main" && !/\s--tags\b/.test(push[1])) return "HEAD";
    for (const ref of refs) {
      const [from, to = from] = ref.replace(/["']/g, "").split(":");
      if ((to === "HEAD" ? branch : to.replace("refs/heads/", "")) === "main") return from || "HEAD";
    }
  }
  return null;
}

/** `git` = { branch, verified(commit) }; guard-bash.mjs reads both from the repository. */
export function checkBash(command, git) {
  // Quoted heredocs and commit messages are text about commands, not commands.
  const code = command
    .replace(/<<-?\s*'(\w+)'[\s\S]*?\n\s*\1(?=\n|\s*\)|$)/g, "")
    .replace(/\s-m\s*(?:"(?:[^"\\]|\\.)*"|'[^']*')/g, "");
  for (const [re, ...text] of BASH) if (re.test(code)) return problem(...text);
  const commit = goesLive(code, git.branch);
  if (commit && !git.verified(commit))
    return problem(
      "an unverified push to `main`",
      "`main` goes live at once, and CI cannot stop it",
      "`npm run verify` on this exact code, then push again",
    );
  return null;
}

/** `committed(path)` tells whether git already has this file. */
export function checkFile(path, committed) {
  if (/(^|\/)(feature_list\.json|evidence\/[^/]+|runs\/[^/]+)$/.test(path))
    return problem(
      "hand edit of a result",
      "a feature passes when its command passes, not when a file says so",
      "`npm run feature:add`, `feature:start` or `feature:verify`",
    );
  if (new RegExp(`(^|/)${SECRET}$`).test(path))
    return problem("editing a secrets file", "secrets stay with the owner", "edit the matching `.example` file");
  if (/(^|\/)backend\/alembic\/versions\/\w+\.py$/.test(path) && committed(path))
    return problem(
      "hand edit of an applied migration",
      "production already ran it and will never run it again",
      'change the model, then `npm run migration -- "what changes"`',
    );
  if (/(^|\/)frontend\/(package-lock|eslint-suppressions)\.json$/.test(path))
    return problem(
      "hand edit of a generated file",
      "the tool that owns it would disagree with it",
      "`npm install <package>` in frontend/, or `npx eslint . --prune-suppressions`",
    );
  return null;
}
