/* Padz — manette 3D interactive (Three.js, chargé seulement quand la section arrive à l'écran) */
(function () {
  'use strict';

  var THREE_URL = '../vendor/three/build/three.module.js';
  var THREE_URL_2 = '../vendor/three/build/three.module.js';

  // Modèle DualSense (CGTrader) : chargeur glTF + décompresseur, depuis le même CDN que Three.js
  var GLTF_URL = '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
  var MESHOPT_URL = '../vendor/three/examples/jsm/libs/meshopt_decoder.module.js';
  var cgPromise = null;   // le modèle n'est décodé qu'une fois pour toute la page

  function b64bytes(el) {
    var str = atob(el.textContent.replace(/\s+/g, ''));
    var bin = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) bin[i] = str.charCodeAt(i);
    return bin;
  }
  function loadCG() {
    if (cgPromise) return cgPromise;
    var el = document.getElementById('padz-glb'), tex = document.getElementById('padz-tex');
    if (!el || !tex) return Promise.resolve(null);
    cgPromise = Promise.all([import(GLTF_URL), import(MESHOPT_URL)]).then(function (mods) {
      var loader = new mods[0].GLTFLoader();
      loader.setMeshoptDecoder(mods[1].MeshoptDecoder);
      function parse(node) {
        if (!node) return Promise.resolve(null);
        return fetch(node.getAttribute('data-src')).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then(function (buf) { return new Promise(function (res, rej) { loader.parse(buf, '', res, rej); }); });
      }
      // le modèle DualSense + la coque arrière eXtremeRate (modélisée à part)
      return Promise.all([parse(el), parse(document.getElementById('padz-rise')).catch(function () { return null; })]);
    }).then(function (both) {
      var gltf = both[0], rise = both[1];
      function pic(id) {
        var t = document.getElementById(id);
        if (!t) return Promise.resolve(null);
        return new Promise(function (res) {
          var img = new Image();
          img.onload = function () { res(img); };
          img.onerror = function () { res(null); };
          img.src = t.getAttribute('data-src');
        });
      }
      return Promise.all([pic('padz-tex'), pic('padz-nrm'), pic('padz-rgh'), pic('padz-hexn'), pic('padz-grain')]).then(function (im) {
        return im[0] ? { gltf: gltf, rise: rise, img: im[0], nrm: im[1], rgh: im[2], hexn: im[3], grain: im[4] } : null;
      });
    }).catch(function (e) { console.warn('Padz 3D (modèle) :', e); return null; });
    return cgPromise;
  }

  var hosts = document.querySelectorAll('[data-3d]');
  Array.prototype.forEach.call(hosts, function (h) { setup3d(h); });

  function setup3d(host) {
  // data-tour : la manette du haut de page, qui fait toute seule le tour des pièces
  var tour = host.hasAttribute('data-tour');
  var view = host.closest('.view');
  var canvas = host.querySelector('canvas');
  var info = host.querySelector('.p3d-info');
  var chips = Array.prototype.slice.call(host.querySelectorAll('[data-part]'));

  /* ---------- Si la 3D ne marche pas : on revient aux images ---------- */
  function fallback() {
    if (tour) { if (host.parentNode) host.parentNode.removeChild(host); return; }
    var thumb = document.querySelector('.thumb[data-view="3d"]');
    var front = document.querySelector('.thumb[data-view="front"]');
    if (thumb) thumb.remove();
    if (view) view.remove();
    if (front) front.click();
  }

  function hasWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }
  if (!hasWebGL()) { fallback(); return; }

  var started = false;
  function start() {
    if (started) return;
    started = true;
    var three = import(THREE_URL).catch(function () { return import(THREE_URL_2); });
    three.then(function (T) { return Promise.all([T, loadCG(), loadScan()]); }).then(function (r) { boot(r[0], r[2], r[1]); }).catch(function (err) {
      console.warn('Padz 3D :', err);
      fallback();
    });
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); start(); }
    }, { rootMargin: '400px 0px' });
    io.observe(host);
  } else {
    start();
  }

  /* ---------- Le scan de la vraie manette (rangé dans la page, compressé) ---------- */
  function loadScan() {
    try {
      var el = document.getElementById('padz-mesh');
      if (!el || !window.DecompressionStream || !window.Response || !window.Blob) return Promise.resolve(null);
      var meta = JSON.parse(el.getAttribute('data-meta'));
      var str = atob(el.textContent.replace(/\s+/g, ''));
      var bin = new Uint8Array(str.length);
      for (var i = 0; i < str.length; i++) bin[i] = str.charCodeAt(i);
      var stream = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).arrayBuffer()
        .then(function (buf) { return { meta: meta, buf: buf }; })
        .catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  /* ---------- Textes affichés quand on touche une pièce ---------- */
  var TRIGGER_MODES = [
    { name: 'Course normale', text: 'Toute la course, comme une DualSense d\u2019origine.', angle: -0.42 },
    { name: 'Course courte', text: 'Moitié moins de course : tu tires plus vite.', angle: -0.2 },
    { name: 'Clic souris', text: 'Un clic sec, comme un bouton de souris.', angle: -0.07 }
  ];
  var TEXTS = {
    palettes: function (n) {
      return ['Les ' + n + ' palettes', n + ' boutons au dos, reprogrammables en quelques secondes, sans appli. Tes pouces restent sur les sticks.'];
    },
    grips: function () { return ['Les grips', 'Caoutchoutés et antidérapants. La manette reste en main, même après des heures de jeu.']; },
    sticks: function () { return ['Les sticks', 'Les sticks d\u2019origine de la DualSense, neufs.']; }
  };

  function boot(THREE, scan, cg) {
    if (cg) scan = null;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Scène ---------- */
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(16, 1, 1, 200);
    camera.position.set(0, 0, 44);

    var KEY_LIGHT = 1.0;
    // Studio doux et coloré (fait maison, aucun fichier à charger) : grandes sources pas trop fortes,
    // pour des reflets larges et doux au lieu de gros spots blancs
    (function makeEnv() {
      var env = new THREE.Scene();
      var box = new THREE.BoxGeometry(1, 1, 1);
      var room = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xecebf0).multiplyScalar(0.5), side: THREE.BackSide }));
      room.scale.set(30, 20, 30);
      env.add(room);
      function panel(color, intensity, x, y, z, sx, sy, sz) {
        var m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }));
        m.position.set(x, y, z); m.scale.set(sx, sy, sz); env.add(m);
      }
      panel(0xffffff, 1.6, 0, 9.5, 0, 22, 0.2, 18);     // grand ciel blanc au-dessus, très doux
      panel(0xfff8f2, 0.9, 0, 1, 14.5, 18, 10, 0.2);    // devant : blanc doux
      panel(0xffa98c, 2.4, -14.5, 2, 3, 0.2, 10, 5);    // bande gauche : pêche / saumon
      panel(0x8cc8ff, 2.4, 14.5, 2, -2, 0.2, 10, 5);    // bande droite : bleu ciel
      panel(0xffdc7a, 2.0, 0, 2, -14.5, 6, 10, 0.2);    // bande derrière : jaune soleil
      var pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(env, 0.06).texture;
      scene.environmentIntensity = 0.95;
      pmrem.dispose();
    })();
    var key = new THREE.DirectionalLight(0xffffff, KEY_LIGHT);
    key.position.set(-12, 11, 5);   // plus de côté : la lumière rase le plastique et montre le grain
    scene.add(key);
    scene.add(new THREE.HemisphereLight(0xfff4ea, 0xe6dcff, 0.35));

    /* ---------- Grain du plastique : mat et un peu rugueux, comme une vraie manette ---------- */
    var GRAIN = { tile: 1.6, rise: 0.45, body: 0.32, bodyWhite: 0, roughRise: 0.55, roughBody: 0.5 };   // tile = cm couverts par une répétition
    var grainTex = null;
    function getGrainTex() {
      if (grainTex || !cg || !cg.grain) return grainTex;
      grainTex = new THREE.Texture(cg.grain);
      grainTex.wrapS = grainTex.wrapT = THREE.RepeatWrapping;
      grainTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      grainTex.needsUpdate = true;
      return grainTex;
    }
    // échelle : points de la pièce (compressés) -> cm -> répétitions de la texture
    function grainScale(mesh) {
      var s = new THREE.Vector3();
      mesh.getWorldScale(s);
      return s.x / GRAIN.tile;
    }
    function addGrain(sh, strength, k, roughMin, whiteBoost) {
      var t = getGrainTex();
      if (!t || !k) return;
      sh.uniforms.uGrainMap = { value: t };
      sh.uniforms.uGrainS = { value: strength };
      sh.uniforms.uGrainK = { value: k };
      sh.uniforms.uGrainR = { value: roughMin };
      sh.uniforms.uGrainW = { value: whiteBoost || 0 };
      sh.vertexShader = 'uniform float uGrainK;\nvarying vec3 vGrainP;\nvarying vec3 vGrainN;\nvarying vec3 vGX;\nvarying vec3 vGY;\nvarying vec3 vGZ;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', [
          '#include <begin_vertex>',
          'vGrainP = position * uGrainK;',
          'vGrainN = normal;',
          'vGX = normalMatrix * vec3(1.0, 0.0, 0.0);',
          'vGY = normalMatrix * vec3(0.0, 1.0, 0.0);',
          'vGZ = normalMatrix * vec3(0.0, 0.0, 1.0);'
        ].join('\n'));
      sh.fragmentShader = 'uniform sampler2D uGrainMap;\nuniform float uGrainS;\nuniform float uGrainR;\nuniform float uGrainW;\nvarying vec3 vGrainP;\nvarying vec3 vGrainN;\nvarying vec3 vGX;\nvarying vec3 vGY;\nvarying vec3 vGZ;\n' +
        sh.fragmentShader
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = max(roughnessFactor, uGrainR);')
          .replace('#include <normal_fragment_maps>', [
            '#include <normal_fragment_maps>',
            '{',
            '  vec3 gn = normalize(vGrainN);',
            '  vec3 gw = pow(abs(gn), vec3(4.0)); gw /= (gw.x + gw.y + gw.z);',
            '  vec2 gx = texture2D(uGrainMap, vGrainP.zy).xy * 2.0 - 1.0;',
            '  vec2 gy = texture2D(uGrainMap, vGrainP.xz).xy * 2.0 - 1.0;',
            '  vec2 gz = texture2D(uGrainMap, vGrainP.xy).xy * 2.0 - 1.0;',
            '  vec3 gd = (vec3(0.0, gx.y, gx.x) * gw.x + vec3(gy.x, 0.0, gy.y) * gw.y + vec3(gz.x, gz.y, 0.0) * gw.z) * uGrainS;',
            '  gd *= 1.0 + uGrainW * smoothstep(0.35, 0.75, dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)));',   // plus marqué sur le blanc
            '  gd -= gn * dot(gd, gn);',
            '  vec3 gdv = gd.x * normalize(vGX) + gd.y * normalize(vGY) + gd.z * normalize(vGZ);',
            '  normal = normalize(normal + gdv * faceDirection);',
            '}'
          ].join('\n'));
    }

    /* ---------- Couleurs des deux coloris ---------- */
    var SALMON = new THREE.Color('#DF9A86');
    var PALETTES = {
      blanc: { shell: '#ECEAE5', body: '#1D1D21', grip: '#19191C', plate: '#151518', pad: '#EFEDE8', trig: '#1E1E22', bump: '#1E1E22', stick: '#1A1A1E', btn: '#D4D1CB', dpad: '#D4D1CB', paddle: '#4A4A52', ps: '#1F1F23', logo: '#DF9A86' },
      noir:  { shell: '#26262A', body: '#1B1B1E', grip: '#161618', plate: '#141416', pad: '#232327', trig: '#1E1E22', bump: '#202024', stick: '#18181B', btn: '#38383E', dpad: '#38383E', paddle: '#26272B', ps: '#2E2E33', logo: '#DF9A86' }
    };
    function mat(rough, metal) {
      return new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: metal || 0 });
    }
    var M = {
      shell: mat(0.42), body: mat(0.55), grip: mat(0.9), plate: mat(0.35), padSide: mat(0.35),
      trig: mat(0.4, 0.05), bump: mat(0.4), stick: mat(0.75), btn: mat(0.3), dpad: mat(0.3), paddle: mat(0.25, 0.35), ps: mat(0.3),
      light: new THREE.MeshBasicMaterial({ color: 0x4F6DFF })
    };
    var padCanvas = document.createElement('canvas');
    padCanvas.width = 1024; padCanvas.height = 320;
    var padTex = new THREE.CanvasTexture(padCanvas);
    padTex.colorSpace = THREE.SRGBColorSpace;
    padTex.anisotropy = 4;
    M.pad = new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.32 });

    var logoPath = null;
    var logoEl = document.querySelector('#padz-word path');
    if (logoEl && window.Path2D) logoPath = new Path2D(logoEl.getAttribute('d'));

    function paintTouchpad(c) {
      var ctx = padCanvas.getContext('2d');
      ctx.fillStyle = c.pad;
      ctx.fillRect(0, 0, padCanvas.width, padCanvas.height);
      if (logoPath) {
        // « padz » gravé, discret, en bas du pavé tactile
        var w = 190, s = w / 3690;
        ctx.save();
        ctx.translate((padCanvas.width - w) / 2, padCanvas.height - 30 - 857 * s);
        ctx.scale(s, s);
        ctx.fillStyle = c.logo;
        ctx.fill(logoPath);
        ctx.restore();
      }
      padTex.needsUpdate = true;
    }

    /* ---------- Outils de forme ---------- */
    function V2(x, y) { return new THREE.Vector2(x, y); }
    function smoothLoop(pts, n) {
      var curve = new THREE.CatmullRomCurve3(pts.map(function (p) { return new THREE.Vector3(p[0], p[1], 0); }), true, 'centripetal');
      return curve.getSpacedPoints(n).slice(0, -1).map(function (v) { return V2(v.x, v.y); });
    }
    function mirrorHalf(right) {
      var left = right.slice(1, -1).reverse().map(function (p) { return [-p[0], p[1]]; });
      return right.concat(left);
    }
    // Garde la partie du contour où a*x + b*y + c >= 0
    function clip(poly, a, b, c) {
      var out = [];
      for (var i = 0; i < poly.length; i++) {
        var P = poly[i], Q = poly[(i + 1) % poly.length];
        var dp = a * P.x + b * P.y + c, dq = a * Q.x + b * Q.y + c;
        if (dp >= 0) out.push(P);
        if ((dp >= 0) !== (dq >= 0)) {
          var t = dp / (dp - dq);
          out.push(V2(P.x + (Q.x - P.x) * t, P.y + (Q.y - P.y) * t));
        }
      }
      return out;
    }
    // Arrondit les coins d'un contour découpé
    function roundPoly(poly, n) {
      var step = Math.max(1, Math.floor(poly.length / n));
      var pts = [];
      for (var i = 0; i < poly.length; i += step) pts.push([poly[i].x, poly[i].y]);
      return smoothLoop(pts, 200);
    }
    // Lisse les normales (arrondis propres sans fichier en plus)
    function smoothNormals(g) {
      var pos = g.attributes.position, nor = g.attributes.normal;
      var map = {}, keys = [], v = new THREE.Vector3(), i;
      for (i = 0; i < pos.count; i++) {
        var k = Math.round(pos.getX(i) * 1000) + '_' + Math.round(pos.getY(i) * 1000) + '_' + Math.round(pos.getZ(i) * 1000);
        keys.push(k);
        if (!map[k]) map[k] = new THREE.Vector3();
        map[k].add(v.set(nor.getX(i), nor.getY(i), nor.getZ(i)));
      }
      for (i = 0; i < pos.count; i++) {
        var n = map[keys[i]].clone().normalize();
        nor.setXYZ(i, n.x, n.y, n.z);
      }
      nor.needsUpdate = true;
      return g;
    }
    // Une pièce plate extrudée : contour vu du dessus, épaisseur vers le haut
    function slab(pts, o) {
      var g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
        depth: o.depth, bevelEnabled: true, bevelThickness: o.bevel, bevelSize: o.size != null ? o.size : o.bevel,
        bevelOffset: o.offset || 0, bevelSegments: o.seg || 5, curveSegments: 6
      });
      g.rotateX(-Math.PI / 2);
      g.translate(0, o.top - (o.depth + o.bevel), 0);
      if (o.smooth !== false) smoothNormals(g);
      return g;
    }

    /* ---------- La manette (en cm, vue de dessus : x à droite, y vers les gâchettes) ---------- */
    var model = new THREE.Group();
    var parts = { palettes: [], gachettes: [], grips: [], sticks: [] };

    var bodyUniforms = null, noirUniform = null;
    var cgBack = [], riseMeshes = [], rise4Only = [], rise2Only = [], riseTexts = [];
    if (cg) buildCG(); else if (scan) buildScan(); else buildDrawn();

    /* ---------- Le vrai modèle DualSense, avec sa texture ---------- */
    function buildCG() {
      var root = cg.gltf.scene.clone(true);
      // Texture 4K sur ordi ; sur téléphone on la réduit à 2K pour ménager la mémoire
      var src = cg.img, maxT = renderer.capabilities.maxTextureSize;
      var small = window.matchMedia('(max-width: 820px), (pointer: coarse)').matches;
      var side = Math.min(src.naturalWidth, maxT, small ? 2048 : 4096);
      if (side < src.naturalWidth) {
        var cv = document.createElement('canvas');
        cv.width = cv.height = side;
        cv.getContext('2d').drawImage(src, 0, 0, side, side);
        src = cv;
      }
      var tex = new THREE.Texture(src);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      tex.needsUpdate = true;
      function dataTex(img) {
        if (!img) return null;
        var t = new THREE.Texture(img);
        t.flipY = false;
        t.anisotropy = tex.anisotropy;
        t.needsUpdate = true;
        return t;
      }
      var nrm = dataTex(cg.nrm), rgh = dataTex(cg.rgh);
      noirUniform = { value: 0 };
      var gripMats = [];
      function cgMat(rough, role) {
        var m = new THREE.MeshStandardMaterial({ map: tex, roughness: rgh ? 1 : rough, roughnessMap: rgh, metalness: 0 });
        var uLocal = { value: new THREE.Matrix4() };
        if (role === 'grip') gripMats.push(uLocal);
        if (nrm) { m.normalMap = nrm; m.normalScale = new THREE.Vector2(1.15, 1.15); }
        // Full noir : on fonce les parties blanches de la texture
        m.onBeforeCompile = function (sh) {
          sh.uniforms.uNoir = noirUniform;
          sh.uniforms.uLocal = uLocal;
          sh.uniforms.uGrip = { value: role === 'grip' ? 1 : 0 };
          sh.uniforms.uRoughMul = { value: role === 'trig' ? 0.3 : 1 };
          sh.vertexShader = 'uniform mat4 uLocal;\nvarying vec3 vPz;\nvarying vec3 vNz;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPz = (uLocal * vec4(position, 1.0)).xyz;\nvNz = normalize(mat3(uLocal) * normal);');
          sh.fragmentShader = [
            'uniform float uNoir;', 'uniform float uGrip;', 'uniform float uRoughMul;', 'varying vec3 vPz;', 'varying vec3 vNz;',
            // Grips eXtremeRate : petits hexagones en relief (taille 2 mm)
            'float padzHex(vec2 p) { p /= 0.24; vec2 r = vec2(1.0, 1.7320508); vec2 h = r * 0.5; vec2 a = mod(p, r) - h; vec2 b = mod(p - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; vec2 q = abs(g); return max(q.x * 0.5 + q.y * 0.8660254, q.x); }',
            'vec3 padzPerturb(vec3 sp, vec3 sn, vec2 dh, float fd) { vec3 sx = normalize(dFdx(sp)); vec3 sy = normalize(dFdy(sp)); vec3 r1 = cross(sy, sn); vec3 r2 = cross(sn, sx); float det = dot(sx, r1) * fd; vec3 gr = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * sn - gr); }'
          ].join('\n') + '\n' + sh.fragmentShader.replace('#include <map_fragment>', [
            '#include <map_fragment>',
            'float padzBnd = mix(5.9, 4.25, clamp((vPz.z + 3.0) / 3.8, 0.0, 1.0));',
            'float padzG = uGrip * smoothstep(padzBnd - 0.06, padzBnd + 0.06, abs(vPz.x)) * smoothstep(0.5, 0.2, vNz.y) * smoothstep(-4.75, -4.35, vPz.z);',
            'float padzW = smoothstep(0.35, 0.65, abs(vNz.y));',
            'float padzD = mix(padzHex(vPz.yz), padzHex(vPz.xz), padzW);',
            'float padzFw = fwidth(vPz.x) + fwidth(vPz.z);',
            'float padzH = (1.0 - smoothstep(0.18, 0.5, padzD)) * smoothstep(0.1, 0.035, padzFw);',
            'float padzL = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));',
            // Midnight Black : coque presque noire, parties noires d'origine en gris très foncé à peine froid
            'vec3 padzNoir = mix(diffuseColor.rgb * vec3(0.95, 1.0, 1.22), diffuseColor.rgb * vec3(0.0085, 0.0092, 0.0115), smoothstep(0.15, 0.55, padzL));',
            'diffuseColor.rgb = mix(max(diffuseColor.rgb, vec3(0.03, 0.03, 0.034)), diffuseColor.rgb, uNoir);', 'diffuseColor.rgb *= mix(1.0, 0.87, smoothstep(0.4, 0.7, padzL) * (1.0 - uNoir));', 'diffuseColor.rgb = mix(diffuseColor.rgb, padzNoir, uNoir);',
            'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.010, 0.010, 0.011) * (0.8 + 0.45 * padzH), padzG);'
          ].join('\n')).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.62), uNoir) * uRoughMul;\nroughnessFactor = mix(roughnessFactor, 0.55 + 0.25 * padzH, padzG);')
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (padzG > 0.01) normal = padzPerturb(-vViewPosition, normal, vec2(dFdx(padzH), dFdy(padzH)) * 0.9 * padzG, faceDirection);');
          if (role === 'body') addGrain(sh, GRAIN.body, m.userData.grainK, GRAIN.roughBody, GRAIN.bodyWhite);
        };
        m.customProgramCacheKey = function () { return 'padz-cg-' + (role || ''); };
        return m;
      }
      var found = {};
      root.traverse(function (o) { if (o.isMesh && !found[o.name]) found[o.name] = o; else if (o.name && !found[o.name]) found[o.name] = o; });
      function meshOf(name) {
        var o = found[name], hit = null;
        if (!o) return null;
        if (o.isMesh) return o;
        o.traverse(function (c) { if (!hit && c.isMesh) hit = c; });
        return hit;
      }
      var ROUGH = { body: 0.42, grips: 0.62, pad: 0.3, btn: 0.22, stickL: 0.7, stickR: 0.7, trigL: 0.38, trigR: 0.38 };
      var ROLE = { body: 'body', trigL: 'trig', trigR: 'trig' };
      Object.keys(ROUGH).forEach(function (n) { var me = meshOf(n); if (me) { me.material = cgMat(ROUGH[n], ROLE[n]); me.material.userData.grainK = grainScale(me); } });
      var bar = meshOf('bar');
      if (bar) bar.material = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x1a3dff, emissiveIntensity: 1.0, roughness: 0.3 });
      // Les boutons △ ○ ✕ □ et la croix sont en plastique transparent : on voit les symboles dessous
      var btn = meshOf('btn');
      if (btn) btn.material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false });
      model.add(root);
      model.updateMatrixWorld(true);
      var invModel = new THREE.Matrix4().copy(model.matrixWorld).invert();
      ['body', 'grips'].forEach(function (n, i) { var me = meshOf(n); if (me && gripMats[i]) gripMats[i].value.multiplyMatrices(invModel, me.matrixWorld); });

      // Logo PlayStation : visible comme sur une vraie DualSense
      var psc = meshOf('pscache');
      if (psc) psc.visible = false;   // v34 : plus de cache, le logo PlayStation d'origine se voit (demande d'Olivier)

      cgBack = [meshOf('body'), meshOf('grips')];
      var grips = meshOf('grips');
      if (grips) { grips.userData.part = 'grips'; grips.userData.ownMaterial = true; parts.grips.push(grips, grips); }
      function hinge(name, part, where) {
        var me = meshOf(name);
        if (!me) return null;
        var box = new THREE.Box3().setFromObject(me);
        var g = new THREE.Group();
        g.position.set((box.min.x + box.max.x) / 2,
          where === 'trig' ? box.max.y : box.min.y,
          where === 'trig' ? box.max.z : (box.min.z + box.max.z) / 2);
        model.add(g);
        g.updateMatrixWorld(true);
        g.attach(me);
        me.userData.part = part;
        me.userData.ownMaterial = true;
        return g;
      }
      ['trigR', 'trigL'].forEach(function (n) { var g = hinge(n, 'gachettes', 'trig'); if (g) parts.gachettes.push(g); });
      ['stickL', 'stickR'].forEach(function (n) { var g = hinge(n, 'sticks', 'stick'); if (g) parts.sticks.push(g); });
    }

    function buildScan() {
      var meta = scan.meta, buf = scan.buf, n = meta.vertices;
      var q = new Uint16Array(buf, 0, n * 3);
      var pos = new Float32Array(n * 3);
      for (var i = 0; i < n * 3; i++) {
        var a = i % 3;
        pos[i] = meta.min[a] + q[i] / 65535 * (meta.max[a] - meta.min[a]);
      }
      var off = n * 6, ranges = {}, total = 0;
      meta.parts.forEach(function (pt) {
        ranges[pt.name] = { idx: new Uint16Array(buf, off, pt.count), info: pt };
        off += pt.count * 2;
        total += pt.count;
      });
      // Normales lisses calculées sur la manette entière (pas de couture entre les pièces)
      var all = new Uint16Array(total), k = 0;
      meta.parts.forEach(function (pt) { all.set(ranges[pt.name].idx, k); k += pt.count; });
      var full = new THREE.BufferGeometry();
      full.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      full.setIndex(new THREE.BufferAttribute(all, 1));
      full.computeVertexNormals();
      // Face avant (1) ou dessous (0) de chaque point : le noir n'est que devant
      var frontAttr = null;
      if (meta.front) {
        var fb = new Uint8Array(buf, off, n), fa = new Float32Array(n);
        for (var j = 0; j < n; j++) fa[j] = fb[j] / 255;
        frontAttr = new THREE.BufferAttribute(fa, 1);
      }
      function piece(name, material, part) {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', full.attributes.position);
        g.setAttribute('normal', full.attributes.normal);
        if (frontAttr) g.setAttribute('aFront', frontAttr);
        g.setIndex(new THREE.BufferAttribute(ranges[name].idx, 1));
        var mesh = new THREE.Mesh(g, material);
        if (part) mesh.userData.part = part;
        return mesh;
      }
      function hinged(name, material, part) {
        var pv = ranges[name].info.pivot;
        var group = new THREE.Group();
        group.position.set(pv[0], pv[1], pv[2]);
        var mesh = piece(name, material, part);
        mesh.position.set(-pv[0], -pv[1], -pv[2]);
        group.add(mesh);
        model.add(group);
        return group;
      }
      // Coque : blanc et noir peints au pixel près selon la forme de la vraie DualSense
      bodyUniforms = { uWhite: { value: new THREE.Color() }, uBlack: { value: new THREE.Color() } };
      function makeBodyMat() {
      var bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.42 });
      bodyMat.onBeforeCompile = function (sh) {
        sh.uniforms.uWhite = bodyUniforms.uWhite;
        sh.uniforms.uBlack = bodyUniforms.uBlack;
        sh.vertexShader = 'varying vec3 vObjN;\nvarying vec3 vObj;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\nvObjN = normal;');
        sh.fragmentShader = [
          'varying vec3 vObj;',
          'varying vec3 vObjN;',
          'uniform vec3 uWhite;',
          'uniform vec3 uBlack;',
          'float padzBlack(vec3 p) {',
          '  float ax = abs(p.x);',
          // Comme la vraie DualSense blanche : noir sous le pavé tactile, autour des sticks,
          // puis le long de l'intérieur des poignées jusqu'au bout. Le dos reste blanc.
          '  float z = p.z;',
          '  float w = z < -1.5 ? mix(3.75, 3.95, clamp((z + 2.25) / 0.75, 0.0, 1.0))',
          '          : z < 0.0 ? mix(3.95, 4.25, (z + 1.5) / 1.5)',
          '          : z < 1.5 ? mix(4.25, 4.95, z / 1.5)',
          '          : z < 3.0 ? mix(4.95, 5.55, (z - 1.5) / 1.5)',
          '          : mix(5.55, 6.15, clamp((z - 3.0) / 2.2, 0.0, 1.0));',
          '  return min(w - ax, z + 2.25);',
          '}'
        ].join('\n') + '\n' + sh.fragmentShader.replace('#include <color_fragment>', [
          '#include <color_fragment>',
          'float bz = padzBlack(vObj);',
          'float baa = max(fwidth(bz), 0.002);',
          'diffuseColor.rgb = mix(uWhite, uBlack, smoothstep(-baa, baa, bz) * smoothstep(-0.6, -0.3, normalize(vObjN).y));'
        ].join('\n'));
      };
      bodyMat.customProgramCacheKey = function () { return 'padz-body'; };
      return bodyMat;
      }
      model.add(piece('body', makeBodyMat()), piece('bump', M.bump));
      var grips = piece('grips', makeBodyMat(), 'grips');
      grips.userData.ownMaterial = true;
      model.add(grips);
      parts.grips.push(grips, grips);
      parts.gachettes.push(hinged('trigR', M.trig, 'gachettes'), hinged('trigL', M.trig, 'gachettes'));
      parts.sticks.push(hinged('stickL', M.stick, 'sticks'), hinged('stickR', M.stick, 'sticks'));

      model.updateMatrixWorld(true);
      var down = new THREE.Vector3(0, -1, 0), rcb = new THREE.Raycaster();
      [-1, 1].forEach(function (side) {
        var pts = [];
        for (var t = 0; t <= 12; t++) {
          var z = -4.85 + t * (2.45 / 12);
          var x = side * (3.62 + 0.12 * Math.sin(t / 12 * Math.PI));
          rcb.set(new THREE.Vector3(x, 10, z), down);
          var h = rcb.intersectObjects(model.children, true)[0];
          if (h) pts.push(h.point.clone().add(new THREE.Vector3(0, 0.03, 0)));
        }
        if (pts.length > 4) {
          var bar = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.06, 8, false), M.light);
          model.add(bar);
        }
      });

      // « padz » posé sur le pavé tactile
      var rc = new THREE.Raycaster(new THREE.Vector3(0, 10, -2.95), new THREE.Vector3(0, -1, 0));
      var hit = rc.intersectObjects(model.children, true)[0];
      if (hit && logoPath) {
        var lc = document.createElement('canvas');
        lc.width = 512; lc.height = 128;
        var ctx = lc.getContext('2d'), s = 480 / 3690;
        ctx.translate(16, (128 - 857 * s) / 2);
        ctx.scale(s, s);
        ctx.fillStyle = '#DF9A86';
        ctx.fill(logoPath);
        var tex = new THREE.CanvasTexture(lc);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        var decal = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4 }));
        var nrm = hit.face.normal.clone();
        decal.position.copy(hit.point).addScaledVector(nrm, 0.015);
        decal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nrm);
        decal.rotateZ(0);
        model.add(decal);
      }
    }

    function buildDrawn() {

    var OUTLINE = smoothLoop(mirrorHalf([
      [0, 3.0], [2.5, 3.05], [4.6, 3.3], [6.2, 3.1], [7.3, 2.3], [7.9, 0.8], [8.1, -1.2], [8.0, -3.4],
      [7.6, -5.4], [6.9, -6.5], [5.9, -6.6], [5.1, -5.8], [4.5, -4.1], [3.8, -2.9], [2.8, -2.4], [1.2, -2.3], [0, -2.3]
    ]), 260);

    // Corps (dessous) et coque (dessus)
    model.add(new THREE.Mesh(slab(OUTLINE, { depth: 0.75, bevel: 0.32, top: 0.12, offset: -0.12 }), M.body));
    model.add(new THREE.Mesh(slab(OUTLINE, { depth: 0.32, bevel: 0.26, top: 0.98, offset: -0.12 }), M.shell));

    // Grips (les deux poignées, plus épaisses dessous)
    [1, -1].forEach(function (side) {
      var g = smoothLoop([[3.9, 0.4], [6.4, 0.4], [7.55, -1.1], [7.6, -3.4], [7.2, -5.2], [6.65, -6.1], [5.95, -6.2], [5.35, -5.6], [4.8, -4.1], [4.15, -2.8], [3.8, -1.2]]
        .map(function (q) { return [q[0] * side, q[1]]; }), 160);
      var geo = slab(g, { depth: 0.9, bevel: 0.75, size: 0.65, offset: -0.35, top: -0.25, seg: 8 });
      // Les poignées descendent un peu vers le joueur, comme une vraie DualSense
      geo.translate(0, 0, 0.2);
      geo.rotateX(0.12);
      geo.translate(0, 0, -0.2);
      var mesh = new THREE.Mesh(geo, M.grip);
      mesh.userData.part = 'grips';
      parts.grips.push(mesh);
      model.add(mesh);
    });

    // Plaque centrale noire
    var plate = roundPoly(clip(clip(clip(OUTLINE, 0, -1, 1.05), -1, 0, 2.9), 1, 0, 2.9), 18);
    model.add(new THREE.Mesh(slab(plate, { depth: 0.06, bevel: 0.07, top: 1.08, offset: -0.05, seg: 3 }), M.plate));

    // Pavé tactile avec « padz »
    var PAD = smoothLoop([[-2.7, 2.85], [0, 2.92], [2.7, 2.85], [2.75, 2.0], [2.55, 1.2], [0, 1.15], [-2.55, 1.2], [-2.75, 2.0]], 120);
    var padGeo = slab(PAD, { depth: 0.08, bevel: 0.06, top: 1.12, seg: 2, smooth: false });
    var padMesh = new THREE.Mesh(padGeo, [M.pad, M.padSide]);
    padTex.repeat.set(1 / 5.5, 1 / 1.77);
    padTex.offset.set(2.75 / 5.5, -1.15 / 1.77);
    model.add(padMesh);

    // Barres lumineuses bleues de chaque côté du pavé
    [1, -1].forEach(function (side) {
      var bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 1.3, 4, 8), M.light);
      bar.rotation.x = Math.PI / 2;
      bar.rotation.y = side * 0.1;
      bar.position.set(side * 2.93, 1.02, -1.95);
      model.add(bar);
    });

    // Sticks
    var capGeo = new THREE.LatheGeometry([V2(0, 0.30), V2(0.55, 0.27), V2(0.82, 0.34), V2(0.95, 0.40), V2(1.0, 0.33), V2(0.98, 0.1), V2(0.9, 0), V2(0.3, -0.05)], 36);
    capGeo.computeVertexNormals();
    var neckGeo = new THREE.CylinderGeometry(0.34, 0.42, 0.6, 20);
    var ringGeo = new THREE.TorusGeometry(0.62, 0.16, 10, 28);
    [1, -1].forEach(function (side) {
      var base = new THREE.Group();
      base.position.set(side * 1.95, 1.1, 0.75);
      var ring = new THREE.Mesh(ringGeo, M.plate);
      ring.rotation.x = Math.PI / 2;
      base.add(ring);
      var stick = new THREE.Group();
      var neck = new THREE.Mesh(neckGeo, M.stick); neck.position.y = 0.3;
      var cap = new THREE.Mesh(capGeo, M.stick); cap.position.y = 0.62;
      neck.userData.part = cap.userData.part = 'sticks';
      stick.add(neck, cap);
      base.add(stick);
      parts.sticks.push(stick);
      model.add(base);
    });

    // Croix directionnelle (gauche)
    var arrow = new THREE.BoxGeometry(0.55, 0.2, 0.7);
    for (var a = 0; a < 4; a++) {
      var d = new THREE.Mesh(arrow, M.dpad);
      var ang = a * Math.PI / 2;
      d.position.set(-5.0 + Math.sin(ang) * 0.62, 1.03, -0.7 + Math.cos(ang) * 0.62);
      d.rotation.y = ang;
      model.add(d);
    }
    // Boutons d'action (droite)
    var btnGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.22, 28);
    for (var b = 0; b < 4; b++) {
      var bt = new THREE.Mesh(btnGeo, M.btn);
      var an = b * Math.PI / 2;
      bt.position.set(5.0 + Math.sin(an) * 0.88, 1.05, -0.7 + Math.cos(an) * 0.88);
      model.add(bt);
    }
    // Bouton PS, Create et Options
    var ps = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 24), M.ps);
    ps.position.set(0, 1.12, 1.55);
    model.add(ps);
    [1, -1].forEach(function (side) {
      var small = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.35, 4, 8), M.ps);
      small.rotation.x = Math.PI / 2;
      small.rotation.y = side * 0.5;
      small.position.set(side * 3.25, 1.0, -2.45);
      model.add(small);
    });

    // L1 / R1
    [1, -1].forEach(function (side) {
      var g = new THREE.CapsuleGeometry(0.24, 1.7, 6, 14);
      g.rotateZ(Math.PI / 2);
      g.scale(1, 1, 1.5);
      var bump = new THREE.Mesh(g, M.bump);
      bump.position.set(side * 5.15, 0.62, -3.25);
      bump.rotation.y = side * -0.12;
      model.add(bump);
    });

    // L2 / R2 (gâchettes), montées sur une charnière
    var trigShape = smoothLoop([[0, 0.3], [0.8, 0.38], [1.5, 0.12], [1.85, -0.5], [1.85, -1.35], [1.6, -1.5], [1.38, -0.85], [1.05, -0.28], [0.25, -0.2]], 90);
    var trigGeo = new THREE.ExtrudeGeometry(new THREE.Shape(trigShape), { depth: 1.7, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 4, curveSegments: 6 });
    trigGeo.rotateY(Math.PI / 2);
    trigGeo.translate(-0.85, 0, 0);
    smoothNormals(trigGeo);
    [1, -1].forEach(function (side) {
      var hinge = new THREE.Group();
      hinge.position.set(side * 5.15, 0.42, -3.35);
      hinge.rotation.y = side * -0.12;
      var t = new THREE.Mesh(trigGeo, M.trig);
      t.userData.part = 'gachettes';
      var pivot = new THREE.Group();
      pivot.add(t);
      hinge.add(pivot);
      parts.gachettes.push(pivot);
      model.add(hinge);
    });

    }

    /* ---------- Coque arrière eXtremeRate (Rise4) : pièces modélisées en 3D sur le dos du modèle ---------- */
    function buildRiseModule() {
      if (!cg.rise) return;
      var r = cg.rise.scene.clone(true);
      model.add(r);
      model.updateMatrixWorld(true);
      // relief des hexagones des grips (carte de relief qui se répète)
      var hexN = null;
      if (cg.hexn) {
        hexN = new THREE.Texture(cg.hexn);
        hexN.wrapS = hexN.wrapT = THREE.RepeatWrapping;
        hexN.flipY = false;
        hexN.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        hexN.needsUpdate = true;
      }
      function white() {
        var m = new THREE.MeshStandardMaterial({ color: 0xecebe8, roughness: GRAIN.roughRise, metalness: 0 });
        m.onBeforeCompile = function (sh) { addGrain(sh, GRAIN.rise, m.userData.grainK, 0); };
        m.customProgramCacheKey = function () { return 'padz-grain-coque'; };
        return m;
      }
      var MATS = {
        fente: function () { return new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.3, metalness: 0 }); },
        trou: function () { return new THREE.MeshStandardMaterial({ color: 0x020202, roughness: 0.7, metalness: 0 }); },
        led: function () { return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xd36bff, emissiveIntensity: 1.6, roughness: 0.3 }); },
        ledb: function () { return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x8a5bff, emissiveIntensity: 1.5, roughness: 0.3 }); },
        txt: function () { return new THREE.MeshStandardMaterial({ color: 0x8d8d92, roughness: 0.5, metalness: 0 }); },
        grip: function () {
          // couleur des sommets = caoutchouc (0,21) ou bout lisse (0,69), multipliée par 0,04 : noir profond
          var m = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.04, 0.04, 0.042), vertexColors: true, roughness: 0.62, metalness: 0 });
          if (hexN) { m.normalMap = hexN; m.normalScale = new THREE.Vector2(1, -1); }
          // bout des poignées : lisse (pas d'hexagones), un peu plus brillant
          m.onBeforeCompile = function (sh) {
            sh.fragmentShader = sh.fragmentShader
              .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat padzCap = smoothstep(0.3, 0.55, vColor.r);\nroughnessFactor = mix(roughnessFactor, 0.5, padzCap);')
              .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - padzCap);');
          };
          m.customProgramCacheKey = function () { return 'padz-grip-v16'; };
          return m;
        }
      };
      var byName = {};
      r.traverse(function (o) {
        if (!o.isMesh) return;
        var nm = (o.parent && o.parent.name) || o.name || '';   // le nom est sur le nœud parent
        var base = nm.split('__')[0], kind = nm.indexOf('__') > 0 ? nm.split('__')[1] : null;
        var mat;
        if (base === 'grips4') mat = MATS.grip();
        else if (kind && MATS[kind]) mat = MATS[kind]();
        else if (base.indexOf('led') === 0) mat = MATS.led();
        else if (base.indexOf('txt') === 0) mat = MATS.txt();
        else { mat = white(); mat.userData.paint = true; mat.userData.grainK = grainScale(o); }
        o.material = mat;
        (byName[base] = byName[base] || []).push(o);
      });
      Object.keys(byName).forEach(function (nm) {
        // chaque pièce (avec ses morceaux de matière) dans son propre groupe : on peut l'afficher, la cacher, l'animer
        var list = byName[nm], g = new THREE.Group();
        g.name = nm;
        list[0].parent.add(g);
        list.forEach(function (o) { g.attach(o); o.userData.rest = o.position.clone(); riseMeshes.push(o); });
        byName[nm] = { group: g, meshes: list };
      });
      ['wingK1', 'wingK2', 'k3', 'k4'].forEach(function (nm) {
        var it = byName[nm];
        if (!it) return;
        it.meshes.forEach(function (m) {
          m.userData.part = 'palettes';
          m.userData.inner = nm === 'k3' || nm === 'k4';
          m.userData.ownMaterial = true;
          parts.palettes.push(m);
        });
      });
      if (byName.grips4) byName.grips4.meshes.forEach(function (m) { m.userData.part = 'grips'; m.userData.ownMaterial = true; parts.grips.push(m); });
      // 4 palettes : plaque centrale + K3/K4 ; 2 palettes : une seule plaque lisse au bouton ovale couché
      rise4Only = ['plate', 'oval'].map(function (n) { return byName[n] && byName[n].group; }).filter(Boolean);
      rise2Only = ['plate2', 'oval2'].map(function (n) { return byName[n] && byName[n].group; }).filter(Boolean);
      riseTexts = Object.keys(byName).filter(function (n) { return n.indexOf('txt') === 0; }).map(function (n) { return byName[n].group; });
    }

    // Palettes au dos : posées sur la surface des grips
    model.updateMatrixWorld(true);
    var ray = new THREE.Raycaster();
    var paddleGeo = new THREE.CapsuleGeometry(0.5, 2.3, 6, 18);
    paddleGeo.rotateX(Math.PI / 2);
    paddleGeo.scale(1, 0.26, 1);
    var paddleSpots = cg ? [
      { x: 6.05, z: 2.75, inner: false },
      { x: 4.65, z: 2.2, inner: true }
    ] : scan ? [
      { x: 6.15, z: 2.9, inner: false },
      { x: 4.75, z: 2.3, inner: true }
    ] : [
      { x: 6.75, z: 3.9, inner: false },
      { x: 5.25, z: 3.3, inner: true }
    ];
    var down = new THREE.Vector3(0, -1, 0);
    if (cg) buildRiseModule();
    else [1, -1].forEach(function (side, si) {
      paddleSpots.forEach(function (s) {
        ray.set(new THREE.Vector3(side * s.x, -10, s.z), new THREE.Vector3(0, 1, 0));
        var hit = ray.intersectObject(parts.grips[si], false)[0];
        var y = hit ? hit.point.y : -2.6;
        var n = hit ? hit.face.normal.clone().transformDirection(parts.grips[si].matrixWorld) : down.clone();
        var holder = new THREE.Group();
        holder.position.set(side * s.x, y - 0.02, s.z);
        holder.quaternion.setFromUnitVectors(down, n);
        var p = new THREE.Mesh(paddleGeo, M.paddle.clone());
        p.rotation.y = side * 0.17;
        p.userData.part = 'palettes';
        p.userData.inner = s.inner;
        p.userData.rest = p.position.clone();
        holder.add(p);
        parts.palettes.push(p);
        model.add(holder);
      });
    });

    // Chaque pièce cliquable a sa propre matière (pour s'allumer seule)
    var pickables = [];
    model.traverse(function (o) {
      if (o.isMesh && o.userData.part) {
        if (o.userData.part !== 'palettes' && !o.userData.ownMaterial) o.material = o.material.clone();
        pickables.push(o);
      }
    });

    // Centre de la manette au milieu de l'écran
    var holderAll = new THREE.Group();
    if (scan || cg) model.position.set(0, 0, 0); else model.position.set(0, 0.6, -1.4);
    holderAll.add(model);
    scene.add(holderAll);

    /* ---------- Coloris et nombre de palettes ---------- */
    var current = { color: 'blanc', model: '4' };
    function applyConfig() {
      var c = PALETTES[current.color] || PALETTES.blanc;
      ['shell', 'body', 'plate', 'padSide', 'bump', 'dpad', 'btn', 'ps'].forEach(function (k) {
        M[k].color.set(c[k === 'padSide' ? 'pad' : k]);
      });
      pickables.forEach(function (o) {
        var p = o.userData.part;
        if (cg) return;   // le vrai modèle garde les couleurs de sa texture (module arrière : plus bas)
        o.material.color.set(p === 'grips' ? (scan ? c.shell : c.grip) : p === 'gachettes' ? c.trig : p === 'sticks' ? c.stick : c.paddle);
      });
      paintTouchpad(c);
      if (noirUniform) noirUniform.value = current.color === 'noir' ? 1 : 0;
      renderer.toneMappingExposure = current.color === 'noir' ? 1.45 : 1.0;  // v30 : full noire plus lisible, comme le rendu Blender v5
      if (bodyUniforms) { bodyUniforms.uWhite.value.set(c.shell); bodyUniforms.uBlack.value.set(c.body); }
      parts.palettes.forEach(function (p) { p.parent.visible = !(p.userData.inner && current.model === '2'); });
      rise4Only.forEach(function (g) { g.visible = current.model !== '2'; });
      rise2Only.forEach(function (g) { g.visible = current.model === '2'; });
      riseTexts.forEach(function (g) { if (/K3|K4/.test(g.name)) g.visible = current.model !== '2'; });
      riseMeshes.forEach(function (m) {
        var mm = m.material;
        if (mm.userData && mm.userData.paint) { mm.color.set(current.color === 'noir' ? '#1e1f23' : '#dfdfdc'); mm.roughness = current.color === 'noir' ? GRAIN.roughRise + 0.05 : GRAIN.roughRise; }
        else if (/^txt/.test(m.parent && m.parent.name)) mm.color.set(current.color === 'noir' ? '#5a5b60' : '#8d8d92');
        else if (mm.emissive) { if (mm.userData.isLed === undefined) { mm.userData.isLed = mm.emissive.getHex() !== 0; mm.userData.ledI = mm.emissiveIntensity; } if (mm.userData.isLed) mm.emissiveIntensity = current.color === 'noir' ? 0 : mm.userData.ledI; }  // v30 : LED violettes éteintes sur la full noire (comme la photo et Blender v5)
      });
      canvas.setAttribute('aria-label', 'Manette Padz ' + (current.color === 'noir' ? 'full noir' : 'blanc et noir') + ', ' + current.model + ' palettes, en 3D. Glisse pour la tourner.');
      requestRender();
    }
    function readConfig() {
      var media = tour ? host.closest('[data-color]') : document.getElementById('product-media');
      var m = document.querySelector('input[name="model"]:checked');
      current.color = media ? media.getAttribute('data-color') || 'blanc' : 'blanc';
      current.model = tour ? '4' : (m ? m.value : '4');
    }
    document.addEventListener('padz:config', function (e) {
      if (tour) return;
      if (e.detail) { current.color = e.detail.color; current.model = e.detail.model; }
      applyConfig();
    });

    /* ---------- Rotation à la souris / au doigt ---------- */
    var BASE_PITCH = (scan || cg) ? 1.28 : 1.05;
    var rot = { yaw: tour ? 0 : -0.35, pitch: BASE_PITCH };     // position actuelle (haut de page : de face)
    var goal = { yaw: tour ? 0 : -0.35, pitch: BASE_PITCH };    // position visée
    var vel = 0;                                // élan après un glissé
    var lastTouch = -1e9;                       // dernier geste de l'utilisateur
    var userAt = -1e9;                          // dernier geste de la personne (pas du tour auto)
    var drag = null;
    var PITCH_MIN = 0.15, PITCH_MAX = 2.3;

    canvas.addEventListener('pointerdown', function (e) {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mouse: e.pointerType === 'mouse' };
      vel = 0;
      lastTouch = performance.now();
      userAt = lastTouch;
      host.classList.add('is-touched');
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
      requestRender();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (drag && drag.id === e.pointerId) {
        var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        var w = canvas.clientWidth || 400;
        var k = 5.5 / w;
        goal.yaw += dx * k;
        rot.yaw = goal.yaw;
        if (drag.mouse) { goal.pitch = clamp(goal.pitch + dy * k, PITCH_MIN, PITCH_MAX); rot.pitch = goal.pitch; }
        var now = performance.now();
        vel = dx * k / Math.max(8, now - drag.t) * 16;
        drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
        lastTouch = now;
        requestRender();
      } else if (e.pointerType === 'mouse') {
        var hit = pick(e);
        canvas.style.cursor = hit ? 'pointer' : 'grab';
      }
    });
    function endDrag(e) {
      if (!drag || drag.id !== e.pointerId) return;
      var moved = Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy);
      if (e.type === 'pointerup' && moved < 8) {
        vel = 0;
        var hit = pick(e), rr = host.getBoundingClientRect();
        if (hit) activate(hit.object.userData.part, false, { x: e.clientX - rr.left, y: e.clientY - rr.top });
        else if (info && !info.hidden) { info.hidden = true; clearTimeout(infoTimer); unlight(); requestRender(); }
      }
      drag = null;
      lastTouch = performance.now();
      requestRender();
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    // Clavier : flèches pour tourner
    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', function (e) {
      var step = 0.35;
      if (e.key === 'ArrowLeft') goal.yaw -= step;
      else if (e.key === 'ArrowRight') goal.yaw += step;
      else if (e.key === 'ArrowUp') goal.pitch = clamp(goal.pitch - step, PITCH_MIN, PITCH_MAX);
      else if (e.key === 'ArrowDown') goal.pitch = clamp(goal.pitch + step, PITCH_MIN, PITCH_MAX);
      else return;
      e.preventDefault();
      lastTouch = performance.now();
      userAt = lastTouch;
      requestRender();
    });

    var mouse = new THREE.Vector2();
    function pick(e) {
      var r = canvas.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      var hits = ray.intersectObjects(pickables, false).filter(function (h) { return h.object.parent.visible && (h.object.parent.parent ? h.object.parent.parent.visible !== false : true); });
      return hits[0] || null;
    }

    /* ---------- Animations des pièces ---------- */
    var anims = [];   // { start, dur, fn(t) }
    function animate(dur, fn, delay) {
      anims.push({ start: performance.now() + (delay || 0), dur: dur, fn: fn });
      requestRender();
    }
    var FLUO = new THREE.Color('#FF2E9A'), lit = [];
    function eMats(o) { var r = []; o.traverse(function (m) { if (m.isMesh) (Array.isArray(m.material) ? m.material : [m.material]).forEach(function (mm) { if (mm.emissive && !mm.userData.isLed && r.indexOf(mm) < 0) r.push(mm); }); }); return r; }
    function unlight() {
      var old = lit; lit = [];
      if (!old.length) return;
      animate(350, function (t) { old.forEach(function (mm) { if (lit.indexOf(mm) < 0) { mm.emissive.copy(FLUO).multiplyScalar(0.55 * (1 - t)); mm.emissiveIntensity = 1; if (mm.userData.c0) { mm.color.copy(mm.userData.c0).lerp(FLUO, 0.8 * (1 - t)); if (t >= 1) mm.userData.c0 = null; } } }); });
    }
    function glow(objs, delay) {
      // v32 : la zone touchée s'allume en rose fluo et reste allumée tant que la bulle est ouverte
      unlight();
      var mats = [];
      objs.forEach(function (o) { eMats(o).forEach(function (mm) { if (mats.indexOf(mm) < 0) mats.push(mm); }); });
      lit = mats;
      mats.forEach(function (mm) { if (mm.color && !mm.userData.c0) mm.userData.c0 = mm.color.clone(); });
      animate(300, function (t) { mats.forEach(function (mm) { if (lit.indexOf(mm) >= 0) { mm.emissive.copy(FLUO).multiplyScalar(0.55 * t); mm.emissiveIntensity = 1; if (mm.userData.c0) mm.color.copy(mm.userData.c0).lerp(FLUO, 0.8 * t); } }); }, delay);
    }
    function glowOld(objs, delay) {
      objs.forEach(function (o) {
        o.traverse(function (m) {
          if (!m.isMesh) return;
          animate(1400, function (t) {
            var k = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
            (Array.isArray(m.material) ? m.material : [m.material]).forEach(function (mm) { mm.emissive.copy(SALMON).multiplyScalar(0.85 * Math.max(0, k)); });
          }, delay);
        });
      });
    }
    var trigMode = -1;
    var infoTimer = null;

    function activate(part, fromChip, at) {
      chips.forEach(function (c) { c.classList.toggle('is-on', c.getAttribute('data-part') === part); });
      var txt;
      if (part === 'palettes') {
        var shown = parts.palettes.filter(function (p) { return p.parent.visible; });
        if (fromChip) setGoal(Math.PI - 0.35, 1.25);
        shown.forEach(function (p, i) {
          var delay = (fromChip ? 450 : 0) + i * 160;
          animate(520, function (t) { p.position.y = (p.userData.rest ? p.userData.rest.y : 0) + 0.16 * Math.sin(Math.PI * t); }, delay);
        });
        glow(shown, fromChip ? 450 : 0);
        txt = TEXTS.palettes(cg ? +current.model : shown.length);
      } else if (part === 'gachettes') {
        trigMode = (trigMode + 1) % TRIGGER_MODES.length;
        var mode = TRIGGER_MODES[trigMode];
        if (fromChip) setGoal(Math.PI + 0.55, 0.6);
        var dl = fromChip ? 450 : 0;
        parts.gachettes.forEach(function (p) {
          animate(900, function (t) { p.rotation.x = mode.angle * Math.sin(Math.PI * Math.min(1, t * 1.1)); }, dl);
        });
        glow(parts.gachettes, dl);
        txt = ['Gâchettes : ' + mode.name.toLowerCase(), mode.text + ' Touche encore pour changer de mode.'];
      } else if (part === 'grips') {
        if (fromChip) setGoal(-0.9, 1.7);
        glow(parts.grips, fromChip ? 400 : 0);
        txt = TEXTS.grips();
      } else if (part === 'sticks') {
        parts.sticks.forEach(function (s, i) {
          animate(900, function (t) {
            var a = Math.sin(t * Math.PI * 2) * 0.28 * (1 - t);
            s.rotation.x = a; s.rotation.z = (i ? -1 : 1) * a * 0.6;
          });
        });
        glow(parts.sticks);
        txt = TEXTS.sticks();
      } else if (part === 'face') {
        setGoal(0, BASE_PITCH);
        if (info) info.hidden = true;
        chips.forEach(function (c) { c.classList.remove('is-on'); });
        return;
      }
      if (txt && info) {
        info.querySelector('b').textContent = txt[0];
        info.querySelector('span').textContent = txt[1];
        if (at && !tour) {
          // bulle accrochée à l'endroit touché, sans sortir du cadre
          var hw = host.clientWidth, x = Math.max(16, Math.min(hw - 16, at.x)), half = Math.min(140, hw * 0.4);
          var bx = Math.max(half + 8, Math.min(hw - half - 8, x));
          info.classList.add('is-bubble');
          info.classList.add('is-under'); info.classList.remove('is-below');
          info.style.setProperty('--bx', bx + 'px'); info.style.setProperty('--by', at.y + 'px');
          info.style.setProperty('--tail', 'calc(50% + ' + (x - bx) + 'px)');
          info.hidden = true; void info.offsetWidth;
        } else info.classList.remove('is-bubble');
        info.hidden = false;
        clearTimeout(infoTimer);
        infoTimer = setTimeout(function () { info.hidden = true; unlight(); requestRender(); chips.forEach(function (c) { c.classList.remove('is-on'); }); }, 7000);
      }
      lastTouch = performance.now();
    }
    function setGoal(yaw, pitch) {
      // Prend le chemin le plus court
      var twoPi = Math.PI * 2;
      var diff = ((yaw - rot.yaw) % twoPi + twoPi * 1.5) % twoPi - Math.PI;
      goal.yaw = rot.yaw + diff;
      goal.pitch = pitch;
      vel = 0;
      requestRender();
    }
    chips.forEach(function (c) {
      c.addEventListener('click', function () { activate(c.getAttribute('data-part'), true); });
    });

    /* ---------- Boucle d'affichage (s'arrête quand rien ne bouge) ---------- */
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    var running = false, onScreen = true, lastT = performance.now();

    function visible() {
      return onScreen && !document.hidden && (!view || view.classList.contains('is-active'));
    }
    function idle(now) { return !tour && !reduceMotion && !drag && now - lastTouch > 5000; }

    function frame(now) {
      var dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      if (!drag && Math.abs(vel) > 0.0005) { goal.yaw += vel; rot.yaw = goal.yaw; vel *= 0.92; }
      if (idle(now)) goal.yaw += dt * 0.35;   // tourne doucement tout seul
      var ease = 1 - Math.pow(tour ? 0.25 : 0.0015, dt);   // haut de page : rotation lente (environ 3 s)
      rot.yaw += (goal.yaw - rot.yaw) * ease;
      rot.pitch += (goal.pitch - rot.pitch) * ease;
      holderAll.rotation.set(rot.pitch, rot.yaw, 0, 'YXZ');

      anims = anims.filter(function (a) {
        var t = (now - a.start) / a.dur;
        if (t < 0) return true;
        a.fn(Math.min(1, t));
        return t < 1;
      });

      renderer.render(scene, camera);

      var busy = drag || anims.length || Math.abs(vel) > 0.0005 || idle(now) ||
        Math.abs(goal.yaw - rot.yaw) > 0.0005 || Math.abs(goal.pitch - rot.pitch) > 0.0005;
      if (busy && visible()) requestAnimationFrame(frame);
      else running = false;
    }
    function requestRender() {
      if (running || !visible()) return;
      running = true;
      lastT = performance.now();
      requestAnimationFrame(frame);
    }

    function resize() {
      var w = host.clientWidth, h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // La manette garde la même taille quelle que soit la forme de la zone
      var small = w < 480;
      var fit = tour ? (small ? 19 : 18) : small ? 26 : 23.5;
      // Un peu plus haut pour laisser la place aux boutons et à l'explication en bas
      holderAll.position.y = tour ? 0 : small ? 2.2 : 0.9;
      camera.position.z = (fit / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
      requestRender();
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(host);
    window.addEventListener('resize', resize);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[entries.length - 1].isIntersecting;
        if (onScreen) requestRender();
      }).observe(host);
    }
    document.addEventListener('visibilitychange', requestRender);
    if (view && 'MutationObserver' in window) {
      new MutationObserver(function () { if (visible()) { resize(); requestRender(); } }).observe(view, { attributes: true, attributeFilter: ['class'] });
    }

    // Test et réglages depuis la console : window.padz3d
    if (tour) startTour();

    /* ---------- Haut de page : la manette montre ses pièces, une flèche les pointe ---------- */
    function startTour() {
      var callout = host.querySelector('.hero-callout');
      var label = callout.querySelector('.hc-label');
      var line = callout.querySelector('.hc-line');
      var dot = callout.querySelector('.hc-dot');
      // x, y : où se met l'étiquette dans la zone (0 à 1)
      var STEPS = [
        // On commence de face, puis on tourne lentement vers chaque pièce
        { part: 'face', hold: 4500 },
        { part: 'palettes', title: 'Palettes eXtremeRate', text: '4 boutons au dos, sans lâcher les sticks.', x: 0.02, y: 0.80, hold: 5500 },
        { part: 'gachettes', title: 'Gâchettes clic souris', text: 'Un clic sec, tu tires avant les autres.', x: 0.60, y: 0.06, hold: 5500 },
        { part: 'grips', title: 'Grips antidérapants', text: 'La manette reste en main.', x: 0.03, y: 0.80, hold: 5500 }
      ];
      var step = -1, timer = null, showTimer = null;
      var box = new THREE.Box3(), c = new THREE.Vector3(), gripPts = null;

      function hide() { callout.classList.remove('is-on'); }
      function next() {
        clearTimeout(timer); clearTimeout(showTimer);
        var now = performance.now();
        // Pause si la personne tourne la manette elle-même, ou si on ne la voit pas
        if (now - userAt < 7000 || !visible()) { hide(); timer = setTimeout(next, 1500); return; }
        step = (step + 1) % STEPS.length;
        var s = STEPS[step];
        hide();
        if (s.part === 'gachettes') trigMode = 1;   // le prochain mode sera « clic souris »
        activate(s.part, true);
        if (s.title) showTimer = setTimeout(function () { show(s); }, 3000);
        timer = setTimeout(next, s.hold + 3000);
      }
      function targetOf(s, w, h) {
        // La pièce la plus proche de l'étiquette, vue à l'écran
        holderAll.updateMatrixWorld(true);
        var best = null, bx = s.x * w + 60, by = s.y * h + 20;
        function consider(v) {
          c.copy(v).project(camera);
          var px = (c.x + 1) / 2 * w, py = (1 - c.y) / 2 * h;
          var d = (px - bx) * (px - bx) + (py - by) * (py - by);
          if (!best || d < best.d) best = { x: px, y: py, d: d };
        }
        if (s.part === 'grips') {
          // Les grips sont une seule pièce : on vise le flanc de chaque poignée
          if (!gripPts) {
            gripPts = [];
            var rcg = new THREE.Raycaster();
            [1, -1].forEach(function (side) {
              rcg.set(model.localToWorld(new THREE.Vector3(side * 14, 0.2, 2.4)), model.localToWorld(new THREE.Vector3(0, 0.2, 2.4)).sub(model.localToWorld(new THREE.Vector3(side * 14, 0.2, 2.4))).normalize());
              var hg = rcg.intersectObjects(parts.grips, false)[0];
              if (hg) gripPts.push(model.worldToLocal(hg.point.clone()));
            });
          }
          gripPts.forEach(function (lp) { consider(model.localToWorld(lp.clone())); });
          return best;
        }
        if (s.part === 'gachettes') {
          // On vise le bout de la gâchette (un point de sa surface), pas son centre
          var vtx = new THREE.Vector3();
          parts.gachettes.forEach(function (o) {
            o.traverse(function (m) {
              if (!m.isMesh) return;
              // Les pièces du scan partagent la même liste de points : on lit seulement ceux de la pièce
              var pos = m.geometry.attributes.position, idx = m.geometry.index;
              var n = idx ? idx.count : pos.count, stepV = Math.max(1, Math.floor(n / 400));
              for (var k = 0; k < n; k += stepV) consider(m.localToWorld(vtx.fromBufferAttribute(pos, idx ? idx.getX(k) : k)));
            });
          });
          return best;
        }
        (parts[s.part] || []).forEach(function (o) {
          o.traverse(function (m) {
            if (!m.isMesh || (m.parent && !m.parent.visible)) return;
            box.setFromObject(m).getCenter(c);
            c.project(camera);
            var px = (c.x + 1) / 2 * w, py = (1 - c.y) / 2 * h;
            var d = (px - bx) * (px - bx) + (py - by) * (py - by);
            if (!best || d < best.d) best = { x: px, y: py, d: d };
          });
        });
        return best;
      }
      function show(s) {
        var w = host.clientWidth, h = host.clientHeight;
        if (!w || !h) return;
        label.querySelector('b').textContent = s.title;
        label.querySelector('span').textContent = s.text;
        label.style.left = (s.x * 100) + '%';
        label.style.top = (s.y * 100) + '%';
        label.style.right = 'auto';
        // l'étiquette ne doit pas sortir de la zone
        var lw = label.offsetWidth, lh = label.offsetHeight;
        var lx = Math.min(s.x * w, w - lw - 4), ly = Math.min(s.y * h, h - lh - 4);
        label.style.left = lx + 'px'; label.style.top = ly + 'px';
        var t = targetOf(s, w, h);
        if (!t) return;
        // départ : le bord de l'étiquette le plus proche de la pièce
        var sx = Math.max(lx, Math.min(t.x, lx + lw)), sy = Math.max(ly, Math.min(t.y, ly + lh));
        if (sx > lx && sx < lx + lw && sy > ly && sy < ly + lh) sy = t.y > ly + lh / 2 ? ly + lh : ly;
        var mx = (sx + t.x) / 2, my = (sy + t.y) / 2;
        var dx = t.x - sx, dy = t.y - sy;
        var cx = mx - dy * 0.25, cy = my + dx * 0.25;   // petite courbe
        line.setAttribute('d', 'M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' Q' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + t.x.toFixed(1) + ' ' + t.y.toFixed(1));
        dot.setAttribute('cx', t.x.toFixed(1));
        dot.setAttribute('cy', t.y.toFixed(1));
        callout.classList.add('is-on');
      }
      canvas.addEventListener('pointerdown', hide);
      window.addEventListener('resize', hide);
      document.addEventListener('visibilitychange', function () { if (document.hidden) hide(); });
      timer = setTimeout(next, 900);
    }
    window[tour ? 'padz3dHero' : 'padz3d'] = { activate: activate, setGoal: setGoal, rot: rot, goal: goal, camera: camera, key: key, grain: GRAIN, scene: scene, render: function () { holderAll.rotation.set(rot.pitch, rot.yaw, 0, 'YXZ'); renderer.render(scene, camera); } };

    readConfig();
    applyConfig();
    resize();
    host.classList.add('is-ready');
    // Si la police du logo arrive après, on repeint le pavé
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { paintTouchpad(PALETTES[current.color] || PALETTES.blanc); requestRender(); });
  }
  }
})();
