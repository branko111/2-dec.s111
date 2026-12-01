/* S111 – shared app script (header, auth guard, map, Google sign-in) */
(function () {
  'use strict';
  var CFG = window.S111_CONFIG;
  var COUNTRIES = CFG.COUNTRIES, CITIES = CFG.CITIES;
  var PAGE = document.body.getAttribute('data-page') || 'index';
  var PROTECTED = ['love', 'food', 'home', 'ride'];

  /* ---------------- storage ---------------- */
  function get(k, d) { try { var v = localStorage.getItem('s111_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function set(k, v) { try { localStorage.setItem('s111_' + k, JSON.stringify(v)); } catch (e) {} }
  function del(k) { try { localStorage.removeItem('s111_' + k); } catch (e) {} }

  var S = {
    country: get('country', 'AU'),
    city: get('city', 'SY'),
    gender: get('gender', 'm'),
    initials: get('initials', ''),
    phone: get('phone', ''),
    donation: get('donation', 0),
    loc: null,          // {lat, lon, acc, label, src}
    geoAsked: false
  };
  if (!COUNTRIES[S.country]) S.country = 'AU';
  if (!CITIES[S.city] || CITIES[S.city].country !== S.country) S.city = COUNTRIES[S.country].cities[0];

  function session() { return get('session', null); }
  function users() { return get('users', {}); }

  /* ---------------- helpers ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var toastT;
  function toast(msg) {
    var t = $('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 2600);
  }
  function dms(v, pos, neg) {
    var h = v < 0 ? neg : pos; v = Math.abs(v);
    var d = Math.floor(v), mf = (v - d) * 60, m = Math.floor(mf), s = ((mf - m) * 60).toFixed(1);
    return d + '°' + (m < 10 ? '0' : '') + m + "'" + (s < 10 ? '0' : '') + s + '"' + h;
  }
  function inBox(lat, lon, b) { return lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3]; }
  function cityAt(lat, lon) { for (var k in CITIES) if (inBox(lat, lon, CITIES[k].bbox)) return k; return null; }
  function backHref() { return 'index.html'; }

  /* ---------------- icons ---------------- */
  var IC = {
    heart: '<svg viewBox="0 0 24 24"><path fill="#dc2626" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.1 0 3.5 1.1 4.4 2.5h2c.9-1.4 2.3-2.5 4.4-2.5 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg>',
    food: '<svg viewBox="0 0 24 24"><path fill="#c2410c" d="M3 10.5C3 6.4 7 4 12 4s9 2.4 9 6.5c0 .5-.4.9-.9.9H3.9c-.5 0-.9-.4-.9-.9zM2.5 13.2h19a1.3 1.3 0 0 1 0 2.6h-19a1.3 1.3 0 0 1 0-2.6zM3.5 17.4h17v.6A2.9 2.9 0 0 1 17.6 21H6.4a2.9 2.9 0 0 1-2.9-3z"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path fill="#c2410c" d="M12 3 1.5 12h3v9h5.5v-6h4v6h5.5v-9h3z"/></svg>',
    ride: '<svg viewBox="0 0 24 24"><path fill="#c2410c" d="M5 10.5l1.7-4.3A2 2 0 0 1 8.6 5h6.8a2 2 0 0 1 1.9 1.2l1.7 4.3A2.2 2.2 0 0 1 21 12.7V17h-2v1.5a1.5 1.5 0 0 1-3 0V17H8v1.5a1.5 1.5 0 0 1-3 0V17H3v-4.3a2.2 2.2 0 0 1 2-2.2zm2.3 0h9.4l-1.2-3.1a.8.8 0 0 0-.7-.5H9.2a.8.8 0 0 0-.7.5z"/><circle cx="7" cy="13.6" r="1.4" fill="#fff"/><circle cx="17" cy="13.6" r="1.4" fill="#fff"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path fill="#86efac" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>'
  };

  /* ---------------- header ---------------- */
  function navLink(page, href, icon) {
    return '<li><a class="emo' + (PAGE === page ? ' active' : '') + '" href="' + href + '" data-protected title="' + page + '" aria-label="' + page + '"><span>' + icon + '</span></a></li>';
  }
  function authBox() {
    var s = session();
    if (s) {
      return '<li class="obox authbox signed">' +
        '<a class="emo" href="#" id="btnProfile" title="' + esc(s.name) + '"><span>' + (s.picture ? '<img class="avatar" src="' + esc(s.picture) + '" alt="" referrerpolicy="no-referrer">' : '👤') + '</span></a>' +
        '<a class="emo" href="#" id="btnSignOut" title="Sign out"><span>🚪</span></a></li>';
    }
    return '<li class="obox authbox">' +
      '<a class="emo' + (PAGE === 'signin' ? ' active' : '') + '" href="signin.html" title="Sign in"><span>🔑</span></a>' +
      '<a class="emo' + (PAGE === 'signup' ? ' active' : '') + '" href="signup.html" title="Sign up"><span>📝</span></a></li>';
  }
  function renderHeader() {
    var h = document.querySelector('header');
    if (!h) { h = document.createElement('header'); document.body.insertBefore(h, document.body.firstChild); }
    var flags = Object.keys(COUNTRIES).map(function (k) {
      var c = COUNTRIES[k];
      return '<li><button class="flag-btn' + (k === S.country ? ' active' : '') + '" data-country="' + k + '" title="' + c.name + '"><img src="' + c.flag + '" alt="' + c.name + '"></button></li>';
    }).join('');
    h.innerHTML =
      '<nav class="band dark nav1"><ul class="row aligned" id="nav1row">' +
        navLink('love', 'love.html', IC.heart) +
        navLink('food', 'food.html', IC.food) +
        navLink('home', 'home.html', IC.home) +
        navLink('ride', 'ride.html', IC.ride) +
        authBox() +
        '<li><button class="emo flash" id="btnVideo" title="Video"><span>🎬</span></button></li>' +
      '</ul></nav>' +
      '<nav class="band light nav2"><ul class="row aligned" id="nav2row">' + flags +
        '<li><div class="pill" id="cities"></div></li>' +
      '</ul></nav>' +
      '<nav class="band dark nav4"><div class="row">' +
        '<button class="ctrl" id="btnGender" title="Male / Female"><span class="g"></span></button>' +
        '<button class="ctrl" id="btnPhone" title="Mobile phone">' + IC.phone + '</button>' +
        '<button class="ctrl" id="btnInitials" title="Your initials"></button>' +
        '<div class="addr" id="addrBox"><input id="addrInput" placeholder="Your address" autocomplete="off"><ul class="sugg" id="addrList"></ul></div>' +
        '<div class="obox paybox"><button class="xbtn" id="btnFree" title="Donation"><span><small>$</small><b id="donVal">0</b></span></button>' +
        '<button class="xbtn" id="btnCoffee" title="Buy us a coffee">☕</button></div>' +
      '</div></nav>';
    renderCities(); applyGender(); applyInitials();
    $('donVal').textContent = S.donation;
    alignRows();
  }
  function renderCities() {
    $('cities').innerHTML = COUNTRIES[S.country].cities.map(function (k) {
      return '<button class="city' + (k === S.city ? ' active' : '') + '" data-city="' + k + '" title="' + CITIES[k].name + '">' + k + '</button>';
    }).join('');
  }
  // AU flag sits directly under the heart: give both rows the same width, left aligned
  function alignRows() {
    var a = $('nav1row'), b = $('nav2row'); if (!a || !b) return;
    b.style.width = ''; a.style.width = '';
    var w = Math.max(a.scrollWidth, b.scrollWidth);
    a.style.width = b.style.width = w + 'px';
  }

  /* ---------------- gender & initials ---------------- */
  function applyGender() {
    document.body.classList.toggle('g-m', S.gender === 'm');
    document.body.classList.toggle('g-f', S.gender === 'f');
    var g = document.querySelector('#btnGender .g'); if (g) g.textContent = S.gender === 'f' ? '♀' : '♂';
    var b = $('btnGender'); if (b) b.title = S.gender === 'f' ? 'Female' : 'Male';
  }
  function applyInitials() {
    var v = S.initials || '?';
    if ($('btnInitials')) $('btnInitials').textContent = v;
    if ($('dotTxt')) $('dotTxt').textContent = S.initials || '';
  }
  function initialsFromName(n) {
    var p = String(n || '').trim().split(/\s+/);
    return ((p[0] || '')[0] || '').toUpperCase() + ((p.length > 1 ? p[p.length - 1][0] : '') || '').toUpperCase();
  }

  function openPicker() {
    var m = $('picker'), first = '';
    m.querySelector('.card-head span').textContent = 'Choose your initials';
    m.querySelector('.grid').innerHTML = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(function (l) { return '<button data-l="' + l + '">' + l + '</button>'; }).join('');
    m.querySelector('.grid').onclick = function (e) {
      var l = e.target.getAttribute('data-l'); if (!l) return;
      if (!first) { first = l; m.querySelector('.card-head span').textContent = 'Initials: ' + l + '_  (pick the second letter)'; return; }
      S.initials = first + l; set('initials', S.initials); applyInitials(); m.classList.remove('open');
    };
    m.classList.add('open');
  }
  function openPhone() {
    var m = $('phoneModal'), c = COUNTRIES[S.country];
    var inp = m.querySelector('input'); inp.value = S.phone; inp.placeholder = c.phoneHint;
    m.querySelector('.err').textContent = '';
    m.classList.add('open'); inp.focus();
    m.querySelector('.ok').onclick = function () {
      var v = inp.value.replace(/[\s()-]/g, '');
      if (v && !validPhone(v)) { m.querySelector('.err').textContent = 'Enter a valid ' + c.name + ' mobile number (' + c.phoneHint + ')'; return; }
      S.phone = v; set('phone', v); m.classList.remove('open'); updateDot();
    };
  }
  function validPhone(v, country) {
    var c = COUNTRIES[country || S.country]; return c.phoneRe.test(String(v).replace(/[\s()-]/g, ''));
  }

  /* ---------------- overlays ---------------- */
  function overlays() {
    var d = document.createElement('div');
    d.innerHTML =
      '<div class="modal" id="picker"><div class="card"><div class="card-head"><span>Choose your initials</span><button data-close>×</button></div><div class="grid"></div></div></div>' +
      '<div class="modal" id="phoneModal"><div class="card"><div class="card-head"><span>Enter your mobile phone number:</span><button data-close>×</button></div>' +
        '<div class="form"><input type="tel" inputmode="tel"><div class="err"></div></div>' +
        '<div class="row"><button data-close>Cancel</button><button class="ok">OK</button></div></div></div>' +
      '<div class="modal" id="vidOverlay"><button id="vidClose" data-close title="Close">×</button><div class="vslot"></div></div>';
    while (d.firstChild) document.body.appendChild(d.firstChild);
    document.addEventListener('click', function (e) {
      var c = e.target.closest('[data-close]'), m = e.target.classList && e.target.classList.contains('modal') ? e.target : null;
      if (c) m = c.closest('.modal');
      if (m) { m.classList.remove('open'); if (m.id === 'vidOverlay') m.querySelector('.vslot').innerHTML = ''; }
    });
  }
  function openVideo() {
    var ov = $('vidOverlay');
    ov.querySelector('.vslot').innerHTML = '<iframe src="https://streamable.com/e/' + CFG.VIDEO_ID + '?autoplay=1" allow="autoplay; fullscreen; encrypted-media" allowfullscreen title="S111 video"></iframe>';
    ov.classList.add('open'); $('btnVideo').classList.remove('flash');
  }

  /* ---------------- address lookup (Photon / OSM) ---------------- */
  function setupAddress(input, list, onChoose) {
    var items = [], hl = -1, timer, seq = 0;
    function close() { list.classList.remove('open'); hl = -1; }
    function render() {
      list.innerHTML = items.map(function (it, i) { return '<li data-i="' + i + '" class="' + (i === hl ? 'hl' : '') + '">' + esc(it.label) + '</li>'; }).join('');
      list.classList.toggle('open', items.length > 0);
    }
    function choose(i) { var it = items[i]; if (!it) return; input.value = it.label; close(); onChoose(it); }
    input.addEventListener('input', function () {
      onChoose(null, true);
      clearTimeout(timer); var q = input.value.trim();
      if (q.length < 3) { items = []; render(); return; }
      timer = setTimeout(function () {
        var b = CITIES[S.city].bbox, my = ++seq;
        fetch('https://photon.komoot.io/api/?limit=6&q=' + encodeURIComponent(q) + '&bbox=' + b.join(','))
          .then(function (r) { return r.json(); })
          .then(function (j) {
            if (my !== seq) return;
            items = (j.features || []).map(function (f) {
              var p = f.properties, c = f.geometry.coordinates;
              var parts = [[p.housenumber, p.street].filter(Boolean).join(' ') || p.name, p.district || p.locality, p.city, p.state, p.postcode].filter(Boolean);
              var seen = {}; parts = parts.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; });
              return { label: parts.join(', '), lat: c[1], lon: c[0] };
            }).filter(function (it) { return inBox(it.lat, it.lon, b); });
            hl = -1; render();
          }).catch(function () {});
      }, 280);
    });
    input.addEventListener('keydown', function (e) {
      if (!list.classList.contains('open')) return;
      if (e.key === 'ArrowDown') { hl = Math.min(items.length - 1, hl + 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { hl = Math.max(0, hl - 1); render(); e.preventDefault(); }
      else if (e.key === 'Enter') { if (hl >= 0) { choose(hl); e.preventDefault(); } }
      else if (e.key === 'Escape') close();
    });
    list.addEventListener('mousedown', function (e) { var li = e.target.closest('li'); if (li) { e.preventDefault(); choose(+li.getAttribute('data-i')); } });
    input.addEventListener('blur', function () { setTimeout(close, 150); });
  }

  /* ---------------- map ---------------- */
  function renderMap() {
    var host = $('mapHost'); if (!host) return;
    host.innerHTML =
      '<div id="mapBox"><img id="mapImg" alt="">' +
      '<div id="mapMsg"><svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="19" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="5"/><path d="M23 4a19 19 0 0 1 19 19" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round"/></svg><span id="mapMsgText">Estimating your location…</span></div>' +
      '<div id="acc" class="acc"></div><div id="dot" class="dot"><span id="dotTxt"></span><span id="dotTip" class="tip"></span></div></div>' +
      '<p class="coords" id="coords"></p><p class="hint" id="hint">Tap anywhere on the page to share your location</p>';
    showCityMap();
  }
  function showCityMap() {
    var img = $('mapImg'); if (!img) return;
    var c = CITIES[S.city];
    img.src = c.map; img.alt = 'Map of ' + c.name + ', ' + COUNTRIES[c.country].name;
    updateDot();
  }
  function updateDot() {
    applyInitials();
    var box = $('mapBox'); if (!box) return;
    var dot = $('dot'), acc = $('acc'), tip = $('dotTip'), c = CITIES[S.city], L = S.loc;
    tip.innerHTML = S.phone ? '📱 <a href="tel:' + esc(S.phone) + '">' + esc(S.phone) + '</a>' : '';
    tip.classList.toggle('on', !!S.phone);
    if (!L) { box.className = ''; dot.classList.remove('on'); acc.classList.remove('on'); return; }
    $('coords').textContent = dms(L.lat, 'N', 'S') + '  ' + dms(L.lon, 'E', 'W') + (L.label ? ' · ' + L.label : '') + ' · ' + (L.src === 'ip' ? 'IP estimate' : L.src === 'addr' ? 'address' : 'GPS') + (L.acc ? ' ±' + (L.acc >= 1000 ? (L.acc / 1000).toFixed(1) + ' km' : Math.round(L.acc) + ' m') : '');
    var b = c.bbox;
    if (!inBox(L.lat, L.lon, b)) {
      box.className = 'ready outside';
      $('mapMsgText').textContent = 'Your location is outside ' + c.name;
      dot.classList.remove('on'); acc.classList.remove('on'); return;
    }
    box.className = 'ready';
    var x = (L.lon - b[0]) / (b[2] - b[0]) * 100, y = (b[3] - L.lat) / (b[3] - b[1]) * 100;
    dot.style.left = acc.style.left = x + '%'; dot.style.top = acc.style.top = y + '%';
    var kmW = (b[2] - b[0]) * 111.32 * Math.cos(L.lat * Math.PI / 180);
    var d = Math.min(200, (L.acc || 0) * 2 / 1000 / kmW * 100);
    acc.style.width = acc.style.height = d + '%';
    dot.classList.add('on'); acc.classList.toggle('on', d > 2);
  }
  function setLoc(L, autoCity) {
    S.loc = L;
    if (autoCity) {
      var k = cityAt(L.lat, L.lon);
      if (k && k !== S.city) { selectCity(k); return; }
    }
    updateDot();
  }
  function ipEstimate() {
    fetch('https://ipapi.co/json/').then(function (r) { return r.json(); }).then(function (j) {
      if (S.loc || typeof j.latitude !== 'number') return;
      setLoc({ lat: j.latitude, lon: j.longitude, acc: 5000, label: j.city || '', src: 'ip' }, !get('cityPicked', false));
    }).catch(function () { if (!S.loc && $('mapBox')) { $('mapBox').className = 'ready'; } });
  }
  function askGeo() {
    if (S.geoAsked || !navigator.geolocation) return; S.geoAsked = true;
    navigator.geolocation.getCurrentPosition(function (p) {
      if ($('hint')) $('hint').style.display = 'none';
      setLoc({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, label: '', src: 'gps' }, true);
    }, function () { S.geoAsked = false; }, { enableHighAccuracy: true, timeout: 15000 });
  }

  /* ---------------- country / city ---------------- */
  function selectCountry(k) {
    if (!COUNTRIES[k]) return;
    S.country = k; set('country', k);
    document.querySelectorAll('.flag-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-country') === k); });
    selectCity(COUNTRIES[k].cities[0]);
  }
  function selectCity(k) {
    S.city = k; set('city', k);
    if (CITIES[k].country !== S.country) {
      S.country = CITIES[k].country; set('country', S.country);
      document.querySelectorAll('.flag-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-country') === S.country); });
    }
    renderCities(); alignRows(); showCityMap();
    document.dispatchEvent(new CustomEvent('s111:city'));
  }

  /* ---------------- auth ---------------- */
  function requireAuth() {
    if (PROTECTED.indexOf(PAGE) >= 0 && !session()) {
      location.replace('signin.html?next=' + encodeURIComponent(PAGE + '.html'));
      return false;
    }
    return true;
  }
  function decodeJwt(t) {
    var p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    var s = decodeURIComponent(atob(p).split('').map(function (c) { return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2); }).join(''));
    return JSON.parse(s);
  }
  function loadGoogle(cb) {
    if (window.google && google.accounts && google.accounts.id) return cb();
    var s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true;
    s.onload = cb; s.onerror = function () { toast('Could not load Google sign-in'); };
    document.head.appendChild(s);
  }
  function googleButton(el, text, onCred) {
    loadGoogle(function () {
      google.accounts.id.initialize({
        client_id: CFG.GOOGLE_CLIENT_ID,
        callback: function (r) { try { onCred(decodeJwt(r.credential)); } catch (e) { toast('Google sign-in failed'); } },
        ux_mode: 'popup', auto_select: false
      });
      google.accounts.id.renderButton(el, { theme: 'filled_blue', size: 'large', shape: 'pill', text: text, width: 280 });
    });
  }
  function startSession(u) {
    set('session', { sub: u.sub, name: u.name, email: u.email, picture: u.picture });
    if (u.phone) { S.phone = u.phone; set('phone', u.phone); }
    if (!get('initials', '')) { S.initials = initialsFromName(u.name); set('initials', S.initials); }
    if (u.city) { set('city', u.city); set('country', CITIES[u.city].country); }
  }
  function nextUrl() {
    var n = new URLSearchParams(location.search).get('next') || 'index.html';
    return /^[a-z]+\.html$/.test(n) ? n : 'index.html';
  }

  function initSignin() {
    var host = $('gbtn'); if (!host || PAGE !== 'signin') return;
    googleButton(host, 'signin_with', function (p) {
      var u = users()[p.sub];
      if (!u) {
        try { sessionStorage.setItem('s111_pending', JSON.stringify(p)); } catch (e) {}
        toast('No account yet – please complete sign up');
        setTimeout(function () { location.href = 'signup.html?next=' + encodeURIComponent(nextUrl()); }, 900);
        return;
      }
      startSession(u); location.href = nextUrl();
    });
  }

  function initSignup() {
    var step1 = $('step1'), step2 = $('step2'); if (!step1) return;
    var profile = null, chosen = null;
    function showStep2(p) {
      profile = p;
      if (users()[p.sub]) { toast('You already have an account – signing you in'); startSession(users()[p.sub]); setTimeout(function () { location.href = nextUrl(); }, 700); return; }
      step1.hidden = true; step2.hidden = false;
      $('who').innerHTML = (p.picture ? '<img src="' + esc(p.picture) + '" alt="" referrerpolicy="no-referrer">' : '') + '<div><b>' + esc(p.name) + '</b><br><span class="muted">' + esc(p.email) + '</span></div>';
      updateHints();
    }
    function updateHints() {
      var c = COUNTRIES[S.country];
      $('suPhone').placeholder = c.phoneHint;
      $('suCity').textContent = CITIES[S.city].name + ', ' + c.name;
    }
    document.addEventListener('s111:city', function () { chosen = null; $('suAddr').value = ''; updateHints(); check(); });
    setupAddress($('suAddr'), $('suAddrList'), function (it, typing) { chosen = typing ? null : it; check(); });
    function check() {
      var aOk = !!chosen, pOk = validPhone($('suPhone').value);
      $('suAddrErr').textContent = $('suAddr').value && !aOk ? 'Pick your address from the list (' + CITIES[S.city].name + ')' : '';
      $('suPhoneErr').textContent = $('suPhone').value && !pOk ? 'Enter a valid ' + COUNTRIES[S.country].name + ' mobile number' : '';
      $('suAddr').classList.toggle('bad', !!$('suAddr').value && !aOk);
      $('suPhone').classList.toggle('bad', !!$('suPhone').value && !pOk);
      $('suSubmit').disabled = !(aOk && pOk && profile);
      return aOk && pOk;
    }
    $('suPhone').addEventListener('input', check);
    $('step2').addEventListener('submit', function (e) {
      e.preventDefault(); if (!check()) return;
      var all = users();
      var u = { sub: profile.sub, name: profile.name, email: profile.email, picture: profile.picture,
                address: chosen.label, lat: chosen.lat, lon: chosen.lon,
                phone: $('suPhone').value.replace(/[\s()-]/g, ''), country: S.country, city: S.city, created: Date.now() };
      all[u.sub] = u; set('users', all); startSession(u);
      toast('Welcome, ' + (u.name || '').split(' ')[0] + '!');
      setTimeout(function () { location.href = nextUrl(); }, 700);
    });
    var pend = null; try { pend = JSON.parse(sessionStorage.getItem('s111_pending') || 'null'); sessionStorage.removeItem('s111_pending'); } catch (e) {}
    if (pend) showStep2(pend); else googleButton($('gbtn'), 'signup_with', showStep2);
  }

  /* ---------------- page panels ---------------- */
  function initDonate() {
    var box = $('amounts'); if (!box) return;
    box.innerHTML = [1, 2, 3, 4, 5, 6].map(function (n) { return '<button data-n="' + n + '" class="' + (S.donation === n ? 'on' : '') + '">$' + n + '</button>'; }).join('');
    box.onclick = function (e) {
      var n = +e.target.getAttribute('data-n'); if (!n) return;
      S.donation = n; set('donation', n); $('donVal').textContent = n;
      box.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.getAttribute('data-n') === n); });
      toast('Thank you! $' + n + ' selected');
    };
  }
  function insertBack() {
    if (PAGE === 'index') return;
    var main = document.querySelector('main'); if (!main || main.querySelector('.back')) return;
    var a = document.createElement('a'); a.className = 'back'; a.href = backHref(); a.innerHTML = '← Back';
    a.addEventListener('click', function (e) {
      if (history.length > 1 && document.referrer && document.referrer.indexOf(location.host) >= 0) { e.preventDefault(); history.back(); }
    });
    main.insertBefore(a, main.firstChild);
  }
  function renderFooter() {
    var f = document.querySelector('footer');
    if (!f) { f = document.createElement('footer'); document.body.appendChild(f); }
    f.innerHTML = '<div class="foot"><a class="pic" href="index.html"><img src="https://i.ibb.co/pv7V19PY/cbd.avif" alt="CBD"></a>' +
      '<div class="contacts"><h3>CONTACTS</h3><a href="mailto:info@s111.com">info@s111.com</a></div></div>' +
      '<div class="foot-info"><b>info:s111.com</b> 2026</div>';
  }

  /* ---------------- wire up ---------------- */
  function bind() {
    document.addEventListener('click', function (e) {
      var t = e.target;
      var prot = t.closest('a[data-protected]');
      if (prot && !session()) {
        e.preventDefault();
        toast('Please sign up / sign in with Google first');
        setTimeout(function () { location.href = 'signin.html?next=' + encodeURIComponent(prot.getAttribute('href')); }, 800);
        return;
      }
      var fb = t.closest('.flag-btn'); if (fb) { set('cityPicked', true); selectCountry(fb.getAttribute('data-country')); return; }
      var cb = t.closest('.city'); if (cb) { set('cityPicked', true); selectCity(cb.getAttribute('data-city')); return; }
      if (t.closest('#btnGender')) { S.gender = S.gender === 'm' ? 'f' : 'm'; set('gender', S.gender); applyGender(); return; }
      if (t.closest('#btnInitials')) { openPicker(); return; }
      if (t.closest('#btnPhone')) { openPhone(); return; }
      if (t.closest('#btnVideo')) { openVideo(); return; }
      if (t.closest('#btnFree') || t.closest('#btnCoffee')) {
        if (!session()) { toast('Please sign in first'); setTimeout(function () { location.href = 'signin.html?next=food.html'; }, 800); }
        else location.href = 'food.html#donate';
        return;
      }
      if (t.closest('#btnSignOut')) {
        e.preventDefault(); del('session');
        if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect();
        location.href = 'index.html'; return;
      }
      if (t.closest('#btnProfile')) { e.preventDefault(); var s = session(); var u = users()[s.sub] || s; toast((u.name || '') + (u.address ? ' · ' + u.address : '')); return; }
      // tap anywhere (outside header / modals) → ask for precise location
      if ($('mapBox') && !t.closest('header') && !t.closest('.modal') && !t.closest('a') && !t.closest('input')) askGeo();
    });
    setupAddress($('addrInput'), $('addrList'), function (it) {
      if (it) setLoc({ lat: it.lat, lon: it.lon, acc: 30, label: it.label.split(',')[0], src: 'addr' }, false);
    });
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(alignRows, 100); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(alignRows);
    window.addEventListener('load', alignRows);
  }

  if (!requireAuth()) return;
  renderHeader();
  overlays();
  insertBack();
  renderMap();
  renderFooter();
  bind();
  initDonate();
  initSignin();
  initSignup();

  // prefill address box when signed in
  var sess = session();
  if (sess && users()[sess.sub] && users()[sess.sub].address) {
    var u = users()[sess.sub];
    $('addrInput').value = u.address.split(',')[0];
    if ($('mapBox') && typeof u.lat === 'number') setLoc({ lat: u.lat, lon: u.lon, acc: 30, label: u.address.split(',')[0], src: 'addr' }, false);
  }
  if ($('mapBox') && !S.loc) ipEstimate();
})();
