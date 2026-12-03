/* Klímakereső: lista + gépadatlap. Az adat az adat/adat.js-ből jön (window.AKLIMA). */
(function(){
  var adat = window.AKLIMA;
  var $ = function(id){ return document.getElementById(id); };
  if(!adat){ $('talalatszam').textContent = 'A készülékadatok nem töltődtek be.'; return; }

  var NEV = { Lg:'LG' };
  var esc = function(s){ return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); };
  var egyszeru = function(s){ return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,''); };
  var szam = function(s){ return parseFloat(String(s).replace(/\s/g,'').replace(',','.')) || 0; };
  var tizedes = function(s){ return String(s).replace(/(\d)\.(\d)/g,'$1,$2'); };
  var maxertek = function(s){ var m = String(s).match(/[\d.]+/g); return m ? Math.max.apply(null,m.map(Number)) : 0; };

  /* "0 - 2.5 kW" -> "max. 2,5 kW", "0 kW" -> nincs adat */
  function teljesitmeny(s){
    var m = String(s||'').trim().match(/^([\d.]+)(?:\s*-\s*([\d.]+))?\s*kW$/);
    if(!m) return '';
    if(m[2] === undefined) return Number(m[1]) ? tizedes(m[1])+' kW' : '';
    if(!Number(m[1])) return Number(m[2]) ? 'max. '+tizedes(m[2])+' kW' : '';
    return tizedes(m[1])+'–'+tizedes(m[2])+' kW';
  }
  function zaj(s){
    var m = String(s||'').match(/(\d+)\s*\/\s*(\d+)/);
    if(!m) return '';
    var r = [];
    if(+m[1]) r.push(m[1]);
    if(+m[2]) r.push(m[2]);
    return r.length === 2 ? r.join(' / ')+' dB' : (+m[1] ? m[1]+' dB (beltéri)' : '');
  }

  /* az eredeti adatlapszöveg szétszedése */
  var CIMKEK = [
    ['tipuskod','Típus:'],['kivitel','Kivitel:'],['energia','Energiaosztály:'],['inverteres','Inverteres:'],
    ['hutes','Hűtés:'],['futes','Fűtés:'],['btuh','Hűtés (BTU):'],['btuf','Fűtés (BTU)'],['eer','EER:'],['cop','COP:'],
    ['zaj','Zaj beltéri/kültéri:'],['legszallitas','Légszállítás:'],['felvh','Teljesítményfelvétel hűtés:'],['felvf','Teljesítményfelvétel fűtés:'],
    ['aramh','Áramfelvétel hűtés:'],['aramf','Áramfelvétel fűtés:'],['meretb','Méret beltéri:'],['meretk','Méret kültéri:']
  ];
  function szetszed(t){
    var s = t.adatlap_szoveg || '';
    var eleje = s.lastIndexOf('Típus:');
    var farok = s.slice(eleje), mezok = {}, helyek = [], honnan = 0;
    CIMKEK.forEach(function(c){
      var i = farok.indexOf(c[1], honnan);
      if(i < 0) return;
      helyek.push({k:c[0], i:i, h:c[1].length});
      honnan = i + c[1].length;
    });
    helyek.forEach(function(h,n){
      var v = farok.slice(h.i+h.h, n+1 < helyek.length ? helyek[n+1].i : undefined);
      mezok[h.k] = v.replace('(szél x mag x mély)','').replace(/^\s*:/,'').trim();
    });
    var kod = mezok.tipuskod || '';
    var nev = t.tipus.replace(kod,'').trim();
    var m = s.indexOf('(Fantázianév):');
    var leiras = m < 0 ? '' : s.slice(m+14, eleje).trim();
    if(nev && leiras.toLowerCase().indexOf(nev.toLowerCase()) === 0) leiras = leiras.slice(nev.length);
    var darabol = function(minta){
      var ki = [];
      leiras.split(minta).forEach(function(r){
        r = r.replace(/^[\s.\-–•]+|[\s\-–•]+$/g,'').trim();
        if(r.length > 2 && ki.indexOf(r) < 0) ki.push(r.charAt(0).toUpperCase()+r.slice(1));
      });
      return ki;
    };
    var jellemzok = darabol(/\s*•\s*|\s+\.(?=\S)|\s+\.\s+/);
    /* néhány adatlap gondolatjellel sorol fel */
    if(jellemzok.length < 3) jellemzok = darabol(/\s*•\s*|\s+[\-–]\s+|\s+!\s+/);
    mezok.jellemzok = jellemzok;
    mezok.nev = nev;
    return mezok;
  }

  var gepek = adat.termekek.map(function(t){
    var g = { t:t, id:String(t.id), marka:NEV[t.gyarto]||t.gyarto, ar:szam(t.ar_netto.replace('Ft','')),
      zajb:szam(t.zaj), telj:maxertek(t.teljesitmeny), m:null };
    g.m = szetszed(t);
    g.kulcs = egyszeru(g.marka+' '+t.tipus+' '+(g.m.tipuskod||''));
    return g;
  });

  var KEZDO = function(){ return { q:'', marka:'', kivitel:[], inverteres:[], energia:[], tol:0, ig:0 }; };
  var sz = KEZDO();

  /* ---- szűrőpanel felépítése ---- */
  function szamol(mezo, ertek){ return gepek.filter(function(g){ return g.t[mezo] === ertek; }).length; }
  function opciok(hova, mezo, ertekek, felirat){
    $(hova).insertAdjacentHTML('beforeend', ertekek.map(function(v){
      return '<label class="opcio"><input type="checkbox" data-mezo="'+mezo+'" value="'+esc(v)+'"><span>'+esc(felirat?felirat(v):v)+'</span><small>'+szamol(mezo,v)+'</small></label>';
    }).join(''));
  }
  var egyedi = function(mezo){ var r=[]; gepek.forEach(function(g){ if(r.indexOf(g.t[mezo])<0) r.push(g.t[mezo]); }); return r; };
  opciok('f-kivitel','kivitel', egyedi('kivitel').sort(function(a,b){ return szamol('kivitel',b)-szamol('kivitel',a); }),
    function(v){ return v === 'Parapet-menyezeti' ? 'Parapet-mennyezeti' : v; });
  opciok('f-inverteres','inverteres', egyedi('inverteres').sort(), function(v){ return v === 'On-off' ? 'Hagyományos (on-off)' : v; });
  var SORREND = ['AAA','AA','A','B','C','D'];
  opciok('f-energia','energia', egyedi('energia').sort(function(a,b){ return SORREND.indexOf(a)-SORREND.indexOf(b); }));

  var markak = egyedi('gyarto').sort(function(a,b){ return (NEV[a]||a).localeCompare(NEV[b]||b,'hu'); });
  $('markagombok').innerHTML = '<button type="button" data-marka="">Mind<small>'+gepek.length+' készülék</small></button>' +
    markak.map(function(m){ return '<button type="button" data-marka="'+esc(NEV[m]||m)+'">'+esc(NEV[m]||m)+'<small>'+szamol('gyarto',m)+' készülék</small></button>'; }).join('');

  /* ---- lista ---- */
  function szurt(){
    var q = egyszeru(sz.q);
    var r = gepek.filter(function(g){
      if(q && g.kulcs.indexOf(q) < 0) return false;
      if(sz.marka && g.marka !== sz.marka) return false;
      if(sz.kivitel.length && sz.kivitel.indexOf(g.t.kivitel) < 0) return false;
      if(sz.inverteres.length && sz.inverteres.indexOf(g.t.inverteres) < 0) return false;
      if(sz.energia.length && sz.energia.indexOf(g.t.energia) < 0) return false;
      if(sz.tol && g.ar < sz.tol) return false;
      if(sz.ig && g.ar > sz.ig) return false;
      return true;
    });
    var r2 = $('rendezes').value;
    var vegere = function(v){ return v || 1e9; };
    r.sort(function(a,b){
      if(r2 === 'ar-le') return b.ar-a.ar;
      if(r2 === 'marka') return a.marka.localeCompare(b.marka,'hu') || a.t.tipus.localeCompare(b.t.tipus,'hu');
      if(r2 === 'zaj') return vegere(a.zajb)-vegere(b.zajb) || a.ar-b.ar;
      if(r2 === 'telj') return vegere(a.telj)-vegere(b.telj) || a.ar-b.ar;
      if(r2 === 'telj-le') return b.telj-a.telj || a.ar-b.ar;
      return a.ar-b.ar;
    });
    return r;
  }
  function kodHtml(g){ return esc(g.m.tipuskod || g.t.tipus).replace(/\//g,'/<wbr>'); }
  function sor(cim, ertek){ return ertek ? '<dt>'+cim+'</dt><dd>'+esc(ertek)+'</dd>' : ''; }
  function kartya(g){
    return '<li><a class="gep" href="#gep-'+g.id+'">' +
      '<span class="kepdoboz"><img src="adat/'+esc(g.t.kep)+'" width="448" height="311" loading="lazy" alt=""></span>' +
      '<span class="adat"><span class="marka">'+esc(g.marka)+'</span><h3>'+kodHtml(g)+'</h3>' + (g.m.nev ? '<span class="modell">'+esc(g.m.nev)+'</span>' : '') +
      '<dl>' + sor('Kivitel', g.t.kivitel === 'Parapet-menyezeti' ? 'Parapet-mennyezeti' : g.t.kivitel) +
      sor('Hűtés', teljesitmeny(g.t.teljesitmeny)) + sor('Zaj', zaj(g.t.zaj)) +
      sor('Energia', g.t.energia) + sor('Inverteres', g.t.inverteres === 'Inverteres' ? 'igen' : 'nem') + '</dl>' +
      '<span class="ar"><b>'+esc(g.t.ar_netto).replace(/ /g,'&nbsp;')+' <small>+&nbsp;áfa</small></b><span>Adatlap&nbsp;→</span></span></span></a></li>';
  }
  function frissit(){
    var r = szurt();
    $('gepek').innerHTML = r.map(kartya).join('');
    $('ures').hidden = r.length > 0;
    $('talalatszam').textContent = r.length + ' készülék' + (sz.marka ? ' · ' + sz.marka : '');
    [].forEach.call(document.querySelectorAll('#markagombok button'), function(b){
      b.setAttribute('aria-pressed', String(b.getAttribute('data-marka') === sz.marka));
    });
    var n = sz.kivitel.length + sz.inverteres.length + sz.energia.length + (sz.tol?1:0) + (sz.ig?1:0);
    $('szuro-nyito').textContent = 'Szűrők' + (n ? ' ('+n+')' : '');
    var k = $('marka-katalogus');
    k.hidden = !sz.marka;
    if(sz.marka){ k.href = 'katalogusok.html#' + egyszeru(sz.marka); k.textContent = sz.marka + ' gyártói katalógusok →'; }
  }
  function alaphelyzet(){
    sz = KEZDO();
    $('kereses').value = ''; $('ar-tol').value = '0'; $('ar-ig').value = '0';
    [].forEach.call(document.querySelectorAll('#szurok input[type=checkbox]'), function(c){ c.checked = false; });
  }

  $('kereses').addEventListener('input', function(){ sz.q = this.value; frissit(); });
  $('keresourlap').addEventListener('submit', function(e){
    e.preventDefault(); sz.q = $('kereses').value; frissit(); $('kereses').blur();
    $('talalatok').scrollIntoView();
  });
  $('markagombok').addEventListener('click', function(e){
    var b = e.target.closest('button'); if(!b) return;
    var m = b.getAttribute('data-marka');
    sz.marka = (sz.marka === m) ? '' : m; frissit();
  });
  $('szurok').addEventListener('change', function(e){
    var el = e.target;
    if(el.type === 'checkbox'){
      var t = sz[el.getAttribute('data-mezo')], i = t.indexOf(el.value);
      if(el.checked && i < 0) t.push(el.value);
      if(!el.checked && i >= 0) t.splice(i,1);
    } else { sz.tol = +$('ar-tol').value; sz.ig = +$('ar-ig').value; }
    frissit();
  });
  $('rendezes').addEventListener('change', frissit);
  $('torles').addEventListener('click', function(){ alaphelyzet(); frissit(); });
  $('ures-torles').addEventListener('click', function(){ alaphelyzet(); frissit(); });
  $('szuro-nyito').addEventListener('click', function(){
    var ny = $('szurok').classList.toggle('nyitva');
    this.setAttribute('aria-expanded', String(ny));
  });

  /* ---- gépadatlap ---- */
  function tabla(cim, sorok){
    var t = sorok.filter(function(s){ return s[1]; }).map(function(s){ return '<tr><th scope="row">'+s[0]+'</th><td>'+esc(s[1])+'</td></tr>'; }).join('');
    return t ? '<table class="tabla"><caption>'+cim+'</caption><tbody>'+t+'</tbody></table>' : '';
  }
  var nemnulla = function(v, egyseg){ return (v && szam(v)) ? tizedes(v.replace(/\s*(kW|A|m\s*3\s*\/h)\s*$/,'').trim()) + egyseg : ''; };
  var meret = function(v){ return (v && !/^0x0x0/.test(v) && /\d/.test(v)) ? v.replace(/x/g,' × ')+' mm' : ''; };

  function adatlap(g){
    var m = g.m, t = g.t, kivitel = t.kivitel === 'Parapet-menyezeti' ? 'Parapet-mennyezeti' : t.kivitel;
    var teljes = g.marka + ' ' + t.tipus;
    $('a-kep').src = 'adat/' + t.kep;
    $('a-kep').alt = teljes;
    $('a-marka').textContent = g.marka;
    $('a-nev').innerHTML = kodHtml(g);
    $('a-modell').textContent = m.nev;
    $('a-modell').hidden = !m.nev;
    $('a-ar').innerHTML = esc(t.ar_netto) + ' <small>+ áfa (nettó ár)</small>';
    $('a-cimkek').innerHTML = [kivitel, t.inverteres === 'Inverteres' ? 'Inverteres' : 'Hagyományos (on-off)', 'Energiaosztály: '+t.energia]
      .map(function(v){ return '<li>'+esc(v)+'</li>'; }).join('');
    $('a-katalogus').href = 'katalogusok.html#' + egyszeru(g.marka);
    $('a-katalogus').textContent = g.marka + ' katalógusok';
    $('a-adatok').innerHTML =
      tabla('Teljesítmény', [
        ['Hűtés', teljesitmeny(m.hutes)], ['Fűtés', teljesitmeny(m.futes)],
        ['Hűtés (BTU)', nemnulla(m.btuh,'')], ['Fűtés (BTU)', nemnulla(m.btuf,'')],
        ['EER (hűtési jóságfok)', nemnulla(m.eer,'')], ['COP (fűtési jóságfok)', nemnulla(m.cop,'')]]) +
      tabla('Fogyasztás', [
        ['Felvett teljesítmény, hűtés', nemnulla(m.felvh,' W')], ['Felvett teljesítmény, fűtés', nemnulla(m.felvf,' W')],
        ['Áramfelvétel, hűtés', nemnulla(m.aramh,' A')], ['Áramfelvétel, fűtés', nemnulla(m.aramf,' A')]]) +
      tabla('Zaj, légszállítás, méretek', [
        ['Zaj, beltéri / kültéri', zaj(m.zaj)], ['Légszállítás', nemnulla(m.legszallitas,' m³/h')],
        ['Beltéri méret', meret(m.meretb)], ['Kültéri méret', meret(m.meretk)]]) +
      (meret(m.meretb) || meret(m.meretk) ? '<p class="ar-jegyzet">Méret: szélesség × magasság × mélység.</p>' : '');
    $('a-jellemzok').innerHTML = m.jellemzok.map(function(j){ return '<li>'+esc(j)+'</li>'; }).join('');
    $('a-jellemzo-resz').hidden = !m.jellemzok.length;
    $('berendezes').value = teljes;
    var j = $('jelzes');
    j.textContent = j.getAttribute('data-alap'); j.classList.remove('aktiv');
    document.title = teljes + ' – A-Klima Kft. (mintaoldal)';
  }

  /* ---- nézetváltás a cím végi horgony alapján ---- */
  var listaHely = 0, nezet = 'lista', cim = document.title;
  function ugras(y){ document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0,y); document.documentElement.style.scrollBehavior = ''; }
  function utvonal(){
    var h = decodeURIComponent(location.hash.slice(1));
    var g = null, m = h.match(/^gep-(\w+)$/);
    if(m) g = gepek.filter(function(x){ return x.id === m[1]; })[0];
    if(h === 'ajanlat' && nezet === 'gep') return;
    if(g){
      if(nezet === 'lista') listaHely = window.scrollY;
      nezet = 'gep';
      adatlap(g);
      $('lista-nezet').hidden = true; $('gep-nezet').hidden = false;
      ugras(0);
      return;
    }
    var volt = nezet;
    nezet = 'lista';
    $('gep-nezet').hidden = true; $('lista-nezet').hidden = false;
    document.title = cim;
    if(volt === 'gep'){ ugras(listaHely); return; }
    var p = h.match(/^(marka|q)=(.*)$/);
    if(p){
      alaphelyzet();
      if(p[1] === 'marka') sz.marka = p[2]; else { sz.q = p[2]; $('kereses').value = p[2]; }
      frissit();
      if(sz.q) $('talalatok').scrollIntoView(); else ugras(0);
    } else {
      frissit();
    }
  }
  $('a-vissza').addEventListener('click', function(e){
    e.preventDefault();
    history.pushState(null, '', location.pathname + location.search + '#lista');
    utvonal();
  });
  $('a-ajanlat').addEventListener('click', function(e){
    e.preventDefault();
    $('ajanlat').scrollIntoView();
  });
  window.addEventListener('hashchange', utvonal);
  window.addEventListener('popstate', utvonal);
  utvonal();
})();
