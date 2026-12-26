// 意义引擎送判指挥官签核口径 · 真接线新功能片 (liudi-new-s3w92-1225, 2026-12-25)
//
// 建在批准台账片与释放检查片之上:批准台账管"有没有可用批准",
// 释放检查管八项必查——本片管指挥官对本次释放包的亲自签核本身:
// 签的是哪一个包、包哈希对不对、签核时确认了哪几项、何时签、
// 何时过期、有没有被拒/撤销/被新版取代,逐笔入账可查,
// 不拿一句"指挥官同意了"垫释放:
// - 签核五态分账:pending(待签)/signed(已签)/declined(已拒签)/
//   revoked(已撤销)/superseded(已被新版取代)逐笔点名;只有 signed
//   且证据齐、未过期、包绑定对版、确认项齐全的签核才算可用签核,
//   其余四态恒挡并逐笔点名,不拿待签冒充已签、不拿旧版签核垫新包。
// - 包绑定对版:每笔签核带 packetRef + packetSha256(64 位十六进制)
//   + scopeRef + doorCount,须与本次释放包逐项全等——签核绑死这一个
//   包,包内容一变哈希就变,旧签核自动失效列 packet-mismatch,
//   不拿签 A 包的签核送 B 包的门;门数也须全等,不多签不少签。
// - 确认项必填:指挥官签核须逐项确认四项——已阅释放检查、已阅
//   D1 护栏、已阅总线会员闸、范围门数确认;缺一项列
//   missing-attestation:<项> 挡下,清单外多报列 unexpectedAttestations
//   点名不凑数,重复确认项直接抛不双计。
// - 签核人身份:signerRole 须为 commander 且 signer 不得与 requester
//   同一人(自签不算签);角色不对列 signer-not-commander 挡下,
//   不拿施工席/申请方自己的签名冒充指挥官签核。
// - 证据与有效期:signed 须 evidenceRef(签核信/事件指针)+signedAt
//   +expiresAt,缺一挡下不采信;恰到/过了 expiresAt 即过期列
//   expiredSignoffs,不开永久签核口子;signedAt 早于包备好时刻、
//   未来时刻、重复 signoffId、坏哈希直接抛。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判定照常
//   出数,signedOffForSend 恒 false、断言抛并逐项点名挡因。
//   签核齐 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本签核模型内可用签核 0 笔,真数未翻。
// 本片只判读签核账,不真发出、不碰 D1、不改任何单片状态;
// delivered=false accepted=false price=null chainClosed=false。

export const SEND_COMMANDER_REQUIRED_ATTESTATIONS = [
  'reviewed-release-check',
  'reviewed-d1-guard',
  'reviewed-membership-gate',
  'scope-door-count-confirmed',
] as const;

export type SendCommanderAttestation =
  (typeof SEND_COMMANDER_REQUIRED_ATTESTATIONS)[number];

export type SendCommanderSignoffStatus =
  | 'pending'
  | 'signed'
  | 'declined'
  | 'revoked'
  | 'superseded';

export interface SendCommanderSignoffEntry {
  signoffId: string;
  status: SendCommanderSignoffStatus;
  /** 申请方标识(如 liudi)。 */
  requester: string;
  /** 签核人标识;与 requester 相同为自签,不采信。 */
  signer?: string | null;
  /** 签核人角色;须为 commander。 */
  signerRole?: string | null;
  /** 签核所绑释放包指针。 */
  packetRef: string;
  /** 签核所绑释放包哈希(64 位十六进制);须与本次包全等。 */
  packetSha256: string;
  /** 签核所绑范围指针(批次/清单 id)。 */
  scopeRef: string;
  /** 签核所绑门数;须与本次包门数全等。 */
  doorCount: number;
  /** 指挥官逐项确认清单;四项必齐。 */
  attestations?: readonly string[] | null;
  /** 申请签核时刻 ISO。 */
  requestedAt: string;
  /** 签核/拒签/撤销/取代裁定时刻 ISO;signed/declined/revoked/superseded 必填。 */
  decidedAt?: string | null;
  /** 签核有效期截止 ISO;signed 必填,无有效期不采信。 */
  expiresAt?: string | null;
  /** 签核证据指针(签核信/事件 id);signed 必填。 */
  evidenceRef?: string | null;
}

