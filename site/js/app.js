const root = document.documentElement;

window.setLogoColors = (shadow, highlight) => {};

let visibilityHandler = null;

const showLogoFallback = (canvas) => {
    canvas.style.display = 'none';
    if (canvas.parentElement.querySelector('.logo-fallback')) return;
    const img = document.createElement('img');
    img.className = 'logo-fallback';
    img.alt = '';
    img.src = window.HeliumPalette
        ? window.HeliumPalette.getCurrentTokens().favicon
        : 'assets/icons/favicon.svg';
    canvas.after(img);
};

const initLogo = () => {
    const canvas = document.getElementById('app-3d');
    if (!canvas) return;

    const oldFallback = canvas.parentElement.querySelector('.logo-fallback');
    if (oldFallback) oldFallback.remove();
    canvas.style.display = '';

    const gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        depth: true,
        powerPreference: 'low-power'
    }) || canvas.getContext('experimental-webgl');
    if (!gl) {
        showLogoFallback(canvas);
        return;
    }

    const vertexShader = `
        attribute vec3 aPos;
        attribute vec3 aNormal;
        uniform mat4 uProjection;
        uniform mat4 uModelView;
        varying vec3 vNormal;
        void main() {
            vNormal = mat3(uModelView) * aNormal;
            gl_Position = uProjection * uModelView * vec4(aPos, 1.0);
        }
    `;

    const fragmentShader = `
        precision mediump float;
        varying vec3 vNormal;
        uniform vec3 uShadowColor;
        uniform vec3 uHighlightColor;
        void main() {
            vec3 n = normalize(vNormal);
            vec3 lightDir = normalize(vec3(0.5, 1.0, 1.0));
            float diff = max(dot(n, lightDir), 0.0);
            vec2 pos = floor(gl_FragCoord.xy);
            float dither = mod(pos.x + pos.y, 2.0);
            float stepDiff = step(0.5, diff + (dither * 0.3 - 0.15));
            gl_FragColor = vec4(mix(uShadowColor, uHighlightColor, stepDiff), 1.0);
        }
    `;

    const compileShader = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
    };

    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertexShader));
    gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragmentShader));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        showLogoFallback(canvas);
        return;
    }
    gl.useProgram(program);

    const buildGeometry = () => {
        const points = [
            [-97.563, 5.399], [24.634, 217.074], [-31.523, 217.601],
            [-64.147, 160.732], [-97.003, 217.297], [-124.906, 217.286],
            [-139.196, 192.596], [-92.386, 112.106], [-125.615, 54.280]
        ].map(([x, y]) => [x * 0.0138, -y * 0.0138]);

        let area = 0;
        for (let i = 0; i < points.length; i++) {
            const p = points[i], q = points[(i + 1) % points.length];
            area += p[0] * q[1] - q[0] * p[1];
        }
        if (area < 0) points.reverse();

        const inTri = (p, a, b, c) => {
            const s1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
            const s2 = (c[0] - b[0]) * (p[1] - b[1]) - (c[1] - b[1]) * (p[0] - b[0]);
            const s3 = (a[0] - c[0]) * (p[1] - c[1]) - (a[1] - c[1]) * (p[0] - c[0]);
            return s1 >= 0 && s2 >= 0 && s3 >= 0;
        };

        const idx = points.map((_, i) => i);
        const tris = [];
        let guard = 0;
        while (idx.length > 3 && guard++ < 100) {
            let clipped = false;
            for (let i = 0; i < idx.length; i++) {
                const ia = idx[(i + idx.length - 1) % idx.length];
                const ib = idx[i];
                const ic = idx[(i + 1) % idx.length];
                const a = points[ia], b = points[ib], c = points[ic];
                const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
                if (cross <= 1e-8) continue;
                let inside = false;
                for (let k = 0; k < idx.length; k++) {
                    const ik = idx[k];
                    if (ik === ia || ik === ib || ik === ic) continue;
                    if (inTri(points[ik], a, b, c)) { inside = true; break; }
                }
                if (inside) continue;
                tris.push(ia, ib, ic);
                idx.splice(i, 1);
                clipped = true;
                break;
            }
            if (!clipped) break;
        }
        if (idx.length === 3) tris.push(idx[0], idx[1], idx[2]);

        const depth = 0.35;
        const verts = [];
        const push = (p, n) => verts.push(p[0], p[1], p[2], n[0], n[1], n[2]);

        for (let arm = 0; arm < 6; arm++) {
            const a = (Math.PI / 3) * arm;
            const c = Math.cos(a), s = Math.sin(a);
            const rot = (p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
            const rn = (n) => [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]];

            for (let t = 0; t < tris.length; t += 3) {
                const ia = tris[t], ib = tris[t + 1], ic = tris[t + 2];
                const a2 = points[ia], b2 = points[ib], c2 = points[ic];
                push(rot([a2[0], a2[1], depth]), rn([0, 0, 1]));
                push(rot([b2[0], b2[1], depth]), rn([0, 0, 1]));
                push(rot([c2[0], c2[1], depth]), rn([0, 0, 1]));
                push(rot([a2[0], a2[1], -depth]), rn([0, 0, -1]));
                push(rot([c2[0], c2[1], -depth]), rn([0, 0, -1]));
                push(rot([b2[0], b2[1], -depth]), rn([0, 0, -1]));
            }

            for (let i = 0; i < points.length; i++) {
                const p = points[i], q = points[(i + 1) % points.length];
                const dx = q[0] - p[0], dy = q[1] - p[1];
                const len = Math.hypot(dx, dy) || 1;
                const n = rn([dy / len, -dx / len, 0]);
                const p0 = rot([p[0], p[1], -depth]);
                const p1 = rot([p[0], p[1], depth]);
                const p2 = rot([q[0], q[1], depth]);
                const q2 = rot([q[0], q[1], -depth]);
                push(p0, n); push(p1, n); push(p2, n);
                push(p0, n); push(p2, n); push(q2, n);
            }
        }
        return new Float32Array(verts);
    };

    const geometry = buildGeometry();
    const vertexCount = geometry.length / 6;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(program, 'aPos');
    const aNormal = gl.getAttribLocation(program, 'aNormal');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aNormal);
    gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 24, 12);

    const uProjection = gl.getUniformLocation(program, 'uProjection');
    const uModelView = gl.getUniformLocation(program, 'uModelView');
    const uShadowColor = gl.getUniformLocation(program, 'uShadowColor');
    const uHighlightColor = gl.getUniformLocation(program, 'uHighlightColor');

    const initialTokens = window.HeliumPalette
        ? window.HeliumPalette.getCurrentTokens()
        : { logoShadow: [1, 1, 1], logoHighlight: [1, 1, 1] };

    const reduceMotion = window.matchMedia
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    let targetShadow = [...initialTokens.logoShadow];
    let targetHighlight = [...initialTokens.logoHighlight];
    let draw = () => {};

    window.setLogoColors = (shadow, highlight) => {
        targetShadow = shadow;
        targetHighlight = highlight;
        if (reduceMotion) draw();
    };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = 64 * dpr;
    canvas.height = 64 * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);

    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    const fov = Math.PI / 4;
    const near = 0.1, far = 100;
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    const projection = new Float32Array([
        f, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
    ]);
    gl.uniformMatrix4fv(uProjection, false, projection);

    const speedX = 0.0003;
    const speedY = 0.0005;
    const rotationAnchor = Date.now();
    const modelView = new Float32Array(16);
    let running = true;
    let frameId = 0;

    draw = () => {
        const totalElapsed = reduceMotion ? 0 : Date.now() - rotationAnchor;
        const rx = (totalElapsed * speedX) % (Math.PI * 2);
        const ry = (totalElapsed * speedY) % (Math.PI * 2);
        const sa = Math.sin(rx), ca = Math.cos(rx);
        const sb = Math.sin(ry), cb = Math.cos(ry);

        modelView.set([
            cb, sa * sb, -ca * sb, 0,
            0, ca, sa, 0,
            sb, -sa * cb, ca * cb, 0,
            0, 0, -10, 1
        ]);

        gl.uniform3f(uShadowColor, targetShadow[0], targetShadow[1], targetShadow[2]);
        gl.uniform3f(uHighlightColor, targetHighlight[0], targetHighlight[1], targetHighlight[2]);

        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(uModelView, false, modelView);
        gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
    };

    draw();

    const loop = () => {
        if (!running || reduceMotion) return;
        draw();
        frameId = requestAnimationFrame(loop);
    };
    if (!reduceMotion) frameId = requestAnimationFrame(loop);

    canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        running = false;
        cancelAnimationFrame(frameId);
        showLogoFallback(canvas);
    }, { once: true });
    canvas.addEventListener('webglcontextrestored', () => initLogo(), { once: true });

    if (visibilityHandler) document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = () => {
        if (document.hidden) {
            running = false;
            cancelAnimationFrame(frameId);
        } else if (!running) {
            running = true;
            if (!reduceMotion) frameId = requestAnimationFrame(loop);
        }
    };
    document.addEventListener('visibilitychange', visibilityHandler);
};

