// USGS 机构+许可再探核（CMD252·liudi-real-s3k-1225）：前探版权页 403、机构仅 net 码；
// 再探带 UA 版权页 200 公共领域声明+署名要求，contributors 29 码含 us，样本 net 全 us。
// 证据强但不自翻 pass/commercialAll，待指挥官验收；涉商用开启停报掌舵人。
export interface UsgsReprobeDoc {
  source: 'usgs-earthquake'; kind: 'usgs-institution-license-reprobe'; cmd: 'CMD20261225252';
  catalogSha256: string; checkedAt: string;
  institution: { sampleNets: string[]; contributorsHttpStatus: number; contributorsSha256: string;
    contributorCodeCount: number; contributorsIncludeUs: boolean; neicHttpStatus: number;
    neicSha256: string; state: string };
  license: { evidenceUrl: string; httpStatus: number; sha256: string; previousHttpStatus: number;
    statement: string; licenseStatementFound: boolean; appliesToSample: boolean;
    commercialAll: false; state: string };
  accepted: false; price: null;
}
const SHA = /^[0-9a-f]{64}$/;
export function validateUsgsReprobeDoc(d: UsgsReprobeDoc, catalogSha256: string): void {
  if (d.source !== 'usgs-earthquake' || d.kind !== 'usgs-institution-license-reprobe')
    throw new Error('usgs reprobe kind invalid');
  if (d.catalogSha256 !== catalogSha256) throw new Error('usgs reprobe catalog sha mismatch');
  const i = d.institution;
  if (i.sampleNets.length !== 3 || i.sampleNets.some(n => n !== 'us'))
    throw new Error('usgs reprobe sample nets must be us x3');
  if (i.contributorsHttpStatus !== 200 || !i.contributorsIncludeUs || i.contributorCodeCount !== 29)
    throw new Error('usgs reprobe contributors invalid');
  if (i.neicHttpStatus !== 200 || !SHA.test(i.contributorsSha256) || !SHA.test(i.neicSha256))
    throw new Error('usgs reprobe institution evidence invalid');
  if (i.state !== 'evidence-strong-pending-acceptance')
    throw new Error('usgs reprobe institution must not self-pass');
  const l = d.license;
  if (l.httpStatus !== 200 || l.previousHttpStatus !== 403 || !SHA.test(l.sha256))
    throw new Error('usgs reprobe license fetch invalid');
  if (!l.licenseStatementFound || !l.appliesToSample || !/Public Domain/.test(l.statement))
    throw new Error('usgs reprobe license statement missing');
  if (l.commercialAll !== false || l.state !== 'statement-found-pending-acceptance')
    throw new Error('usgs reprobe commercial must stay closed pending acceptance');
  if (d.accepted !== false || d.price !== null) throw new Error('usgs reprobe accepted/price invalid');
}
