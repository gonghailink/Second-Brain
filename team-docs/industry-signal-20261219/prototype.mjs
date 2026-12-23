// 行业数据定发展 CMD202612190046（本地样机，未接生产、未用真实用户数据）
// 掌舵人13:33定：用户行业数据决定发展方式，用户真实数据是主要参考，我们的数据未必有用户真实。
// 落地：同意范围内脱敏聚合→观势方向研判主要参考源之一；与阿拉丁采集交叉验证；
// 分歧时用户真实数据权重优先并标注。原始用户数据不进聚合输出（去标识+最小群抑制）。
export function aggregateIndustry(records, { minCohort = 5 } = {}) {
  const groups = new Map();
  for (const r of records) {
    if (!r.consent || typeof r.value !== 'number') continue; // 无同意不入
    const k = r.industry + '|' + r.metric;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r.value); // 只留数值，不留 userId
  }
  const out = [];
  for (const [k, vals] of groups) {
    const [industry, metric] = k.split('|');
    if (vals.length < minCohort) { out.push({ industry, metric, suppressed: true, cohort: vals.length }); continue; }
    const s = [...vals].sort((a, b) => a - b);
    out.push({ industry, metric, suppressed: false, cohort: vals.length,
      median: s[Math.floor(s.length / 2)], mean: vals.reduce((a, b) => a + b, 0) / vals.length });
  }
  return out;
}
export function crossValidate(userAgg, aladdin, { divergeThreshold = 0.2 } = {}) {
  // userAgg: aggregateIndustry 一条（未抑制）；aladdin: {value, source}
  if (!userAgg || userAgg.suppressed) return { judgement: aladdin.value, weights: { user: 0, aladdin: 1 },
    divergence: null, annotation: '用户聚合样本不足被抑制，仅阿拉丁采集，标待补' };
  const u = userAgg.median, a = aladdin.value;
  const rel = Math.abs(u - a) / Math.max(Math.abs(a), 1e-9);
  const signDiff = Math.sign(u) !== Math.sign(a) && u !== 0 && a !== 0;
  if (rel > divergeThreshold || signDiff) {
    return { judgement: 0.7 * u + 0.3 * a, weights: { user: 0.7, aladdin: 0.3 }, divergence: rel,
      annotation: `分歧：用户真实${u} vs 阿拉丁${a}，用户权重优先0.7并标注` };
  }
  return { judgement: 0.5 * u + 0.5 * a, weights: { user: 0.5, aladdin: 0.5 }, divergence: rel,
    annotation: '双路收敛，等权' };
}
