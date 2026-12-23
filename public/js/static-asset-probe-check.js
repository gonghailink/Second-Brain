// Static asset probe client: bad payload (price not null /
// deployed claimed / passed while missing or mismatched /
// registry drift) throws fail-closed.
(function () {
  "use strict";
  var PATHS = ["js/cockpit-acceptance-close.js","js/cockpit-admin.js","js/cockpit-ai-agent-intent.js","js/cockpit-audit.js","js/cockpit-auth.js","js/cockpit-avatars.js","js/cockpit-backup.js","js/cockpit-bloom-glow.js","js/cockpit-body-backdrop.js","js/cockpit-body-evolution.js","js/cockpit-body-frame.js","js/cockpit-body-lightup.js","js/cockpit-body-motion.js","js/cockpit-body-opening.js","js/cockpit-body-sound.js","js/cockpit-body-stardust.js","js/cockpit-body-starmap.js","js/cockpit-body-typography.js","js/cockpit-boot-sequence.js","js/cockpit-brain.js","js/cockpit-call.js","js/cockpit-chart-source.js","js/cockpit-close-grand-acceptance.js","js/cockpit-close-total-acceptance.js","js/cockpit-closing-stage-acceptance.js","js/cockpit-collab.js","js/cockpit-collection.js","js/cockpit-columns.js","js/cockpit-config-call.js","js/cockpit-consent.js","js/cockpit-console-zero.js","js/cockpit-control-room-layout.js","js/cockpit-cursor-stardust.js","js/cockpit-data-sale.js","js/cockpit-deep-space.js","js/cockpit-developer.js","js/cockpit-empty-nebula.js","js/cockpit-en-labels.js","js/cockpit-endpoint-guard.js","js/cockpit-erp.js","js/cockpit-evolution-interface.js","js/cockpit-eye-intent.js","js/cockpit-final-acceptance.js","js/cockpit-finish-record.js","js/cockpit-first-screen-hierarchy.js","js/cockpit-fleet-medal-rank.js","js/cockpit-fps-guard.js","js/cockpit-fullscreen-nav.js","js/cockpit-gesture-intent.js","js/cockpit-glass-panel.js","js/cockpit-glow-brain.js","js/cockpit-guanshi.js","js/cockpit-head-parallax.js","js/cockpit-header.js","js/cockpit-health.js","js/cockpit-holo-button.js","js/cockpit-holo-frame-bg.js","js/cockpit-holo-interact.js","js/cockpit-hologram-brain.js","js/cockpit-hologram-starmap.js","js/cockpit-junshi.js","js/cockpit-knowledge-starmap.js","js/cockpit-left-column.js","js/cockpit-luxury-frame.js","js/cockpit-luxury-typography.js","js/cockpit-matrix.js","js/cockpit-membership-final-acceptance.js","js/cockpit-motion-light.js","js/cockpit-mount-guard.js","js/cockpit-nebula-fallback.js","js/cockpit-nebula-webgl.js","js/cockpit-neural-signal.js","js/cockpit-notification.js","js/cockpit-offline.js","js/cockpit-opening-ceremony.js","js/cockpit-reactor-ring.js","js/cockpit-reference-align.js","js/cockpit-responsive-acceptance.js","js/cockpit-right-market.js","js/cockpit-scanline.js","js/cockpit-semantic.js","js/cockpit-sounds.js","js/cockpit-stage-color.js","js/cockpit-starfield.js","js/cockpit-theme-skin.js","js/cockpit-voice-intent.js","js/cockpit-voice.js","js/cockpit-waveform-bars.js"];
  function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
  function validateStaticAssetProbeCheck(r){
    if(!r||r.ok!==true||r.deployed!==false||r.price!==null||r.purchasable!==false)throw new Error("bad_static_asset_probe_check_response");
    if(!Array.isArray(r.assets)||r.asset_count!==PATHS.length||r.assets.length!==PATHS.length)throw new Error("bad_static_asset_probe_check_response");
    if(r.assets.map(function(a){return a&&a.path;}).join()!==PATHS.join())throw new Error("bad_static_asset_probe_check_response");
    var missing=r.assets.filter(function(a){return a.observed_status===null;}).map(function(a){return a.path;});
    var mismatched=r.assets.filter(function(a){return a.observed_status!==null&&a.passed!==true;}).map(function(a){return a.path;});
    if(missing.join()!==r.missing.join()||mismatched.join()!==r.mismatched.join())throw new Error("bad_static_asset_probe_check_response");
    if(r.probe_passed!==(missing.length===0&&mismatched.length===0))throw new Error("bad_static_asset_probe_check_response");
    return r;
  }
  function renderStaticAssetProbeCheck(r){
    validateStaticAssetProbeCheck(r);
    var rows=r.assets.map(function(a){
      return '<div class="row"><span>'+esc(a.path)+'</span><span>期望 '+a.expected_status+(a.observed_status===null?" 未探":" 实测 "+a.observed_status+" "+a.observed_bytes+"B")+(a.passed?" 过":"")+'</span></div>';
    }).join("");
    return '<div class="static-asset-probe-check"><h3>静态资源探活: 纯客户端JS逐个探, 缺一个驾驶舱就黑一块</h3><p>本地核查, 未部署, 价格待定</p>'+rows+"</div>";
  }
  var api={validateStaticAssetProbeCheck:validateStaticAssetProbeCheck,renderStaticAssetProbeCheck:renderStaticAssetProbeCheck};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(typeof window!=="undefined")window.StaticAssetProbeCheck=api;
})();
