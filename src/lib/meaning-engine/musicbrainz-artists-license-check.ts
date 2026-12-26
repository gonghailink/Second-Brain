// MusicBrainz 艺术家元数据许可/机构核查校验（CMD254·liudi-real-s3k2-1225）
// 许可 checked-restricted（混合口径）：核心数据 CC0 公共领域可任意
// 使用；补充数据 CC BY-NC-SA 3.0 仅非商用+署名 MusicBrainz+相同
// 方式共享；MetaBrainz Foundation 持商用授权权。混合口径非无条件
// → commercialAll=false、attributionRequired=true，补充口径商用
// 停报掌舵人。机构：MetaBrainz Foundation (MusicBrainz)。
export interface MusicBrainzArtistsLicenseCheck { source: 'musicbrainz-artists'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMusicBrainzArtistsLicenseCheck(catalogSha256: string, lic: any): MusicBrainzArtistsLicenseCheck {
  if (!lic || lic.source !== 'musicbrainz-artists' || lic.verdict !== 'checked-restricted') throw new Error('musicbrainz-artists license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('musicbrainz-artists license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('musicbrainz-artists license commercial/attribution');
  if (!String(lic.license).includes('core data CC0') || !String(lic.license).includes('Attribution-NonCommercial-ShareAlike 3.0') || !String(lic.license).includes('not unconditional')) throw new Error('musicbrainz-artists license name');
  if (!String(lic.institution).includes('MetaBrainz Foundation')) throw new Error('musicbrainz-artists institution');
  const urls = ['https://musicbrainz.org/doc/About/Data_License', 'https://musicbrainz.org/doc/About'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('musicbrainz-artists license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('musicbrainz-artists license accepted/price');
  return lic as MusicBrainzArtistsLicenseCheck;
}