const initClock = () => {
    const clockEl = document.getElementById('clock');
    const dateEl = document.getElementById('date');
    let lastRenderKey = '';

    const updateClock = () => {
        const now = new Date();
        const hours = now.getHours() % 12 || 12;
        const hStr = String(hours);
        const mStr = String(now.getMinutes()).padStart(2, '0');
        const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
        const renderKey = `${hStr}:${mStr}:${dateStr}`;
        if (renderKey === lastRenderKey) return;
        lastRenderKey = renderKey;

        if (clockEl) {
            clockEl.replaceChildren();
            clockEl.append(document.createTextNode(hStr));

            const colon = document.createElement('span');
            colon.className = 'colon';
            colon.textContent = ':';
            clockEl.append(colon);
            clockEl.append(document.createTextNode(mStr));
        }

        if (dateEl) dateEl.textContent = dateStr;
    };

    const schedule = () => {
        const now = new Date();
        const delay = 60000 - now.getSeconds() * 1000 - now.getMilliseconds();
        setTimeout(() => {
            updateClock();
            schedule();
        }, delay);
    };

    updateClock();
    schedule();
};

const initLinks = () => {
    const linkContainer = document.getElementById('link-container');
    if (!linkContainer) return;

    const sites = ((window.CONFIG && window.CONFIG.links) || [])
        .filter((site) => site && site.url && site.name);

    linkContainer.replaceChildren();

    sites.forEach((site) => {
        const row = document.createElement('div');
        row.className = 'link';

        const a = document.createElement('a');
        a.href = site.url;

        const label = document.createElement('span');
        label.className = 'label';
        label.textContent = site.name;
        a.append(label);

        row.append(a);
        linkContainer.append(row);
    });
};

const initPalette = () => {
    if (!window.HeliumPalette) return;
    window.HeliumPalette.refresh().then((tokens) => {
        if (tokens && window.setLogoColors) {
            window.setLogoColors(tokens.logoShadow, tokens.logoHighlight);
        }
    });
};

const start = () => {
    initLogo();
    initPalette();
    initClock();
    initLinks();
};

if (document.getElementById('app-3d') && document.getElementById('link-container')) {
    start();
} else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
} else {
    start();
}
