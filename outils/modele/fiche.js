(function(){
  var indexSections = ['acteurs','chiffres','espaces'];
  var nameMap = {};
  var counter = 0;

  function normalize(s){
    return s.replace(/ /g,' ').replace(/\s+/g,' ').trim();
  }

  // 1) Give every index entry a stable id, and record every name/place/figure
  //    it contains so body mentions can link back to it.
  indexSections.forEach(function(secId){
    var sec = document.getElementById(secId);
    if(!sec) return;
    var divs = sec.querySelectorAll('.idxgrid > div');
    divs.forEach(function(div){
      if(!div.id){
        div.id = 'idx-' + (counter++);
      }
      var spans = div.querySelectorAll('span.person, span.place, span.chiffre');
      spans.forEach(function(span){
        var key = normalize(span.textContent);
        if(key && !(key in nameMap)){
          nameMap[key] = div.id;
        }
      });
    });
  });

  // 2) Walk every other person/place/chiffre mention in the document and,
  //    where its text matches an index entry, wrap it in a link to that entry.
  var candidates = document.querySelectorAll('span.person, span.place, span.chiffre');
  candidates.forEach(function(span){
    if(span.closest('#acteurs, #chiffres, #espaces')) return;
    if(span.closest('a')) return;
    var key = normalize(span.textContent);
    var targetId = nameMap[key];
    if(targetId){
      var a = document.createElement('a');
      a.href = '#' + targetId;
      a.className = 'autolink';
      span.parentNode.insertBefore(a, span);
      a.appendChild(span);
    }
  });
})();

// 3) Make every in-page link land in the middle of the screen instead of
//    jumping to the very top (where the sticky nav bar can hide/cut it off).
(function(){
  function centerOn(id, smooth){
    if(!id) return;
    var el = document.getElementById(id);
    if(!el) return;
    el.scrollIntoView({behavior: smooth ? 'smooth' : 'auto', block: 'center'});
  }

  // Let the browser follow the link normally (so the URL hash really changes
  // and the native :target CSS flash-highlight still fires), then nudge the
  // scroll position to the middle of the screen right after.
  document.addEventListener('click', function(e){
    var a = e.target.closest('a[href^="#"]');
    if(!a) return;
    var id = a.getAttribute('href').slice(1);
    if(!id) return;
    if(!document.getElementById(id)) return;
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){ centerOn(id, true); });
    });
  });

  // Direct load / refresh on a URL that already has a hash.
  if(window.location.hash){
    window.addEventListener('load', function(){
      setTimeout(function(){ centerOn(window.location.hash.slice(1), false); }, 50);
    });
  }
})();
