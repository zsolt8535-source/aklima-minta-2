/* Menü és mintaűrlap: az űrlap szándékosan nem küld és nem tárol semmit. */
(function(){
  var menu = document.querySelector('.menu');
  if(menu){
    menu.addEventListener('click', function(e){ if(e.target.closest('a')) menu.open = false; });
    document.addEventListener('click', function(e){ if(menu.open && !menu.contains(e.target)) menu.open = false; });
  }
  var urlap = document.getElementById('urlap');
  if(urlap){
    var j = document.getElementById('jelzes');
    j.setAttribute('data-alap', j.textContent);
    var jelez = function(e){
      if(e) e.preventDefault();
      j.textContent = 'Ez csak minta: az adatokat nem küldtük el és nem tároltuk.';
      j.classList.add('aktiv');
    };
    document.getElementById('kuldes').addEventListener('click', jelez);
    urlap.addEventListener('submit', jelez);
  }
  var kereso = document.getElementById('fokereso');
  if(kereso){
    kereso.addEventListener('submit', function(e){
      e.preventDefault();
      var q = kereso.querySelector('input').value.trim();
      location.href = 'klimak.html' + (q ? '#q=' + encodeURIComponent(q) : '');
    });
  }
})();