export interface SendCommanderSignoffConfig {
  /** 签核开关,默认关 fail-closed。 */
  enabled: boolean;
}

export const DEFAULT_SEND_COMMANDER_SIGNOFF_CONFIG: SendCommanderSignoffConfig = {
  enabled: false,
};

/** 指挥官签核快照(2026-12-25 17:14 CST):208 门 ready,可用签核 0 笔,真数未翻。 */
export const SEND_COMMANDER_SIGNOFF_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:14:00+08:00',
  readyDoors: 208,
  usableSignoffs: 0,
  signedOffForSend: false,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendCommanderSignoffInput {
  entries: readonly SendCommanderSignoffEntry[];
  /** 本次释放包指针,签核须全等绑定。 */
  packetRef: string;
  /** 本次释放包哈希(64 位十六进制),签核须全等绑定。 */
  packetSha256: string;
  /** 本次送判范围指针,签核须全等绑定。 */
  scopeRef: string;
  /** 本次释放包门数,签核须全等绑定。 */
  doorCount: number;
  /** 本次释放包备好时刻 ISO;签核不得早于此。 */
  packetPreparedAt: string;
  /** 判定时刻 ISO。 */
  now: string;
}

export interface SendCommanderSignoffVerdict {
  kind: 'meaning-engine-doors-send-commander-signoff';
  /** 是否存在可用指挥官签核且开关开;关着恒 false。 */
  signedOffForSend: boolean;
  /** 挡因逐项点名(带 signoffId 前缀);signedOffForSend 时为空。 */
  blockReasons: string[];
  /** 可用签核逐笔点名(signed+包绑定全等+确认齐+证据齐+未过期+指挥官非自签)。 */
  usableSignoffs: string[];
  /** 待签逐笔点名。 */
  pendingSignoffs: string[];
  /** 已拒签逐笔点名。 */
  declinedSignoffs: string[];
  /** 已撤销逐笔点名。 */
  revokedSignoffs: string[];
  /** 已被新版取代逐笔点名。 */
  supersededSignoffs: string[];
  /** 已过期签核逐笔点名。 */
  expiredSignoffs: string[];
  /** 清单外多报的确认项逐项点名,不凑数。 */
  unexpectedAttestations: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const SHA256_RE = /^[0-9a-f]{64}$/;

function parseTime(v: unknown, what: string): number {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`commander-signoff ${what} required`);
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new Error(`commander-signoff ${what} invalid time`);
  return t;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

/**
 * 指挥官签核判定:逐笔过五态、包绑定、确认项、签核人身份、证据有效期五关,
 * 任一笔可用签核存在且开关开才 signedOffForSend;
 * 无可用签核逐笔点名挡因,不拿待签/拒签/撤销/取代/过期/旧包签核垫数。
 */
export function evaluateSendCommanderSignoff(
  input: SendCommanderSignoffInput,
  config: Partial<SendCommanderSignoffConfig> = {},
): SendCommanderSignoffVerdict {
  const cfg: SendCommanderSignoffConfig = { ...DEFAULT_SEND_COMMANDER_SIGNOFF_CONFIG, ...config };
  if (!Array.isArray(input?.entries)) throw new Error('commander-signoff entries required');
  if (!nonEmpty(input.packetRef)) throw new Error('commander-signoff packetRef required');
  if (!nonEmpty(input.packetSha256) || !SHA256_RE.test(input.packetSha256)) {
    throw new Error('commander-signoff packetSha256 invalid');
  }
  if (!nonEmpty(input.scopeRef)) throw new Error('commander-signoff scopeRef required');
  if (!Number.isInteger(input.doorCount) || input.doorCount <= 0) {
    throw new Error('commander-signoff doorCount invalid');
  }
  const packetPreparedAt = parseTime(input.packetPreparedAt, 'packetPreparedAt');
  const now = parseTime(input.now, 'now');
  if (packetPreparedAt > now) throw new Error('commander-signoff packetPreparedAt in future');

  const blockReasons: string[] = [];
  if (!cfg.enabled) blockReasons.push('disabled');
  if (input.entries.length === 0) blockReasons.push('no-signoff-entries');

  const usableSignoffs: string[] = [];
  const pendingSignoffs: string[] = [];
  const declinedSignoffs: string[] = [];
  const revokedSignoffs: string[] = [];
  const supersededSignoffs: string[] = [];
  const expiredSignoffs: string[] = [];
  const unexpectedAttestations: string[] = [];
  const seen = new Set<string>();
  const requiredAttestations = new Set<string>(SEND_COMMANDER_REQUIRED_ATTESTATIONS);

  for (const e of input.entries) {
    if (!nonEmpty(e?.signoffId)) throw new Error('commander-signoff signoffId required');
    if (seen.has(e.signoffId)) throw new Error(`commander-signoff duplicate signoff: ${e.signoffId}`);
    seen.add(e.signoffId);
    if (!nonEmpty(e.requester)) throw new Error(`commander-signoff requester required: ${e.signoffId}`);
    if (!nonEmpty(e.packetRef)) throw new Error(`commander-signoff packetRef required: ${e.signoffId}`);
    if (!nonEmpty(e.packetSha256) || !SHA256_RE.test(e.packetSha256)) {
      throw new Error(`commander-signoff packetSha256 invalid: ${e.signoffId}`);
    }
    if (!nonEmpty(e.scopeRef)) throw new Error(`commander-signoff scopeRef required: ${e.signoffId}`);
    if (!Number.isInteger(e.doorCount) || e.doorCount <= 0) {
      throw new Error(`commander-signoff doorCount invalid: ${e.signoffId}`);
    }
    if (
      e.status !== 'pending' && e.status !== 'signed' && e.status !== 'declined'
      && e.status !== 'revoked' && e.status !== 'superseded'
    ) {
      throw new Error(`commander-signoff status invalid: ${e.signoffId}`);
    }
    const requestedAt = parseTime(e.requestedAt, `requestedAt ${e.signoffId}`);
    if (requestedAt > now) throw new Error(`commander-signoff requestedAt in future: ${e.signoffId}`);

    if (e.status === 'pending') {
      pendingSignoffs.push(e.signoffId);
      blockReasons.push(`signoff-pending:${e.signoffId}`);
      continue;
    }

    // signed/declined/revoked/superseded 须有裁定时刻留痕。
    if (!nonEmpty(e.decidedAt)) {
      blockReasons.push(`missing-decided-at:${e.signoffId}`);
      if (e.status === 'declined') declinedSignoffs.push(e.signoffId);
      if (e.status === 'revoked') revokedSignoffs.push(e.signoffId);
      if (e.status === 'superseded') supersededSignoffs.push(e.signoffId);
      continue;
    }
    const decidedAt = parseTime(e.decidedAt, `decidedAt ${e.signoffId}`);
    if (decidedAt < requestedAt) throw new Error(`commander-signoff decidedAt before requestedAt: ${e.signoffId}`);
    if (decidedAt > now) throw new Error(`commander-signoff decidedAt in future: ${e.signoffId}`);

    if (e.status === 'declined') {
      declinedSignoffs.push(e.signoffId);
      blockReasons.push(`signoff-declined:${e.signoffId}`);
      continue;
    }
    if (e.status === 'revoked') {
      revokedSignoffs.push(e.signoffId);
      blockReasons.push(`signoff-revoked:${e.signoffId}`);
      continue;
    }
    if (e.status === 'superseded') {
      supersededSignoffs.push(e.signoffId);
      blockReasons.push(`signoff-superseded:${e.signoffId}`);
      continue;
    }

    // status === 'signed':包绑定/确认项/身份/证据/有效期任一不过不采信。
    if (decidedAt < packetPreparedAt) {
      throw new Error(`commander-signoff signed before packet prepared: ${e.signoffId}`);
    }
    let ok = true;
    if (
      e.packetRef !== input.packetRef
      || e.packetSha256 !== input.packetSha256
      || e.scopeRef !== input.scopeRef
      || e.doorCount !== input.doorCount
    ) {
      blockReasons.push(`packet-mismatch:${e.signoffId}`);
      ok = false;
    }
    const attestations = e.attestations ?? [];
    if (!Array.isArray(attestations)) {
      throw new Error(`commander-signoff attestations invalid: ${e.signoffId}`);
    }
    const seenAttestations = new Set<string>();
    for (const a of attestations) {
      if (!nonEmpty(a)) throw new Error(`commander-signoff attestation invalid: ${e.signoffId}`);
      if (seenAttestations.has(a)) {
        throw new Error(`commander-signoff duplicate attestation: ${e.signoffId}:${a}`);
      }
      seenAttestations.add(a);
      if (!requiredAttestations.has(a)) unexpectedAttestations.push(`${e.signoffId}:${a}`);
    }
    for (const required of SEND_COMMANDER_REQUIRED_ATTESTATIONS) {
      if (!seenAttestations.has(required)) {
        blockReasons.push(`missing-attestation:${e.signoffId}:${required}`);
        ok = false;
      }
    }
    if (!nonEmpty(e.signer)) {
      blockReasons.push(`missing-signer:${e.signoffId}`);
      ok = false;
    } else if (e.signer === e.requester) {
      blockReasons.push(`self-signoff:${e.signoffId}`);
      ok = false;
    }
    if (e.signerRole !== 'commander') {
      blockReasons.push(`signer-not-commander:${e.signoffId}`);
      ok = false;
    }
    if (!nonEmpty(e.evidenceRef)) {
      blockReasons.push(`missing-evidence:${e.signoffId}`);
      ok = false;
    }
    if (!nonEmpty(e.expiresAt)) {
      blockReasons.push(`missing-expiry:${e.signoffId}`);
      ok = false;
    } else {
      const expiresAt = parseTime(e.expiresAt, `expiresAt ${e.signoffId}`);
      if (expiresAt <= decidedAt) throw new Error(`commander-signoff expiresAt not after decidedAt: ${e.signoffId}`);
      if (now >= expiresAt) {
        expiredSignoffs.push(e.signoffId);
        blockReasons.push(`signoff-expired:${e.signoffId}`);
        ok = false;
      }
    }
    if (ok) usableSignoffs.push(e.signoffId);
  }

  if (usableSignoffs.length === 0 && input.entries.length > 0) {
    blockReasons.push('no-usable-signoff');
  }

  // 有可用签核时,其余笔的挡因不挡本次送判——只保留开关挡因。
  const finalBlockReasons = usableSignoffs.length > 0
    ? blockReasons.filter((r) => r === 'disabled')
    : blockReasons;

  return {
    kind: 'meaning-engine-doors-send-commander-signoff',
    signedOffForSend: finalBlockReasons.length === 0,
    blockReasons: finalBlockReasons,
    usableSignoffs,
    pendingSignoffs,
    declinedSignoffs,
    revokedSignoffs,
    supersededSignoffs,
    expiredSignoffs,
    unexpectedAttestations,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 签核断言:无可用指挥官签核直接抛并逐项列挡因,不发出。 */
export function assertSendCommanderSignedOff(verdict: SendCommanderSignoffVerdict): void {
  if (!verdict.signedOffForSend) {
    throw new Error(
      `send commander signoff blocked: ${verdict.blockReasons.join(', ')}`
      + ` (usable ${verdict.usableSignoffs.length}, pending ${verdict.pendingSignoffs.length}`
      + `, declined ${verdict.declinedSignoffs.length}, revoked ${verdict.revokedSignoffs.length}`
      + `, superseded ${verdict.supersededSignoffs.length}, expired ${verdict.expiredSignoffs.length})`,
    );
  }
}
