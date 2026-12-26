// 意义引擎别名解析口径 · 新功能片(liudi-new-s4w91-1225 · 2026-12-25)
//
// 背景:208 门全接中 193 门注册表 id 与总览 source 同名、15 门异名,
// 别名表此前只供供数片查表(查不到就原样直通),没有独立的解析口径:
// 未知 id 与同名直通混在一起、别名冲突(两 id 指同一 source、别名
// 遮蔽真 source、自指)无人点名。本片建别名解析口径,复用供数片
// REGISTRY_ID_TO_OVERVIEW_SOURCE 十五别名表,不重造、不改总览、
// 不碰 D1、不推仓。解析只判读点名,不自动改表、不自动补登:
// 改别名仍走登记流程,冲突裁定仍待指挥官。
//
// 口径:
// - 三结局分明:direct(同名直通,须在已知注册表集内)/ alias(经
//   十五别名表映射到总览 source)/ unknown(不在已知集也不在别名表,
//   逐件点名,恒不原样直通冒充已解析)。
// - 冲突拒:别名表校验逐件点名——两别名指同一 source(duplicate-
//   target)/别名自指(self-alias)/别名键遮蔽已知总览 source 且指向
//   别处(shadows-source)/映射目标不在已知总览集(target-missing)/
//   空键空值(empty-entry);有冲突的表不许解析,直接抛并点名。
// - 批量解析:逐件出结局,unknown 与 conflict 分列点名不混称;
//   空批恒不通过(空≠全解析,防清单实查失败读成零未知)。
// - 已知集由调用方传入(注册表/总览实查结果),本片不读文件系统、
//   不冒充实查;已知集为空恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着解析/校验直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false,
//   解析清零≠已送达 gw/阿拉丁≠闭环≠验收。

import { REGISTRY_ID_TO_OVERVIEW_SOURCE } from './doors-bus-membership-overview-supply';

export type AliasConflictKind =
  | 'duplicate-target'
  | 'self-alias'
  | 'shadows-source'
  | 'target-missing'
  | 'empty-entry';

export interface AliasConflict {
  kind: AliasConflictKind;
  /** 点名对象:别名键或映射目标。 */
  subject: string;
  detail: string;
}

export type AliasResolutionOutcome = 'direct' | 'alias' | 'unknown';

export interface AliasResolution {
  input: string;
  outcome: AliasResolutionOutcome;
  /** 解析到的总览 source;unknown 恒 null,不原样直通垫数。 */
  overviewSource: string | null;
  delivered: false;
  chainClosed: false;
}

