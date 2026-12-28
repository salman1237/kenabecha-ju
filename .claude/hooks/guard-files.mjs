// Before every file edit.
import path from "node:path";
import { git, ROOT } from "../../scripts/lib/green.mjs";
import { decide, readEvent } from "./io.mjs";
import { checkFile } from "./rules.mjs";

const committed = (file) => git(["ls-tree", "--name-only", "HEAD", "--", path.relative(ROOT, path.resolve(file))]) !== "";
decide(checkFile(readEvent().tool_input?.file_path ?? "", committed));
