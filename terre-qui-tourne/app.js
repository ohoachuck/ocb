'use strict';
(function () {
  const KEY = 'terre-qui-tourne';
  const SPEEDS = {
    reel: { label: 'Vitesse réelle · un tour par jour', period: 86400 },
    lente: { label: 'Lente · un tour en 2 min', period: 120 },
    normale: { label: 'Normale · un tour en 40 s', period: 40 },
    rapide: { label: 'Rapide · un tour en 10 s', period: 10 }
  };

  let prefs = { speed: 'normale', dayNight: true, capitals: true, planes: true, ufos: true, panelHidden: false };
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && SPEEDS[s.speed]) prefs.speed = s.speed;
    if (s && typeof s.dayNight === 'boolean') prefs.dayNight = s.dayNight;
    if (s && typeof s.capitals === 'boolean') prefs.capitals = s.capitals;
    if (s && typeof s.planes === 'boolean') prefs.planes = s.planes;
    if (s && typeof s.ufos === 'boolean') prefs.ufos = s.ufos;
    if (s && typeof s.panelHidden === 'boolean') prefs.panelHidden = s.panelHidden;
  } catch (e) { /* stockage indisponible */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }

  const $ = (id) => document.getElementById(id);
  const starsCv = $('stars'), cv = $('globe'), head = $('head'), panel = $('panel');
  const marksCv = $('marks'), mctx = marksCv.getContext('2d');
  const playBtn = $('play'), dnBtn = $('dn'), stateEl = $('state'), sunEl = $('sun');
  const capsBtn = $('caps'), planesBtn = $('planes'), ufosBtn = $('ufos');
  const menuBtn = $('menu');
  const speedBtns = Array.from(document.querySelectorAll('#speeds button'));

  // ---------- état ----------
  let paused = false;
  let lon = (-new Date().getTimezoneOffset() / 4) * Math.PI / 180;
  let tilt = 0.35, zoom = 1, omega = 0;
  let dragging = false;
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, base = 100;
  let tcy = 0, tbase = 100, laidOut = false;

  // ---------- aléatoire reproductible ----------
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // ---------- continents stylisés [lon, lat] ----------
  const LANDS = [
    [[-168,66],[-162,70],[-140,70],[-125,72],[-95,72],[-80,73],[-62,66],[-55,52],[-66,45],[-70,42],[-76,35],[-81,31],[-80,25],[-82,28],[-84,30],[-90,29],[-97,27],[-97,22],[-92,18],[-87,21],[-88,16],[-83,10],[-78,8],[-80,7],[-86,12],[-92,15],[-105,20],[-110,24],[-112,30],[-115,32],[-118,34],[-123,39],[-124,46],[-125,49],[-132,55],[-140,60],[-150,60],[-158,57],[-165,60],[-166,63]],
    [[-120,73],[-80,73],[-70,80],[-90,82],[-120,77]],
    [[-55,60],[-44,60],[-22,70],[-18,77],[-20,82],[-40,83],[-60,82],[-72,78],[-68,76],[-58,75],[-52,68]],
    [[-78,8],[-72,12],[-62,10],[-52,5],[-50,0],[-35,-5],[-35,-9],[-39,-15],[-41,-22],[-48,-26],[-53,-33],[-58,-38],[-62,-40],[-65,-45],[-68,-50],[-70,-55],[-74,-52],[-74,-45],[-73,-37],[-71,-30],[-70,-18],[-76,-14],[-81,-6],[-80,-1],[-78,2]],
    [[-10,36],[-9,43],[-2,44],[-5,48],[2,51],[5,53],[8,57],[5,62],[12,66],[18,70],[28,71],[40,67],[45,68],[60,70],[70,73],[80,73],[100,77],[112,74],[130,71],[140,72],[160,70],[170,70],[180,66],[178,62],[163,60],[160,54],[155,58],[142,59],[136,54],[141,48],[135,43],[129,41],[126,38],[126,35],[121,40],[118,38],[122,31],[120,26],[110,21],[107,17],[109,12],[105,9],[100,13],[100,8],[103,1],[98,8],[98,16],[94,18],[90,22],[86,20],[80,15],[78,8],[73,17],[72,21],[67,25],[60,25],[56,27],[50,30],[48,29],[51,24],[56,26],[59,22],[52,16],[44,12],[42,16],[35,28],[33,31],[35,36],[27,37],[26,40],[23,38],[22,37],[19,42],[13,45],[16,41],[16,38],[12,42],[8,44],[3,43],[-1,37],[-6,36]],
    [[-180,64],[-172,64],[-170,67],[-180,69]],
    [[-17,21],[-17,15],[-15,11],[-8,5],[-2,5],[5,6],[9,4],[10,-1],[12,-6],[13,-12],[12,-17],[15,-27],[18,-34],[22,-34],[27,-33],[32,-28],[35,-24],[35,-18],[40,-15],[40,-10],[39,-5],[42,0],[48,5],[51,11],[44,11],[43,13],[39,17],[35,24],[33,30],[30,31],[20,31],[20,33],[11,33],[10,37],[0,36],[-6,36],[-10,30],[-13,27]],
    [[44,-25],[47,-25],[50,-15],[49,-12],[44,-17]],
    [[114,-22],[114,-34],[118,-35],[124,-33],[131,-31],[138,-35],[141,-38],[147,-38],[150,-37],[153,-28],[153,-25],[146,-19],[145,-15],[142,-11],[141,-17],[136,-12],[132,-11],[127,-14],[122,-18]],
    [[109,-2],[110,2],[116,7],[119,5],[118,1],[116,-4],[111,-3]],
    [[95,5],[98,4],[106,-6],[102,-5]],
    [[105,-6],[114,-7],[114,-8.5],[106,-7.5]],
    [[131,-1],[141,-3],[150,-10],[143,-9],[138,-8],[132,-3]],
    [[130,31],[135,34],[140,35],[142,40],[141,45],[145,44],[140,41],[136,37],[131,34]],
    [[120,18],[122,18],[126,7],[122,7]],
    [[80,10],[82,7],[80,6]],
    [[-85,22],[-74,20],[-77,20],[-84,21]],
    [[-5,50],[1,51],[0,53],[-2,56],[-5,58],[-6,56],[-3,54]],
    [[-10,52],[-6,52],[-6,55],[-8,55]],
    [[-24,64],[-14,64],[-14,66],[-22,66]],
    [[172,-34],[178,-38],[174,-41],[167,-46],[171,-44],[174,-39]],
    [[-180,-90],[-180,-78],[-150,-76],[-120,-73],[-90,-72],[-60,-64],[-58,-66],[-60,-75],[-30,-78],[0,-70],[30,-69],[60,-67],[90,-66],[120,-66],[150,-68],[165,-72],[180,-78],[180,-90]]
  ];

  // ---------- capitales [nom, lat, lon] ----------
  const CAPITALS = [
    ['Paris',48.86,2.35],['Londres',51.51,-0.13],['Berlin',52.52,13.40],['Madrid',40.42,-3.70],['Rome',41.90,12.50],
    ['Lisbonne',38.72,-9.14],['Bruxelles',50.85,4.35],['Amsterdam',52.37,4.90],['Berne',46.95,7.45],['Vienne',48.21,16.37],
    ['Varsovie',52.23,21.01],['Prague',50.08,14.44],['Budapest',47.50,19.04],['Athènes',37.98,23.73],['Stockholm',59.33,18.07],
    ['Oslo',59.91,10.75],['Copenhague',55.68,12.57],['Helsinki',60.17,24.94],['Dublin',53.35,-6.26],['Reykjavik',64.15,-21.94],
    ['Moscou',55.76,37.62],['Kiev',50.45,30.52],['Bucarest',44.43,26.10],['Sofia',42.70,23.32],['Belgrade',44.79,20.45],
    ['Zagreb',45.81,15.98],['Luxembourg',49.61,6.13],['Bratislava',48.15,17.11],['Vilnius',54.69,25.28],['Riga',56.95,24.11],
    ['Tallinn',59.44,24.75],['Minsk',53.90,27.57],['Ankara',39.93,32.86],
    ['Rabat',34.02,-6.84],['Alger',36.75,3.06],['Tunis',36.81,10.18],['Tripoli',32.89,13.19],['Le Caire',30.04,31.24],
    ['Khartoum',15.50,32.56],['Addis-Abeba',9.03,38.74],['Nairobi',-1.29,36.82],['Kampala',0.35,32.58],['Dodoma',-6.16,35.75],
    ['Kinshasa',-4.44,15.27],['Luanda',-8.84,13.23],['Pretoria',-25.75,28.19],['Windhoek',-22.56,17.08],['Gaborone',-24.65,25.91],
    ['Harare',-17.83,31.05],['Lusaka',-15.39,28.32],['Maputo',-25.97,32.57],['Antananarivo',-18.88,47.51],['Dakar',14.72,-17.47],
    ['Bamako',12.64,-8.00],['Niamey',13.51,2.11],['Abuja',9.08,7.40],['Accra',5.60,-0.19],['Yamoussoukro',6.83,-5.29],
    ['Ouagadougou',12.37,-1.52],['N’Djamena',12.13,15.06],['Yaoundé',3.85,11.50],['Libreville',0.42,9.47],['Brazzaville',-4.27,15.28],
    ['Nouakchott',18.08,-15.98],['Conakry',9.64,-13.58],['Mogadiscio',2.05,45.32],['Kigali',-1.95,30.06],['Djibouti',11.59,43.15],
    ['Riyad',24.71,46.68],['Téhéran',35.69,51.39],['Bagdad',33.31,44.36],['Damas',33.51,36.29],['Beyrouth',33.89,35.50],
    ['Jérusalem',31.77,35.21],['Amman',31.95,35.93],['Abou Dabi',24.45,54.38],['Doha',25.29,51.53],['Mascate',23.59,58.41],
    ['Sanaa',15.37,44.19],['Kaboul',34.56,69.21],['Islamabad',33.68,73.05],['New Delhi',28.61,77.21],['Katmandou',27.72,85.32],
    ['Dacca',23.81,90.41],['Colombo',6.93,79.85],['Pékin',39.90,116.41],['Tokyo',35.68,139.69],['Séoul',37.57,126.98],
    ['Pyongyang',39.04,125.76],['Oulan-Bator',47.89,106.91],['Hanoï',21.03,105.85],['Bangkok',13.76,100.50],['Naypyidaw',19.76,96.08],
    ['Vientiane',17.98,102.63],['Phnom Penh',11.56,104.93],['Kuala Lumpur',3.14,101.69],['Singapour',1.35,103.82],['Jakarta',-6.21,106.85],
    ['Manille',14.60,120.98],['Taipei',25.03,121.57],['Astana',51.17,71.45],['Tachkent',41.30,69.24],['Bakou',40.41,49.87],
    ['Tbilissi',41.72,44.79],['Erevan',40.18,44.51],['Achgabat',37.96,58.33],['Douchanbé',38.56,68.79],['Bichkek',42.87,74.59],
    ['Canberra',-35.28,149.13],['Wellington',-41.29,174.78],['Port Moresby',-9.44,147.18],['Suva',-18.14,178.44],
    ['Washington',38.91,-77.04],['Ottawa',45.42,-75.70],['Mexico',19.43,-99.13],['Guatemala',14.63,-90.51],['San Salvador',13.69,-89.22],
    ['Tegucigalpa',14.07,-87.19],['Managua',12.11,-86.24],['San José',9.93,-84.08],['Panama',8.98,-79.52],['La Havane',23.11,-82.37],
    ['Kingston',18.02,-76.80],['Port-au-Prince',18.59,-72.31],['Saint-Domingue',18.49,-69.93],['Caracas',10.49,-66.88],['Bogota',4.71,-74.07],
    ['Quito',-0.18,-78.47],['Lima',-12.05,-77.04],['La Paz',-16.50,-68.15],['Brasilia',-15.79,-47.88],['Asuncion',-25.26,-57.58],
    ['Montevideo',-34.90,-56.16],['Buenos Aires',-34.60,-58.38],['Santiago',-33.45,-70.67],['Paramaribo',5.85,-55.20],['Georgetown',6.80,-58.16]
  ];
  function unit(la, lo) {
    const a = la * Math.PI / 180, b = lo * Math.PI / 180;
    return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
  }
  const CAPV = CAPITALS.map((c) => unit(c[1], c[2]));

  // ---------- ma position (lue une fois, jamais enregistrée) ----------
  let here = null;
  try {
    if (window.creativeBoard && creativeBoard.location && creativeBoard.location.read) {
      creativeBoard.location.read().then((r) => {
        if (r && isFinite(r.latitude) && isFinite(r.longitude)) here = unit(r.latitude, r.longitude);
      }).catch(() => { /* refusé : pas de point */ });
    }
  } catch (e) { /* indisponible */ }

  const TW = 2048, TH = 1024;
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function lands(ctx) {
    ctx.beginPath();
    for (const poly of LANDS) {
      const P = poly.map(([lo, la]) => [(lo + 180) / 360 * TW, (90 - la) / 180 * TH]);
      const n = P.length;
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const s = mid(P[n - 1], P[0]);
      ctx.moveTo(s[0], s[1]);
      for (let i = 0; i < n; i++) {
        const m = mid(P[i], P[(i + 1) % n]);
        ctx.quadraticCurveTo(P[i][0], P[i][1], m[0], m[1]);
      }
      ctx.closePath();
    }
    ctx.rect(0, TH - 24, TW, 24);
  }
  function latGrad(ctx, stops) {
    const g = ctx.createLinearGradient(0, 0, 0, TH);
    for (const [lat, c] of stops) g.addColorStop((90 - lat) / 180, c);
    return g;
  }

  function buildTextures() {
    const rand = rng(7);
    // masque des terres
    const land = mk(TW, TH), lc = land.getContext('2d');
    lc.fillStyle = '#fff'; lands(lc); lc.fill();
    const mask = lc.getImageData(0, 0, TW, TH).data;
    lc.globalCompositeOperation = 'source-in';
    lc.fillStyle = latGrad(lc, [[90,'#f3f6f7'],[72,'#e2e9e4'],[64,'#5d8a52'],[50,'#6e9a4d'],[38,'#9da35f'],[30,'#cfb075'],[20,'#d3ad6b'],[12,'#7d9a48'],[4,'#2f7a3c'],[-6,'#327b3a'],[-14,'#6f9147'],[-24,'#c39f63'],[-34,'#8f9e58'],[-48,'#6b8d58'],[-62,'#dfe7ea'],[-90,'#f6f8f9']]);
    lc.fillRect(0, 0, TW, TH);
    lc.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 7000; i++) {
      const dark = rand() < 0.55;
      lc.fillStyle = dark ? 'rgba(20,40,10,0.09)' : 'rgba(255,245,220,0.08)';
      lc.beginPath();
      lc.arc(rand() * TW, rand() * TH, 2 + rand() * 12, 0, Math.PI * 2);
      lc.fill();
    }

    // jour
    const day = mk(TW, TH), dc = day.getContext('2d');
    dc.fillStyle = latGrad(dc, [[90,'#2a5a80'],[60,'#123f6e'],[0,'#0d4e8c'],[-60,'#123f6e'],[-90,'#2a5a80']]);
    dc.fillRect(0, 0, TW, TH);
    dc.lineJoin = 'round';
    dc.strokeStyle = 'rgba(90,180,215,0.28)'; dc.lineWidth = 18; lands(dc); dc.stroke();
    dc.strokeStyle = 'rgba(120,205,230,0.35)'; dc.lineWidth = 7; lands(dc); dc.stroke();
    dc.drawImage(land, 0, 0);

    // nuit
    const night = mk(TW, TH), nc = night.getContext('2d');
    nc.fillStyle = '#030a18'; nc.fillRect(0, 0, TW, TH);
    nc.fillStyle = '#0a1426'; lands(nc); nc.fill();
    for (let i = 0; i < 60000; i++) {
      const x = (rand() * TW) | 0, y = (rand() * TH) | 0;
      const lat = 90 - y / TH * 180;
      if (lat > 66 || lat < -48) continue;
      if (mask[(y * TW + x) * 4 + 3] < 128) continue;
      const p = lat > 20 && lat < 60 ? 0.22 : 0.08;
      if (rand() > p) continue;
      const s = rand();
      nc.fillStyle = s > 0.9 ? 'rgba(255,214,140,0.9)' : 'rgba(255,190,100,' + (0.25 + s * 0.4).toFixed(2) + ')';
      const r = s > 0.92 ? 2.4 : 1.4;
      nc.fillRect(x, y, r, r);
    }
    return { day, night };
  }

  // ---------- WebGL ----------
  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}';
  const FS = [
    'precision highp float;',
    'uniform vec2 uCenter;uniform float uR,uLon,uTilt,uDN;uniform vec3 uSun;',
    'uniform sampler2D uDay,uNight;',
    'const float PI=3.14159265;',
    'void main(){',
    ' vec2 q=(gl_FragCoord.xy-uCenter)/uR;',
    ' float r=length(q);',
    ' vec3 glowC=vec3(0.36,0.64,1.0);',
    ' float g=r>1.0?pow(clamp(1.0-(r-1.0)/0.09,0.0,1.0),2.2)*0.55:0.0;',
    ' vec4 outc=vec4(glowC*g,g);',
    ' if(r<1.0+1.0/uR){',
    '  vec2 qq=r>1.0?q/r:q;',
    '  float vz=sqrt(max(0.0,1.0-dot(qq,qq)));',
    '  float ct=cos(uTilt),st=sin(uTilt);',
    '  float sl=clamp(qq.y*ct+vz*st,-1.0,1.0);',
    '  float lat=asin(sl);',
    '  float zz=-qq.y*st+vz*ct;',
    '  float lo=atan(qq.x,zz)+uLon;',
    '  vec2 uv=vec2(fract(lo/(2.0*PI)+0.5),0.5-lat/PI);',
    '  vec3 day=texture2D(uDay,uv).rgb;',
    '  vec3 col;',
    '  float cl=cos(lat);',
    '  vec3 n=vec3(cl*cos(lo),cl*sin(lo),sl);',
    '  float d=dot(n,uSun);',
    '  float rim=pow(1.0-vz,2.5)*0.45;',
    '  if(uDN>0.5){',
    '   vec3 night=texture2D(uNight,uv).rgb;',
    '   float t=smoothstep(-0.1,0.12,d);',
    '   vec3 lit=day*(0.55+0.55*clamp(d,0.0,1.0));',
    '   col=mix(night,lit,t)+vec3(1.0,0.5,0.25)*0.16*exp(-d*d*140.0);',
    '   col+=glowC*rim*clamp(d+0.3,0.0,1.0);',
    '  } else {',
    '   vec3 L=normalize(vec3(-0.45,0.5,0.75));',
    '   float dv=dot(vec3(qq,vz),L);',
    '   col=day*(0.4+0.75*max(dv,0.0))+glowC*rim;',
    '  }',
    '  float k=clamp((1.0-r)*uR+0.5,0.0,1.0);',
    '  outc=mix(outc,vec4(col,1.0),k);',
    ' }',
    ' gl_FragColor=outc;',
    '}'
  ].join('\n');

  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  let U = {};
  if (!gl) {
    $('nogl').hidden = false;
  } else {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      $('nogl').hidden = false;
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    ['uCenter', 'uR', 'uLon', 'uTilt', 'uDN', 'uSun', 'uDay', 'uNight'].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    const tex = buildTextures();
    [tex.day, tex.night].forEach((c, i) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    });
    gl.uniform1i(U.uDay, 0);
    gl.uniform1i(U.uNight, 1);
    gl.clearColor(0, 0, 0, 0);
  }

  // ---------- fond étoilé ----------
  function drawStars() {
    const c = starsCv.getContext('2d');
    starsCv.width = Math.round(W * dpr); starsCv.height = Math.round(H * dpr);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const rand = rng(42);
    const n = Math.round(W * H / 1500);
    for (let i = 0; i < n; i++) {
      const x = rand() * W, y = rand() * H, s = rand();
      const r = s > 0.97 ? 1.3 : 0.35 + s * 0.7;
      const hue = rand();
      const col = hue < 0.15 ? '255,225,190' : hue < 0.3 ? '200,220,255' : '255,255,255';
      c.fillStyle = 'rgba(' + col + ',' + (0.3 + rand() * 0.7).toFixed(2) + ')';
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      if (s > 0.985) {
        const g = c.createRadialGradient(x, y, 0, x, y, 6);
        g.addColorStop(0, 'rgba(' + col + ',0.35)'); g.addColorStop(1, 'rgba(' + col + ',0)');
        c.fillStyle = g; c.fillRect(x - 6, y - 6, 12, 12);
      }
    }
  }

  function layout() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const top = head.getBoundingClientRect().bottom;
    const bottom = prefs.panelHidden ? H : H - panel.offsetHeight;
    cx = W / 2; tcy = (top + bottom) / 2;
    tbase = Math.max(60, Math.min(W, bottom - top) * 0.42);
    if (!laidOut) { cy = tcy; base = tbase; laidOut = true; }
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    marksCv.width = cv.width; marksCv.height = cv.height;
    if (gl) gl.viewport(0, 0, cv.width, cv.height);
    drawStars();
  }

  // ---------- menu des réglages ----------
  function applyPanel() {
    panel.classList.toggle('collapsed', prefs.panelHidden);
    panel.setAttribute('aria-hidden', String(prefs.panelHidden));
    try { panel.inert = prefs.panelHidden; } catch (e) {}
    menuBtn.setAttribute('aria-expanded', String(!prefs.panelHidden));
    menuBtn.setAttribute('aria-label', prefs.panelHidden ? 'Afficher les réglages' : 'Cacher les réglages');
  }
  menuBtn.addEventListener('click', () => {
    prefs.panelHidden = !prefs.panelHidden; save();
    applyPanel();
    const top = head.getBoundingClientRect().bottom;
    const bottom = prefs.panelHidden ? H : H - panel.offsetHeight;
    tcy = (top + bottom) / 2;
    tbase = Math.max(60, Math.min(W, bottom - top) * 0.42);
  });
  applyPanel();

  // ---------- soleil ----------
  function sun(date) {
    const y = date.getUTCFullYear();
    const doy = (date.getTime() - Date.UTC(y, 0, 0)) / 864e5;
    const decl = -23.44 * Math.cos(2 * Math.PI / 365 * (doy + 10));
    const h = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
    let sl = (12 - h) * 15;
    sl = ((sl + 540) % 360) - 180;
    const d = decl * Math.PI / 180, l = sl * Math.PI / 180;
    return { lat: decl, lon: sl, v: [Math.cos(d) * Math.cos(l), Math.cos(d) * Math.sin(l), Math.sin(d)] };
  }
  let sunNow = sun(new Date());

  function updateInfo() {
    const now = new Date();
    sunNow = sun(now);
    stateEl.textContent = (paused ? 'En pause · ' : '') + SPEEDS[prefs.speed].label;
    if (prefs.dayNight) {
      const la = Math.round(sunNow.lat), lo = Math.round(sunNow.lon);
      const t = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      sunEl.textContent = t + ' · soleil au zénith à ' + Math.abs(la) + '° ' + (la >= 0 ? 'N' : 'S') + ', ' + Math.abs(lo) + '° ' + (lo >= 0 ? 'E' : 'O');
    } else {
      sunEl.textContent = 'Jour et nuit masqués : le globe est éclairé en entier';
    }
  }

  function syncUI() {
    playBtn.classList.toggle('paused', paused);
    playBtn.setAttribute('aria-label', paused ? 'Relancer la rotation' : 'Mettre en pause');
    speedBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.speed === prefs.speed)));
    dnBtn.setAttribute('aria-checked', String(prefs.dayNight));
    capsBtn.setAttribute('aria-checked', String(prefs.capitals));
    planesBtn.setAttribute('aria-checked', String(prefs.planes));
    ufosBtn.setAttribute('aria-checked', String(prefs.ufos));
    updateInfo();
  }

  playBtn.addEventListener('click', () => { paused = !paused; syncUI(); });
  speedBtns.forEach((b) => b.addEventListener('click', () => {
    prefs.speed = b.dataset.speed; save();
    if (paused) paused = false;
    syncUI();
  }));
  dnBtn.addEventListener('click', () => { prefs.dayNight = !prefs.dayNight; save(); syncUI(); });
  capsBtn.addEventListener('click', () => { prefs.capitals = !prefs.capitals; selected = -1; save(); syncUI(); });
  planesBtn.addEventListener('click', () => { prefs.planes = !prefs.planes; save(); syncUI(); });
  ufosBtn.addEventListener('click', () => { prefs.ufos = !prefs.ufos; save(); syncUI(); });

  // ---------- projection ----------
  // v : vecteur terrestre (x, y, z), éventuellement au-dessus de la surface.
  function proj(v) {
    const cL = Math.cos(lon), sL = Math.sin(lon);
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const a = v[0] * cL + v[1] * sL;
    const b = -v[0] * sL + v[1] * cL;
    const qy = v[2] * ct - a * st;
    const vz = v[2] * st + a * ct;
    const R = radius();
    return { x: cx + b * R, y: cy - qy * R, z: vz, r2: b * b + qy * qy };
  }

  // ---------- Lune (visible en dézoomant) ----------
  const MOON_D = 2.4, MOON_R = 0.27, MOON_PERIOD = 30, MOON_INC = 5.1 * Math.PI / 180;
  const MARIA = [[-0.25, -0.3, 0.28], [0.2, -0.15, 0.22], [0.05, 0.25, 0.2], [-0.35, 0.2, 0.14], [0.35, 0.35, 0.1]];
  let moonA = 0.8;
  function moonVec() {
    const phi = lon + moonA;
    return [MOON_D * Math.cos(phi), MOON_D * Math.sin(phi), MOON_D * Math.sin(MOON_INC) * Math.sin(moonA)];
  }
  function drawMoon(dt) {
    if (!paused) moonA += dt * 2 * Math.PI / MOON_PERIOD;
    moonA %= 2 * Math.PI;
    const ma = Math.max(0, Math.min(1, (0.72 - zoom) / 0.22));
    if (ma <= 0) return;
    const p = proj(moonVec());
    const R = radius(), rm = MOON_R * R;
    // direction du Soleil vue depuis l'écran (x à droite, y vers le bas, z vers nous)
    let sx, sy, sz;
    if (prefs.dayNight) {
      const s = sunNow.v;
      const cL = Math.cos(lon), sL = Math.sin(lon), ct = Math.cos(tilt), st = Math.sin(tilt);
      const a = s[0] * cL + s[1] * sL;
      sx = -s[0] * sL + s[1] * cL;
      sy = -(s[2] * ct - a * st);
      sz = s[2] * st + a * ct;
    } else {
      const n = Math.hypot(0.45, 0.5, 0.75);
      sx = -0.45 / n; sy = -0.5 / n; sz = 0.75 / n;
    }
    const th = Math.atan2(sy, sx);
    mctx.save();
    mctx.globalAlpha = ma;
    if (p.z < 0 && Math.hypot(p.x - cx, p.y - cy) < R + rm) {
      mctx.beginPath();
      mctx.rect(0, 0, W, H);
      mctx.arc(cx, cy, R, 0, Math.PI * 2);
      mctx.clip('evenodd');
    }
    const g = mctx.createRadialGradient(p.x, p.y, rm * 0.8, p.x, p.y, rm * 1.8);
    g.addColorStop(0, 'rgba(220,225,240,0.18)'); g.addColorStop(1, 'rgba(220,225,240,0)');
    mctx.fillStyle = g;
    mctx.beginPath(); mctx.arc(p.x, p.y, rm * 1.8, 0, Math.PI * 2); mctx.fill();
    // face sombre (lumière cendrée)
    mctx.fillStyle = '#2a2f3c';
    mctx.beginPath(); mctx.arc(p.x, p.y, rm, 0, Math.PI * 2); mctx.fill();
    // partie éclairée
    mctx.translate(p.x, p.y); mctx.rotate(th);
    mctx.beginPath();
    mctx.arc(0, 0, rm, -Math.PI / 2, Math.PI / 2, false);
    mctx.ellipse(0, 0, Math.max(0.001, rm * Math.abs(sz)), rm, 0, Math.PI / 2, -Math.PI / 2, sz < 0);
    mctx.closePath();
    mctx.save();
    mctx.clip();
    mctx.rotate(-th);
    const lg = mctx.createRadialGradient(-rm * 0.3, -rm * 0.3, 0, 0, 0, rm);
    lg.addColorStop(0, '#f2efe6'); lg.addColorStop(1, '#bdb9ae');
    mctx.fillStyle = lg;
    mctx.fillRect(-rm, -rm, rm * 2, rm * 2);
    mctx.fillStyle = 'rgba(110,110,115,0.35)';
    for (const m of MARIA) {
      mctx.beginPath(); mctx.arc(m[0] * rm, m[1] * rm, m[2] * rm, 0, Math.PI * 2); mctx.fill();
    }
    mctx.restore();
    mctx.restore();
  }

  // ---------- ovnis (Antarctique → Lune) ----------
  const ufos = [];
  let ufoNext = 1.2;
  function spawnUfo() {
    const lo = Math.random() * 360 - 180, la = -76 - Math.random() * 10;
    ufos.push({ s: unit(la, lo), t: 0, dur: 6 + Math.random() * 3, ph: Math.random() * 6.28 });
  }
  function ufoPos(u, t) {
    const M = moonVec(), S = u.s;
    const C = [S[0] * 2.4, S[1] * 2.4, S[2] * 2.4];
    const e = t * t * (3 - 2 * t);
    const a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c = e * e;
    return [S[0] * a + C[0] * b + M[0] * c, S[1] * a + C[1] * b + M[1] * c, S[2] * a + C[2] * b + M[2] * c];
  }
  function drawSaucer(x, y, s, al, nowMs, ph) {
    mctx.save();
    mctx.globalAlpha = al;
    mctx.translate(x, y);
    const g = mctx.createRadialGradient(0, 0, 0, 0, 0, 16 * s);
    g.addColorStop(0, 'rgba(120,255,170,0.45)'); g.addColorStop(1, 'rgba(120,255,170,0)');
    mctx.fillStyle = g;
    mctx.beginPath(); mctx.arc(0, 0, 16 * s, 0, Math.PI * 2); mctx.fill();
    mctx.fillStyle = 'rgba(160,255,220,0.85)';
    mctx.beginPath(); mctx.ellipse(0, -2 * s, 4 * s, 3.6 * s, 0, Math.PI, 0); mctx.fill();
    mctx.fillStyle = '#c9d2de';
    mctx.strokeStyle = 'rgba(10,20,40,0.6)'; mctx.lineWidth = 1;
    mctx.beginPath(); mctx.ellipse(0, 0, 9 * s, 2.8 * s, 0, 0, Math.PI * 2); mctx.fill(); mctx.stroke();
    for (let k = 0; k < 3; k++) {
      const on = Math.sin(nowMs / 160 + k * 2.1 + ph) > 0;
      mctx.fillStyle = on ? '#7dffb0' : '#3a6a55';
      mctx.beginPath(); mctx.arc((k - 1) * 4.5 * s, 0.6 * s, 1.1 * s, 0, Math.PI * 2); mctx.fill();
    }
    mctx.restore();
  }
  function drawUfos(dt, nowMs, zs) {
    if (!prefs.ufos) { ufos.length = 0; return; }
    ufoNext -= dt;
    if (ufoNext <= 0) {
      if (ufos.length < 4) spawnUfo();
      ufoNext = 2.5 + Math.random() * 4;
    }
    for (let n = ufos.length - 1; n >= 0; n--) {
      const u = ufos[n];
      u.t += dt / u.dur;
      if (u.t >= 1) { ufos.splice(n, 1); continue; }
      // lueur au décollage
      if (u.t < 0.15) {
        const sp = proj(u.s);
        if (sp.z > 0) {
          const k = (1 - u.t / 0.15) * Math.min(1, sp.z * 4);
          const rr = 14 * zs;
          const g = mctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, rr);
          g.addColorStop(0, 'rgba(150,255,190,' + (0.8 * k).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(150,255,190,0)');
          mctx.fillStyle = g;
          mctx.beginPath(); mctx.arc(sp.x, sp.y, rr, 0, Math.PI * 2); mctx.fill();
        }
      }
      // traînée
      const t0 = Math.max(0, u.t - 0.12), steps = 10;
      let prevP = null;
      mctx.lineWidth = 1.6; mctx.lineCap = 'round';
      for (let s = 0; s <= steps; s++) {
        const p = proj(ufoPos(u, t0 + (u.t - t0) * s / steps));
        if (prevP && visible(p) && visible(prevP)) {
          mctx.strokeStyle = 'rgba(130,255,180,' + (0.5 * s / steps).toFixed(3) + ')';
          mctx.beginPath(); mctx.moveTo(prevP.x, prevP.y); mctx.lineTo(p.x, p.y); mctx.stroke();
        }
        prevP = p;
      }
      const p = proj(ufoPos(u, u.t));
      if (!visible(p)) continue;
      const grow = Math.min(1, 0.3 + u.t / 0.08);
      const shrink = u.t > 0.85 ? (1 - u.t) / 0.15 : 1;
      const sc = Math.max(0.6, zs) * 0.9 * grow * shrink;
      if (sc <= 0.02) continue;
      drawSaucer(p.x, p.y, sc, Math.min(1, shrink * 1.5), nowMs, u.ph);
    }
  }

  // ---------- capitales et avions ----------
  let selected = -1, selUntil = 0;
  const prand = Math.random;
  function pickDest(from) {
    const A = CAPV[from];
    for (let k = 0; k < 30; k++) {
      const j = (prand() * CAPV.length) | 0;
      if (j === from) continue;
      const B = CAPV[j];
      const ang = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
      if (ang > 0.3 && ang < 1.9) return { j, ang };
    }
    const j = (from + 1) % CAPV.length, B = CAPV[j];
    return { j, ang: Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]))) };
  }
  function newFlight(from, t) {
    const d = pickDest(from);
    return { a: from, b: d.j, ang: d.ang, t: t, dur: 6 + d.ang * 9, h: 0.03 + d.ang * 0.035 };
  }
  const flights = [];
  for (let i = 0; i < 12; i++) flights.push(newFlight((prand() * CAPV.length) | 0, prand()));

  function flightPos(f, t) {
    const A = CAPV[f.a], B = CAPV[f.b], s = Math.sin(f.ang) || 1e-6;
    const ka = Math.sin((1 - t) * f.ang) / s, kb = Math.sin(t * f.ang) / s;
    const k = 1 + f.h * Math.sin(Math.PI * t);
    return [(A[0] * ka + B[0] * kb) * k, (A[1] * ka + B[1] * kb) * k, (A[2] * ka + B[2] * kb) * k];
  }
  const visible = (p) => p.z > 0 || p.r2 > 1;

  const PLANE = [[7,0],[3,-1],[0.5,-1],[-2.5,-6.5],[-4.5,-6.5],[-3,-1],[-6,-1],[-8,-3.5],[-9.3,-3.5],[-8.3,0],[-9.3,3.5],[-8,3.5],[-6,1],[-3,1],[-4.5,6.5],[-2.5,6.5],[0.5,1],[3,1]];
  function drawPlane(x, y, ang, s) {
    mctx.save();
    mctx.translate(x, y); mctx.rotate(ang); mctx.scale(s, s);
    mctx.beginPath();
    PLANE.forEach((p, i) => (i ? mctx.lineTo(p[0], p[1]) : mctx.moveTo(p[0], p[1])));
    mctx.closePath();
    mctx.fillStyle = '#ffffff';
    mctx.strokeStyle = 'rgba(10,20,40,0.6)'; mctx.lineWidth = 1 / s;
    mctx.fill(); mctx.stroke();
    mctx.restore();
  }

  function drawHere(nowMs, zs) {
    if (!here) return;
    const p = proj(here);
    if (p.z <= 0.02) return;
    const al = Math.min(1, p.z * 4);
    for (let k = 0; k < 2; k++) {
      const ph = ((nowMs / 1800) + k * 0.5) % 1;
      const rr = (4 + ph * 20) * zs;
      mctx.strokeStyle = 'rgba(90,220,255,' + ((1 - ph) * 0.85 * al).toFixed(3) + ')';
      mctx.lineWidth = 2;
      mctx.beginPath(); mctx.arc(p.x, p.y, rr, 0, Math.PI * 2); mctx.stroke();
    }
    const g = mctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10 * zs);
    g.addColorStop(0, 'rgba(120,230,255,' + (0.6 * al).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(120,230,255,0)');
    mctx.fillStyle = g;
    mctx.beginPath(); mctx.arc(p.x, p.y, 10 * zs, 0, Math.PI * 2); mctx.fill();
    const beat = 1 + 0.15 * Math.sin(nowMs / 1800 * Math.PI * 2);
    mctx.fillStyle = 'rgba(255,255,255,' + al.toFixed(3) + ')';
    mctx.beginPath(); mctx.arc(p.x, p.y, 4.2 * zs * beat, 0, Math.PI * 2); mctx.fill();
    mctx.fillStyle = 'rgba(40,190,255,' + al.toFixed(3) + ')';
    mctx.beginPath(); mctx.arc(p.x, p.y, 3 * zs * beat, 0, Math.PI * 2); mctx.fill();
  }

  function drawMarks(dt, nowMs) {
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mctx.clearRect(0, 0, W, H);
    const zs = Math.min(2, Math.sqrt(zoom));

    drawMoon(dt);

    if (prefs.capitals) {
      if (selected >= 0 && nowMs > selUntil) selected = -1;
      const showAll = zoom >= 1.7;
      const labels = [];
      for (let i = 0; i < CAPV.length; i++) {
        const p = proj(CAPV[i]);
        if (p.z <= 0.02) continue;
        const al = Math.min(1, p.z * 4);
        mctx.fillStyle = 'rgba(255,205,110,' + (0.28 * al).toFixed(3) + ')';
        mctx.beginPath(); mctx.arc(p.x, p.y, 3.6 * zs, 0, Math.PI * 2); mctx.fill();
        mctx.fillStyle = 'rgba(255,240,200,' + al.toFixed(3) + ')';
        mctx.beginPath(); mctx.arc(p.x, p.y, 1.5 * zs, 0, Math.PI * 2); mctx.fill();
        if (i === selected) {
          mctx.strokeStyle = 'rgba(255,195,90,0.95)'; mctx.lineWidth = 1.5;
          mctx.beginPath(); mctx.arc(p.x, p.y, 7 * zs, 0, Math.PI * 2); mctx.stroke();
          labels.unshift({ i, p, strong: true });
        } else if (showAll && p.z > 0.25) {
          labels.push({ i, p, strong: false });
        }
      }
      if (labels.length) {
        mctx.textBaseline = 'middle';
        mctx.lineJoin = 'round';
        const rects = [];
        for (const l of labels) {
          mctx.font = (l.strong ? '700 14px ' : '600 11.5px ') + 'ui-rounded, -apple-system, system-ui, sans-serif';
          const name = CAPITALS[l.i][0];
          const w = mctx.measureText(name).width;
          const x = l.p.x + 6 * zs + 2, y = l.p.y;
          const r = [x - 2, y - 8, x + w + 2, y + 8];
          if (!l.strong && rects.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])) continue;
          rects.push(r);
          mctx.strokeStyle = 'rgba(2,6,16,0.85)'; mctx.lineWidth = 3;
          mctx.strokeText(name, x, y);
          mctx.fillStyle = l.strong ? '#ffd27a' : 'rgba(240,244,255,' + Math.min(1, l.p.z * 2).toFixed(2) + ')';
          mctx.fillText(name, x, y);
        }
      }
    }

    drawHere(nowMs, zs);

    if (prefs.planes) {
      for (let n = 0; n < flights.length; n++) {
        let f = flights[n];
        f.t += dt / f.dur;
        if (f.t >= 1) { f = flights[n] = newFlight(f.b, 0); }
        // traînée
        const t0 = Math.max(0, f.t - 0.22), steps = 12;
        let prevP = null;
        mctx.lineWidth = 1.3; mctx.lineCap = 'round';
        for (let s = 0; s <= steps; s++) {
          const tt = t0 + (f.t - t0) * s / steps;
          const p = proj(flightPos(f, tt));
          if (prevP && visible(p) && visible(prevP)) {
            mctx.strokeStyle = 'rgba(255,255,255,' + (0.45 * s / steps).toFixed(3) + ')';
            mctx.beginPath(); mctx.moveTo(prevP.x, prevP.y); mctx.lineTo(p.x, p.y); mctx.stroke();
          }
          prevP = p;
        }
        const p = proj(flightPos(f, f.t));
        if (!visible(p)) continue;
        const q = proj(flightPos(f, Math.min(1, f.t + 0.01)));
        const ang = Math.atan2(q.y - p.y, q.x - p.x);
        drawPlane(p.x, p.y, ang, 0.85 * zs);
      }
    } else {
      for (const f of flights) { f.t += dt / f.dur; if (f.t >= 1) Object.assign(f, newFlight(f.b, 0)); }
    }

    drawUfos(dt, nowMs, zs);
  }

  function handleTap(x, y) {
    if (!prefs.capitals) return;
    let best = -1, bd = 28;
    for (let i = 0; i < CAPV.length; i++) {
      const p = proj(CAPV[i]);
      if (p.z <= 0.05) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bd) { bd = d; best = i; }
    }
    selected = best;
    selUntil = performance.now() + 5000;
  }

  // ---------- gestes ----------
  const pts = new Map();
  let lastX = 0, lastY = 0, lastT = 0, vel = 0, pinchD = 0, pinchZ = 1;
  let tapX = 0, tapY = 0, tapT = 0, tapOK = false;
  const clampZoom = (z) => Math.min(3.2, Math.max(0.3, z));
  const radius = () => base * zoom;
  function dist() { const a = Array.from(pts.values()); return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }
  function startDrag(p) { dragging = true; lastX = p.x; lastY = p.y; lastT = performance.now(); vel = 0; }

  cv.addEventListener('pointerdown', (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) {
      startDrag(pts.get(e.pointerId));
      tapX = e.clientX; tapY = e.clientY; tapT = performance.now(); tapOK = true;
    }
    else if (pts.size === 2) { pinchD = dist(); pinchZ = zoom; tapOK = false; }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (tapOK && Math.hypot(p.x - tapX, p.y - tapY) > 8) tapOK = false;
    if (pts.size >= 2) {
      if (pinchD > 0) zoom = clampZoom(pinchZ * dist() / pinchD);
      return;
    }
    if (!dragging) return;
    const now = performance.now();
    const dt = Math.max(1, now - lastT) / 1000;
    const R = radius();
    const dLon = -(p.x - lastX) / R;
    lon += dLon;
    tilt = Math.max(-1.25, Math.min(1.25, tilt + (p.y - lastY) / R));
    vel = vel * 0.6 + (dLon / dt) * 0.4;
    lastX = p.x; lastY = p.y; lastT = now;
  });
  function endPointer(e) {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size === 0 && tapOK && e.type === 'pointerup' && performance.now() - tapT < 500) handleTap(tapX, tapY);
    if (pts.size === 0) tapOK = false;
    if (pts.size === 1) { startDrag(pts.values().next().value); return; }
    if (pts.size === 0 && dragging) {
      dragging = false;
      omega = performance.now() - lastT > 90 ? 0 : Math.max(-12, Math.min(12, vel));
    }
  }
  cv.addEventListener('pointerup', endPointer);
  cv.addEventListener('pointercancel', endPointer);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom = clampZoom(zoom * Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  cv.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'ArrowLeft') lon -= 0.15;
    else if (k === 'ArrowRight') lon += 0.15;
    else if (k === 'ArrowUp') tilt = Math.min(1.25, tilt + 0.1);
    else if (k === 'ArrowDown') tilt = Math.max(-1.25, tilt - 0.1);
    else if (k === '+' || k === '=') zoom = clampZoom(zoom * 1.15);
    else if (k === '-' || k === '_') zoom = clampZoom(zoom / 1.15);
    else if (k === ' ') { paused = !paused; syncUI(); }
    else return;
    e.preventDefault();
  });

  // ---------- boucle ----------
  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    const ease = 1 - Math.exp(-dt * 7);
    cy += (tcy - cy) * ease;
    base += (tbase - base) * ease;
    if (!dragging) {
      const target = paused ? 0 : -2 * Math.PI / SPEEDS[prefs.speed].period;
      omega += (target - omega) * (1 - Math.exp(-dt * 1.3));
      lon += omega * dt;
    }
    lon = ((lon + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    if (gl) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uCenter, cx * dpr, cv.height - cy * dpr);
      gl.uniform1f(U.uR, radius() * dpr);
      gl.uniform1f(U.uLon, lon);
      gl.uniform1f(U.uTilt, tilt);
      gl.uniform1f(U.uDN, prefs.dayNight ? 1 : 0);
      gl.uniform3f(U.uSun, sunNow.v[0], sunNow.v[1], sunNow.v[2]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      drawMarks(dt, now);
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', layout);
  layout();
  syncUI();
  setInterval(updateInfo, 15000);
  requestAnimationFrame(frame);
})();
