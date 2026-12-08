(function() {
  var DELETED_KEY = 'ddlc_deleted_chrs_v1';

  function getDeleted() {
    try { return JSON.parse(localStorage.getItem(DELETED_KEY) || '[]'); }
    catch (e) { return []; }
  }

  function setDeleted(list) {
    try { localStorage.setItem(DELETED_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function getFS() {
    if (window.FS && typeof window.FS.readdir === 'function') return window.FS;
    if (window.Module && window.Module.FS && typeof window.Module.FS.readdir === 'function') return window.Module.FS;
    return null;
  }

  function getDirs(fs) {
    var out = [];
    ['/characters', '/game/characters'].forEach(function(d) {
      try { if (fs.analyzePath(d).exists) out.push(d); } catch (e) {}
    });
    return out.length ? out : ['/characters'];
  }

  function enforceDeleted() {
    var fs = getFS();
    if (!fs) return false;
    var deleted = getDeleted();
    var found = false;
    getDirs(fs).forEach(function(d) {
      try {
        if (fs.analyzePath(d).exists) {
          found = true;
          deleted.forEach(function(f) {
            try { fs.unlink(d + '/' + f); } catch (e) {}
          });
        }
      } catch (e) {}
    });
    return found;
  }

  // Run only after Ren'Py hides the presplash screen
  var bootPoll = setInterval(function() {
    var splash = document.getElementById('presplash');
    if (splash && splash.classList.contains('hidden')) {
      if (enforceDeleted()) clearInterval(bootPoll);
    }
  }, 500);

  // Inject UI once DOM is ready
  window.addEventListener('DOMContentLoaded', function() {
    var style = document.createElement('style');
    style.textContent =
      '#ContextContainer{top:28px !important;left:8px !important;z-index:99999 !important}' +
      '#chrModal{display:none;position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#222;color:#eee;border:2px solid #ffb6c1;border-radius:8px;padding:20px;width:360px;max-width:90vw;z-index:100000;box-shadow:0 8px 30px rgba(0,0,0,.95);font-family:sans-serif}' +
      '#chrModal h3{margin-top:0;color:#ffb6c1;display:flex;justify-content:space-between;align-items:center}' +
      '#chrList{list-style:none;padding:0;margin:15px 0;max-height:45vh;overflow-y:auto}' +
      '#chrList li{display:flex;justify-content:space-between;align-items:center;background:#333;padding:8px 12px;margin-bottom:8px;border-radius:4px;font-family:monospace;font-size:14px}' +
      '.chr-del{background:#444;color:#ff8787;border:1px solid #ff6b6b;border-radius:3px;padding:6px 10px;cursor:pointer}' +
      '#chrFoot{display:flex;justify-content:space-between;margin-top:15px}' +
      '#chrFoot button{background:#444;color:#fff;border:1px solid #aaa;padding:8px 12px;border-radius:4px;cursor:pointer}';
    document.head.appendChild(style);

    var menu = document.getElementById('ContextMenu');
    if (menu) {
      var btn = document.createElement('a');
      btn.textContent = 'Characters Folder';
      btn.href = 'javascript:void(0)';
      btn.onclick = function() {
        menu.style.display = 'none';
        var box = document.getElementById('ContextContainer');
        if (box) box.classList.remove('shown');
        enforceDeleted();
        renderList();
        modal.style.display = 'block';
      };
      menu.insertBefore(btn, menu.firstChild);
    }

    var modal = document.createElement('div');
    modal.id = 'chrModal';
    modal.innerHTML =
      '<h3><span>/characters</span><span style="font-size:12px;color:#aaa;font-weight:normal">Virtual FS</span></h3>' +
      '<ul id="chrList"></ul>' +
      '<div id="chrFoot">' +
        '<button type="button" id="chrRestoreBtn">+ Restore .chr</button>' +
        '<input id="chrFileIn" type="file" accept=".chr" style="display:none">' +
        '<button type="button" id="chrCloseBtn">Close</button>' +
      '</div>';
    document.body.appendChild(modal);

    document.getElementById('chrCloseBtn').onclick = function() { modal.style.display = 'none'; };
    document.getElementById('chrRestoreBtn').onclick = function() { document.getElementById('chrFileIn').click(); };
    document.getElementById('chrFileIn').onchange = function(e) {
      var file = e.target.files && e.target.files[0];
      var fs = getFS();
      if (!file || !fs) return;
      var reader = new FileReader();
      reader.onload = function(ev) {
        var data = new Uint8Array(ev.target.result);
        getDirs(fs).forEach(function(d) {
          try {
            try { fs.stat(d); } catch (_) { fs.mkdir(d); }
            fs.writeFile(d + '/' + file.name, data);
          } catch (err) {}
        });
        setDeleted(getDeleted().filter(function(n) { return n !== file.name; }));
        renderList();
        e.target.value = '';
      };
      reader.readAsArrayBuffer(file);
    };

    function renderList() {
      var list = document.getElementById('chrList');
      list.innerHTML = '';
      var fs = getFS();
      if (!fs) {
        list.innerHTML = '<li style="color:#aaa">Wait for the game to finish loading first.</li>';
        return;
      }
      var dirs = getDirs(fs);
      try {
        var files = fs.readdir(dirs[0]).filter(function(f) { return f !== '.' && f !== '..'; });
        if (!files.length) {
          list.innerHTML = '<li style="color:#aaa">(Folder is empty)</li>';
          return;
        }
        files.forEach(function(file) {
          var li = document.createElement('li');
          var span = document.createElement('span');
          span.textContent = file;
          var del = document.createElement('button');
          del.className = 'chr-del';
          del.textContent = 'Delete';
          del.onclick = function() {
            dirs.forEach(function(d) { try { fs.unlink(d + '/' + file); } catch (e) {} });
            var cur = getDeleted();
            if (cur.indexOf(file) === -1) { cur.push(file); setDeleted(cur); }
            renderList();
          };
          li.appendChild(span);
          li.appendChild(del);
          list.appendChild(li);
        });
      } catch (e) {
        list.innerHTML = '<li style="color:#ff8787">Directory not mounted yet. Start a New Game first!</li>';
      }
    }
  });
})();
