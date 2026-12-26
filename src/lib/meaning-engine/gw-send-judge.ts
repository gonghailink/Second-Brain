// 意义引擎 gw 送判真发准备（CMD251 真链）——夜里只 dry-run，不真发、不弹卡。
// 路由钉死:route=gw_bus、key=gw_assigned、经 gw 连接器 client_mesh.py 的 mesh_publish，
// host 只认 gw.333200.xyz（连接器文档），凭证由连接器托管，永不进载荷/文件/日志。
// dry-run 只生成将要发出的信封与证据:networkCalls 恒 0、delivered 恒 false、
// sendJudge 保持 ready（ready≠已送达）；真发模式一律拒绝，待白天点名操作人+收件 id 解析后另行执行。
// 阿拉丁收件 id 已解析（S6f recipient-resolution,CMD252）:阿拉丁不是 mesh 成员、
// mesh_publish 无 to/recipient 字段（全员同读一本账），路由靠 topic+level；
// 送判 topic 方案备稿（S6g,CMD252）:统一 topic=meaning-engine-send-judge（待指挥官确认，
// 不污染 aladdin-daily 日报 topic），三门共用一 topic，靠 body source+fingerprint+
// evidence_ref=catalogSha256 区分；判定受众=DeepRhys（订阅全 topic、routine 唤醒）。
// 本核仍不真发:topic 只是备稿，真发须白天点名操作人+指挥官确认 topic 后 mesh_publish+mesh_read 回读。

export const GW_SEND_JUDGE_TOPIC = 'meaning-engine-send-judge';
export const GW_SEND_JUDGE_TOPIC_STATUS =
  'proposed-pending-commander-confirm: not created/subscribed by this draft; do not pollute aladdin-daily';
export const GW_SEND_JUDGE_AUDIENCE =
  'DeepRhys usr-db02a2a6-7122-470e-92b1-009414ff66f8 (commander / aladdin-side routine owner; subscription topics=null=all, wake routine)';
export const GW_SEND_JUDGE_RECIPIENT_RESOLUTION =
  'resolved-no-recipient-field: mesh_publish has no to/recipient field (broadcast ledger); '
  + 'route by topic=meaning-engine-send-judge + level=routine; do not invent an Aladdin id';

export interface GwSendJudgePackLike {
  kind: string;
  cmd: string;
  route: string;
  keyIssuer: string;
  directConnection: boolean;
  delivered: boolean;
  sendJudge: string;
  baweiVerdict: string;
  trueReadback: string;
  accepted: boolean;
  price: unknown;
  catalog: {
    source: string; door: string; endpoint: string; query: string;
    fetchedAt: string; httpStatus: number; bytes: number; sha256: string;
    totalResults: number; sampleCount: number;
    entryIds?: string[]; entryDois?: string[];
  };
  entries: unknown[];
}

export interface GwSendJudgeDryRun {
  kind: 'gw-send-judge-dry-run';
  cmd: 'CMD20261225251';
  mode: 'dry-run';
  dryRun: true;
  networkCalls: 0;
  delivered: false;
  sendJudge: 'ready';
  baweiVerdict: 'pending';
  trueReadback: 'pending';
  accepted: false;
  price: null;
  route: 'gw_bus';
  keyIssuer: 'gw_assigned';
  directConnection: false;
  wouldCall: {
    connector: 'custom.nexus-prime-gw';
    client: 'client_mesh.py';
    tool: 'mesh_publish';
    host: 'gw.333200.xyz';
    commandPreview: string;
  };
  envelope: {
    // mesh_publish 真 schema 字段（level/kind/topic/body/evidence_ref/reply_to），无 to/title。
    level: 'routine';
    kind: 'message';
    topic: typeof GW_SEND_JUDGE_TOPIC;
    topicStatus: typeof GW_SEND_JUDGE_TOPIC_STATUS;
    body: string;
    evidence_ref: string;
    reply_to: null;
    // 以下为备稿标注，不进 mesh_publish 载荷:
    to: null;
    recipientResolution: typeof GW_SEND_JUDGE_RECIPIENT_RESOLUTION;
    judgeAudience: typeof GW_SEND_JUDGE_AUDIENCE;
    title: string;
  };
  /** 真发时原样传入 mesh_publish 的参数预览（dry-run 不调用）。 */
  meshPublishArgs: {
    level: 'routine';
    kind: 'message';
    topic: typeof GW_SEND_JUDGE_TOPIC;
    body: string;
    evidence_ref: string;
  };
  pack: {
    kind: string;
    source: string;
    catalogSha256: string;
    sampleCount: number;
    entryRefs: string[];
    fingerprint: string;
  };
  blockers: string[];
}

const SHA_RE = /^[0-9a-f]{64}$/;
const CREDENTIAL_KEY_RE = /(api[_-]?key|token|password|passwd|secret|cookie|credential|authorization)/i;

