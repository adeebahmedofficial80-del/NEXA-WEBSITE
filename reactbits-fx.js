/* ================================================================
   NEXA AI — REACT BITS ANIMATION, SHADER & MICRO-INTERACTION ENGINE
   reactbits-fx.js
   Adapted from React Bits (https://reactbits.dev/) into zero-React
   WebGL2, Canvas2D, and spring-physics modules:
   - Backgrounds: Aurora (WebGL2 OKLab), Threads (WebGL2 Perlin),
                  DotGrid (WebGL2 spring + shockwave), Particles (WebGL2 3D)
   - Text: BlurText, SplitText, DecryptedText, ShinyText, GradientText, CountUp
   - Components: SpotlightCard, BorderGlow, ElectricBorder, GlareHover,
                 MagicBento, Pill/Gooey Nav, Dock Magnification
   - Micro & Animations: ClickSpark, Magnet (spring arbitration),
                         StarBorder, Scroll Progress Hairline
   ================================================================ */

(function () {
    'use strict';

    let rbInitialized = false;

    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

    function compileShader(gl, type, source) {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
        gl.deleteShader(shader);
        return null;
    }

    function linkProgram(gl, vsSrc, fsSrc, attribs) {
        const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
        const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
        const prog = gl.createProgram();
        if (!vs || !fs || !prog) return null;
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        if (attribs) {
            attribs.forEach(([idx, name]) => gl.bindAttribLocation(prog, idx, name));
        }
        gl.linkProgram(prog);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            gl.deleteProgram(prog);
            return null;
        }
        const uniforms = {};
        const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < count; i++) {
            const info = gl.getActiveUniform(prog, i);
            if (info) {
                uniforms[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(prog, info.name);
            }
        }
        return { program: prog, uniforms };
    }

    /* ------------------------------------------------------------
       1. BACKGROUND: AURORA (WebGL2 OKLab Perlin Shader — Hero)
       ------------------------------------------------------------ */
    function mountAurora(container, options = {}) {
        if (!container) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'rb-bg-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        container.appendChild(canvas);

        const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
        if (!gl) return;

        const VERTEX = `#version 300 es
        in vec2 aPosition;
        void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }`;

        const FRAGMENT = `#version 300 es
        precision highp float;
        uniform vec2 uResolution;
        uniform float uTime;
        uniform vec3 uStops[4];
        uniform int uStopCount;
        uniform float uAmplitude;
        uniform float uBlend;
        uniform float uHeight;
        uniform float uGlow;
        uniform float uBrightness;
        uniform vec3 uPointer;
        out vec4 outColor;

        vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
        float snoise(vec2 v) {
          const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
          vec2 i = floor(v + dot(v, C.yy));
          vec2 x0 = v - i + dot(i, C.xx);
          vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
          vec4 x12 = x0.xyxy + C.xxzz;
          x12.xy -= i1;
          i = mod(i, 289.0);
          vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
          vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
          m = m * m; m = m * m;
          vec3 x = 2.0 * fract(p * C.www) - 1.0;
          vec3 h = abs(x) - 0.5;
          vec3 ox = floor(x + 0.5);
          vec3 a0 = x - ox;
          m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
          vec3 g;
          g.x = a0.x * x0.x + h.x * x0.y;
          g.yz = a0.yz * x12.xz + h.yz * x12.yw;
          return 130.0 * dot(m, g);
        }
        float smootherstep(float a, float b, float x) {
          float t = clamp((x - a) / (b - a), 0.0, 1.0);
          return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
        }
        vec3 oklabToLinear(vec3 c) {
          float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
          float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
          float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
          l = l*l*l; m = m*m*m; s = s*s*s;
          return vec3(
            4.0767416621*l - 3.3077115913*m + 0.2309699292*s,
            -1.2684380046*l + 2.6097574011*m - 0.3413193965*s,
            -0.0041960863*l - 0.7034186147*m + 1.7076147010*s
          );
        }
        vec3 toSrgb(vec3 c) {
          c = clamp(c, 0.0, 1.0);
          return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        }
        vec3 ramp(float t) {
          float x = clamp(t, 0.0, 1.0) * float(uStopCount - 1);
          int i = int(min(floor(x), float(uStopCount - 2)));
          float f = smoothstep(0.0, 1.0, x - float(i));
          vec3 lch = mix(uStops[i], uStops[i + 1], f);
          return toSrgb(oklabToLinear(vec3(lch.x, lch.y * cos(lch.z), lch.y * sin(lch.z))));
        }
        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        void main() {
          vec2 frag = gl_FragCoord.xy;
          float y = 1.0 - frag.y / uResolution.y;
          float u = frag.x / uResolution.x;
          float X = (frag.x - uResolution.x * 0.5) / uResolution.y;
          float t = uTime;
          float reach = uPointer.z * exp(-pow((X - uPointer.x) / 0.4, 2.0));
          vec3 glow = vec3(0.0);
          float cover = 0.0;
          for (int k = 0; k < 2; k++) {
            float layer = float(k);
            float seed = layer * 13.7;
            float pace = t * (1.0 - layer * 0.18);
            float warp = snoise(vec2(X * 0.45 + pace * 0.02 + seed, pace * 0.05 + seed));
            float wave = snoise(vec2(X * 0.75 + warp * 0.35 - pace * 0.03 + seed, pace * 0.07 - seed)) * 0.72
              + snoise(vec2(X * 1.6 + warp * 0.5 + pace * 0.04 - seed, pace * 0.1 + seed * 0.5)) * 0.28;
            float hem = uHeight + layer * 0.08 + wave * 0.16 * uAmplitude + reach * 0.08;
            float soft = (0.05 + uBlend * 0.16) * (1.0 + layer * 0.9);
            float rise = hem - y;
            float body = pow(smootherstep(-soft - uGlow * 0.14, 0.28 + soft * 0.6, rise), 1.5 + uGlow * 0.6);
            float lobes = 0.86 + 0.14 * snoise(vec2(X * 0.9 - pace * 0.025 + seed, y * 0.3 + pace * 0.04));
            float alpha = clamp(body * lobes * (k == 0 ? 1.0 : 0.42), 0.0, 1.0);
            vec3 tint = ramp(u + 0.06 * sin(pace * 0.08 + layer * 2.3) + layer * 0.12);
            glow = 1.0 - (1.0 - glow) * (1.0 - tint * alpha);
            cover = 1.0 - (1.0 - cover) * (1.0 - alpha);
          }
          glow *= uBrightness;
          float dither = (hash(frag) - 0.5) / 255.0;
          outColor = vec4(glow + dither, clamp(cover + dither, 0.0, 1.0));
        }`;

        const prog = linkProgram(gl, VERTEX, FRAGMENT, [[0, 'aPosition']]);
        if (!prog) return;
        const u = prog.uniforms;

        const vao = gl.createVertexArray();
        const buf = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

        // Nexa OKLCH palette: #00E5FF -> #3B82F6 -> #8B5CF6 -> #00E5FF
        const stops = new Float32Array([
            0.84, 0.15, 3.45,
            0.62, 0.19, 4.55,
            0.56, 0.24, 5.10,
            0.84, 0.15, 3.45
        ]);

        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        let visible = true;
        let raf = 0;
        let clock = 0;
        let last = 0;
        const ptr = { x: 0, y: 0.5, reach: 0, inside: false };

        const resize = () => {
            const w = Math.max(1, container.clientWidth);
            const h = Math.max(1, container.clientHeight);
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        };

        const frame = now => {
            raf = 0;
            if (!visible || document.hidden) return;
            const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.016;
            last = now;
            if (!reduce) clock += dt * (options.speed ?? 0.9);

            const follow = 1 - Math.exp(-dt / 0.5);
            ptr.reach += ((ptr.inside && !reduce ? 1 : 0) - ptr.reach) * follow;

            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.useProgram(prog.program);
            gl.bindVertexArray(vao);
            gl.uniform2f(u.uResolution, canvas.width, canvas.height);
            gl.uniform1f(u.uTime, clock);
            gl.uniform3fv(u.uStops, stops);
            gl.uniform1i(u.uStopCount, 4);
            gl.uniform1f(u.uAmplitude, 1.05);
            gl.uniform1f(u.uBlend, 0.58);
            gl.uniform1f(u.uHeight, 0.52);
            gl.uniform1f(u.uGlow, 0.72);
            gl.uniform1f(u.uBrightness, 0.85);
            gl.uniform3f(u.uPointer, ptr.x, ptr.y, ptr.reach);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (!reduce) raf = requestAnimationFrame(frame);
        };

        const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };

        window.addEventListener('pointermove', e => {
            const rect = container.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            ptr.inside = px >= 0 && py >= 0 && px <= rect.width && py <= rect.height;
            if (ptr.inside) {
                ptr.x = (px - rect.width / 2) / Math.max(1, rect.height);
                ptr.y = py / Math.max(1, rect.height);
            }
        }, { passive: true });

        new ResizeObserver(() => { resize(); wake(); }).observe(container);
        new IntersectionObserver(entries => {
            visible = entries.some(en => en.isIntersecting);
            if (visible) { last = 0; wake(); }
        }).observe(container);

        resize();
        wake();
    }

    /* ------------------------------------------------------------
       2. BACKGROUND: THREADS (WebGL2 Instanced Perlin Ribbon Shader)
       ------------------------------------------------------------ */
    function mountThreads(container) {
        if (!container) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'rb-bg-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        container.appendChild(canvas);

        const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
        if (!gl) return;

        const VS = `#version 300 es
        precision highp float;
        in vec2 aPoint;
        uniform float uTime;
        uniform vec2 uResolution;
        uniform vec2 uMouse;
        uniform float uCount;
        out float vEdge;
        out float vBand;
        out float vDraw;
        out float vAlpha;
        out float vIndex;

        float Perlin2D(vec2 P) {
          vec2 Pi = floor(P);
          vec4 Pf = P.xyxy - vec4(Pi, Pi + 1.0);
          vec4 Pt = vec4(Pi.xy, Pi.xy + 1.0);
          Pt = Pt - floor(Pt * (1.0 / 71.0)) * 71.0;
          Pt += vec2(26.0, 161.0).xyxy;
          Pt *= Pt;
          Pt = Pt.xzxz * Pt.yyww;
          vec4 hx = fract(Pt * (1.0 / 951.135664));
          vec4 hy = fract(Pt * (1.0 / 642.949883));
          vec4 gx = hx - 0.49999;
          vec4 gy = hy - 0.49999;
          vec4 gr = inversesqrt(gx*gx + gy*gy) * (gx * Pf.xzxz + gy * Pf.yyww) * 1.41421356;
          vec2 b = Pf.xy*Pf.xy*Pf.xy*(Pf.xy*(Pf.xy*6.0 - 15.0) + 10.0);
          vec4 b2 = vec4(b, 1.0 - b);
          return dot(gr, b2.zxzx * b2.wwyy);
        }

        void main() {
          float perc = float(gl_InstanceID) / uCount;
          float x = aPoint.x;
          float pixel = 1.0 / max(uResolution.x, uResolution.y);
          float amp = smoothstep(0.08 + perc * 0.25, 0.78, x) * 0.42 * (1.0 + (uMouse.y - 0.5) * 0.3);
          float ts = uTime * 0.12 + (uMouse.x - 0.5) * 0.45;
          float n = mix(
            Perlin2D(vec2(ts * 2.2, (x * 1.6 + perc) * 2.4)),
            Perlin2D(vec2(ts * 3.1, (x * 1.6 + ts) * 3.2)) / 1.5,
            x * 0.35
          );
          float y = 0.5 + (perc - 0.5) * 0.34 + n * 0.5 * amp;
          vec2 local = vec2((x - 0.5) * uResolution.x * 1.08, (y - 0.5) * uResolution.y * 0.85);
          float band = (2.2 * pixel * (1.0 - perc * 0.5) + 6.0 * pixel * perc) * uResolution.y * 0.8;
          float draw = max(band, 1.0);
          local.y += aPoint.y * draw;
          gl_Position = vec4(local / (uResolution * 0.5), 0.0, 1.0);
          vEdge = aPoint.y * draw;
          vBand = band;
          vDraw = draw;
          vAlpha = (1.0 - smoothstep(0.0, 1.0, pow(perc, 0.4)) * 0.55) * 0.5;
          vIndex = perc;
        }`;

        const FS = `#version 300 es
        precision highp float;
        in float vEdge;
        in float vBand;
        in float vDraw;
        in float vAlpha;
        in float vIndex;
        out vec4 outColor;
        void main() {
          float cov = (1.0 - smoothstep(0.0, vDraw, abs(vEdge))) * (vBand / vDraw) * vAlpha;
          vec3 col = mix(vec3(0.0, 0.9, 1.0), vec3(0.55, 0.36, 0.96), vIndex);
          outColor = vec4(col * cov, cov);
        }`;

        const prog = linkProgram(gl, VS, FS, [[0, 'aPoint']]);
        if (!prog) return;
        const u = prog.uniforms;

        const SEGS = 120;
        const COUNT = 28;
        const verts = new Float32Array((SEGS + 1) * 4);
        for (let i = 0; i <= SEGS; i++) {
            const x = i / SEGS;
            const o = i * 4;
            verts[o] = x; verts[o + 1] = -1;
            verts[o + 2] = x; verts[o + 3] = 1;
        }
        const vao = gl.createVertexArray();
        const buf = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        let visible = false;
        let raf = 0;
        let t = 0;
        let last = 0;
        const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

        const resize = () => {
            const w = Math.max(1, container.clientWidth);
            const h = Math.max(1, container.clientHeight);
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        };

        const frame = now => {
            raf = 0;
            if (!visible || document.hidden) return;
            const dt = last ? clamp((now - last) / 1000, 0.001, 0.05) : 0.016;
            last = now;
            if (!reduce) t += dt;
            mouse.x += (mouse.tx - mouse.x) * 0.06;
            mouse.y += (mouse.ty - mouse.y) * 0.06;

            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.useProgram(prog.program);
            gl.bindVertexArray(vao);
            gl.uniform1f(u.uTime, t);
            gl.uniform2f(u.uResolution, canvas.width, canvas.height);
            gl.uniform2f(u.uMouse, mouse.x, mouse.y);
            gl.uniform1f(u.uCount, COUNT);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGS + 1) * 2, COUNT);
            if (!reduce) raf = requestAnimationFrame(frame);
        };

        const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); };

        window.addEventListener('pointermove', e => {
            const rect = container.getBoundingClientRect();
            if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
                mouse.tx = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
                mouse.ty = clamp(1 - (e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
            }
        }, { passive: true });

        new ResizeObserver(() => { resize(); wake(); }).observe(container);
        new IntersectionObserver(entries => {
            visible = entries.some(en => en.isIntersecting);
            if (visible) { last = 0; wake(); }
        }).observe(container);

        resize();
    }

    /* ------------------------------------------------------------
       3. BACKGROUND: DOT GRID (Canvas2D Spring Physics + Click Shockwave)
       ------------------------------------------------------------ */
    function mountDotGrid(container) {
        if (!container) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'rb-bg-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        container.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        let dots = [];
        let w = 1, h = 1;
        let visible = false;
        let raf = 0;
        const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, lastX: 0, lastY: 0 };

        const buildGrid = () => {
            const gap = window.innerWidth < 768 ? 34 : 28;
            w = Math.max(1, container.clientWidth);
            h = Math.max(1, container.clientHeight);
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

            dots = [];
            const cols = Math.floor(w / gap);
            const rows = Math.floor(h / gap);
            const ox = (w - (cols - 1) * gap) * 0.5;
            const oy = (h - (rows - 1) * gap) * 0.5;
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    dots.push({ bx: ox + c * gap, by: oy + r * gap, x: 0, y: 0, vx: 0, vy: 0, energy: 0 });
                }
            }
        };

        const render = () => {
            raf = 0;
            if (!visible || document.hidden) return;
            ctx.clearRect(0, 0, w, h);

            let moving = false;
            for (let i = 0; i < dots.length; i++) {
                const d = dots[i];
                const dx = d.bx - ptr.x;
                const dy = d.by - ptr.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 130 && !reduce) {
                    const f = (1 - dist / 130);
                    d.vx += (dx / Math.max(1, dist)) * f * 1.4 + ptr.vx * f * 0.04;
                    d.vy += (dy / Math.max(1, dist)) * f * 1.4 + ptr.vy * f * 0.04;
                    d.energy = Math.max(d.energy, f);
                    moving = true;
                }
                d.vx += -d.x * 0.09;
                d.vy += -d.y * 0.09;
                d.vx *= 0.84;
                d.vy *= 0.84;
                d.x += d.vx;
                d.y += d.vy;
                d.energy *= 0.92;
                if (Math.abs(d.x) > 0.05 || Math.abs(d.y) > 0.05 || d.energy > 0.01) moving = true;

                const e = clamp(d.energy, 0, 1);
                const r = 1.3 + e * 1.8;
                ctx.fillStyle = e > 0.05
                    ? `rgba(0, 229, 255, ${(0.22 + e * 0.7).toFixed(2)})`
                    : 'rgba(148, 163, 184, 0.18)';
                ctx.beginPath();
                ctx.arc(d.bx + d.x, d.by + d.y, r, 0, Math.PI * 2);
                ctx.fill();
            }
            ptr.vx *= 0.7;
            ptr.vy *= 0.7;
            if (moving && !reduce) raf = requestAnimationFrame(render);
        };

        const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(render); };

        window.addEventListener('pointermove', e => {
            const rect = container.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            if (px >= 0 && py >= 0 && px <= rect.width && py <= rect.height) {
                ptr.vx = clamp(px - ptr.lastX, -35, 35);
                ptr.vy = clamp(py - ptr.lastY, -35, 35);
                ptr.lastX = px;
                ptr.lastY = py;
                ptr.x = px;
                ptr.y = py;
                wake();
            } else {
                ptr.x = -9999; ptr.y = -9999;
            }
        }, { passive: true });

        window.addEventListener('click', e => {
            if (!visible || reduce) return;
            const rect = container.getBoundingClientRect();
            const cx = e.clientX - rect.left;
            const cy = e.clientY - rect.top;
            if (cx < 0 || cy < 0 || cx > rect.width || cy > rect.height) return;
            for (let i = 0; i < dots.length; i++) {
                const d = dots[i];
                const dx = d.bx - cx;
                const dy = d.by - cy;
                const dist = Math.hypot(dx, dy);
                if (dist < 260) {
                    const push = (1 - dist / 260) * 14;
                    d.vx += (dx / Math.max(1, dist)) * push;
                    d.vy += (dy / Math.max(1, dist)) * push;
                    d.energy = 1;
                }
            }
            wake();
        }, { passive: true });

        new ResizeObserver(() => { buildGrid(); wake(); }).observe(container);
        new IntersectionObserver(entries => {
            visible = entries.some(en => en.isIntersecting);
            if (visible) wake();
        }).observe(container);

        buildGrid();
    }

    /* ------------------------------------------------------------
       4. BACKGROUND: PARTICLES (3D Interactive Starfield + Click Bursts)
       ------------------------------------------------------------ */
    function mountParticles(container) {
        if (!container) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'rb-bg-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        container.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        let w = 1, h = 1;
        let visible = false;
        let raf = 0;
        const palette = ['#00E5FF', '#3B82F6', '#8B5CF6', '#E2E8F0'];
        const count = window.innerWidth < 768 ? 45 : 95;
        const pts = Array.from({ length: count }, (_, i) => ({
            x: (Math.random() - 0.5) * 2,
            y: (Math.random() - 0.5) * 2,
            z: Math.random() * 1.6 + 0.3,
            vx: (Math.random() - 0.5) * 0.0008,
            vy: -0.0004 - Math.random() * 0.0009,
            r: 0.9 + Math.random() * 1.9,
            phase: Math.random() * Math.PI * 2,
            color: palette[i % palette.length]
        }));
        const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

        const resize = () => {
            w = Math.max(1, container.clientWidth);
            h = Math.max(1, container.clientHeight);
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const render = now => {
            raf = 0;
            if (!visible || document.hidden) return;
            ctx.clearRect(0, 0, w, h);
            ptr.x += (ptr.tx - ptr.x) * 0.06;
            ptr.y += (ptr.ty - ptr.y) * 0.06;

            for (let i = 0; i < pts.length; i++) {
                const p = pts[i];
                if (!reduce) {
                    p.x += p.vx;
                    p.y += p.vy;
                    if (p.y < -1.1) p.y = 1.1;
                    if (p.x < -1.1) p.x = 1.1;
                    if (p.x > 1.1) p.x = -1.1;
                }
                const sx = w * 0.5 + (p.x + ptr.x * (0.12 / p.z)) * (w * 0.5);
                const sy = h * 0.5 + (p.y + ptr.y * (0.12 / p.z)) * (h * 0.5);
                const twinkle = 0.35 + 0.5 * Math.sin(now * 0.002 + p.phase);
                ctx.globalAlpha = clamp(twinkle / p.z, 0.12, 0.85);
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(sx, sy, p.r / p.z, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            if (!reduce) raf = requestAnimationFrame(render);
        };

        const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(render); };

        window.addEventListener('pointermove', e => {
            const rect = container.getBoundingClientRect();
            if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
                ptr.tx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
                ptr.ty = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
            }
        }, { passive: true });

        new ResizeObserver(() => { resize(); wake(); }).observe(container);
        new IntersectionObserver(entries => {
            visible = entries.some(en => en.isIntersecting);
            if (visible) wake();
        }).observe(container);

        resize();
    }

    /* ------------------------------------------------------------
       5. MICRO: CLICKSPARK (Canvas2D Global Radial Spark Bursts)
       ------------------------------------------------------------ */
    function initClickSpark() {
        const host = document.getElementById('officialSite');
        if (!host) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'rb-clickspark-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        host.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        const colors = ['#00E5FF', '#3B82F6', '#8B5CF6', '#FFFFFF'];
        const bursts = [];
        let raf = 0;

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(window.innerWidth * dpr);
            canvas.height = Math.round(window.innerHeight * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        window.addEventListener('resize', resize, { passive: true });
        resize();

        const draw = now => {
            raf = 0;
            ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
            const dur = reduce ? 260 : 520;
            for (let b = bursts.length - 1; b >= 0; b--) {
                const burst = bursts[b];
                const elapsed = now - burst.t;
                const p = elapsed / dur;
                if (p >= 1) {
                    bursts.splice(b, 1);
                    continue;
                }
                const ease = 1 - Math.pow(1 - p, 3);
                const fade = 1 - p * p;
                ctx.strokeStyle = burst.color;
                ctx.lineCap = 'round';
                ctx.lineWidth = 2;
                ctx.globalAlpha = fade;
                for (let i = 0; i < burst.sparks.length; i++) {
                    const s = burst.sparks[i];
                    const dist = s.radius * ease;
                    const len = s.size * Math.pow(1 - p, 1.4);
                    const x1 = burst.x + Math.cos(s.angle) * dist;
                    const y1 = burst.y + Math.sin(s.angle) * dist;
                    const x2 = burst.x + Math.cos(s.angle) * (dist + Math.max(0.5, len));
                    const y2 = burst.y + Math.sin(s.angle) * (dist + Math.max(0.5, len));
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }
            }
            ctx.globalAlpha = 1;
            if (bursts.length) raf = requestAnimationFrame(draw);
        };

        host.addEventListener('click', e => {
            const count = 9;
            const sparks = [];
            const offset = Math.random() * Math.PI * 2;
            for (let i = 0; i < count; i++) {
                sparks.push({
                    angle: offset + (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
                    radius: 26 + Math.random() * 14,
                    size: 9 + Math.random() * 6
                });
            }
            bursts.push({
                x: e.clientX,
                y: e.clientY,
                t: performance.now(),
                color: colors[Math.floor(Math.random() * colors.length)],
                sparks
            });
            if (bursts.length > 24) bursts.shift();
            if (!raf) raf = requestAnimationFrame(draw);
        }, { passive: true });
    }

    /* ------------------------------------------------------------
       6. TEXT ANIMATIONS: BlurText, SplitText, DecryptedText, CountUp
       ------------------------------------------------------------ */
    function initTextAnimations() {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

        // A. BlurText on Section Titles & Hero Statement
        const blurTargets = [
            document.getElementById('heroStatement'),
            ...document.querySelectorAll('.nx-section-title')
        ].filter(Boolean);

        const wrapBlurWords = el => {
            if (el.dataset.rbBlurDone) return;
            el.dataset.rbBlurDone = '1';
            const processNode = node => {
                if (node.nodeType === Node.TEXT_NODE) {
                    const parts = node.textContent.split(/(\s+)/);
                    const frag = document.createDocumentFragment();
                    parts.forEach(part => {
                        if (!part) return;
                        if (/^\s+$/.test(part)) {
                            frag.appendChild(document.createTextNode(part));
                        } else {
                            const span = document.createElement('span');
                            span.className = 'rb-blur-word';
                            span.textContent = part;
                            frag.appendChild(span);
                        }
                    });
                    node.parentNode.replaceChild(frag, node);
                } else if (node.nodeType === Node.ELEMENT_NODE && node.tagName !== 'BR') {
                    Array.from(node.childNodes).forEach(processNode);
                }
            };
            Array.from(el.childNodes).forEach(processNode);
            el.querySelectorAll('.rb-blur-word').forEach((w, idx) => {
                w.style.transitionDelay = `${Math.min(idx * 55, 520)}ms`;
            });
            if (reduce) el.classList.add('rb-blur-in');
        };

        blurTargets.forEach(wrapBlurWords);

        // B. Hero Title: Preserve custom SVG geometric wordmark or apply SplitText
        const heroTitle = document.getElementById('heroTitle');
        if (heroTitle && !heroTitle.dataset.rbSplitDone) {
            heroTitle.dataset.rbSplitDone = '1';
            const glyphs = heroTitle.querySelectorAll('.nx-wordmark__glyph');
            if (glyphs.length) {
                glyphs.forEach((glyph, idx) => {
                    try {
                        const len = typeof glyph.getTotalLength === 'function' ? Math.ceil(glyph.getTotalLength()) : 160;
                        if (!reduce) {
                            glyph.style.strokeDasharray = `${len}`;
                            glyph.style.strokeDashoffset = `${len}`;
                            glyph.style.opacity = '0';
                            glyph.style.transition = `stroke-dashoffset 0.9s cubic-bezier(0.22, 1, 0.36, 1) ${idx * 75}ms, opacity 0.45s ease ${idx * 75}ms`;
                        }
                    } catch (_) {}
                });
                requestAnimationFrame(() => {
                    glyphs.forEach(glyph => {
                        glyph.style.strokeDashoffset = '0';
                        glyph.style.opacity = '1';
                    });
                });
            } else {
                const txt = heroTitle.textContent.trim();
                heroTitle.textContent = '';
                Array.from(txt).forEach((ch, idx) => {
                    const span = document.createElement('span');
                    span.className = ch === ' ' ? 'rb-split-char' : 'rb-split-char rb-split-char--grad';
                    span.textContent = ch === ' ' ? '\u00A0' : ch;
                    span.style.transitionDelay = `${idx * 45}ms`;
                    heroTitle.appendChild(span);
                });
                requestAnimationFrame(() => heroTitle.classList.add('rb-split-in'));
            }
        }

        // ShinyText on Hero Statement
        const heroStmt = document.getElementById('heroStatement');
        if (heroStmt) {
            heroStmt.querySelectorAll('.rb-blur-word').forEach(w => w.classList.add('rb-shiny-text'));
        }

        // C. DecryptedText on Eyebrow Labels & Spec Numbers
        const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789+/#&';
        const runDecrypt = el => {
            if (reduce || el.dataset.rbDecrypting === '1') return;
            const finalText = el.dataset.rbOrig || el.textContent;
            el.dataset.rbOrig = finalText;
            el.dataset.rbDecrypting = '1';
            el.classList.add('rb-decrypt', 'rb-decrypt--scrambling');
            let step = 0;
            const total = Math.min(18, Math.max(10, Math.floor(finalText.length * 0.85)));
            const timer = setInterval(() => {
                step++;
                const revealCount = Math.floor((step / total) * finalText.length);
                let out = '';
                for (let i = 0; i < finalText.length; i++) {
                    const c = finalText[i];
                    if (c === ' ' || i < revealCount) {
                        out += c;
                    } else {
                        out += CHARS[Math.floor(Math.random() * CHARS.length)];
                    }
                }
                el.textContent = out;
                if (step >= total) {
                    clearInterval(timer);
                    el.textContent = finalText;
                    el.dataset.rbDecrypting = '0';
                    el.classList.remove('rb-decrypt--scrambling');
                }
            }, 34);
        };

        const decryptEls = [
            ...document.querySelectorAll('.nx-label'),
            ...document.querySelectorAll('.nx-spec-card__num')
        ];
        decryptEls.forEach(el => {
            el.dataset.rbOrig = el.textContent;
            el.addEventListener('mouseenter', () => runDecrypt(el));
        });

        // D. CountUp on Stats & Tier Prices
        const countTargets = [
            ...document.querySelectorAll('.nx-company__stat-val'),
            ...document.querySelectorAll('.nx-tier__amount')
        ];
        const animateCountUp = el => {
            if (reduce || el.dataset.rbCountDone) return;
            el.dataset.rbCountDone = '1';
            const raw = el.textContent.trim();
            const m = /^([\d,]+)(.*)$/.exec(raw);
            if (!m) return;
            const target = parseInt(m[1].replace(/,/g, ''), 10);
            const suffix = m[2] || '';
            const useCommas = m[1].includes(',');
            if (!Number.isFinite(target) || target <= 0) return;
            const start = performance.now();
            const dur = 1100;
            const tick = now => {
                const p = clamp((now - start) / dur, 0, 1);
                const ease = 1 - Math.pow(1 - p, 4);
                const val = Math.round(target * ease);
                el.textContent = (useCommas ? val.toLocaleString('en-IN') : String(val)) + suffix;
                if (p < 1) requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        };

        // IntersectionObserver + Scroll Catch-Up so BlurText/DecryptedText/CountUp NEVER stick invisible on fast scroll
        const activateElement = el => {
            if (el.dataset.rbBlurDone && !el.classList.contains('rb-blur-in')) {
                el.classList.add('rb-blur-in');
            }
            if (el.dataset.rbOrig !== undefined && !el.dataset.rbDecryptedOnce) {
                el.dataset.rbDecryptedOnce = '1';
                runDecrypt(el);
            }
            if (el.classList.contains('nx-company__stat-val') || el.classList.contains('nx-tier__amount')) {
                animateCountUp(el);
            }
        };

        const io = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                activateElement(entry.target);
                io.unobserve(entry.target);
            });
        }, { threshold: 0, rootMargin: '120px 0px 120px 0px' });

        const allObserved = [...new Set([...blurTargets, ...decryptEls, ...countTargets])];
        allObserved.forEach(el => io.observe(el));

        const revealInOrAboveView = () => {
            const limit = window.innerHeight + 120;
            allObserved.forEach(el => {
                const r = el.getBoundingClientRect();
                if (r.width === 0 && r.height === 0) return;
                if (r.top <= limit) {
                    activateElement(el);
                    io.unobserve(el);
                }
            });
        };
        window.addEventListener('scroll', revealInOrAboveView, { passive: true });
        requestAnimationFrame(revealInOrAboveView);
        setTimeout(revealInOrAboveView, 250);
    }

    /* ------------------------------------------------------------
       7. COMPONENTS: SpotlightCard, BorderGlow, ElectricBorder, GlareHover, MagicBento
       ------------------------------------------------------------ */
    function initCardsAndBorders() {
        const spotlightSelectors = [
            '.nx-spec-card',
            '.nx-intent-step__card',
            '.nx-arch-card',
            '.nx-usecase',
            '.nx-hub-item',
            '.nx-privacy-card',
            '.nx-inv-card',
            '.nx-guardrails__box',
            '.nx-company__stat',
            '.nx-hub-dash__item'
        ];

        const spotCards = document.querySelectorAll(spotlightSelectors.join(','));
        spotCards.forEach(card => {
            if (card.classList.contains('rb-spotlight')) return;
            card.classList.add('rb-spotlight');
            const light = document.createElement('span');
            light.className = 'rb-spotlight__light';
            const edge = document.createElement('span');
            edge.className = 'rb-spotlight__edge';
            card.prepend(edge);
            card.prepend(light);

            card.addEventListener('pointermove', e => {
                const rect = card.getBoundingClientRect();
                card.style.setProperty('--rb-sx', `${(e.clientX - rect.left).toFixed(1)}px`);
                card.style.setProperty('--rb-sy', `${(e.clientY - rect.top).toFixed(1)}px`);
                card.style.setProperty('--rb-sa', '1');
            }, { passive: true });

            card.addEventListener('pointerleave', () => {
                card.style.setProperty('--rb-sa', '0');
            }, { passive: true });
        });

        // BorderGlow on Tier Cards & Room Video Player
        document.querySelectorAll('.nx-tier, #nexaVideoPlayer').forEach(el => {
            if (el.classList.contains('rb-border-glow')) return;
            el.classList.add('rb-border-glow');
            const rim = document.createElement('span');
            rim.className = 'rb-border-glow__rim';
            el.appendChild(rim);

            el.addEventListener('pointermove', e => {
                const rect = el.getBoundingClientRect();
                const cx = rect.left + rect.width * 0.5;
                const cy = rect.top + rect.height * 0.5;
                const deg = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI) + 90;
                el.style.setProperty('--cursor-angle', `${deg.toFixed(1)}deg`);
                el.style.setProperty('--edge-proximity', '1');
            }, { passive: true });

            el.addEventListener('pointerleave', () => {
                el.style.setProperty('--edge-proximity', '0');
            }, { passive: true });
        });

        // ElectricBorder Canvas Perimeter on Featured Tier ("Nexa Plus")
        const featuredTier = document.querySelector('.nx-tier--featured');
        if (featuredTier && !featuredTier.querySelector('.rb-electric-canvas')) {
            const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
            featuredTier.classList.add('rb-electric-wrap');
            const canvas = document.createElement('canvas');
            canvas.className = 'rb-electric-canvas';
            canvas.setAttribute('aria-hidden', 'true');
            featuredTier.appendChild(canvas);
            const ctx = canvas.getContext('2d');
            if (ctx) {
                let visible = false;
                let raf = 0;
                const draw = now => {
                    raf = 0;
                    if (!visible || document.hidden) return;
                    const w = featuredTier.clientWidth;
                    const h = featuredTier.clientHeight;
                    if (w <= 20 || h <= 20) return;
                    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
                    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
                        canvas.width = Math.round(w * dpr);
                        canvas.height = Math.round(h * dpr);
                    }
                    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
                    ctx.clearRect(0, 0, w, h);

                    const t = now * 0.0022;
                    const pad = 2;
                    const r = 24;
                    const x0 = pad, y0 = pad, bw = w - pad * 2, bh = h - pad * 2;
                    const iw = bw - r * 2, ih = bh - r * 2;
                    const arcLen = Math.PI * r * 0.5;
                    const perim = 2 * (iw + ih) + 4 * arcLen;
                    const steps = 180;

                    ctx.save();
                    ctx.beginPath();
                    for (let i = 0; i <= steps; i++) {
                        let s = (i / steps) * perim;
                        let px, py, nx, ny;
                        if (s < iw) {
                            px = x0 + r + s; py = y0; nx = 0; ny = -1;
                        } else if ((s -= iw) < arcLen) {
                            const a = -Math.PI * 0.5 + (s / arcLen) * (Math.PI * 0.5);
                            nx = Math.cos(a); ny = Math.sin(a);
                            px = x0 + bw - r + nx * r; py = y0 + r + ny * r;
                        } else if ((s -= arcLen) < ih) {
                            px = x0 + bw; py = y0 + r + s; nx = 1; ny = 0;
                        } else if ((s -= ih) < arcLen) {
                            const a = (s / arcLen) * (Math.PI * 0.5);
                            nx = Math.cos(a); ny = Math.sin(a);
                            px = x0 + bw - r + nx * r; py = y0 + bh - r + ny * r;
                        } else if ((s -= arcLen) < iw) {
                            px = x0 + bw - r - s; py = y0 + bh; nx = 0; ny = 1;
                        } else if ((s -= iw) < arcLen) {
                            const a = Math.PI * 0.5 + (s / arcLen) * (Math.PI * 0.5);
                            nx = Math.cos(a); ny = Math.sin(a);
                            px = x0 + r + nx * r; py = y0 + bh - r + ny * r;
                        } else if ((s -= arcLen) < ih) {
                            px = x0; py = y0 + bh - r - s; nx = -1; ny = 0;
                        } else {
                            s -= ih;
                            const a = Math.PI + (s / arcLen) * (Math.PI * 0.5);
                            nx = Math.cos(a); ny = Math.sin(a);
                            px = x0 + r + nx * r; py = y0 + r + ny * r;
                        }
                        const jitter = reduce ? 0 :
                            (Math.sin((i / steps) * Math.PI * 16 + t * 2.4) * 1.1 + Math.cos((i / steps) * Math.PI * 28 - t * 3.5) * 0.7);
                        const vx = px + nx * jitter;
                        const vy = py + ny * jitter;
                        if (i === 0) ctx.moveTo(vx, vy);
                        else ctx.lineTo(vx, vy);
                    }
                    ctx.closePath();
                    const grad = ctx.createLinearGradient(0, 0, w, h);
                    grad.addColorStop(0, 'rgba(0, 229, 255, 0.85)');
                    grad.addColorStop(0.5, 'rgba(139, 92, 246, 0.95)');
                    grad.addColorStop(1, 'rgba(0, 229, 255, 0.85)');
                    ctx.strokeStyle = grad;
                    ctx.lineWidth = 1.5;
                    ctx.shadowColor = 'rgba(0, 229, 255, 0.7)';
                    ctx.shadowBlur = 9;
                    ctx.stroke();
                    ctx.restore();

                    if (!reduce) raf = requestAnimationFrame(draw);
                };
                new IntersectionObserver(entries => {
                    visible = entries.some(en => en.isIntersecting);
                    if (visible && !raf) raf = requestAnimationFrame(draw);
                }).observe(featuredTier);
            }
        }

        // GlareHover on Hardware Studio Display & UseCases Grid MagicBento
        const productDisplay = document.getElementById('productDisplay');
        if (productDisplay && !productDisplay.classList.contains('rb-glare')) {
            productDisplay.classList.add('rb-glare');
            const sweep = document.createElement('span');
            sweep.className = 'rb-glare-sweep';
            productDisplay.appendChild(sweep);
        }
        const usecasesGrid = document.querySelector('.nx-usecases__grid');
        if (usecasesGrid) usecasesGrid.classList.add('rb-bento-grid');
    }

    /* ------------------------------------------------------------
       8. MICRO: Magnet (Spring Arbitration), StarBorder, PillNav, Dock, ScrollBar
       ------------------------------------------------------------ */
    function initMicroInteractions() {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

        // A. StarBorder on primary CTAs
        ['#btnHeroExplore', '#commandBtn', '#btnExploreHub', '#ctaRequestBtn'].forEach(sel => {
            const el = document.querySelector(sel);
            if (el) el.classList.add('rb-star-btn');
        });

        // B. Magnet spring physics on buttons
        const magnetTargets = document.querySelectorAll('#btnHeroExplore, #btnHeroSeeAction, #commandBtn, #btnExploreHub, #ctaRequestBtn, #ctaReplayBtn, #navCtaBtn');
        if (!reduce && window.matchMedia('(hover: hover)').matches) {
            const entries = Array.from(magnetTargets).map(el => ({
                el, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0
            }));
            let raf = 0;

            const step = () => {
                raf = 0;
                let alive = false;
                entries.forEach(item => {
                    const fx = (item.tx - item.x) * 0.16;
                    const fy = (item.ty - item.y) * 0.16;
                    item.vx = (item.vx + fx) * 0.76;
                    item.vy = (item.vy + fy) * 0.76;
                    item.x += item.vx;
                    item.y += item.vy;
                    if (Math.abs(item.x) > 0.05 || Math.abs(item.y) > 0.05 || Math.abs(item.tx) > 0.05 || Math.abs(item.ty) > 0.05) {
                        item.el.style.transform = `translate3d(${item.x.toFixed(2)}px, ${item.y.toFixed(2)}px, 0)`;
                        alive = true;
                    } else if (item.x !== 0 || item.y !== 0) {
                        item.x = 0; item.y = 0;
                        item.el.style.transform = '';
                    }
                });
                if (alive) raf = requestAnimationFrame(step);
            };

            window.addEventListener('pointermove', e => {
                let any = false;
                entries.forEach(item => {
                    const r = item.el.getBoundingClientRect();
                    if (r.width === 0 || r.height === 0) return;
                    const cx = r.left + r.width * 0.5;
                    const cy = r.top + r.height * 0.5;
                    const dx = e.clientX - cx;
                    const dy = e.clientY - cy;
                    const outside = Math.hypot(Math.max(0, Math.abs(dx) - r.width * 0.5), Math.max(0, Math.abs(dy) - r.height * 0.5));
                    if (outside < 70) {
                        item.tx = clamp(dx * 0.22, -12, 12);
                        item.ty = clamp(dy * 0.22, -8, 8);
                        any = true;
                    } else {
                        if (item.tx !== 0 || item.ty !== 0) any = true;
                        item.tx = 0;
                        item.ty = 0;
                    }
                });
                if (any && !raf) raf = requestAnimationFrame(step);
            }, { passive: true });
        }

        // C. Dock Magnification on Hardware Perspective Switcher & Emotion Mood Strip
        const attachDock = (containerSel, itemSel) => {
            const container = document.querySelector(containerSel);
            if (!container || reduce || !window.matchMedia('(hover: hover)').matches) return;
            const items = Array.from(container.querySelectorAll(itemSel));
            items.forEach(it => it.classList.add('rb-dock-item'));
            container.addEventListener('pointermove', e => {
                items.forEach(it => {
                    const r = it.getBoundingClientRect();
                    const dist = Math.abs(e.clientX - (r.left + r.width * 0.5));
                    const prox = Math.max(0, 1 - dist / 150);
                    const scale = 1 + prox * 0.08;
                    const ty = -prox * 4;
                    it.style.transform = `translateY(${ty.toFixed(1)}px) scale(${scale.toFixed(3)})`;
                });
            }, { passive: true });
            container.addEventListener('pointerleave', () => {
                items.forEach(it => { it.style.transform = ''; });
            }, { passive: true });
        };
        attachDock('#productViewSwitcher', '.nx-product__view-btn');
        attachDock('.nx-emotion-grid', '.nx-emotion-pill');

        // D. Sliding Pill Nav & Top Scroll Progress Hairline
        const navLinksWrap = document.getElementById('navLinks');
        if (navLinksWrap && !navLinksWrap.querySelector('.rb-nav-pill')) {
            const pill = document.createElement('span');
            pill.className = 'rb-nav-pill';
            navLinksWrap.prepend(pill);
            const links = navLinksWrap.querySelectorAll('.nx-nav__link');
            const movePill = target => {
                const wr = navLinksWrap.getBoundingClientRect();
                const tr = target.getBoundingClientRect();
                pill.style.width = `${tr.width.toFixed(1)}px`;
                pill.style.transform = `translate3d(${(tr.left - wr.left).toFixed(1)}px, -50%, 0)`;
                pill.style.opacity = '1';
            };
            links.forEach(link => {
                link.addEventListener('mouseenter', () => movePill(link));
                link.addEventListener('focus', () => movePill(link));
            });
            navLinksWrap.addEventListener('mouseleave', () => { pill.style.opacity = '0'; });
        }

        const nav = document.getElementById('nexaNav');
        if (nav && !nav.querySelector('.rb-scroll-progress')) {
            const bar = document.createElement('div');
            bar.className = 'rb-scroll-progress';
            nav.appendChild(bar);
            const updateProgress = () => {
                const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
                const pct = clamp((window.scrollY / max) * 100, 0, 100);
                bar.style.width = `${pct.toFixed(2)}%`;
            };
            window.addEventListener('scroll', updateProgress, { passive: true });
            updateProgress();
        }
    }

    /* ------------------------------------------------------------
       9. SCROLL-REACTIVE KINETIC SPINE MOTION (Section 05: Intent -> Action)
       ------------------------------------------------------------ */
    function initIntentSpineMotion() {
        const section = document.getElementById('intentActionSection');
        const pipeline = document.getElementById('intentPipeline');
        const track = pipeline?.querySelector('.nx-intent__track');
        if (!section || !pipeline || !track || track.querySelector('.rb-spine-canvas')) return;

        const stepEls = Array.from(pipeline.querySelectorAll('.nx-intent-step'));
        const markerEls = stepEls.map(s => s.querySelector('.nx-intent-step__marker') || s);
        if (stepEls.length < 2) return;

        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
        track.classList.add('nx-intent__track--canvas');

        const canvas = document.createElement('canvas');
        canvas.className = 'rb-spine-canvas';
        track.appendChild(canvas);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let visible = true;
        let raf = 0;
        let activeIdx = -1;
        let smoothY = null;
        const ripples = [];

        const spawnRipple = (y, now) => {
            if (!reduce && typeof y === 'number') {
                ripples.push({ y, start: now });
            }
        };

        const applyActiveStep = (idx, now) => {
            if (idx === activeIdx) return;
            activeIdx = idx;
            stepEls.forEach((el, i) => {
                el.classList.toggle('nx-intent-step--active', i === idx);
                el.classList.toggle('nx-intent-step--passed', i < idx);
            });
            if (now) {
                const trackRect = track.getBoundingClientRect();
                const mRect = markerEls[idx].getBoundingClientRect();
                spawnRipple((mRect.top + mRect.height * 0.5) - trackRect.top, now);
            }
        };

        const measure = () => {
            const trackRect = track.getBoundingClientRect();
            const localY = [];
            const viewY = [];
            for (let i = 0; i < markerEls.length; i++) {
                const r = markerEls[i].getBoundingClientRect();
                const cy = r.top + r.height * 0.5;
                viewY.push(cy);
                localY.push(cy - trackRect.top);
            }

            const focalY = window.innerHeight * 0.56;
            const last = localY.length - 1;
            let targetY = localY[0];
            let continuous = 0;

            if (focalY <= viewY[0]) {
                targetY = localY[0];
                continuous = 0;
            } else if (focalY >= viewY[last]) {
                targetY = localY[last];
                continuous = last;
            } else {
                for (let i = 0; i < last; i++) {
                    if (focalY >= viewY[i] && focalY <= viewY[i + 1]) {
                        const span = Math.max(1, viewY[i + 1] - viewY[i]);
                        const segT = clamp((focalY - viewY[i]) / span, 0, 1);
                        targetY = localY[i] + (localY[i + 1] - localY[i]) * segT;
                        continuous = i + segT;
                        break;
                    }
                }
            }

            const nextIdx = clamp(Math.floor(continuous + 0.42), 0, last);
            return { w: trackRect.width, h: trackRect.height, localY, targetY, nextIdx };
        };

        const draw = (now) => {
            raf = 0;
            if (!visible || document.hidden) return;

            const m = measure();
            if (m.w <= 4 || m.h <= 20) {
                if (!reduce) raf = requestAnimationFrame(draw);
                return;
            }

            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const pw = Math.round(m.w * dpr);
            const ph = Math.round(m.h * dpr);
            if (canvas.width !== pw || canvas.height !== ph) {
                canvas.width = pw;
                canvas.height = ph;
            }

            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, m.w, m.h);

            if (smoothY === null || reduce) {
                smoothY = m.targetY;
            } else {
                smoothY += (m.targetY - smoothY) * 0.16;
                if (Math.abs(m.targetY - smoothY) < 0.25) smoothY = m.targetY;
            }

            applyActiveStep(m.nextIdx, now);

            const cx = m.w * 0.5;
            const yStart = m.localY[0];
            const yEnd = m.localY[m.localY.length - 1];
            const beamY = clamp(smoothY, yStart, yEnd);
            const t = now * 0.001;

            // 1. Base architectural rail & micro telemetry ticks
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(cx, yStart);
            ctx.lineTo(cx, yEnd);
            ctx.stroke();

            for (let y = yStart + 16; y < yEnd - 12; y += 16) {
                let nearNode = false;
                for (let k = 0; k < m.localY.length; k++) {
                    if (Math.abs(y - m.localY[k]) < 32) {
                        nearNode = true;
                        break;
                    }
                }
                if (nearNode) continue;

                const lit = y <= beamY;
                const halfLen = lit ? 5.5 : 3.5;
                ctx.strokeStyle = lit ? 'rgba(0, 229, 255, 0.35)' : 'rgba(255, 255, 255, 0.09)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(cx - halfLen, y);
                ctx.lineTo(cx + halfLen, y);
                ctx.stroke();
            }
            ctx.restore();

            // 2. Active luminous spine core + dual weaving harmonic strands (from 01 down to beamY)
            if (beamY > yStart + 1) {
                const spineGrad = ctx.createLinearGradient(0, yStart, 0, yEnd);
                spineGrad.addColorStop(0, '#00E5FF');
                spineGrad.addColorStop(0.55, '#3B82F6');
                spineGrad.addColorStop(1, '#8B5CF6');

                // Dual harmonic filaments weaving smoothly between node badges
                if (!reduce) {
                    const stepPx = 4;
                    const waveEnv = (y) => {
                        let minD = 999;
                        for (let k = 0; k < m.localY.length; k++) {
                            const d = Math.abs(y - m.localY[k]);
                            if (d < minD) minD = d;
                        }
                        const nodeEnv = clamp((minD - 24) / 26, 0, 1);
                        const headEnv = clamp((beamY - y) / 22, 0, 1);
                        return nodeEnv * headEnv;
                    };

                    const drawStrand = (phase, strokeStyle) => {
                        ctx.save();
                        ctx.strokeStyle = strokeStyle;
                        ctx.lineWidth = 1.25;
                        ctx.beginPath();
                        for (let y = yStart; y <= beamY; y += stepPx) {
                            const env = waveEnv(y);
                            const x = cx + Math.sin(y * 0.055 - t * 2.5 + phase) * 9.5 * env;
                            if (y === yStart) ctx.moveTo(x, y);
                            else ctx.lineTo(x, y);
                        }
                        ctx.lineTo(cx, beamY);
                        ctx.stroke();
                        ctx.restore();
                    };

                    drawStrand(0, 'rgba(0, 229, 255, 0.5)');
                    drawStrand(Math.PI, 'rgba(139, 92, 246, 0.45)');
                }

                // Glowing straight center energy core
                ctx.save();
                ctx.strokeStyle = spineGrad;
                ctx.lineWidth = 2.6;
                ctx.lineCap = 'round';
                ctx.shadowColor = 'rgba(0, 229, 255, 0.65)';
                ctx.shadowBlur = 12;
                ctx.beginPath();
                ctx.moveTo(cx, yStart);
                ctx.lineTo(cx, beamY);
                ctx.stroke();
                ctx.restore();

                // Flowing energy beads traveling downward through lit procedures
                if (!reduce) {
                    const litSpan = beamY - yStart;
                    const period = 110;
                    const offset = (t * 88) % period;
                    for (let p = yStart + offset; p < beamY - 6; p += period) {
                        const fade = clamp((beamY - p) / 24, 0, 1);
                        ctx.save();
                        ctx.fillStyle = `rgba(224, 251, 255, ${(0.85 * fade).toFixed(3)})`;
                        ctx.shadowColor = 'rgba(0, 229, 255, 0.9)';
                        ctx.shadowBlur = 8;
                        ctx.beginPath();
                        ctx.arc(cx, p, 2.2, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.restore();
                    }
                    void litSpan;
                }
            }

            // 3. Travelling photon orb at the active scroll wavefront
            ctx.save();
            const orbGlow = ctx.createRadialGradient(cx, beamY, 0, cx, beamY, 18);
            orbGlow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
            orbGlow.addColorStop(0.28, 'rgba(0, 229, 255, 0.72)');
            orbGlow.addColorStop(0.65, 'rgba(139, 92, 246, 0.28)');
            orbGlow.addColorStop(1, 'rgba(0, 229, 255, 0)');
            ctx.fillStyle = orbGlow;
            ctx.beginPath();
            ctx.arc(cx, beamY, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // 4. Expanding concentric shockwave ripples when crossing step nodes
            for (let i = ripples.length - 1; i >= 0; i--) {
                const rp = ripples[i];
                const age = (now - rp.start) / 680;
                if (age >= 1) {
                    ripples.splice(i, 1);
                    continue;
                }
                const ease = 1 - Math.pow(1 - age, 3);
                const radius = 26 + ease * 16;
                const alpha = (1 - ease) * 0.75;
                ctx.save();
                ctx.strokeStyle = `rgba(0, 229, 255, ${alpha.toFixed(3)})`;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.arc(cx, rp.y, radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }

            if (!reduce) {
                raf = requestAnimationFrame(draw);
            }
        };

        const scheduleDraw = () => {
            if (!raf && visible) raf = requestAnimationFrame(draw);
        };

        if (typeof IntersectionObserver !== 'undefined') {
            new IntersectionObserver(entries => {
                visible = entries.some(en => en.isIntersecting);
                if (visible) scheduleDraw();
            }, { rootMargin: '120px 0px' }).observe(section);
        }

        window.addEventListener('scroll', scheduleDraw, { passive: true });
        window.addEventListener('resize', scheduleDraw, { passive: true });
        window.addEventListener('nexa:intent-pulse', (e) => {
            const idx = e?.detail?.idx;
            if (typeof idx === 'number' && markerEls[idx]) {
                const trackRect = track.getBoundingClientRect();
                const mRect = markerEls[idx].getBoundingClientRect();
                spawnRipple((mRect.top + mRect.height * 0.5) - trackRect.top, performance.now());
                scheduleDraw();
            }
        });

        scheduleDraw();
    }

    /* ------------------------------------------------------------
       10. MOUNT ALL REACT BITS SYSTEMS ON PHASE 2 ENTRY
       ------------------------------------------------------------ */
    function initReactBitsFX() {
        if (rbInitialized) return;
        rbInitialized = true;

        // 1. Mount clean Background Shaders (Architecture DotGrid + CTA Particles only)
        const archSec = document.getElementById('architectureSection');
        if (archSec) {
            const dotWrap = document.createElement('div');
            dotWrap.className = 'rb-bg-layer rb-dotgrid-layer';
            archSec.prepend(dotWrap);
            mountDotGrid(dotWrap);
        }

        const ctaSec = document.getElementById('ctaSection');
        if (ctaSec) {
            const partWrap = document.createElement('div');
            partWrap.className = 'rb-bg-layer rb-particles-layer';
            ctaSec.prepend(partWrap);
            mountParticles(partWrap);
        }

        // 2. Scroll-Reactive Spine, Text, Card, Micro & Spark engines
        initIntentSpineMotion();
        initTextAnimations();
        initCardsAndBorders();
        initMicroInteractions();
        initClickSpark();
    }

    window.initReactBitsFX = initReactBitsFX;
})();
