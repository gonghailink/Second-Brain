// Task center skeleton: same-origin only, membership gate fail-closed, honest empty state.
// Payload gate: ok must be true, locked must be boolean, and a
// locked face must carry zero tasks — a polluted locked payload
// with titles is refused whole, never rendered (switch bypass).
(function(){
  function validTasks(d){
    if(!d||d.ok!==true||typeof d.locked!=='boolean'||!Array.isArray(d.tasks)) return false;
    if(d.locked&&d.tasks.length) return false;
    if(d.tasks.length>200) return false;
    var seen={};
    for(var i=0;i<d.tasks.length;i++){
      var t=d.tasks[i];
      if(!t||typeof t!=='object') return false;
      var id=typeof t.id==='string'?t.id.trim():'';
      var title=typeof t.title==='string'?t.title.trim():'';
      var status=typeof t.status==='string'?t.status.trim():'';
      if(!id||id.length>128||seen[id]) return false;
      if(!title||title.length>200) return false;
      if(!status||status.length>64) return false;
      seen[id]=1;
    }
    return true;
  }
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
      .then(function(d){ if(!validTasks(d)) throw new Error('bad_tasks_response'); render(d.tasks); return d.tasks; })
      .catch(function(){ render([]); return []; });
  }
  if(typeof document!=='undefined' && document.getElementById){
    if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',load);
    else load();
  }
  if(typeof module!=='undefined') module.exports={render:render,load:load,validTasks:validTasks};
})();
