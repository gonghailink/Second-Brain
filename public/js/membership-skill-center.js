// Cockpit skill center client （我的技能中心渲染）.
// Reads the mother-internal skill_center face: the member's
// AI skills, categories, frequent vs dusty, self-built
// first — all derived backend-side from the skill ledger +
// account tier single sources. Renders backend fields only;
// a malformed payload (non-null price, counts disagreeing
// with the skill list, unknown usage) is refused whole —
// fail-closed, no fake skills. No polling.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function isStr(v) { return typeof v === "string" && v.length > 0; }
  function validSkill(s) {
    return s && isStr(s.skill_key) && isStr(s.name_zh) &&
      isStr(s.category) && isStr(s.usage_zh) &&
      typeof s.self_built === "boolean" &&
      Number.isInteger(s.use_count) && s.use_count >= 0 &&
      (s.last_used_at === null || Number.isFinite(s.last_used_at)) &&
      ["frequent", "dusty"].indexOf(s.usage) >= 0 &&
      (s.note_zh === null || isStr(s.note_zh)) &&
      typeof s.watch === "boolean";
  }
  function validCenter(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (!isStr(r.current_tier_zh) || !isStr(r.summary_zh)) return false;
    if (!Array.isArray(r.skills) || !r.skills.every(validSkill)) return false;
    if (!Array.isArray(r.categories)) return false;
    var frequent = r.skills.filter(function (s) { return s.usage === "frequent"; }).length;
    var selfBuilt = r.skills.filter(function (s) { return s.self_built; }).length;
    return r.total_count === r.skills.length &&
      r.frequent_count === frequent &&
      r.dusty_count === r.skills.length - frequent &&
      r.self_built_count === selfBuilt;
  }
  async function callSkillCenter(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "skill_center", args: [],
      }),
    });
    var data = await res.json();
    var result = data && data.result;
    if (!res.ok || !validCenter(result))
      throw new Error("bad_skill_center_response");
    return result;
  }
  function renderSkillCenter(r) {
    var cats = r.categories.length
      ? r.categories.map(function (c) {
          return esc(c.category) + " " + c.count;
        }).join(" · ")
      : "暂无分类";
    var rows = r.skills.length
      ? r.skills.map(function (s) {
          return "<li>" + esc(s.name_zh) +
            "（" + esc(s.category) +
            (s.self_built ? " · 自建" : "") +
            " · " + esc(s.usage_zh) +
            " · 用过" + s.use_count + "次" +
            (s.watch ? " · 待留意" : "") +
            (s.note_zh ? " · " + esc(s.note_zh) : "") +
            "）</li>";
        }).join("")
      : "<li>尚无技能登记</li>";
    return "<ul class=\"skill-center\">" +
      "<li>当前档位：" + esc(r.current_tier_zh) +
      (r.can_annotate ? " · 可标注管理" : " · 基础版（高级档可标注管理）") +
      "</li>" +
      "<li>" + esc(r.summary_zh) + "</li>" +
      "<li>" + cats + "</li>" +
      rows + "</ul>";
  }
  function mount(host, msg) {
    callSkillCenter(window.fetch.bind(window)).then(function (r) {
      host.innerHTML = renderSkillCenter(r);
    }).catch(function () {
      if (msg) msg.textContent = "技能中心数据异常，已拦截显示，请稍后重试";
    });
  }
  var api = { callSkillCenter: callSkillCenter, renderSkillCenter: renderSkillCenter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipSkillCenter = api;
    var host = document.getElementById("cockpit-membership-skill-center");
    if (host) mount(host, document.getElementById("cockpit-membership-skill-center-msg"));
  }
})();
