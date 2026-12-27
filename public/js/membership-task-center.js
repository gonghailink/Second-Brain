// Task center skeleton: same-origin only, membership gate fail-closed, honest empty state.
(function(){
  function render(tasks){
    var box=document.getElementById('cockpit-membership-task-center');
    var msg=document.getElementById('cockpit-membership-task-center-msg');
    if(!box) return;
    box.innerHTML='';
    if(!tasks||!tasks.length){ if(msg) msg.textContent='暂无任务'; return; }
    if(msg) msg.textContent='';
    tasks.forEach(function(t){
      var row=document.createElement('div');
      row.className='task-row';
      row.textContent=String(t.title||t.id||'任务')+' · '+String(t.status||'pending');
      box.appendChild(row);
    });
  }
  function load(){
    if(typeof fetch!=='function'){ render([]); return Promise.resolve([]); }
    return fetch('/cockpit/api/membership/tasks',{credentials:'same-origin'})
      .then(function(r){ if(!r.ok) throw new Error('http '+r.status); return r.json(); })
      .then(function(d){ var tasks=(d&&d.tasks)||[]; render(tasks); return tasks; })
      .catch(function(){ render([]); return []; });
  }
  if(typeof document!=='undefined' && document.getElementById){
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',load);
    else load();
  }
  if(typeof module!=='undefined') module.exports={render:render,load:load};
})();
