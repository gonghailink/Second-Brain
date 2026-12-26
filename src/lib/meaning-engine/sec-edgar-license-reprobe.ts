// 意义引擎第六门 SEC EDGAR 许可再探换路（CMD254·liudi-real-s4w-1225）
// 首核(Accessing EDGAR Data)只证免费下载+fair-access,商用再分发未明示。
// 换三路官方页真抓:①EDGAR APIs 页(data.sec.gov 无鉴权/无 key,面向 external customers,
//   仍无商用再分发授权措辞)②PDS 公共分发服务页(分发 feed 为付费订阅协议,
//   Maximus 运营、2027-01-01 起 Inadev,filings 本身亦免费公开)③SEC 隐私/商标页
//   (EDGAR 商标用于相关业务名须 SEC 许可,正文提及免许可)。
// 结论:免费路商用授权仍未明示;付费 PDS 路存在但涉付费停报掌舵人,不自开。
// commercialAll 恒 false,许可维 pending 不冒充 pass。
export interface SecLicenseReprobeDoc {
  source: 'sec-edgar'; kind: 'sec-edgar-license-reprobe'; cmd: 'CMD20261225254';
  catalogSha256: string; checkedAt: string;
  routes: Array<{
    route: 'edgar-apis' | 'pds-paid-dissemination' | 'sec-trademark-policy';
    evidenceUrl: string; httpStatus: number; bytes: number; sha256: string;
    finding: string;
  }>;
  freeRouteCommercialGrant: 'not-explicitly-granted-on-fetched-pages';
  paidDisseminationRoute: 'pds-subscription-agreement-required';
  trademarkLicenseForBusinessName: true;
  commercialAll: false; verdict: 'reprobe-free-route-pending-paid-pds-route-exists';
  accepted: false; price: null;
}
const ROUTES = ['edgar-apis', 'pds-paid-dissemination', 'sec-trademark-policy'];
export function validateSecLicenseReprobe(doc: SecLicenseReprobeDoc, catalogSha256: string): void {
  if (doc.kind !== 'sec-edgar-license-reprobe' || doc.source !== 'sec-edgar') throw new Error('sec reprobe kind invalid');
  if (doc.catalogSha256 !== catalogSha256) throw new Error('sec reprobe catalog sha mismatch');
  if (doc.routes.length !== 3 || doc.routes.some((r, i) => r.route !== ROUTES[i])) {
    throw new Error('sec reprobe routes invalid');
  }
  for (const r of doc.routes) {
    if (!r.evidenceUrl.startsWith('https://www.sec.gov/')) throw new Error('sec reprobe evidence not official');
    if (r.httpStatus !== 200 || !/^[0-9a-f]{64}$/.test(r.sha256) || r.bytes <= 0 || !r.finding) {
      throw new Error('sec reprobe evidence invalid');
    }
  }
  if (doc.freeRouteCommercialGrant !== 'not-explicitly-granted-on-fetched-pages'
    || doc.paidDisseminationRoute !== 'pds-subscription-agreement-required'
    || doc.trademarkLicenseForBusinessName !== true) {
    throw new Error('sec reprobe findings invalid');
  }
  if (doc.commercialAll !== false) throw new Error('sec reprobe commercialAll must stay false');
  if (doc.accepted !== false || doc.price !== null) throw new Error('sec reprobe accepted/price invalid');
}