export interface AliasBatchVerdict {
  /** 非空批且 unknown=0 且无冲突才 true;空批/已知集空恒 false。 */
  allResolved: boolean;
  total: number;
  directCount: number;
  aliasCount: number;
  unknown: string[];
  resolutions: AliasResolution[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AliasResolver {
  enabled: boolean;
  /** 别名表(默认复用供数片十五别名表;注入自定义表须先过冲突校验)。 */
  table: Readonly<Record<string, string>>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门=同名 193+别名 15;仅作锚点,不冒充持续实查)。 */
export const ALIAS_RESOLUTION_SNAPSHOT = {
  at: '2026-12-25T17:03:00+08:00',
  overviewDoors: 208,
  directDoors: 193,
  aliasDoors: 15,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createAliasResolver(
  enabled = false,
  table: Readonly<Record<string, string>> = REGISTRY_ID_TO_OVERVIEW_SOURCE,
): AliasResolver {
  return {
    enabled,
    table,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(resolver: AliasResolver): void {
  if (!resolver.enabled) {
    throw new Error('doors-alias-resolution-disabled');
  }
}

/**
 * 别名表冲突校验:逐件点名,不去重掩盖。
 * knownOverviewSources 给定时另查遮蔽与目标缺失;不给时只查表内冲突。
 */
export function validateAliasTable(
  resolver: AliasResolver,
  knownOverviewSources?: readonly string[],
): AliasConflict[] {
  assertEnabled(resolver);
  const conflicts: AliasConflict[] = [];
  const known = knownOverviewSources ? new Set(knownOverviewSources) : null;
  const targetOwners = new Map<string, string[]>();

  for (const [alias, target] of Object.entries(resolver.table)) {
    if (!alias.trim() || !target.trim()) {
      conflicts.push({
        kind: 'empty-entry',
        subject: alias || '(empty)',
        detail: `别名条目空键或空值:${JSON.stringify(alias)}→${JSON.stringify(target)}`,
      });
      continue;
    }
    if (alias === target) {
      conflicts.push({
        kind: 'self-alias',
        subject: alias,
        detail: `别名自指:${alias}→${target},同名门不入别名表`,
      });
    }
    const owners = targetOwners.get(target) ?? [];
    owners.push(alias);
    targetOwners.set(target, owners);
    if (known) {
      if (known.has(alias) && alias !== target) {
        conflicts.push({
          kind: 'shadows-source',
          subject: alias,
          detail: `别名键 ${alias} 本身是已知总览 source,却指向 ${target},遮蔽真门`,
        });
      }
      if (!known.has(target)) {
        conflicts.push({
          kind: 'target-missing',
          subject: target,
          detail: `别名 ${alias} 的映射目标 ${target} 不在已知总览集`,
        });
      }
    }
  }

  for (const [target, owners] of targetOwners) {
    if (owners.length > 1) {
      conflicts.push({
        kind: 'duplicate-target',
        subject: target,
        detail: `多个别名指向同一 source ${target}:${owners.sort().join(',')}`,
      });
    }
  }
  return conflicts;
}

function assertTableClean(
  resolver: AliasResolver,
  knownOverviewSources: readonly string[],
): void {
  const conflicts = validateAliasTable(resolver, knownOverviewSources);
  if (conflicts.length > 0) {
    const named = conflicts.map((c) => `${c.kind}:${c.subject}`).join(';');
    throw new Error(`doors-alias-resolution-conflict:${named}`);
  }
}

/**
 * 单件解析:别名表命中→alias;已知注册表集内同名→direct;
 * 两者皆无→unknown 点名,overviewSource=null 不直通。
 * 表有冲突直接抛(冲突拒),不带病解析。
 */
export function resolveDoorAlias(
  resolver: AliasResolver,
  input: string,
  knownRegistryIds: readonly string[],
  knownOverviewSources: readonly string[],
): AliasResolution {
  assertEnabled(resolver);
  if (!input.trim()) {
    throw new Error('doors-alias-resolution-empty-input');
  }
  assertTableClean(resolver, knownOverviewSources);
  const target = resolver.table[input];
  if (target !== undefined) {
    return { input, outcome: 'alias', overviewSource: target, delivered: false, chainClosed: false };
  }
  if (knownRegistryIds.includes(input) && knownOverviewSources.includes(input)) {
    return { input, outcome: 'direct', overviewSource: input, delivered: false, chainClosed: false };
  }
  return { input, outcome: 'unknown', overviewSource: null, delivered: false, chainClosed: false };
}

/**
 * 批量解析:逐件结局照单序,unknown 逐件点名;
 * 空批或已知集为空恒不通过,表冲突直接抛。
 */
export function resolveDoorAliases(
  resolver: AliasResolver,
  inputs: readonly string[],
  knownRegistryIds: readonly string[],
  knownOverviewSources: readonly string[],
): AliasBatchVerdict {
  assertEnabled(resolver);
  assertTableClean(resolver, knownOverviewSources);
  const resolutions = inputs.map((input) =>
    resolveDoorAlias(resolver, input, knownRegistryIds, knownOverviewSources),
  );
  const unknown = resolutions.filter((r) => r.outcome === 'unknown').map((r) => r.input);
  const allResolved =
    inputs.length > 0 &&
    knownRegistryIds.length > 0 &&
    knownOverviewSources.length > 0 &&
    unknown.length === 0;
  return {
    allResolved,
    total: inputs.length,
    directCount: resolutions.filter((r) => r.outcome === 'direct').length,
    aliasCount: resolutions.filter((r) => r.outcome === 'alias').length,
    unknown,
    resolutions,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
