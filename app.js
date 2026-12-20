(() => {
  'use strict';

  // ===== 0. Security Constants & Limits =====
  const STORAGE_KEY = 'vortex_cc_custom_presets_v2';
  const MAX_CUSTOM_PRESETS = 40;
  const MAX_LUT_BYTES = 15 * 1024 * 1024;    // 15 MB max .cube file
  const MAX_MEDIA_BYTES = 250 * 1024 * 1024; // 250 MB max photo/video
  const MAX_CODE_LEN = 2048;

  const PARAM_BOUNDS = Object.freeze({
    exposure:    [-1.5, 1.5],
    contrast:    [-1.0, 1.0],
    highlights:  [-1.0, 1.0],
    shadows:     [-1.0, 1.0],
    blacks:      [-0.5, 0.5],
    saturation:  [-1.0, 1.2],
    vibrance:    [-1.0, 1.0],
    temperature: [-1.0, 1.0],
    tint:        [-1.0, 1.0],
    sharpen:     [0.0,  1.5],
    glow:        [0.0,  1.5],
    rgbSplit:    [0.0,  1.0],
    vignette:    [0.0,  1.2],
    grain:       [0.0,  0.4]
  });

  const DEFAULTS = Object.freeze({
    exposure: 0, contrast: 0, highlights: 0, shadows: 0, blacks: 0,
    saturation: 0, vibrance: 0, temperature: 0, tint: 0,
    sharpen: 0, glow: 0, rgbSplit: 0, vignette: 0, grain: 0
  });

  const PARAM_KEYS = Object.keys(DEFAULTS);

  function clampParam(key, value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULTS[key];
    const bounds = PARAM_BOUNDS[key];
    return Math.min(bounds[1], Math.max(bounds[0], value));
  }

  function sanitizeName(str, fallback = 'Untitled') {
    const cleaned = String(str || '').replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 24);
    return cleaned || fallback;
  }

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }

  const SLIDER_GROUPS = {
    light: [
      { key: 'exposure',   label: 'Exposure',      min: -1.5, max: 1.5, step: 0.01 },
      { key: 'contrast',   label: 'Contrast',      min: -1.0, max: 1.0, step: 0.01 },
      { key: 'highlights', label: 'Highlights',    min: -1.0, max: 1.0, step: 0.01 },
      { key: 'shadows',    label: 'Shadows',       min: -1.0, max: 1.0, step: 0.01 },
      { key: 'blacks',     label: 'Fade / Blacks', min: -0.5, max: 0.5, step: 0.01 }
    ],
    color: [
      { key: 'saturation',  label: 'Saturation',  min: -1.0, max: 1.2, step: 0.01 },
      { key: 'vibrance',    label: 'Vibrance',    min: -1.0, max: 1.0, step: 0.01 },
      { key: 'temperature', label: 'Temperature', min: -1.0, max: 1.0, step: 0.01 },
      { key: 'tint',        label: 'Tint',        min: -1.0, max: 1.0, step: 0.01 }
    ],
    fx: [
      { key: 'sharpen',  label: '4K Sharpen',           min: 0, max: 1.5, step: 0.01 },
      { key: 'glow',     label: 'AE Glow / Bloom',      min: 0, max: 1.5, step: 0.01 },
      { key: 'rgbSplit', label: 'Chromatic Aberration', min: 0, max: 1.0, step: 0.01 },
      { key: 'vignette', label: 'Vignette',             min: 0, max: 1.2, step: 0.01 },
      { key: 'grain',    label: 'Film Grain',           min: 0, max: 0.4, step: 0.01 }
    ]
  };

  const PRESETS = [
    { name: 'Original',      tag: 'Flat',        gradClass: 'grad-orig',  vals: { ...DEFAULTS } },
    { name: '4K HDR',        tag: 'AM Crisp',    gradClass: 'grad-hdr',   vals: { ...DEFAULTS, exposure: 0.12, contrast: 0.28, highlights: -0.22, shadows: 0.32, saturation: 0.22, vibrance: 0.28, sharpen: 0.85, glow: 0.22, vignette: 0.25 } },
    { name: 'Dark CC',       tag: 'Moody Edit',  gradClass: 'grad-dark',  vals: { ...DEFAULTS, exposure: -0.22, contrast: 0.36, highlights: -0.35, shadows: -0.25, blacks: -0.06, saturation: -0.18, temperature: -0.22, sharpen: 0.65, glow: 0.28, vignette: 0.65 } },
    { name: 'Anime Glow',    tag: 'AE Bloom',    gradClass: 'grad-anime', vals: { ...DEFAULTS, exposure: 0.18, contrast: 0.24, highlights: 0.15, saturation: 0.38, vibrance: 0.35, tint: 0.18, sharpen: 0.55, glow: 0.92, rgbSplit: 0.28, vignette: 0.32 } },
    { name: 'Teal & Orange', tag: 'Cinema',      gradClass: 'grad-teal',  vals: { ...DEFAULTS, exposure: 0.05, contrast: 0.32, highlights: -0.18, shadows: 0.12, saturation: 0.16, temperature: 0.24, tint: -0.16, sharpen: 0.45, glow: 0.25, vignette: 0.45 } },
    { name: 'Clean Quality', tag: 'Reels Topaz', gradClass: 'grad-clean', vals: { ...DEFAULTS, exposure: 0.14, contrast: 0.18, highlights: -0.12, shadows: 0.22, vibrance: 0.24, sharpen: 1.15, glow: 0.16, vignette: 0.15 } },
    { name: 'Cyber Neon',    tag: 'RGB Split',   gradClass: 'grad-cyber', vals: { ...DEFAULTS, exposure: 0.08, contrast: 0.40, saturation: 0.45, temperature: -0.28, tint: 0.32, sharpen: 0.70, glow: 0.78, rgbSplit: 0.55, vignette: 0.50 } },
    { name: 'Warm Gold',     tag: 'Sunset CC',   gradClass: 'grad-gold',  vals: { ...DEFAULTS, exposure: 0.16, contrast: 0.18, highlights: -0.15, shadows: 0.20, blacks: 0.05, saturation: 0.20, temperature: 0.48, glow: 0.52, grain: 0.08, vignette: 0.35 } },
    { name: 'Vintage 35mm',  tag: 'Film Fade',   gradClass: 'grad-film',  vals: { ...DEFAULTS, exposure: -0.05, contrast: -0.08, blacks: 0.14, saturation: -0.26, temperature: 0.22, glow: 0.30, grain: 0.24, vignette: 0.55 } }
  ];

  const CUSTOM_GRAD_CLASSES = ['grad-c0', 'grad-c1', 'grad-c2', 'grad-c3', 'grad-c4'];

  const state = { ...PRESETS[1].vals };
  let activePresetKey = 'builtin:4K HDR';
  let customPresets = [];
  let compareMode = false;
  let mediaType = 'demo';
  let videoEl = null;
  let currentObjectUrl = null;
  let isRecording = false;
  let mediaRecorder = null;
  let startTime = performance.now();

  // LUT State
  let lutActive = false;
  let lutSize = 2;
  let lutIntensity = 1.0;
  let activeLutId = 'none';
  let activeLutName = 'None';

  // ===== 1. DOM References =====
  const canvas = document.getElementById('glCanvas');
  const mediaInput = document.getElementById('mediaInput');
  const lutInput = document.getElementById('lutInput');
  const uploadBtn = document.getElementById('uploadBtn');
  const uploadLutBtn = document.getElementById('uploadLutBtn');
  const clearLutBtn = document.getElementById('clearLutBtn');
  const downloadSampleLutBtn = document.getElementById('downloadSampleLutBtn');
  const lutFileLabel = document.getElementById('lutFileLabel');
  const lutSizeLabel = document.getElementById('lutSizeLabel');
  const lutIntensitySlider = document.getElementById('lutIntensitySlider');
  const lutIntensityBadge = document.getElementById('lutIntensityBadge');
  const lutBadge = document.getElementById('lutBadge');
  const shareBtn = document.getElementById('shareBtn');
  const resetBtn = document.getElementById('resetBtn');
  const exportBtn = document.getElementById('exportBtn');
  const compareBtn = document.getElementById('compareBtn');
  const presetBadge = document.getElementById('presetBadge');
  const gpuStatus = document.getElementById('gpuStatus');
  const videoBar = document.getElementById('videoBar');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const muteBtn = document.getElementById('muteBtn');
  const shareModal = document.getElementById('shareModal');
  const presetCodeBox = document.getElementById('presetCodeBox');
  const savePresetModal = document.getElementById('savePresetModal');
  const customPresetNameInput = document.getElementById('customPresetNameInput');
  const securityModal = document.getElementById('securityModal');
  const installAppBtn = document.getElementById('installAppBtn');
  const toastEl = document.getElementById('toast');

  function showToast(msg) {
    toastEl.textContent = String(msg);
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }

  // ===== 2. PWA Service Worker & Install Prompt =====
  let deferredInstallPrompt = null;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' })
        .catch((err) => console.warn('SW register skipped:', err));
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installAppBtn.classList.add('show');
  });

  installAppBtn.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installAppBtn.classList.remove('show');
    if (outcome === 'accepted') {
      showToast('VORTEX CC installed as App!');
    }
  });

  window.addEventListener('appinstalled', () => {
    installAppBtn.classList.remove('show');
    showToast('VORTEX CC ready on Home Screen!');
  });

  // Security Shield Modal
  document.getElementById('securityInfoBtn').addEventListener('click', () => {
    securityModal.classList.add('open');
  });
  document.getElementById('closeSecurityBtn').addEventListener('click', () => {
    securityModal.classList.remove('open');
  });
  securityModal.addEventListener('click', (e) => {
    if (e.target === securityModal) securityModal.classList.remove('open');
  });

  // ===== 3. WebGL Shader Engine =====
  const gl = canvas.getContext('webgl', {
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
    antialias: false
  });

  if (!gl) {
    gpuStatus.textContent = 'WebGL Unavailable';
    showToast('WebGL not supported in this browser');
    return;
  }

  const VS = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = vec2(a_pos.x * 0.5 + 0.5, 1.0 - (a_pos.y * 0.5 + 0.5));
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const FS = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif

    uniform sampler2D u_tex;
    uniform sampler2D u_lutTex;
    uniform vec2 u_res;
    uniform float u_time;
    uniform float u_compare;

    uniform float u_useLut;
    uniform float u_lutSize;
    uniform float u_lutIntensity;

    uniform float u_exposure;
    uniform float u_contrast;
    uniform float u_highlights;
    uniform float u_shadows;
    uniform float u_blacks;
    uniform float u_saturation;
    uniform float u_vibrance;
    uniform float u_temperature;
    uniform float u_tint;
    uniform float u_sharpen;
    uniform float u_glow;
    uniform float u_rgbSplit;
    uniform float u_vignette;
    uniform float u_grain;

    varying vec2 v_uv;

    float luma(vec3 c) {
      return dot(c, vec3(0.2126, 0.7152, 0.0722));
    }

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    vec3 sampleBase(vec2 uv) {
      return texture2D(u_tex, clamp(uv, 0.001, 0.999)).rgb;
    }

    vec3 apply3DLut(vec3 color) {
      vec3 c = clamp(color, 0.0, 1.0);
      float N = u_lutSize;
      float blueColor = c.b * (N - 1.0);
      float slice0 = floor(blueColor);
      float slice1 = min(N - 1.0, slice0 + 1.0);
      float bFrac = blueColor - slice0;

      float invW = 1.0 / (N * N);
      float u0 = (slice0 * N + 0.5 + c.r * (N - 1.0)) * invW;
      float u1 = (slice1 * N + 0.5 + c.r * (N - 1.0)) * invW;
      float v  = (0.5 + c.g * (N - 1.0)) / N;

      vec3 col0 = texture2D(u_lutTex, vec2(u0, v)).rgb;
      vec3 col1 = texture2D(u_lutTex, vec2(u1, v)).rgb;
      return mix(col0, col1, bFrac);
    }

    void main() {
      vec3 orig = sampleBase(v_uv);
      if (u_compare > 0.5) {
        gl_FragColor = vec4(orig, 1.0);
        return;
      }

      vec2 texel = 1.0 / max(u_res, vec2(1.0));
      vec3 col = orig;

      // 1. Chromatic Aberration
      if (u_rgbSplit > 0.001) {
        vec2 dir = v_uv - vec2(0.5);
        float shift = u_rgbSplit * 0.012;
        float r = sampleBase(v_uv + dir * shift).r;
        float g = col.g;
        float b = sampleBase(v_uv - dir * shift).b;
        col = vec3(r, g, b);
      }

      // 2. 4K Sharpen
      if (u_sharpen > 0.001) {
        vec3 n = sampleBase(v_uv + vec2(0.0, -texel.y));
        vec3 s = sampleBase(v_uv + vec2(0.0,  texel.y));
        vec3 e = sampleBase(v_uv + vec2( texel.x, 0.0));
        vec3 w = sampleBase(v_uv + vec2(-texel.x, 0.0));
        vec3 blur = (n + s + e + w) * 0.25;
        col += (col - blur) * (u_sharpen * 1.35);
      }

      // 3. AE Glow / Bloom
      if (u_glow > 0.001) {
        float rad = 4.0 + u_glow * 6.0;
        vec2 o1 = vec2(rad, 0.0) * texel;
        vec2 o2 = vec2(0.0, rad) * texel;
        vec2 o3 = vec2(rad * 0.7, rad * 0.7) * texel;
        vec2 o4 = vec2(rad * 0.7, -rad * 0.7) * texel;

        vec3 avg = (
          sampleBase(v_uv + o1) + sampleBase(v_uv - o1) +
          sampleBase(v_uv + o2) + sampleBase(v_uv - o2) +
          sampleBase(v_uv + o3) + sampleBase(v_uv - o3) +
          sampleBase(v_uv + o4) + sampleBase(v_uv - o4)
        ) * 0.125;
        float bright = smoothstep(0.45, 0.95, luma(avg));
        col += (avg * bright) * (u_glow * 0.65);
      }

      // 4. Exposure
      col *= pow(2.0, u_exposure);

      // 5. Shadows & Highlights
      float lum = luma(clamp(col, 0.0, 1.0));
      float shadowMask = pow(1.0 - lum, 2.0);
      float highMask = pow(lum, 2.0);
      col += col * (u_shadows * 0.55 * shadowMask);
      col += (vec3(1.0) - col) * (u_highlights * 0.45 * highMask);

      // 6. Contrast
      col = (col - 0.5) * (1.0 + u_contrast * 0.85) + 0.5;

      // 7. Blacks / Film Fade
      col = col + u_blacks * (1.0 - smoothstep(0.0, 0.55, lum));

      // 8. Temperature & Tint
      col.r += u_temperature * 0.12;
      col.b -= u_temperature * 0.12;
      col.g += u_tint * 0.08;
      col.r -= u_tint * 0.04;
      col.b -= u_tint * 0.04;

      // 9. Saturation & Vibrance
      float gray = luma(col);
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      float vibAmt = u_vibrance * (1.0 - sat);
      col = mix(vec3(gray), col, 1.0 + u_saturation + vibAmt);

      // 10. 3D .cube LUT Grading
      if (u_useLut > 0.5 && u_lutIntensity > 0.001) {
        vec3 lutCol = apply3DLut(col);
        col = mix(col, lutCol, u_lutIntensity);
      }

      // 11. Vignette
      if (u_vignette > 0.001) {
        float d = distance(v_uv, vec2(0.5));
        float vig = smoothstep(0.88, 0.25, d * (1.0 + u_vignette * 0.55));
        col *= mix(1.0, vig, clamp(u_vignette, 0.0, 1.0));
      }

      // 12. Film Grain
      if (u_grain > 0.001) {
        float g = (rand(v_uv * u_res + vec2(fract(u_time * 0.013) * 100.0)) - 0.5) * u_grain;
        col += vec3(g);
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error('Shader compile failed');
    }
    return sh;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const posLoc = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const lutTex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, lutTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  gl.uniform1i(gl.getUniformLocation(prog, 'u_tex'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'u_lutTex'), 1);

  const U = {};
  ['u_res','u_time','u_compare','u_useLut','u_lutSize','u_lutIntensity',
   'u_exposure','u_contrast','u_highlights','u_shadows','u_blacks',
   'u_saturation','u_vibrance','u_temperature','u_tint','u_sharpen',
   'u_glow','u_rgbSplit','u_vignette','u_grain'].forEach((name) => {
    U[name] = gl.getUniformLocation(prog, name);
  });

  // ===== 4. Hardened 3D .cube LUT Engine =====
  function uploadLutToGPU(size, floatRgbData) {
    let targetSize = size;
    let srcData = floatRgbData;

    if (size > 33) {
      targetSize = 33;
      const down = new Float32Array(targetSize * targetSize * targetSize * 3);
      const scale = (size - 1) / (targetSize - 1);
      for (let b = 0; b < targetSize; b++) {
        const sb = b * scale;
        const b0 = Math.floor(sb), b1 = Math.min(size - 1, b0 + 1), bf = sb - b0;
        for (let g = 0; g < targetSize; g++) {
          const sg = g * scale;
          const g0 = Math.floor(sg), g1 = Math.min(size - 1, g0 + 1), gf = sg - g0;
          for (let r = 0; r < targetSize; r++) {
            const sr = r * scale;
            const r0 = Math.floor(sr), r1 = Math.min(size - 1, r0 + 1), rf = sr - r0;
            const idx = (x, y, z) => (x + y * size + z * size * size) * 3;
            const outIdx = (r + g * targetSize + b * targetSize * targetSize) * 3;
            for (let c = 0; c < 3; c++) {
              const c000 = srcData[idx(r0,g0,b0)+c], c100 = srcData[idx(r1,g0,b0)+c];
              const c010 = srcData[idx(r0,g1,b0)+c], c110 = srcData[idx(r1,g1,b0)+c];
              const c001 = srcData[idx(r0,g0,b1)+c], c101 = srcData[idx(r1,g0,b1)+c];
              const c011 = srcData[idx(r0,g1,b1)+c], c111 = srcData[idx(r1,g1,b1)+c];
              const c00 = c000 + (c100 - c000) * rf;
              const c10 = c010 + (c110 - c010) * rf;
              const c01 = c001 + (c101 - c001) * rf;
              const c11 = c011 + (c111 - c011) * rf;
              const c0 = c00 + (c10 - c00) * gf;
              const c1 = c01 + (c11 - c01) * gf;
              down[outIdx + c] = c0 + (c1 - c0) * bf;
            }
          }
        }
      }
      srcData = down;
    }

    const W = targetSize * targetSize;
    const H = targetSize;
    const pixels = new Uint8Array(W * H * 4);

    for (let b = 0; b < targetSize; b++) {
      for (let g = 0; g < targetSize; g++) {
        for (let r = 0; r < targetSize; r++) {
          const srcIdx = (r + g * targetSize + b * targetSize * targetSize) * 3;
          const x = b * targetSize + r;
          const y = g;
          const dstIdx = (y * W + x) * 4;
          pixels[dstIdx]     = Math.round(clamp01(srcData[srcIdx]) * 255);
          pixels[dstIdx + 1] = Math.round(clamp01(srcData[srcIdx + 1]) * 255);
          pixels[dstIdx + 2] = Math.round(clamp01(srcData[srcIdx + 2]) * 255);
          pixels[dstIdx + 3] = 255;
        }
      }
    }

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    lutSize = targetSize;
  }

  function initIdentityLut() {
    const N = 2;
    const data = new Float32Array(N * N * N * 3);
    let i = 0;
    for (let b = 0; b < N; b++) {
      for (let g = 0; g < N; g++) {
        for (let r = 0; r < N; r++) {
          data[i++] = r; data[i++] = g; data[i++] = b;
        }
      }
    }
    uploadLutToGPU(N, data);
  }

  function parseCubeText(text) {
    const lines = text.split(/\r?\n/);
    if (lines.length > 300000) {
      throw new Error('LUT file too large');
    }
    let size3D = 0;
    let size1D = 0;
    let title = '';
    const values = [];

    for (const raw of lines) {
      const clean = raw.replace(/#.*$/, '').trim();
      if (!clean) continue;
      if (/^TITLE\b/i.test(clean)) {
        title = sanitizeName(clean.replace(/^TITLE\s+/i, '').replace(/^"|"$/g, ''), '');
        continue;
      }
      if (/^LUT_3D_SIZE\b/i.test(clean)) {
        const parsed = parseInt(clean.split(/\s+/)[1], 10);
        if (!Number.isInteger(parsed) || parsed < 2 || parsed > 65) {
          throw new Error('Unsupported 3D LUT size');
        }
        size3D = parsed;
        continue;
      }
      if (/^LUT_1D_SIZE\b/i.test(clean)) {
        const parsed = parseInt(clean.split(/\s+/)[1], 10);
        if (!Number.isInteger(parsed) || parsed < 2 || parsed > 4096) {
          throw new Error('Unsupported 1D LUT size');
        }
        size1D = parsed;
        continue;
      }
      if (/^(DOMAIN_MIN|DOMAIN_MAX|LUT_3D_INPUT_RANGE|LUT_1D_INPUT_RANGE)\b/i.test(clean)) {
        continue;
      }
      const parts = clean.split(/\s+/);
      if (parts.length >= 3) {
        const r = Number(parts[0]);
        const g = Number(parts[1]);
        const b = Number(parts[2]);
        if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
          values.push(clamp01(r), clamp01(g), clamp01(b));
        }
      }
    }

    if (size3D >= 2) {
      const expected = size3D * size3D * size3D * 3;
      if (values.length < expected) throw new Error('Incomplete 3D .cube data');
      return {
        size: size3D,
        data: new Float32Array(values.slice(0, expected)),
        title,
        kind: `${size3D}×${size3D}×${size3D} 3D`
      };
    }

    if (size1D >= 2 && values.length >= size1D * 3) {
      const N = 17;
      const out = new Float32Array(N * N * N * 3);
      const sample1D = (val, ch) => {
        const p = clamp01(val) * (size1D - 1);
        const i0 = Math.floor(p), i1 = Math.min(size1D - 1, i0 + 1), f = p - i0;
        return values[i0 * 3 + ch] + (values[i1 * 3 + ch] - values[i0 * 3 + ch]) * f;
      };
      let o = 0;
      for (let b = 0; b < N; b++) {
        const bv = b / (N - 1);
        for (let g = 0; g < N; g++) {
          const gv = g / (N - 1);
          for (let r = 0; r < N; r++) {
            const rv = r / (N - 1);
            out[o++] = sample1D(rv, 0);
            out[o++] = sample1D(gv, 1);
            out[o++] = sample1D(bv, 2);
          }
        }
      }
      return { size: N, data: out, title, kind: `${size1D} 1D→3D` };
    }

    throw new Error('Invalid .cube file');
  }

  function generateProceduralLut(size, transformFn) {
    const data = new Float32Array(size * size * size * 3);
    let idx = 0;
    for (let b = 0; b < size; b++) {
      const bf = b / (size - 1);
      for (let g = 0; g < size; g++) {
        const gf = g / (size - 1);
        for (let r = 0; r < size; r++) {
          const rf = r / (size - 1);
          const [nr, ng, nb] = transformFn(rf, gf, bf);
          data[idx++] = clamp01(nr);
          data[idx++] = clamp01(ng);
          data[idx++] = clamp01(nb);
        }
      }
    }
    return data;
  }

  const BUILTIN_LUTS = [
    {
      id: 'cine2383', name: 'Kodak 2383', dotClass: 'dot-cine',
      fn: (r, g, b) => {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const s = (x) => clamp01(x * x * (3 - 2 * x));
        let nr = r * 0.65 + s(r) * 0.35 + (lum - 0.35) * 0.14;
        let ng = g * 0.70 + s(g) * 0.30 + (0.5 - Math.abs(lum - 0.5)) * 0.03;
        let nb = b * 0.68 + s(b) * 0.32 + (0.45 - lum) * 0.16;
        return [nr, ng, nb];
      }
    },
    {
      id: 'tokyo', name: 'Tokyo Cyber', dotClass: 'dot-tokyo',
      fn: (r, g, b) => {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        return [
          (r * 1.08 + (1 - lum) * 0.04) * 0.98,
          (g * 0.90 + lum * 0.06) * 0.96,
          b * 1.15 + (1 - lum) * 0.12
        ];
      }
    },
    {
      id: 'bleach', name: 'Bleach Dark', dotClass: 'dot-bleach',
      fn: (r, g, b) => {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        const c = (x) => (x - 0.5) * 1.32 + 0.48;
        return [
          c(r * 0.48 + lum * 0.52),
          c(g * 0.50 + lum * 0.50),
          c(b * 0.54 + lum * 0.46) + 0.03
        ];
      }
    },
    {
      id: 'emerald', name: 'Teal Matte', dotClass: 'dot-emerald',
      fn: (r, g, b) => {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        return [
          0.04 + r * 0.92 + lum * 0.05,
          0.06 + g * 0.95 + (1 - lum) * 0.05,
          0.07 + b * 0.90 + (1 - lum) * 0.08
        ];
      }
    }
  ];

  function updateLutUI() {
    if (lutActive) {
      lutFileLabel.textContent = activeLutName;
      lutBadge.textContent = `LUT: ${activeLutName}`;
      lutBadge.classList.add('show');
    } else {
      lutFileLabel.textContent = 'No .cube LUT active';
      lutSizeLabel.textContent = '3D GPU';
      lutBadge.classList.remove('show');
    }
    lutIntensitySlider.value = String(lutIntensity);
    lutIntensityBadge.textContent = Math.round(lutIntensity * 100) + '%';
    document.querySelectorAll('.lut-chip').forEach((el) => {
      el.classList.toggle('active', el.dataset.lutId === activeLutId);
    });
  }

  function applyBuiltinLut(lutObj) {
    const data = generateProceduralLut(17, lutObj.fn);
    uploadLutToGPU(17, data);
    lutActive = true;
    activeLutId = lutObj.id;
    activeLutName = lutObj.name;
    lutSizeLabel.textContent = '17³ Built-in';
    updateLutUI();
    renderFrame();
    showToast(`LUT applied: ${lutObj.name}`);
  }

  function clearLut(silent = false) {
    lutActive = false;
    activeLutId = 'none';
    activeLutName = 'None';
    initIdentityLut();
    updateLutUI();
    renderFrame();
    if (!silent) showToast('LUT removed');
  }

  function buildBuiltinLutChips() {
    const grid = document.getElementById('builtinLutGrid');
    grid.replaceChildren();
    BUILTIN_LUTS.forEach((item) => {
      const chip = document.createElement('button');
      chip.className = 'lut-chip';
      chip.dataset.lutId = item.id;

      const dot = document.createElement('span');
      dot.className = `lut-dot ${item.dotClass}`;
      const label = document.createElement('span');
      label.textContent = item.name;

      chip.append(dot, label);
      chip.addEventListener('click', () => {
        if (activeLutId === item.id) clearLut();
        else applyBuiltinLut(item);
      });
      grid.appendChild(chip);
    });
  }

  downloadSampleLutBtn.addEventListener('click', () => {
    const sample = BUILTIN_LUTS[0];
    const N = 17;
    const data = generateProceduralLut(N, sample.fn);
    const out = [
      '# Generated by VORTEX CC',
      'TITLE "Vortex Kodak 2383"',
      `LUT_3D_SIZE ${N}`,
      'DOMAIN_MIN 0.0 0.0 0.0',
      'DOMAIN_MAX 1.0 1.0 1.0',
      ''
    ];
    for (let i = 0; i < data.length; i += 3) {
      out.push(`${data[i].toFixed(5)} ${data[i+1].toFixed(5)} ${data[i+2].toFixed(5)}`);
    }
    const blob = new Blob([out.join('\n')], { type: 'text/plain' });
    triggerDownload(blob, 'Vortex_Kodak_2383.cube');
    showToast('Sample .cube downloaded!');
  });

  uploadLutBtn.addEventListener('click', () => lutInput.click());
  clearLutBtn.addEventListener('click', () => clearLut());

  lutInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > MAX_LUT_BYTES) {
      showToast('LUT file too large (max 15 MB)');
      lutInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseCubeText(String(reader.result || ''));
        uploadLutToGPU(parsed.size, parsed.data);
        lutActive = true;
        activeLutId = 'custom';
        activeLutName = sanitizeName(parsed.title || file.name.replace(/\.cube$/i, ''), 'Custom LUT');
        lutSizeLabel.textContent = parsed.kind;
        updateLutUI();
        renderFrame();
        showToast(`Loaded .cube LUT: ${activeLutName}`);
      } catch {
        showToast('Invalid or corrupted .cube LUT file');
      } finally {
        lutInput.value = '';
      }
    };
    reader.readAsText(file);
  });

  lutIntensitySlider.addEventListener('input', () => {
    lutIntensity = clamp01(parseFloat(lutIntensitySlider.value) || 0);
    lutIntensityBadge.textContent = Math.round(lutIntensity * 100) + '%';
    renderFrame();
  });
  lutIntensityBadge.addEventListener('click', () => {
    lutIntensity = 1.0;
    lutIntensitySlider.value = '1';
    lutIntensityBadge.textContent = '100%';
    renderFrame();
  });

  // ===== 5. Procedural Demo Scene =====
  function createDemoCanvas() {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 1125;
    const ctx = c.getContext('2d');

    const sky = ctx.createLinearGradient(0, 0, 0, c.height);
    sky.addColorStop(0, '#090b1e');
    sky.addColorStop(0.42, '#1d1646');
    sky.addColorStop(0.72, '#5c1f57');
    sky.addColorStop(1, '#120d1d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, c.width, c.height);

    const sun = ctx.createRadialGradient(450, 390, 20, 450, 390, 220);
    sun.addColorStop(0, '#fff7d6');
    sun.addColorStop(0.32, '#ff6a88');
    sun.addColorStop(0.7, 'rgba(124, 92, 255, 0.35)');
    sun.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(450, 390, 220, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 85; i++) {
      const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * c.width;
      const y = (Math.cos(i * 47.3) * 0.5 + 0.5) * 480;
      const r = (i % 3) * 0.8 + 0.7;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + (i % 5) * 0.13})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const buildings = [
      [0, 560, 120, 565], [105, 490, 110, 635], [200, 610, 130, 515],
      [315, 530, 95, 595], [495, 520, 110, 605], [590, 460, 125, 665],
      [700, 550, 115, 575], [795, 480, 110, 645]
    ];
    buildings.forEach(([x, y, w, h], idx) => {
      ctx.fillStyle = idx % 2 === 0 ? '#0d0c18' : '#141226';
      ctx.fillRect(x, y, w, h);
      for (let wy = y + 20; wy < 900; wy += 24) {
        for (let wx = x + 14; wx < x + w - 18; wx += 22) {
          if ((wx + wy + idx) % 3 !== 0) {
            ctx.fillStyle = (wx + wy) % 2 === 0 ? 'rgba(0, 229, 255, 0.75)' : 'rgba(255, 110, 199, 0.72)';
            ctx.fillRect(wx, wy, 10, 12);
          }
        }
      }
    });

    const road = ctx.createLinearGradient(0, 820, 0, c.height);
    road.addColorStop(0, '#130f24');
    road.addColorStop(1, '#07060d');
    ctx.fillStyle = road;
    ctx.fillRect(0, 820, c.width, 305);

    const streaks = [
      ['#00e5ff', 170, 845, 220, 8],
      ['#ff3d8b', 470, 880, 260, 9],
      ['#a855f7', 260, 940, 340, 10],
      ['#f59e0b', 560, 995, 220, 7],
      ['#00e5ff', 130, 1035, 300, 8]
    ];
    streaks.forEach(([color, x, y, w, h]) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.6;
      ctx.fillRect(x, y, w, h);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#08070f';
    ctx.beginPath();
    ctx.arc(450, 665, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(335, 920);
    ctx.quadraticCurveTo(360, 735, 450, 735);
    ctx.quadraticCurveTo(540, 735, 565, 920);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(450, 665, 59, Math.PI * 1.1, Math.PI * 1.85);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '700 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DEMO SCENE • TAP "📁 MEDIA" TO LOAD PHOTO / VIDEO', 450, 1085);

    return c;
  }

  function resizeCanvas(w, h) {
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    canvas.width = Math.max(2, Math.round(w * scale));
    canvas.height = Math.max(2, Math.round(h * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function uploadTexture(source) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  function renderFrame() {
    if (mediaType === 'video' && videoEl && videoEl.readyState >= 2) {
      uploadTexture(videoEl);
    }
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, lutTex);

    gl.uniform2f(U.u_res, canvas.width, canvas.height);
    gl.uniform1f(U.u_time, (performance.now() - startTime) * 0.001);
    gl.uniform1f(U.u_compare, compareMode ? 1.0 : 0.0);

    gl.uniform1f(U.u_useLut, lutActive ? 1.0 : 0.0);
    gl.uniform1f(U.u_lutSize, lutSize);
    gl.uniform1f(U.u_lutIntensity, lutIntensity);

    gl.uniform1f(U.u_exposure, state.exposure);
    gl.uniform1f(U.u_contrast, state.contrast);
    gl.uniform1f(U.u_highlights, state.highlights);
    gl.uniform1f(U.u_shadows, state.shadows);
    gl.uniform1f(U.u_blacks, state.blacks);
    gl.uniform1f(U.u_saturation, state.saturation);
    gl.uniform1f(U.u_vibrance, state.vibrance);
    gl.uniform1f(U.u_temperature, state.temperature);
    gl.uniform1f(U.u_tint, state.tint);
    gl.uniform1f(U.u_sharpen, state.sharpen);
    gl.uniform1f(U.u_glow, state.glow);
    gl.uniform1f(U.u_rgbSplit, state.rgbSplit);
    gl.uniform1f(U.u_vignette, state.vignette);
    gl.uniform1f(U.u_grain, state.grain);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function loop() {
    if (mediaType === 'video' || state.grain > 0.001) {
      renderFrame();
    }
    requestAnimationFrame(loop);
  }

  // ===== 6. Hardened Custom Preset Storage & Safe DOM Rendering =====
  function sanitizePresetRecord(raw, idx) {
    if (!raw || typeof raw !== 'object') return null;
    const vals = {};
    for (const k of PARAM_KEYS) {
      vals[k] = clampParam(k, raw.vals ? raw.vals[k] : DEFAULTS[k]);
    }
    const gradClass = CUSTOM_GRAD_CLASSES.includes(raw.gradClass)
      ? raw.gradClass
      : CUSTOM_GRAD_CLASSES[idx % CUSTOM_GRAD_CLASSES.length];
    const builtinLutId = BUILTIN_LUTS.some(l => l.id === raw.builtinLutId) ? raw.builtinLutId : 'none';
    return {
      id: typeof raw.id === 'string' && /^[a-z0-9_-]{3,24}$/i.test(raw.id) ? raw.id : `p_${idx}_${Date.now().toString(36)}`,
      name: sanitizeName(raw.name, 'Saved CC'),
      gradClass,
      vals,
      builtinLutId,
      lutIntensity: clamp01(typeof raw.lutIntensity === 'number' ? raw.lutIntensity : 1.0)
    };
  }

  function loadCustomPresets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) {
        customPresets = [];
        return;
      }
      customPresets = parsed
        .slice(0, MAX_CUSTOM_PRESETS)
        .map((item, i) => sanitizePresetRecord(item, i))
        .filter(Boolean);
    } catch {
      customPresets = [];
    }
  }

  function persistCustomPresets() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(customPresets.slice(0, MAX_CUSTOM_PRESETS)));
    } catch {
      showToast('Device storage full — could not save');
    }
  }

  const presetGrid = document.getElementById('presetGrid');
  const customPresetWrap = document.getElementById('customPresetWrap');
  const sliderInputs = {};
  const sliderBadges = {};

  function createPresetCardElement(preset, key, isCustom) {
    const card = document.createElement('div');
    card.className = 'preset-card' + (key === activePresetKey ? ' active' : '');

    if (isCustom) {
      const delBtn = document.createElement('button');
      delBtn.className = 'preset-del';
      delBtn.title = 'Delete Preset';
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        customPresets = customPresets.filter((item) => item.id !== preset.id);
        persistCustomPresets();
        if (activePresetKey === key) {
          activePresetKey = 'custom:unsaved';
          presetBadge.textContent = 'Preset: Custom';
        }
        renderCustomPresets();
        showToast(`Deleted "${preset.name}"`);
      });
      card.appendChild(delBtn);
    }

    const swatch = document.createElement('div');
    swatch.className = `preset-swatch ${preset.gradClass || 'grad-c0'}`;

    const nameEl = document.createElement('div');
    nameEl.className = 'preset-name';
    nameEl.textContent = preset.name;

    const tagEl = document.createElement('div');
    tagEl.className = 'preset-tag';
    tagEl.textContent = isCustom
      ? (preset.builtinLutId && preset.builtinLutId !== 'none' ? 'CC + LUT' : 'Saved CC')
      : preset.tag;

    card.append(swatch, nameEl, tagEl);

    card.addEventListener('click', () => {
      applyPresetObj(preset, key);
      if (isCustom && preset.builtinLutId && preset.builtinLutId !== 'none') {
        const found = BUILTIN_LUTS.find((l) => l.id === preset.builtinLutId);
        if (found) {
          lutIntensity = clamp01(preset.lutIntensity);
          applyBuiltinLut(found);
        }
      }
    });

    return card;
  }

  function renderCustomPresets() {
    customPresetWrap.replaceChildren();
    if (!customPresets.length) {
      const box = document.createElement('div');
      box.className = 'empty-saved';
      box.textContent = 'No custom presets yet. Adjust sliders and tap "+ Save Current CC" to keep your own presets here.';
      customPresetWrap.appendChild(box);
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'preset-grid';
    customPresets.forEach((p) => {
      grid.appendChild(createPresetCardElement(p, 'custom:' + p.id, true));
    });
    customPresetWrap.appendChild(grid);
  }

  function renderPresets() {
    presetGrid.replaceChildren();
    PRESETS.forEach((p) => {
      presetGrid.appendChild(createPresetCardElement(p, 'builtin:' + p.name, false));
    });
  }

  function applyPresetObj(preset, key) {
    for (const k of PARAM_KEYS) {
      state[k] = clampParam(k, preset.vals ? preset.vals[k] : DEFAULTS[k]);
    }
    activePresetKey = key;
    presetBadge.textContent = 'Preset: ' + preset.name;
    syncSlidersUI();
    renderCustomPresets();
    renderPresets();
    renderFrame();
  }

  document.getElementById('openSavePresetBtn').addEventListener('click', () => {
    if (customPresets.length >= MAX_CUSTOM_PRESETS) {
      showToast(`Max ${MAX_CUSTOM_PRESETS} presets reached — delete one first`);
      return;
    }
    customPresetNameInput.value = '';
    savePresetModal.classList.add('open');
    setTimeout(() => customPresetNameInput.focus(), 60);
  });
  document.getElementById('cancelSavePresetBtn').addEventListener('click', () => savePresetModal.classList.remove('open'));
  savePresetModal.addEventListener('click', (e) => {
    if (e.target === savePresetModal) savePresetModal.classList.remove('open');
  });

  function saveCurrentPreset() {
    const name = sanitizeName(customPresetNameInput.value, '');
    if (!name) {
      showToast('Enter a valid preset name');
      return;
    }
    const newPreset = {
      id: Date.now().toString(36),
      name,
      gradClass: CUSTOM_GRAD_CLASSES[customPresets.length % CUSTOM_GRAD_CLASSES.length],
      vals: { ...state },
      builtinLutId: activeLutId !== 'custom' ? activeLutId : 'none',
      lutIntensity
    };
    customPresets.unshift(newPreset);
    persistCustomPresets();
    activePresetKey = 'custom:' + newPreset.id;
    presetBadge.textContent = 'Preset: ' + name;
    renderCustomPresets();
    renderPresets();
    savePresetModal.classList.remove('open');
    showToast(`Saved preset "${name}"!`);
  }

  document.getElementById('confirmSavePresetBtn').addEventListener('click', saveCurrentPreset);
  customPresetNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveCurrentPreset();
  });

  // ===== 7. Sliders, Tabs & Controls (Safe DOM creation) =====
  function formatVal(val) {
    const n = Math.round(val * 100);
    return (n > 0 ? '+' : '') + n;
  }

  function buildSliderGroup(containerId, items) {
    const wrap = document.getElementById(containerId);
    wrap.replaceChildren();
    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'slider-row';

      const head = document.createElement('div');
      head.className = 'slider-head';

      const label = document.createElement('span');
      label.className = 'slider-label';
      label.textContent = item.label;

      const badge = document.createElement('span');
      badge.className = 'slider-val';
      badge.textContent = formatVal(state[item.key]);

      head.append(label, badge);

      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(item.min);
      input.max = String(item.max);
      input.step = String(item.step);
      input.value = String(state[item.key]);

      row.append(head, input);

      sliderInputs[item.key] = input;
      sliderBadges[item.key] = badge;

      input.addEventListener('input', () => {
        state[item.key] = clampParam(item.key, parseFloat(input.value));
        badge.textContent = formatVal(state[item.key]);
        activePresetKey = 'custom:unsaved';
        presetBadge.textContent = 'Preset: Custom';
        document.querySelectorAll('.preset-card').forEach((c) => c.classList.remove('active'));
        renderFrame();
      });

      badge.addEventListener('click', () => {
        state[item.key] = DEFAULTS[item.key];
        input.value = String(DEFAULTS[item.key]);
        badge.textContent = formatVal(DEFAULTS[item.key]);
        renderFrame();
      });

      wrap.appendChild(row);
    });
  }

  function syncSlidersUI() {
    for (const k of PARAM_KEYS) {
      if (sliderInputs[k]) {
        sliderInputs[k].value = String(state[k]);
        sliderBadges[k].textContent = formatVal(state[k]);
      }
    }
  }

  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      const target = document.getElementById('tab-' + btn.dataset.tab);
      if (target) target.classList.add('active');
    });
  });

  const startCompare = (e) => { e.preventDefault(); compareMode = true; compareBtn.classList.add('active'); renderFrame(); };
  const stopCompare  = ()  => { compareMode = false; compareBtn.classList.remove('active'); renderFrame(); };
  compareBtn.addEventListener('mousedown', startCompare);
  compareBtn.addEventListener('touchstart', startCompare, { passive: false });
  window.addEventListener('mouseup', stopCompare);
  window.addEventListener('touchend', stopCompare);
  window.addEventListener('touchcancel', stopCompare);

  resetBtn.addEventListener('click', () => {
    applyPresetObj(PRESETS[0], 'builtin:Original');
    clearLut(true);
    showToast('All CC sliders & LUT reset');
  });

  // ===== 8. Safe Photo / Video Upload =====
  uploadBtn.addEventListener('click', () => mediaInput.click());

  mediaInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      showToast('Only image or video files are supported');
      mediaInput.value = '';
      return;
    }
    if (file.size > MAX_MEDIA_BYTES) {
      showToast('File too large (max 250 MB)');
      mediaInput.value = '';
      return;
    }

    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
    const url = URL.createObjectURL(file);
    currentObjectUrl = url;

    if (videoEl) {
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
      videoEl = null;
    }

    if (file.type.startsWith('video/')) {
      const v = document.createElement('video');
      v.src = url;
      v.loop = true;
      v.muted = true;
      v.playsInline = true;
      v.addEventListener('loadedmetadata', () => {
        videoEl = v;
        mediaType = 'video';
        resizeCanvas(v.videoWidth || 720, v.videoHeight || 1280);
        videoBar.classList.add('show');
        playPauseBtn.textContent = '⏸ Pause';
        muteBtn.textContent = '🔇 Muted';
        v.play().catch(() => {});
        showToast('Video loaded — on-device GPU CC active');
      });
      v.addEventListener('error', () => showToast('Could not decode this video format'));
    } else {
      const img = new Image();
      img.onload = () => {
        mediaType = 'image';
        videoBar.classList.remove('show');
        resizeCanvas(img.naturalWidth, img.naturalHeight);
        uploadTexture(img);
        renderFrame();
        showToast('Photo loaded securely');
      };
      img.onerror = () => showToast('Could not open this image file');
      img.src = url;
    }
  });

  playPauseBtn.addEventListener('click', () => {
    if (!videoEl) return;
    if (videoEl.paused) {
      videoEl.play();
      playPauseBtn.textContent = '⏸ Pause';
    } else {
      videoEl.pause();
      playPauseBtn.textContent = '▶ Play';
    }
  });

  muteBtn.addEventListener('click', () => {
    if (!videoEl) return;
    videoEl.muted = !videoEl.muted;
    muteBtn.textContent = videoEl.muted ? '🔇 Muted' : '🔊 Sound';
  });

  // ===== 9. Hardened Share / Import VTX Preset Code =====
  function encodePreset() {
    const compact = {};
    for (const k of PARAM_KEYS) {
      if (Math.abs(state[k]) > 0.001) compact[k] = Number(state[k].toFixed(3));
    }
    return 'VTX-' + btoa(JSON.stringify(compact));
  }

  shareBtn.addEventListener('click', () => {
    presetCodeBox.value = encodePreset();
    shareModal.classList.add('open');
  });
  document.getElementById('closeModalBtn').addEventListener('click', () => shareModal.classList.remove('open'));
  shareModal.addEventListener('click', (e) => { if (e.target === shareModal) shareModal.classList.remove('open'); });

  document.getElementById('copyCodeBtn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(presetCodeBox.value.trim());
      showToast('CC Preset Code copied!');
    } catch {
      presetCodeBox.select();
      document.execCommand('copy');
      showToast('CC Preset Code copied!');
    }
  });

  document.getElementById('applyCodeBtn').addEventListener('click', () => {
    try {
      const rawInput = presetCodeBox.value.trim();
      if (!rawInput || rawInput.length > MAX_CODE_LEN) {
        throw new Error('Code length invalid');
      }
      const b64 = rawInput.replace(/^VTX-/, '');
      const parsed = JSON.parse(atob(b64));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Bad JSON object');
      }
      // Strictly whitelist and clamp parameters (blocks prototype pollution & out-of-range values)
      for (const k of PARAM_KEYS) {
        state[k] = Object.prototype.hasOwnProperty.call(parsed, k)
          ? clampParam(k, parsed[k])
          : DEFAULTS[k];
      }
      activePresetKey = 'custom:imported';
      presetBadge.textContent = 'Preset: Imported';
      syncSlidersUI();
      renderCustomPresets();
      renderPresets();
      renderFrame();
      shareModal.classList.remove('open');
      showToast('Verified CC Preset applied!');
    } catch {
      showToast('Invalid VTX Preset Code');
    }
  });

  // ===== 10. Export Photo / Record Graded Video =====
  function triggerDownload(blob, filename) {
    const a = document.createElement('a');
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  exportBtn.addEventListener('click', () => {
    if (mediaType === 'video' && videoEl) {
      if (isRecording && mediaRecorder) {
        mediaRecorder.stop();
        return;
      }
      if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
        showToast('Video export not supported on this browser');
        return;
      }
      const stream = canvas.captureStream(30);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const chunks = [];
      mediaRecorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
      mediaRecorder.ondataavailable = (ev) => { if (ev.data.size > 0) chunks.push(ev.data); };
      mediaRecorder.onstop = () => {
        isRecording = false;
        exportBtn.textContent = '⬇ Export';
        const blob = new Blob(chunks, { type: mime });
        triggerDownload(blob, 'vortex-cc-video.webm');
        showToast('Graded video downloaded!');
      };
      videoEl.currentTime = 0;
      videoEl.play();
      mediaRecorder.start();
      isRecording = true;
      exportBtn.textContent = '⏹ Stop Rec';
      showToast('Recording graded video... Tap Stop Rec to save');
    } else {
      renderFrame();
      canvas.toBlob((blob) => {
        if (!blob) return showToast('Export failed');
        triggerDownload(blob, 'vortex-cc-edit.png');
        showToast('HD Photo exported!');
      }, 'image/png', 1.0);
    }
  });

  // ===== 11. Initialize App =====
  initIdentityLut();
  loadCustomPresets();
  buildBuiltinLutChips();
  updateLutUI();

  const demo = createDemoCanvas();
  resizeCanvas(demo.width, demo.height);
  uploadTexture(demo);

  buildSliderGroup('lightSliders', SLIDER_GROUPS.light);
  buildSliderGroup('colorSliders', SLIDER_GROUPS.color);
  buildSliderGroup('fxSliders', SLIDER_GROUPS.fx);
  renderCustomPresets();
  renderPresets();
  renderFrame();
  loop();
})();
