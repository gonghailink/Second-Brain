// 意义引擎 WorldBank 八维更新（CMD252·liudi-real-s1h-1225）
// 初判 5pass/3pending;真读+许可证据入后更新:许可 pass=默认条款已核(数据集标签 pending,
// commercialAll=false),真读 pass=逐条对版;机构归属仍 pending,总判定 pending 不冒充过。
import { validateWorldBankCatalogCard, type WorldBankCatalogCard } from './worldbank-catalog-card';
import { judgeWorldBankBaweiInitial, type WorldBankDimState } from './worldbank-send-judge-pack';
import { validateWorldBankLicenseDoc, type WorldBankLicenseDoc } from './worldbank-license-check';
import { validateWorldBankTrueReadback, type WorldBankTrueReadback } from './worldbank-true-readback';
import { validateWorldBankInstitutionLicenseDoc, type WorldBankInstitutionLicenseDoc } from './worldbank-institution-license';
export function judgeWorldBankBaweiUpdated(
  card: WorldBankCatalogCard, licenseDoc?: WorldBankLicenseDoc, readbackDoc?: WorldBankTrueReadback, instDoc?: WorldBankInstitutionLicenseDoc,
) {
  validateWorldBankCatalogCard(card);
  const initial = judgeWorldBankBaweiInitial(card);
  const dims = initial.dims.map((d) => ({ ...d }));
  if (licenseDoc) {
    validateWorldBankLicenseDoc(licenseDoc, card.sha256);
    const i = dims.findIndex((d) => d.dim === '许可');
    dims[i] = {
      dim: '许可', state: 'pass',
      evidence: `官方许可页 ${licenseDoc.evidenceUrl} http=${licenseDoc.httpStatus} sha256=${licenseDoc.sha256} 默认=${licenseDoc.defaultLicense} 商用默认=${licenseDoc.commercialUseDefault} 署名=${licenseDoc.attributionRequired} commercialAll=${licenseDoc.commercialAll}(数据集逐项标签 pending,已核不等于无条件可商用)`,
      missing: '待补:country 目录数据集逐项许可标签核对',
    };
  }
  if (readbackDoc) {
    if (!validateWorldBankTrueReadback(readbackDoc) || readbackDoc.catalogSha256 !== card.sha256) {
      throw new Error('worldbank readback doc invalid');
    }
    const i = dims.findIndex((d) => d.dim === '真读');
    const ok = readbackDoc.trueReadback === 'done' && readbackDoc.checkedCount === 3
      && readbackDoc.nameMatchCount === 3;
    dims[i] = {
      dim: '真读', state: ok ? 'pass' : 'fail',
      evidence: `country/{id} 真抓 checked=${readbackDoc.checkedCount} nameMatch=${readbackDoc.nameMatchCount}/3 trueReadback=${readbackDoc.trueReadback};sendJudge=pending 分开标`,
      missing: ok ? null : '待补:真读对版',
    };
  }
  if (instDoc) {
    validateWorldBankInstitutionLicenseDoc(instDoc, card.sha256);
    const i = dims.findIndex((d) => d.dim === '机构归属');
    dims[i] = { dim: '机构归属', state: 'pass',
      evidence: `官方许可页 ${instDoc.evidenceUrl} http=${instDoc.httpStatus} sha256=${instDoc.sha256} institution=${instDoc.institution} producer=${instDoc.producer} 默认许可=${instDoc.defaultLicense} commercialAll=false`,
      missing: null };
    const j = dims.findIndex((d) => d.dim === '许可');
    if (dims[j].state === 'pass') dims[j] = { ...dims[j], missing: null };
  }
  const failedDims = dims.filter((d) => d.state === 'fail').map((d) => d.dim);
  const pendingDims = dims.filter((d) => d.state === 'pending').map((d) => d.dim);
  return {
    source: 'worldbank' as const, cmd: 'CMD20261225252' as const, catalogSha256: card.sha256,
    dims, verdict: (failedDims.length ? 'fail' : pendingDims.length ? 'pending' : 'pass') as WorldBankDimState,
    pendingDims, failedDims, passCount: dims.filter((d) => d.state === 'pass').length,
    commercialAll: false as const, sendJudge: 'pending' as const,
    accepted: false as const, price: null,
  };
}
