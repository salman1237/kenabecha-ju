// Before every shell command.
import { git, green, live } from "../../scripts/lib/green.mjs";
import { decide, readEvent } from "./io.mjs";
import { checkBash } from "./rules.mjs";

decide(
  checkBash(readEvent().tool_input?.command ?? "", {
    branch: git(["branch", "--show-current"]),
    // Verified here, or the same app code that is live already (a change to docs only).
    verified: (commit) => {
      const code = live(commit);
      return code.trim() !== "" && (code === live(green().verify) || code === live("origin/main"));
    },
  }),
);
