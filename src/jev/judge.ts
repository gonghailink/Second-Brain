// Fork patch #5 (D7): the judging call itself — the rule court (55b) over the
// existing background-chat channel (fork patch #4's chatComplete, gw /v1).
// Parse failures retry once (the v0.2 adjudicator's parse hardening: strip
// fences, retry, then ERROR — a failed judgement is a skipped entry, never a
// guessed verdict).

import type { Env } from "../env";
import type { Config } from "../config";
import { chatComplete } from "../lib/ai";
import { buildJevMessages, parseJevJudgment, type JevJudgment } from "./criteria";

export type JevJudgeFn = (
  entry: { content: string; source: string; machine: boolean },
) => Promise<JevJudgment>;

export function makeJevJudge(env: Env, cfg: Readonly<Config>): JevJudgeFn {
  return async (entry) => {
    const messages = buildJevMessages(entry);
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const text = await chatComplete(env, cfg, {
        model: cfg.LLM_MODEL,
        externalModel: cfg.JEV_MODEL,
        messages,
        maxTokens: 4000,
      });
      try {
        return parseJevJudgment(text);
      } catch (e) {
        lastError = e;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("jev: judge reply unparsable");
  };
}
