// 意义引擎 SEC EDGAR 八维更新（CMD252·liudi-real-s1l-1225）
// 初判 6pass/2pending(许可/真读);真读证据入后真读 pass,许可已核免费/fair-access
// 但商用再分发未明示仍 pending,总判定 pending 不冒充过。
import { validateSecEdgarCatalogCard, type SecEdgarCatalogCard } from './sec-edgar-catalog-card';
import { judgeSecBaweiInitial, type SecDimState } from './sec-edgar-send-judge-pack';
import { validateSecLicenseDoc, type SecLicenseDoc } from './sec-edgar-license-check';
import { validateSecTrueReadback, type SecTrueReadback } from './sec-edgar-true-readback';
export function judgeSecBaweiUpdated(
  card: SecEdgarCatalogCard, licenseDoc?: SecLicenseDoc, readbackDoc?: SecTrueReadback,
) {
  validateSecEdgarCatalogCard(card);
  const initial = judgeSecBaweiInitial(card);
  const dims = initial.dims.map((d) => ({ ...d }));
  if (licenseDoc) {
    validateSecLicenseDoc(licenseDoc, card.sha256);
    const i = dims.findIndex((d) => d.dim === '许可');
    dims[i] = {
      dim: '许可', state: 'pending',
      evidence: `官方页 ${licenseDoc.evidenceUrl} http=${licenseDoc.httpStatus} sha256=${licenseDoc.sha256} 免费下载=${licenseDoc.freeDownload} fairAccess=${licenseDoc.maxRequestsPerSecond}req/s 声明UA=${licenseDoc.declaredUserAgentRequired} commercialAll=${licenseDoc.commercialAll}`,
      missing: '待补:商用再分发授权口径(所抓官方页未明示,涉付费停报掌舵人)',
    };
  }
  if (readbackDoc) {
    if (!validateSecTrueReadback(readbackDoc, card.sha256)) throw new Error('sec readback doc invalid');
    const i = dims.findIndex((d) => d.dim === '真读');
    const ok = readbackDoc.trueReadback === 'done' && readbackDoc.checkedCount === 3
      && readbackDoc.issuerMatchCount === 3;
    dims[i] = {
      dim: '真读', state: ok ? 'pass' : 'fail',
      evidence: `Archives primary doc 真抓 checked=${readbackDoc.checkedCount} issuerMatch=${readbackDoc.issuerMatchCount}/3 trueReadback=${readbackDoc.trueReadback};sendJudge=pending 分开标`,
      missing: ok ? null : '待补:真读对版',
    };
  }
  const failedDims = dims.filter((d) => d.state === 'fail').map((d) => d.dim);
  const pendingDims = dims.filter((d) => d.state === 'pending').map((d) => d.dim);
  return {
    source: 'sec-edgar' as const, cmd: 'CMD20261225252' as const, catalogSha256: card.sha256,
    dims, verdict: (failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass') as SecDimState,
    pendingDims, failedDims, passCount: dims.filter((d) => d.state === 'pass').length,
    commercialAll: false as const, sendJudge: 'pending' as const,
    accepted: false as const, price: null,
  };
}
