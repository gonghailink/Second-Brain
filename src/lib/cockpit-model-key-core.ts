// Cockpit model-key core — 用户模型双协议一Key框核
// (图纸: OpenAI兼容+Claude原生同框自动识别, 占位提示;
//  单Key框输入, sk-ant- 前缀走Claude原生, 其余走OpenAI兼容.
//  Key不落日志、不回显全值, 只回固定掩码与协议判定.
//  Pure logic, no network, no storage. sellable=0 不变,
//  price=null, purchasable=false, facade_ready=false. Not deployed.
export const MODEL_KEY_PLACEHOLDER_ZH =
  "粘贴模型 Key（OpenAI 兼容或 Claude 原生均可，自动识别）";
export const MODEL_KEY_PLACEHOLDER_EN =
  "Paste your model key (OpenAI-compatible or Claude native, auto-detected)";
export type ModelKeyProtocol = "claude-native" | "openai-compatible" | "empty" | "invalid";
export interface ModelKeyVerdict {
  protocol: ModelKeyProtocol;
  placeholder_zh: string;
  placeholder_en: string;
  masked: string | null;
  key_length: number;
  sellable: 0;
  price: null;
  purchasable: false;
  facade_ready: false;
  deployed: false;
}
const CLAUDE_PREFIX = "sk-ant-";
export function detectModelKeyProtocol(raw: unknown): ModelKeyVerdict {
  if (typeof raw !== "string") throw new TypeError("model key must be a string");
  const key = raw.trim();
  const base = {
    placeholder_zh: MODEL_KEY_PLACEHOLDER_ZH,
    placeholder_en: MODEL_KEY_PLACEHOLDER_EN,
    sellable: 0 as const, price: null, purchasable: false as const,
    facade_ready: false as const, deployed: false as const,
  };
  if (key.length === 0)
    return { ...base, protocol: "empty", masked: null, key_length: 0 };
  if (!/^[\x21-\x7e]+$/.test(key) || key.length < 16 || key.length > 512)
    return { ...base, protocol: "invalid", masked: null, key_length: key.length };
  const protocol: ModelKeyProtocol = key.startsWith(CLAUDE_PREFIX)
    ? "claude-native" : "openai-compatible";
  // 掩码固定四点不露尾, 全值永不回显/落日志
  return { ...base, protocol, masked: "••••", key_length: key.length };
}