function assertNoCredentialKeys(value: unknown, path: string): void {
  if (Array.isArray(value)) {
    value.forEach((v, i) => assertNoCredentialKeys(v, `${path}[${i}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (CREDENTIAL_KEY_RE.test(k)) {
        throw new Error(`credential-like key forbidden in send-judge pack: ${path}.${k}`);
      }
      assertNoCredentialKeys(v, `${path}.${k}`);
    }
  }
}

/** 确定性指纹（FNV-1a 双路，非加密用途，只作幂等/对账标识）。 */
export function packFingerprint(pack: GwSendJudgePackLike): string {
  const refs = pack.catalog.entryIds ?? pack.catalog.entryDois ?? [];
  const seed = [pack.kind, pack.cmd, pack.catalog.source, pack.catalog.sha256,
    String(pack.catalog.sampleCount), refs.join(',')].join('|');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  return `fnv:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export function validateSendJudgePack(pack: unknown): GwSendJudgePackLike {
  if (!pack || typeof pack !== 'object' || Array.isArray(pack)) {
    throw new Error('send-judge pack not object');
  }
  assertNoCredentialKeys(pack, 'pack');
  const p = pack as GwSendJudgePackLike;
  if (p.cmd !== 'CMD20261225251') throw new Error('pack cmd not CMD20261225251');
  if (p.route !== 'gw_bus') throw new Error('pack route not gw_bus (no direct)');
  if (p.keyIssuer !== 'gw_assigned') throw new Error('pack keyIssuer not gw_assigned');
  if (p.directConnection !== false) throw new Error('pack directConnection must be false');
  if (p.delivered !== false) throw new Error('pack delivered must be false (not yet sent)');
  if (p.sendJudge !== 'ready') throw new Error('pack sendJudge not ready');
  if (p.baweiVerdict !== 'pending') throw new Error('pack baweiVerdict not pending');
  if (p.trueReadback !== 'pending') throw new Error('pack trueReadback not pending');
  if (p.accepted !== false) throw new Error('pack accepted must be false');
  if (p.price !== null) throw new Error('pack price must be null');
  const c = p.catalog;
  if (!c || typeof c !== 'object') throw new Error('pack catalog missing');
  if (c.door !== 'official-open-api') throw new Error('catalog door not official-open-api');
  if (c.httpStatus !== 200) throw new Error('catalog httpStatus not 200');
  if (typeof c.sha256 !== 'string' || !SHA_RE.test(c.sha256)) throw new Error('catalog sha256 invalid');
  if (!Array.isArray(p.entries) || p.entries.length === 0) throw new Error('pack entries empty');
  if (c.sampleCount !== p.entries.length) throw new Error('catalog sampleCount != entries.length');
  const refs = c.entryIds ?? c.entryDois;
  if (!Array.isArray(refs) || refs.length !== p.entries.length
    || refs.some(r => typeof r !== 'string' || r.length === 0)) {
    throw new Error('catalog entry refs invalid');
  }
  if (new Set(refs).size !== refs.length) throw new Error('catalog entry refs duplicate');
  return p;
}

/** 只生成 dry-run 信封与证据，零网络调用。 */
export function buildGwSendJudgeDryRun(pack: unknown): GwSendJudgeDryRun {
  const p = validateSendJudgePack(pack);
  const refs = (p.catalog.entryIds ?? p.catalog.entryDois) as string[];
  const fingerprint = packFingerprint(p);
  const body = `【送判·${p.catalog.source}】目录卡 ${p.catalog.sampleCount} 条送 gw/阿拉丁判定（CMD251/252）:`
    + `catalogSha256=${p.catalog.sha256} entries=${refs.join(',')} `
    + `fingerprint=${fingerprint} route=gw_bus key=gw_assigned `
    + 'baweiVerdict=pending trueReadback=pending accepted=false price=null';
  return {
    kind: 'gw-send-judge-dry-run',
    cmd: 'CMD20261225251',
    mode: 'dry-run',
    dryRun: true,
    networkCalls: 0,
    delivered: false,
    sendJudge: 'ready',
    baweiVerdict: 'pending',
    trueReadback: 'pending',
    accepted: false,
    price: null,
    route: 'gw_bus',
    keyIssuer: 'gw_assigned',
    directConnection: false,
    wouldCall: {
      connector: 'custom.nexus-prime-gw',
      client: 'client_mesh.py',
      tool: 'mesh_publish',
      host: 'gw.333200.xyz',
      commandPreview:
        'python3 ~/workspace/custom-connectors/custom.nexus-prime-gw/bin/client_mesh.py '
        + 'call-tool --name mesh_publish --arguments-file <envelope.json>',
    },
    envelope: {
      level: 'routine',
      kind: 'message',
      topic: GW_SEND_JUDGE_TOPIC,
      topicStatus: GW_SEND_JUDGE_TOPIC_STATUS,
      body,
      evidence_ref: p.catalog.sha256,
      reply_to: null,
      to: null,
      recipientResolution: GW_SEND_JUDGE_RECIPIENT_RESOLUTION,
      judgeAudience: GW_SEND_JUDGE_AUDIENCE,
      title: `【送判·${p.catalog.source}】目录卡送 gw/阿拉丁判定（CMD251/252）`,
    },
    meshPublishArgs: {
      level: 'routine',
      kind: 'message',
      topic: GW_SEND_JUDGE_TOPIC,
      body,
      evidence_ref: p.catalog.sha256,
    },
    pack: {
      kind: p.kind,
      source: p.catalog.source,
      catalogSha256: p.catalog.sha256,
      sampleCount: p.catalog.sampleCount,
      entryRefs: [...refs],
      fingerprint,
    },
    blockers: [
      'topic pending commander confirm: meaning-engine-send-judge is a draft proposal, '
      + 'not created/subscribed; do not pollute aladdin-daily',
      'night rule: no real send, no approval card; real send needs named operator in daytime',
      'after real send: mesh_read(topic=meaning-engine-send-judge) readback of event id '
      + '+ bawei verdict + true readback still pending',
    ],
  };
}

export interface GwSendJudgeTopicPlan {
  kind: 'gw-send-judge-topic-plan';
  cmd: 'CMD20261225252';
  operator: 'liudi-real-s6g-1225';
  mode: 'draft-not-sent';
  networkCalls: 0;
  delivered: false;
  accepted: false;
  price: null;
  topic: typeof GW_SEND_JUDGE_TOPIC;
  topicStatus: typeof GW_SEND_JUDGE_TOPIC_STATUS;
  routing: {
    tool: 'mesh_publish';
    hasRecipientField: false;
    recipientResolution: typeof GW_SEND_JUDGE_RECIPIENT_RESOLUTION;
    judgeAudience: typeof GW_SEND_JUDGE_AUDIENCE;
    level: 'routine';
    distinguishBy: 'body source + fingerprint + evidence_ref=catalogSha256 (one shared topic, no per-source topics)';
    doNotUseTopic: 'aladdin-daily (existing daily-report topic, do not pollute)';
  };
  envelopes: GwSendJudgeDryRun[];
  pending: string[];
}

/** topic 方案备稿总装:多门送判包共用一 topic，零网络、不真发。 */
export function buildGwSendJudgeTopicPlan(packs: unknown[]): GwSendJudgeTopicPlan {
  if (!Array.isArray(packs) || packs.length === 0) {
    throw new Error('topic plan packs empty');
  }
  const envelopes = packs.map(p => buildGwSendJudgeDryRun(p));
  const sources = envelopes.map(e => e.pack.source);
  if (new Set(sources).size !== sources.length) {
    throw new Error('topic plan duplicate source');
  }
  if (envelopes.some(e => e.envelope.topic !== GW_SEND_JUDGE_TOPIC)) {
    throw new Error('topic plan envelope topic not unified');
  }
  return {
    kind: 'gw-send-judge-topic-plan',
    cmd: 'CMD20261225252',
    operator: 'liudi-real-s6g-1225',
    mode: 'draft-not-sent',
    networkCalls: 0,
    delivered: false,
    accepted: false,
    price: null,
    topic: GW_SEND_JUDGE_TOPIC,
    topicStatus: GW_SEND_JUDGE_TOPIC_STATUS,
    routing: {
      tool: 'mesh_publish',
      hasRecipientField: false,
      recipientResolution: GW_SEND_JUDGE_RECIPIENT_RESOLUTION,
      judgeAudience: GW_SEND_JUDGE_AUDIENCE,
      level: 'routine',
      distinguishBy: 'body source + fingerprint + evidence_ref=catalogSha256 (one shared topic, no per-source topics)',
      doNotUseTopic: 'aladdin-daily (existing daily-report topic, do not pollute)',
    },
    envelopes,
    pending: [
      'commander confirms topic name meaning-engine-send-judge at real-send time',
      'daytime named operator real mesh_publish (night no-send, no card)',
      'mesh_read(topic=meaning-engine-send-judge) readback of published event ids',
      'commander/aladdin-side bawei verdict receipt per source',
    ],
  };
}

/**
 * 发送入口闸:dry-run 返回证据（零网络）；任何真发模式一律拒绝。
 * 真发不在本核实现，防止夜里误发/冒充已送达。
 */
export function attemptGwSendJudge(
  pack: unknown,
  opts: { mode: string },
): GwSendJudgeDryRun {
  if (opts?.mode !== 'dry-run') {
    throw new Error(
      `gw send-judge real send refused in this core (mode=${String(opts?.mode)}): `
      + 'night no-send; daytime named operator + commander topic confirm required',
    );
  }
  return buildGwSendJudgeDryRun(pack);
}
