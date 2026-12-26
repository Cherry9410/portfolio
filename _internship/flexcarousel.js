/* 实习成果页 · 区块4「看看我参与的项目」Flex Carousel（移植自 React Bits / reactbits.dev）
   依赖：ogl（本地 assets/js/ogl.umd.js，全局 window.ogl）。
   还原 WebGL 液体/弯曲玻璃轮播：卡片先渲染到离屏 RenderTarget，再用 lens shader 弯曲合成。
   图片沿用原提示词 DEFAULT_ITEMS（Unsplash 示例图，暂不替换）。 */
(function () {
  "use strict";

  var mount = document.querySelector("[data-internship-carousel]");
  if (!mount || !window.ogl) return;

  var Renderer = window.ogl.Renderer;
  var Program = window.ogl.Program;
  var Mesh = window.ogl.Mesh;
  var Triangle = window.ogl.Triangle;
  var Plane = window.ogl.Plane;
  var Texture = window.ogl.Texture;
  var RenderTarget = window.ogl.RenderTarget;

  // ogl（jsdelivr latest）的 RenderTarget 缺少 setSize 方法，reactbits 原版依赖它来调整离屏尺寸，这里补上。
  if (!RenderTarget.prototype.setSize) {
    RenderTarget.prototype.setSize = function (width, height) {
      this.width = width;
      this.height = height;
      if (this.textures) {
        this.textures.forEach(function (texture) {
          texture.width = width;
          texture.height = height;
          texture.needsUpdate = true;
        });
      }
      if (this.depthBuffer) {
        this.gl.bindRenderbuffer(this.gl.RENDERBUFFER, this.depthBuffer);
        this.gl.renderbufferStorage(this.gl.RENDERBUFFER, this.gl.DEPTH_COMPONENT16, width, height);
        this.gl.bindRenderbuffer(this.gl.RENDERBUFFER, null);
      }
    };
  }

  var PROJECT_BASE = "../portfolio-materials/二次元——H5页面+原型图/";

  var list = [
    { src: PROJECT_BASE + "初音未来投稿页-展示-lossless.webp", alt: "初音未来投稿页", title: "初音未来投稿页" },
    { src: PROJECT_BASE + "小马宝莉新春入驻-展示-lossless.webp", alt: "小马宝莉新春入驻", title: "小马宝莉新春入驻" },
    { src: PROJECT_BASE + "数码宝贝入驻-展示-lossless.webp", alt: "数码宝贝入驻", title: "数码宝贝入驻" },
    { src: PROJECT_BASE + "柯南30周年-展示-lossless.webp", alt: "柯南30周年", title: "柯南30周年" },
    { src: PROJECT_BASE + "次元IP盛典-展示-lossless.webp", alt: "次元IP盛典", title: "次元IP盛典" },
    { src: PROJECT_BASE + "熊出没新春盛典-展示-lossless.webp", alt: "熊出没新春盛典", title: "熊出没新春盛典" },
    { src: PROJECT_BASE + "赞萌露比入驻-展示-lossless.webp", alt: "赞萌露比入驻", title: "赞萌露比入驻" }
  ];

  var BEND_PRESETS = {
    liquid: { lensWidth: 0.74, lensHeight: 1.18, tilt: 62, roundness: 1, bend: 0.34, reach: 0.38, curl: "twist", dispersion: 0.45, liquid: 0, followCursor: false },
    ribbon: { lensWidth: 0.8, lensHeight: 0.8, tilt: 0, roundness: 1, bend: 0.34, reach: 0.34, curl: "twist", dispersion: 0.4, liquid: 0, followCursor: false },
    vortex: { lensWidth: 0.7, lensHeight: 0.95, tilt: 30, roundness: 1, bend: 0.46, reach: 0.3, curl: "twist", dispersion: 0.5, liquid: 0, followCursor: false },
    arch: { lensWidth: 0.8, lensHeight: 0.8, tilt: 0, roundness: 1, bend: 0.3, reach: 0.36, curl: "rise", dispersion: 0.4, liquid: 0, followCursor: false }
  };

  var FIT_ASPECT = { portrait: 0.75, square: 1, landscape: 4 / 3 };
  var TAPS = 12;
  var PIXEL_BUDGET = 4.5e6;
  var INTRO_DURATION = { rise: 2.1, bloom: 1.6, spin: 2.2, deal: 1.5, fade: 0.35 };

  var wrap = function (value, size) { return ((((value + size / 2) % size) + size) % size) - size / 2; };
  var clamp01 = function (value) { return Math.min(Math.max(value, 0), 1); };
  var easeOut = function (value) { return 1 - Math.pow(1 - clamp01(value), 3); };
  var easeOutQuint = function (value) { return 1 - Math.pow(1 - clamp01(value), 5); };
  var easeInOut = function (value) {
    var t = clamp01(value);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  var cardVertex = "#version 300 es\n" +
    "in vec3 position;\n" +
    "in vec2 uv;\n" +
    "uniform vec4 uRect;\n" +
    "uniform vec2 uResolution;\n" +
    "out vec2 vUv;\n" +
    "out vec2 vLocal;\n" +
    "void main() {\n" +
    "  vUv = uv;\n" +
    "  vLocal = vec2(position.x, -position.y) * uRect.zw;\n" +
    "  vec2 px = uRect.xy + vLocal;\n" +
    "  gl_Position = vec4(px.x / uResolution.x * 2.0 - 1.0, 1.0 - px.y / uResolution.y * 2.0, 0.0, 1.0);\n" +
    "}\n";

  var cardFragment = "#version 300 es\n" +
    "precision highp float;\n" +
    "uniform sampler2D tMap;\n" +
    "uniform vec2 uSize;\n" +
    "uniform vec2 uImage;\n" +
    "uniform float uRadius;\n" +
    "uniform float uAlpha;\n" +
    "uniform float uReady;\n" +
    "uniform float uShift;\n" +
    "uniform float uDpr;\n" +
    "uniform vec3 uPlaceholder;\n" +
    "in vec2 vUv;\n" +
    "in vec2 vLocal;\n" +
    "out vec4 fragColor;\n" +
    "float roundedBox(vec2 p, vec2 b, float r) {\n" +
    "  vec2 q = abs(p) - b + r;\n" +
    "  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;\n" +
    "}\n" +
    "void main() {\n" +
    "  float sd = roundedBox(vLocal, uSize * 0.5, min(uRadius, min(uSize.x, uSize.y) * 0.5));\n" +
    "  float mask = clamp(0.5 - sd * uDpr, 0.0, 1.0);\n" +
    "  vec2 local = vLocal / uSize + 0.5;\n" +
    "  float cardAspect = uSize.x / uSize.y;\n" +
    "  float imageAspect = uImage.x / max(uImage.y, 1.0);\n" +
    "  vec2 scale = imageAspect > cardAspect ? vec2(cardAspect / imageAspect, 1.0) : vec2(1.0, imageAspect / cardAspect);\n" +
    "  scale /= 1.08;\n" +
    "  vec2 uv = vec2(local.x, 1.0 - local.y);\n" +
    "  uv = (uv - 0.5) * scale + 0.5;\n" +
    "  uv.x += uShift * (1.0 - scale.x) * 0.5;\n" +
    "  vec3 image = texture(tMap, uv).rgb;\n" +
    "  vec3 color = mix(uPlaceholder, image, uReady);\n" +
    "  float alpha = mask * uAlpha;\n" +
    "  fragColor = vec4(color * alpha, alpha);\n" +
    "}\n";

  var lensVertex = "#version 300 es\n" +
    "in vec2 position;\n" +
    "void main() {\n" +
    "  gl_Position = vec4(position, 0.0, 1.0);\n" +
    "}\n";

  var lensFragment = "#version 300 es\n" +
    "precision highp float;\n" +
    "uniform sampler2D tScene;\n" +
    "uniform vec2 uResolution;\n" +
    "uniform float uDpr;\n" +
    "uniform vec2 uCenter;\n" +
    "uniform vec2 uHalf;\n" +
    "uniform float uAngle;\n" +
    "uniform float uExponent;\n" +
    "uniform float uInner;\n" +
    "uniform float uOuter;\n" +
    "uniform float uFlow;\n" +
    "uniform float uCurl;\n" +
    "uniform float uDispersion;\n" +
    "uniform float uStrength;\n" +
    "uniform float uSceneAlpha;\n" +
    "out vec4 fragColor;\n" +
    "void main() {\n" +
    "  vec2 frag = gl_FragCoord.xy / uDpr;\n" +
    "  vec2 uv = frag / uResolution;\n" +
    "  vec2 rel = frag - vec2(uCenter.x, uResolution.y - uCenter.y);\n" +
    "  float ca = cos(uAngle);\n" +
    "  float sa = sin(uAngle);\n" +
    "  vec2 local = vec2(ca * rel.x + sa * rel.y, -sa * rel.x + ca * rel.y);\n" +
    "  vec2 k = max(abs(local) / uHalf, vec2(1e-5));\n" +
    "  float nd = pow(pow(k.x, uExponent) + pow(k.y, uExponent), 1.0 / uExponent);\n" +
    "  vec2 grad = pow(k, vec2(uExponent - 1.0)) * sign(local) / uHalf * pow(nd, 1.0 - uExponent);\n" +
    "  float glen = max(length(grad), 1e-6);\n" +
    "  float edge = (nd - 1.0) / glen;\n" +
    "  vec2 outward = grad / glen;\n" +
    "  vec2 normal = vec2(ca * outward.x - sa * outward.y, sa * outward.x + ca * outward.y);\n" +
    "  vec2 along = vec2(-normal.y, normal.x);\n" +
    "  float t = clamp((edge + uInner) / (uInner + uOuter), 0.0, 1.0);\n" +
    "  float ramp = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);\n" +
    "  float slope = 16.0 * t * t * (1.0 - t) * (1.0 - t);\n" +
    "  float reachX = rel.x / (uResolution.x * 0.5);\n" +
    "  float side = smoothstep(0.02, 0.3, abs(reachX)) * (uCurl == 0.0 ? sign(reachX) : uCurl);\n" +
    "  float lift = ramp * side * uFlow * uStrength;\n" +
    "  vec2 swirl = along * along.y * side * slope * uFlow * uStrength * 0.35;\n" +
    "  vec2 drift = vec2(0.0, -lift) - swirl;\n" +
    "  vec2 shifted = uv + drift / uResolution;\n" +
    "  vec2 texels = uResolution * uDpr;\n" +
    "  vec2 gx = dFdx(shifted);\n" +
    "  vec2 gy = dFdy(shifted);\n" +
    "  gx *= min(1.0, 3.0 / max(length(gx * texels), 1e-4));\n" +
    "  gy *= min(1.0, 3.0 / max(length(gy * texels), 1e-4));\n" +
    "  vec4 color = textureGrad(tScene, shifted, gx, gy);\n" +
    "  vec2 spread = vec2(0.0, side * slope * uFlow * uStrength) / uResolution * uDispersion;\n" +
    "  float spreadPx = length(spread * texels);\n" +
    "  if (color.a > 0.002 && spreadPx > 0.25) {\n" +
    "    vec3 base = color.rgb / color.a;\n" +
    "    vec3 sumColor = vec3(0.0);\n" +
    "    vec3 sumWeight = vec3(0.0);\n" +
    "    for (int i = 0; i < " + TAPS + "; i++) {\n" +
    "      float s = (float(i) + 0.5) / float(" + TAPS + ");\n" +
    "      vec4 c = textureGrad(tScene, shifted + spread * (s - 0.5), gx, gy);\n" +
    "      vec3 w = max(1.0 - abs(vec3(s) - vec3(0.15, 0.5, 0.85)) * 2.6, 0.0) * c.a;\n" +
    "      sumColor += c.rgb * (w / max(c.a, 0.002));\n" +
    "      sumWeight += w;\n" +
    "    }\n" +
    "    vec3 split = mix(base, sumColor / max(sumWeight, vec3(1e-4)), clamp(sumWeight * 2.0, 0.0, 1.0));\n" +
    "    color.rgb = mix(color.rgb, clamp(split, 0.0, 1.0) * color.a, smoothstep(0.25, 1.5, spreadPx));\n" +
    "  }\n" +
    "  fragColor = color * uSceneAlpha;\n" +
    "}\n";

  // 区块配置（与需求文档 usage example 一致：preset liquid / intro rise）
  var settings = {
    intro: "rise",
    cardHeight: 0.5,
    gap: 12,
    radius: 0,
    fit: "natural",
    lensWidth: BEND_PRESETS.liquid.lensWidth,
    lensHeight: BEND_PRESETS.liquid.lensHeight,
    tilt: BEND_PRESETS.liquid.tilt,
    roundness: BEND_PRESETS.liquid.roundness,
    bend: BEND_PRESETS.liquid.bend,
    reach: BEND_PRESETS.liquid.reach,
    curl: BEND_PRESETS.liquid.curl,
    dispersion: BEND_PRESETS.liquid.dispersion,
    liquid: BEND_PRESETS.liquid.liquid,
    followCursor: BEND_PRESETS.liquid.followCursor,
    squeeze: 0.2,
    focusOnClick: true,
    autoplay: false,
    interval: 4,
    captureWheel: true
  };

  // ---------- 容器与 caption DOM ----------
  var container = document.createElement("div");
  container.className = "flex-carousel";
  container.setAttribute("role", "region");
  container.setAttribute("aria-roledescription", "carousel");
  container.setAttribute("aria-label", "Image carousel");
  container.setAttribute("tabindex", "0");
  mount.appendChild(container);

  var captionEl = document.createElement("div");
  captionEl.className = "flex-carousel__caption";
  captionEl.setAttribute("aria-hidden", "true");
  captionEl.style.display = "none";
  var titleEl = document.createElement("span");
  titleEl.className = "flex-carousel__title";
  var countEl = document.createElement("span");
  countEl.className = "flex-carousel__count";
  var digitsEl = document.createElement("span");
  digitsEl.className = "flex-carousel__digits";
  var slashEl = document.createElement("span");
  slashEl.className = "flex-carousel__slash";
  slashEl.textContent = "/";
  var totalEl = document.createElement("span");
  totalEl.textContent = String(list.length).padStart(2, "0");
  countEl.appendChild(digitsEl);
  countEl.appendChild(slashEl);
  countEl.appendChild(totalEl);
  captionEl.appendChild(titleEl);
  captionEl.appendChild(countEl);
  container.appendChild(captionEl);

  var liveEl = document.createElement("div");
  liveEl.className = "flex-carousel__live";
  liveEl.setAttribute("aria-live", "polite");
  liveEl.setAttribute("aria-atomic", "true");
  container.appendChild(liveEl);

  var activeIndex = 0;
  var focusOpen = false;

  function updateDigits(value) {
    var str = String(value).padStart(2, "0");
    var existing = digitsEl.querySelectorAll(".flex-carousel__digit");
    if (existing.length !== str.length) {
      digitsEl.innerHTML = "";
      for (var i = 0; i < str.length; i++) {
        var digitSpan = document.createElement("span");
        digitSpan.className = "flex-carousel__digit";
        var reel = document.createElement("span");
        reel.className = "flex-carousel__reel";
        for (var n = 0; n <= 9; n++) {
          var s = document.createElement("span");
          s.textContent = String(n);
          reel.appendChild(s);
        }
        digitSpan.appendChild(reel);
        digitsEl.appendChild(digitSpan);
      }
    }
    var reels = digitsEl.querySelectorAll(".flex-carousel__digit .flex-carousel__reel");
    for (var j = 0; j < str.length; j++) {
      var d = Number(str[j]);
      if (reels[j]) reels[j].style.transform = "translateY(" + (-d * 10) + "%)";
    }
  }

  function setActive(index) {
    activeIndex = index;
    var current = list[index] || list[0];
    var label = current ? (current.title || current.alt || "Image " + (index + 1)) : "";
    var span = document.createElement("span");
    span.className = "flex-carousel__title";
    span.textContent = current ? (current.title || current.alt) : "";
    if (current && current.subtitle) {
      var sub = document.createElement("span");
      sub.className = "flex-carousel__subtitle";
      sub.textContent = current.subtitle;
      span.appendChild(sub);
    }
    titleEl.parentNode.replaceChild(span, titleEl);
    titleEl = span;
    updateDigits(index + 1);
    liveEl.textContent = label + ", " + (index + 1) + " of " + list.length;
  }

  function setRevealed(on) {
    captionEl.style.display = on ? "" : "none";
  }

  function setFocusOpen(on) {
    focusOpen = on;
    if (on) countEl.setAttribute("data-hidden", "");
    else countEl.removeAttribute("data-hidden");
  }

  // ---------- 引擎 ----------
  var renderer = new Renderer({
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false
  });
  var gl = renderer.gl;
  if (!renderer.isWebgl2) {
    if (gl.getExtension("WEBGL_lose_context")) gl.getExtension("WEBGL_lose_context").loseContext();
    container.textContent = "当前环境不支持 WebGL2，无法渲染轮播。";
    return;
  }
  gl.clearColor(0, 0, 0, 0);
  var canvas = gl.canvas;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.setAttribute("aria-hidden", "true");
  container.prepend(canvas);

  var cardProgram = new Program(gl, {
    vertex: cardVertex,
    fragment: cardFragment,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tMap: { value: new Texture(gl) },
      uRect: { value: [0, 0, 1, 1] },
      uResolution: { value: [1, 1] },
      uSize: { value: [1, 1] },
      uImage: { value: [1, 1] },
      uRadius: { value: 16 },
      uAlpha: { value: 1 },
      uReady: { value: 0 },
      uShift: { value: 0 },
      uDpr: { value: 1 },
      uPlaceholder: { value: [0.5, 0.5, 0.5] }
    }
  });
  cardProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  var cardMesh = new Mesh(gl, { geometry: new Plane(gl), program: cardProgram });

  var target = new RenderTarget(gl, {
    width: 2,
    height: 2,
    depth: false,
    minFilter: gl.LINEAR_MIPMAP_LINEAR,
    magFilter: gl.LINEAR
  });

  var lensUniforms = {
    tScene: { value: target.texture },
    uResolution: { value: [1, 1] },
    uDpr: { value: 1 },
    uCenter: { value: [0, 0] },
    uHalf: { value: [1, 1] },
    uAngle: { value: 0 },
    uExponent: { value: 2 },
    uInner: { value: 60 },
    uOuter: { value: 80 },
    uFlow: { value: 0 },
    uCurl: { value: 0 },
    uDispersion: { value: 0 },
    uStrength: { value: 0 },
    uSceneAlpha: { value: 0 }
  };
  var lensMesh = new Mesh(gl, {
    geometry: new Triangle(gl),
    program: new Program(gl, {
      vertex: lensVertex,
      fragment: lensFragment,
      uniforms: lensUniforms,
      depthTest: false,
      depthWrite: false
    })
  });

  var reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var anisotropy = renderer.getExtension("EXT_texture_filter_anisotropic") ? 8 : 0;

  var slots = [];
  var width = 1;
  var height = 1;
  var pos = 0;
  var vel = 0;
  var goal = 0;
  var mode = "spring";
  var wheelAt = 0;
  var raf = 0;
  var last = performance.now();
  var visible = true;
  var alive = true;
  var dirty = true;
  var interactedAt = -Infinity;
  var autoplayAt = performance.now();
  var hasFocus = false;
  var deform = 0;
  var deformVel = 0;
  var layout = null;
  var resnap = false;
  var hover = "";
  var lift = 1;
  var energy = 0;
  var lastPos = 0;
  var lens = { x: 0, y: 0, vx: 0, vy: 0, ready: false };
  var pointer = {
    x: 0, y: 0, over: false, down: false, id: -1,
    startX: 0, startY: 0, startPos: 0, dragging: false, touch: false, samples: []
  };
  var introState = { kind: "none", t: 0, running: false, done: false, readyAt: 0 };
  var focus = { index: -1, pending: -1, t: 0, v: 0, target: 0 };
  var instances = [];

  function loadSlot(item, index) {
    var texture = new Texture(gl, {
      generateMipmaps: true,
      minFilter: gl.LINEAR_MIPMAP_LINEAR,
      magFilter: gl.LINEAR,
      anisotropy: anisotropy
    });
    var slot = {
      item: item, index: index, texture: texture, aspect: 0.8,
      loaded: false, failed: false, ready: 0, color: [0.5, 0.5, 0.5], image: [1, 1], dispose: function () {}
    };
    var image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = function () {
      if (!alive || slots.indexOf(slot) === -1) return;
      texture.image = image;
      texture.update();
      slot.image = [image.naturalWidth || 1, image.naturalHeight || 1];
      slot.aspect = slot.image[0] / slot.image[1];
      try {
        var probe = document.createElement("canvas");
        probe.width = 8;
        probe.height = 8;
        var ctx = probe.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(image, 0, 0, 8, 8);
          var data = ctx.getImageData(0, 0, 8, 8).data;
          var avg = [0, 0, 0];
          for (var i = 0; i < data.length; i += 4) {
            avg[0] += data[i];
            avg[1] += data[i + 1];
            avg[2] += data[i + 2];
          }
          slot.color = avg.map(function (v) { return v / 64 / 255; });
        }
      } catch (e) {
        slot.color = [0.5, 0.5, 0.5];
      }
      slot.loaded = true;
      dirty = true;
      start();
    };
    image.onerror = function () {
      if (!alive) return;
      slot.failed = true;
      dirty = true;
      start();
    };
    image.src = item.src;
    slot.dispose = function () {
      image.onload = null;
      image.onerror = null;
      gl.deleteTexture(texture.texture);
    };
    return slot;
  }

  function metrics(s) {
    var cardH = Math.max(24, s.cardHeight * height);
    var fixed = FIT_ASPECT[s.fit];
    var widths = slots.map(function (slot) { return (fixed || slot.aspect) * cardH; });
    var centers = [];
    var cursor = 0;
    for (var i = 0; i < widths.length; i++) {
      centers.push(cursor + widths[i] / 2);
      cursor += widths[i] + s.gap;
    }
    return { cardH: cardH, widths: widths, centers: centers, gap: s.gap, loop: Math.max(cursor, 1) };
  }

  function nearest(m, at) {
    var best = 0;
    var bestDist = Infinity;
    for (var i = 0; i < m.centers.length; i++) {
      var dist = Math.abs(wrap(m.centers[i] - at, m.loop));
      if (dist < bestDist) { bestDist = dist; best = i; }
    }
    return best;
  }

  function snapPoint(m, at) {
    var i = nearest(m, at);
    return at + wrap(m.centers[i] - at, m.loop);
  }

  function remap(from, to, at) {
    var i = nearest(from, at);
    var offset = wrap(at - from.centers[i], from.loop);
    var cycles = Math.round((at - offset - from.centers[i]) / from.loop);
    return cycles * to.loop + to.centers[i] + offset * (to.widths[i] / from.widths[i]);
  }

  function step(m, delta) {
    var at = snapPoint(m, goal);
    var index = nearest(m, at);
    var n = m.centers.length;
    for (var k = 0; k < Math.abs(delta); k++) {
      var next = (index + (delta > 0 ? 1 : n - 1)) % n;
      var distance = delta > 0
        ? m.widths[index] / 2 + m.gap + m.widths[next] / 2
        : -(m.widths[next] / 2 + m.gap + m.widths[index] / 2);
      at += distance;
      index = next;
    }
    goal = at;
    mode = "spring";
    dirty = true;
    start();
  }

  function goTo(m, index) {
    var i = ((index % m.centers.length) + m.centers.length) % m.centers.length;
    goal = goal + wrap(m.centers[i] - goal, m.loop);
    mode = "spring";
    dirty = true;
    start();
  }

  function openFocus(index) {
    focus.index = index;
    focus.pending = -1;
    focus.target = 1;
    setFocusOpen(true);
    dirty = true;
    start();
  }

  function closeFocus() {
    focus.pending = -1;
    if (focus.target === 0) return false;
    focus.target = 0;
    setFocusOpen(false);
    dirty = true;
    start();
    return true;
  }

  function skipIntro() {
    if (introState.running) introState.t = 1;
  }

  function introEffects() {
    var t = introState.running ? introState.t : introState.done ? 1 : 0;
    var e = { sceneAlpha: 1, strength: 1, card: null };
    if (!introState.done && !introState.running) {
      e.sceneAlpha = 0;
      e.strength = 0;
      return e;
    }
    if (t >= 1) return e;
    var kind = introState.kind;
    if (kind === "rise") {
      e.strength = easeInOut((t - 0.3) / 0.65);
      e.card = function (rel) {
        var delay = Math.min(Math.abs(rel) / (width * 0.6), 1) * 0.34;
        var local = clamp01((t - delay) / 0.6);
        return {
          alpha: clamp01(local * 4),
          x: 0,
          y: (1 - easeOutQuint(local)) * height * 0.62,
          scale: 0.5 + 0.5 * easeInOut((local - 0.18) / 0.82)
        };
      };
    } else if (kind === "bloom") {
      e.strength = easeInOut((t - 0.2) / 0.8);
      e.card = function (rel) {
        var delay = Math.min(Math.abs(rel) / (width * 0.6), 1) * 0.25;
        var local = easeOut((t - delay) / 0.55);
        return { alpha: local, x: 0, y: 0, scale: 0.92 + 0.08 * local };
      };
    } else if (kind === "spin") {
      e.sceneAlpha = easeOut(t / 0.25);
      e.strength = easeOut((t - 0.55) / 0.45);
    } else if (kind === "deal") {
      e.strength = easeOut((t - 0.45) / 0.5);
      e.card = function (rel) {
        var spread = Math.min(Math.abs(rel) / (width * 0.6), 1) * 0.3;
        var local = easeOut((t - 0.12 - spread) / 0.5);
        return { alpha: easeOut((t - spread) / 0.12), x: -rel * (1 - local), y: 0, scale: 1 };
      };
    } else {
      e.sceneAlpha = easeOut(t);
      e.strength = easeOut(t);
    }
    return e;
  }

  function beginIntro(s, m) {
    var kind = reducedMotion && s.intro !== "none" ? "fade" : s.intro;
    introState.kind = INTRO_DURATION[kind] ? kind : "none";
    introState.running = introState.kind !== "none";
    introState.done = !introState.running;
    introState.t = 0;
    if (introState.done) setRevealed(true);
    if (introState.kind === "spin") {
      var distance = m.loop * 1.6 + width;
      pos = goal + distance;
      vel = -distance * 3;
      mode = "spring";
    }
  }

  var resizePending = false;
  function applyResize() {
    width = Math.max(1, container.clientWidth);
    height = Math.max(1, container.clientHeight);
    renderer.dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(PIXEL_BUDGET / (width * height)));
    renderer.setSize(width, height);
    target.setSize(Math.max(2, Math.round(width * renderer.dpr)), Math.max(2, Math.round(height * renderer.dpr)));
    lensUniforms.tScene.value = target.texture;
    dirty = true;
  }

  function resize() {
    resizePending = true;
    start();
  }

  function frame(now) {
    raf = 0;
    if (resizePending) { resizePending = false; applyResize(); }
    if (!alive) return;
    var s = settings;
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (!s || !slots.length) {
      if (visible) raf = requestAnimationFrame(frame);
      return;
    }

    var m = metrics(s);
    var n = slots.length;
    var animating = false;

    if (resnap) {
      goal = snapPoint(m, goal);
      pos = goal;
      vel = 0;
      resnap = false;
    } else if (layout && layout.loop !== m.loop) {
      pos = remap(layout, m, pos);
      goal = remap(layout, m, goal);
      pointer.startPos = pos + (pointer.x - pointer.startX);
      animating = true;
    }
    layout = m;

    if (!introState.running && !introState.done) {
      var allSettled = slots.every(function (slot) { return slot.loaded || slot.failed; });
      if (allSettled || now - introState.readyAt > 3500) {
        goal = snapPoint(m, goal);
        pos = goal;
        beginIntro(s, m);
      }
    }
    if (introState.running) {
      introState.t = Math.min(1, introState.t + dt / (INTRO_DURATION[introState.kind] || 1));
      if (introState.t >= 1) {
        introState.running = false;
        introState.done = true;
        setRevealed(true);
      }
      animating = true;
    }

    if (mode === "wheel" && now - wheelAt > 150) {
      goal = snapPoint(m, goal);
      mode = "spring";
    }
    if (!pointer.dragging) {
      var spinning = introState.running && introState.kind === "spin";
      var stiffness = spinning ? 9 : mode === "wheel" ? 80 : 55;
      var damping = 2 * Math.sqrt(stiffness);
      var steps = Math.ceil(dt / (1 / 240));
      var h = dt / steps;
      for (var i = 0; i < steps; i++) {
        var acc = stiffness * (goal - pos) - damping * vel;
        vel += acc * h;
        pos += vel * h;
      }
      if (Math.abs(goal - pos) < 0.05 && Math.abs(vel) < 0.5) {
        pos = goal;
        vel = 0;
      } else {
        animating = true;
      }
    } else {
      animating = true;
    }

    if (Math.abs(pos) > m.loop * 8) {
      var shift = Math.round(pos / m.loop) * m.loop;
      pos -= shift;
      goal -= shift;
      pointer.startPos -= shift;
    }

    var current = nearest(m, pos);
    if (current !== activeIndex) {
      activeIndex = current;
      setActive(current);
    }

    if (focus.pending >= 0 && mode === "spring" && Math.abs(goal - pos) < 1.5 && Math.abs(vel) < 30) {
      if (current === focus.pending) openFocus(current);
      else focus.pending = -1;
    }

    if (
      s.autoplay && !reducedMotion && introState.done && focus.target === 0 && focus.t < 0.01 &&
      !pointer.over && !pointer.down && !hasFocus && mode === "spring" &&
      Math.abs(goal - pos) < 1 && now - interactedAt > 3000 && now - autoplayAt > s.interval * 1000
    ) {
      autoplayAt = now;
      step(m, 1);
    }
    if (s.autoplay && !reducedMotion) animating = true;

    var travel = Math.abs(pos - lastPos) / dt;
    lastPos = pos;
    var energyTarget = reducedMotion ? 0 : Math.min(travel / 2600, 1);
    energy += (energyTarget - energy) * (1 - Math.exp(-dt / (energyTarget > energy ? 0.07 : 0.35)));
    if (energy > 0.001) animating = true;
    var liquidAmount = reducedMotion ? 0 : s.liquid;
    var push = Math.max(-1, Math.min(1, vel / 2200));
    var deformStiffness = 120;
    var deformDamping = 2 * Math.sqrt(deformStiffness) * 0.32;
    deformVel += (deformStiffness * (push - deform) - deformDamping * deformVel) * dt;
    deform += deformVel * dt;
    if (Math.abs(deform) > 0.0005 || Math.abs(deformVel) > 0.005) animating = true;

    var focusStiffness = 64;
    focus.v += (focusStiffness * (focus.target - focus.t) - 2 * Math.sqrt(focusStiffness) * focus.v) * dt;
    focus.t += focus.v * dt;
    if (Math.abs(focus.target - focus.t) < 0.0005 && Math.abs(focus.v) < 0.001) {
      focus.t = focus.target;
      focus.v = 0;
    } else {
      animating = true;
    }
    var focusAmount = clamp01(focus.t);
    var focusEase = easeInOut(focusAmount);
    var focusW = focus.index >= 0 && focus.index < n ? m.widths[focus.index] : m.cardH;
    var focusScale = Math.max(1, Math.min(1.3, (height * 0.84) / m.cardH, (width * 0.92) / focusW));
    var nextLift = 1 + (focusScale - 1) * focusEase;
    if (Math.abs(nextLift - lift) > 0.0005) {
      lift = nextLift;
      container.style.setProperty("--flex-carousel-lift", lift.toFixed(4));
    }

    var effects = introEffects();

    var homeX = width / 2;
    var homeY = height / 2;
    var follow = s.followCursor && pointer.over && !pointer.dragging && !pointer.touch && focus.target === 0;
    var aimX = follow ? pointer.x : homeX;
    var aimY = follow ? pointer.y : homeY;
    if (!lens.ready) {
      lens.x = homeX;
      lens.y = homeY;
      lens.ready = true;
    }
    var lensK = 110;
    var lensC = 2 * Math.sqrt(lensK) * 0.8;
    lens.vx += (lensK * (aimX - lens.x) - lensC * lens.vx) * dt;
    lens.vy += (lensK * (aimY - lens.y) - lensC * lens.vy) * dt;
    lens.x += lens.vx * dt;
    lens.y += lens.vy * dt;
    if (Math.abs(aimX - lens.x) + Math.abs(aimY - lens.y) > 0.2 || Math.abs(lens.vx) + Math.abs(lens.vy) > 0.5) animating = true;

    var cardH = m.cardH;
    var halfW = (s.lensWidth * width) / 2;
    var halfH = (s.lensHeight * width) / 2;
    var squash = Math.abs(deform) * liquidAmount;
    halfW *= 1 + squash * 0.16;
    halfH *= 1 - squash * 0.08;
    var lensX = lens.x - deform * 14 * liquidAmount;

    for (var r = 0; r < n; r++) {
      var rslot = slots[r];
      if (rslot.loaded && rslot.ready < 1) {
        rslot.ready = Math.min(1, rslot.ready + dt / 0.45);
        animating = true;
      }
    }

    var waiting = !introState.done;
    if (dirty || animating || pointer.dragging) {
      dirty = false;
      instances = [];
      var dpr = renderer.dpr;
      cardProgram.uniforms.uResolution.value = [width, height];
      cardProgram.uniforms.uDpr.value = dpr;
      cardProgram.uniforms.uRadius.value = s.radius;
      var shrink = 1 - clamp01(s.squeeze) * energy;
      var draws = [];
      for (var d1 = 0; d1 < n; d1++) {
        var w = m.widths[d1];
        var baseRel = wrap(m.centers[d1] - pos, m.loop);
        for (var k = -3; k <= 3; k++) {
          var rel = baseRel + k * m.loop;
          if (Math.abs(rel) - w / 2 > width + 40) continue;
          var fx = effects.card ? effects.card(rel) : null;
          var x = homeX + rel + (fx ? fx.x : 0);
          var scale = shrink * (fx ? fx.scale : 1);
          var alpha = fx ? fx.alpha : 1;
          if (focusAmount > 0) {
            if (d1 === focus.index && Math.abs(rel) < w) {
              scale *= 1 + (focusScale - 1) * focusEase;
            } else {
              var order = Math.min(Math.abs(rel) / width, 1) * 0.25;
              var part = easeInOut(focusAmount * 1.25 - order);
              x += Math.sign(rel) * part * width * 0.7;
              alpha *= 1 - part;
            }
          }
          var cw = w * scale;
          if (alpha <= 0.001 || x + cw / 2 < -40 || x - cw / 2 > width + 40) continue;
          draws.push({ i: d1, rel: rel, x: x, y: homeY + (fx ? fx.y : 0), cw: cw, ch: cardH * scale, alpha: alpha });
        }
      }
      draws.sort(function (a, b) { return Math.abs(b.rel) - Math.abs(a.rel); });
      var first = true;
      for (var d2 = 0; d2 < draws.length; d2++) {
        var draw = draws[d2];
        var slot = slots[draw.i];
        cardProgram.uniforms.tMap.value = slot.texture;
        cardProgram.uniforms.uRect.value = [draw.x, draw.y, draw.cw + 2, draw.ch + 2];
        cardProgram.uniforms.uSize.value = [draw.cw, draw.ch];
        cardProgram.uniforms.uImage.value = slot.image;
        cardProgram.uniforms.uAlpha.value = draw.alpha;
        cardProgram.uniforms.uReady.value = slot.ready;
        cardProgram.uniforms.uShift.value = reducedMotion ? 0 : Math.max(-1, Math.min(1, draw.rel / (width * 0.75)));
        cardProgram.uniforms.uPlaceholder.value = slot.color;
        renderer.render({ scene: cardMesh, target: target, clear: first });
        first = false;
        instances.push({
          index: draw.i,
          x0: draw.x - draw.cw / 2,
          x1: draw.x + draw.cw / 2,
          y0: draw.y - draw.ch / 2,
          y1: draw.y + draw.ch / 2
        });
      }
      if (first) {
        renderer.bindFramebuffer(target);
        gl.viewport(0, 0, target.width, target.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      renderer.bindFramebuffer();
      target.texture.bind();
      gl.generateMipmap(gl.TEXTURE_2D);

      lensUniforms.uResolution.value = [width, height];
      lensUniforms.uDpr.value = dpr;
      lensUniforms.uCenter.value = [lensX, lens.y];
      lensUniforms.uHalf.value = [Math.max(halfW, 1), Math.max(halfH, 1)];
      lensUniforms.uAngle.value = (s.tilt * Math.PI) / 180;
      lensUniforms.uExponent.value = 2 + Math.pow(1 - clamp01(s.roundness), 1.5) * 10;
      var spanW = Math.max(halfW, 1);
      var spanH = Math.max(halfH, 1);
      var inner = Math.max(4, s.reach * (spanW + spanH) * 0.5);
      lensUniforms.uInner.value = inner;
      lensUniforms.uOuter.value = inner * 1.6;
      lensUniforms.uFlow.value = s.bend * (spanW + spanH) * 0.45;
      lensUniforms.uCurl.value = s.curl === "rise" ? 1 : s.curl === "fall" ? -1 : 0;
      lensUniforms.uDispersion.value = s.dispersion * 0.12 * (1 + Math.abs(deform) * liquidAmount * 1.2);
      lensUniforms.uStrength.value = effects.strength * (1 - focusEase);
      lensUniforms.uSceneAlpha.value = effects.sceneAlpha;
      renderer.render({ scene: lensMesh });
    }

    var nextHover = "";
    if (pointer.over && !pointer.dragging && introState.done && s.focusOnClick) {
      var hit = instances.find(function (inst) {
        return pointer.x >= inst.x0 && pointer.x <= inst.x1 && pointer.y >= inst.y0 && pointer.y <= inst.y1;
      });
      if (focus.target > 0) nextHover = "close";
      else if (hit) nextHover = "open";
    }
    if (nextHover !== hover) {
      hover = nextHover;
      if (hover) container.setAttribute("data-hover", hover);
      else container.removeAttribute("data-hover");
    }

    if (visible && (animating || waiting || dirty || pointer.down)) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (raf || !visible || !alive) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function localPoint(e) {
    var rect = container.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button > 0) return;
    skipIntro();
    var p = localPoint(e);
    pointer.down = true;
    pointer.id = e.pointerId;
    pointer.touch = e.pointerType === "touch";
    pointer.startX = p[0];
    pointer.startY = p[1];
    pointer.x = p[0];
    pointer.y = p[1];
    pointer.startPos = pos;
    pointer.dragging = false;
    pointer.samples = [{ x: p[0], t: performance.now() }];
    interactedAt = performance.now();
    if (Math.abs(vel) > 40) { goal = pos; vel = 0; }
    dirty = true;
    start();
  }

  function onPointerMove(e) {
    var p = localPoint(e);
    pointer.x = p[0];
    pointer.y = p[1];
    pointer.over = true;
    if (pointer.down && e.pointerId === pointer.id) {
      var dx = p[0] - pointer.startX;
      var dy = p[1] - pointer.startY;
      var slop = pointer.touch ? 10 : 5;
      if (!pointer.dragging) {
        if (pointer.touch && Math.abs(dy) > slop && Math.abs(dy) > Math.abs(dx)) {
          pointer.down = false;
          return;
        }
        if (Math.abs(dx) > slop) {
          pointer.dragging = true;
          pointer.startX = p[0];
          pointer.startPos = pos;
          closeFocus();
          try { container.setPointerCapture(e.pointerId); } catch (err) { pointer.dragging = true; }
          container.setAttribute("data-dragging", "");
        }
      }
      if (pointer.dragging) {
        pos = pointer.startPos - (p[0] - pointer.startX);
        goal = pos;
        vel = 0;
        var now = performance.now();
        pointer.samples.push({ x: p[0], t: now });
        while (pointer.samples.length > 2 && now - pointer.samples[0].t > 100) pointer.samples.shift();
      }
    }
    dirty = true;
    start();
  }

  function onPointerUp(e) {
    if (!pointer.down || e.pointerId !== pointer.id) return;
    pointer.down = false;
    container.removeAttribute("data-dragging");
    var s = settings;
    if (!s) return;
    var m = metrics(s);
    interactedAt = performance.now();
    if (pointer.dragging) {
      pointer.dragging = false;
      var now = performance.now();
      var first = pointer.samples[0];
      var lastSample = pointer.samples[pointer.samples.length - 1];
      var velocity = 0;
      if (first && lastSample && lastSample.t > first.t && now - lastSample.t < 70) {
        velocity = -((lastSample.x - first.x) / (lastSample.t - first.t)) * 1000;
      }
      vel = velocity;
      var landing = snapPoint(m, pos + velocity * 0.32);
      goal = landing;
      if (Math.abs(velocity) > 400 && Math.abs(landing - pos) < 1) step(m, velocity > 0 ? 1 : -1);
      mode = "spring";
      start();
      return;
    }
    if (closeFocus()) return;
    var p = localPoint(e);
    var hit = instances.find(function (inst) {
      return p[0] >= inst.x0 && p[0] <= inst.x1 && p[1] >= inst.y0 && p[1] <= inst.y1;
    });
    if (!hit) return;
    if (hit.index === activeIndex && Math.abs(goal - pos) < 2) {
      if (s.focusOnClick) openFocus(hit.index);
    } else {
      var rel = (hit.x0 + hit.x1) / 2 - width / 2;
      goal = snapPoint(m, pos + rel);
      mode = "spring";
      if (s.focusOnClick) focus.pending = hit.index;
      start();
    }
  }

  function onPointerLeave() {
    pointer.over = false;
    dirty = true;
    start();
  }

  function onPointerCancel() {
    pointer.down = false;
    pointer.dragging = false;
    container.removeAttribute("data-dragging");
    var s = settings;
    if (!s) return;
    goal = snapPoint(metrics(s), pos);
    mode = "spring";
    start();
  }

  function onWheel(e) {
    var s = settings;
    if (!s || e.ctrlKey) return;
    var dx = e.deltaX;
    var dy = e.deltaY;
    if (e.shiftKey && Math.abs(dx) < Math.abs(dy)) { dx = dy; dy = 0; }
    var unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1;
    var horizontal = Math.abs(dx) > Math.abs(dy);
    if (!horizontal && !s.captureWheel) return;
    e.preventDefault();
    skipIntro();
    interactedAt = performance.now();
    if (closeFocus()) return;
    var delta = Math.max(-120, Math.min(120, (horizontal ? dx : dy) * unit));
    goal += delta * 1.25;
    mode = "wheel";
    wheelAt = performance.now();
    start();
  }

  function onKeyDown(e) {
    var s = settings;
    if (!s) return;
    var m = metrics(s);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault(); skipIntro(); closeFocus(); interactedAt = performance.now(); step(m, 1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault(); skipIntro(); closeFocus(); interactedAt = performance.now(); step(m, -1);
    } else if (e.key === "Home") {
      e.preventDefault(); closeFocus(); goTo(m, 0);
    } else if (e.key === "End") {
      e.preventDefault(); closeFocus(); goTo(m, slots.length - 1);
    } else if (e.key === "Escape") {
      if (closeFocus()) e.preventDefault();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (closeFocus() || activeIndex < 0) return;
      if (s.focusOnClick) openFocus(activeIndex);
    }
  }

  function onFocus() { hasFocus = true; }
  function onBlur() { hasFocus = false; }
  function onVisibility() { if (!document.hidden) start(); }

  container.addEventListener("pointerdown", onPointerDown);
  container.addEventListener("pointermove", onPointerMove);
  container.addEventListener("pointerup", onPointerUp);
  container.addEventListener("pointerleave", onPointerLeave);
  container.addEventListener("pointercancel", onPointerCancel);
  container.addEventListener("wheel", onWheel, { passive: false });
  container.addEventListener("keydown", onKeyDown);
  container.addEventListener("focus", onFocus);
  container.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVisibility);

  var resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  var intersectionObserver = new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    start();
  });
  intersectionObserver.observe(container);

  // 初始化
  slots = list.map(loadSlot);
  introState.readyAt = performance.now();
  setActive(0);
  resize();
  start();
})();
