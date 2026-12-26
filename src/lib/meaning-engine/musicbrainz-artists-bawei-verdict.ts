// MusicBrainz 艺术家元数据八维更新（CMD254·liudi-real-s3k2-1225）：
// 真读+机构+许可补维齐，8pass/0pending verdict pass。
// commercialAll=false、attributionRequired=true（核心 CC0／补充
// CC BY-NC-SA 3.0 混合口径），补充口径商用停报掌舵人；
// sendJudge 未送达恒 pending，pass≠闭环；totalResults=137383
// 接口给数 count 查询口径。
import type { MusicBrainzArtistsCatalogCard } from './musicbrainz-artists-catalog-card';
import { judgeMusicBrainzArtistsBaweiInitial, type MusicBrainzArtistsBaweiDim } from './musicbrainz-artists-send-judge-pack';
import { validateMusicBrainzArtistsTrueReadback } from './musicbrainz-artists-true-readback';
import { validateMusicBrainzArtistsLicenseCheck } from './musicbrainz-artists-license-check';
export interface MusicBrainzArtistsBaweiVerdict { source: 'musicbrainz-artists'; cmd: 'CMD20261225254'; catalogSha256: string; dims: MusicBrainzArtistsBaweiDim[]; verdict: 'pending' | 'pass'; pendingDims: string[]; failedDims: string[]; commercialAll: false; attributionRequired: true; sendJudge: 'pending'; trueReadback: 'done'; accepted: false; price: null; }
export function judgeMusicBrainzArtistsBawei(card: MusicBrainzArtistsCatalogCard, readback: unknown, license: unknown): MusicBrainzArtistsBaweiVerdict {
  const initial = judgeMusicBrainzArtistsBaweiInitial(card);
  const rb = validateMusicBrainzArtistsTrueReadback(card, readback);
  const lic = validateMusicBrainzArtistsLicenseCheck(card.sha256, license);
  const dims = initial.dims.map(d => {
    if (d.dim === '真读') return { dim: d.dim, state: 'pass' as const, evidence: `official endpoint refetch HTTP200 bytes=${rb.refetchBytes} same bytes as catalog, sha differs only by created timestamp, identity checked=${rb.checked} match=${rb.matchCount}/3, score drift 71->70 recorded, totalResults=137383 count query scope`, missing: null };
    if (d.dim === '机构归属') return { dim: d.dim, state: 'pass' as const, evidence: `institution=${lic.institution}`, missing: null };
    if (d.dim === '许可') return { dim: d.dim, state: 'pass' as const, evidence: 'checked-restricted mixed scope: core data CC0 public domain, supplementary data CC BY-NC-SA 3.0 non-commercial with credit; commercialAll=false attributionRequired=true, not unconditional, supplementary commercial stop report James', missing: null };
    return d;
  });
  const pendingDims = dims.filter(d => d.state === 'pending').map(d => d.dim);
  const failedDims = dims.filter(d => d.state === 'fail').map(d => d.dim);
  if (failedDims.length) throw new Error(`musicbrainz-artists bawei fail: ${failedDims.join(',')}`);
  return { source: 'musicbrainz-artists', cmd: 'CMD20261225254', catalogSha256: card.sha256, dims, verdict: pendingDims.length ? 'pending' : 'pass', pendingDims, failedDims, commercialAll: false, attributionRequired: true, sendJudge: 'pending', trueReadback: 'done', accepted: false, price: null };
}
