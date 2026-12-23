// 驾驶舱离线明示: SW 按设计不缓存(防部署后旧壳),断网时只诚实亮横幅,
// 数据可能不是最新;恢复连接自动收起。不缓存、不轮询、不存本地。
(function () {
  var banner = document.getElementById("cockpit-offline");
  if (!banner) return;
  function update() {
    banner.hidden = navigator.onLine !== false;
  }
  window.addEventListener("offline", update);
  window.addEventListener("online", update);
  update();
})();
