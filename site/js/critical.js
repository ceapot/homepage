/* ============================================================
   PROJECT HELIUM - critical.js
   ------------------------------------------------------------
   Two-phase critical rendering engine:
   Phase 1 (in <head>): stamps data-* attributes on <html> synchronously
     before first paint so CSS applies the correct theme and layout tokens.
   Phase 2 (right after <main>): populates the clock, date, links, and
     draws the 3D dither logo frame 1 synchronously BEFORE the browser paints.
   Eliminates both the flash of default theme / clock and the split second
   of empty space / missing components on startup.
   ============================================================ */

(function () {
    'use strict';

    var PREFIX = 'helium_';
    var root = document.documentElement;

    function get(key, fallback) {
        try {
            var raw = localStorage.getItem(PREFIX + key);
            return raw !== null ? JSON.parse(raw) : JSON.parse(fallback);
        } catch (e) {
            return JSON.parse(fallback);
        }
    }

    var VALID_THEMES = ['caroline'];

    var THEME_COLORS = {
        caroline: { shadow: [0.95, 0.51, 0.44], highlight: [0.95, 0.82, 0.75], themeColor: '#1c1213' }
    };

    // ============================================================
    // PHASE 1: Head initialization (stamps data-* attributes on <html>)
    // ============================================================
    if (!root.dataset.criticalPhase1Done) {
        var fallbackTheme = (window.CONFIG && window.CONFIG.theme) || 'caroline';
        var savedTheme = get('theme', JSON.stringify(fallbackTheme));
        if (VALID_THEMES.indexOf(savedTheme) === -1) savedTheme = 'caroline';
        root.dataset.theme = savedTheme;

        var metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme && THEME_COLORS[savedTheme]) {
            metaTheme.setAttribute('content', THEME_COLORS[savedTheme].themeColor);
        }

        var configLayout = (window.CONFIG && window.CONFIG.layout) || {};
        var settings = get('settings_v3', '{}');
        if (!settings || typeof settings !== 'object') settings = {};

        root.dataset.icons       = settings.icons !== undefined ? settings.icons : (configLayout.icons !== undefined ? configLayout.icons : false);
        root.dataset.row         = settings.row !== undefined ? settings.row : (configLayout.row !== undefined ? configLayout.row : true);
        root.dataset.align       = settings.align || configLayout.align || 'left';
        root.dataset.iconAlign   = settings.iconAlign || configLayout.iconAlign || 'text';
        root.dataset.hideClock   = settings.hideClock !== undefined ? settings.hideClock : (configLayout.hideClock || false);
        root.dataset.hideDate    = settings.hideDate !== undefined ? settings.hideDate : (configLayout.hideDate || false);
        root.dataset.hideSeparator = settings.hideSeparator !== undefined ? settings.hideSeparator : (configLayout.hideSeparator || false);
        root.dataset.hideLinks   = settings.hideLinks !== undefined ? settings.hideLinks : (configLayout.hideLinks || false);
        root.dataset.themeView   = settings.themeView === 'dropdown' ? 'dropdown' : (configLayout.themeView === 'dropdown' ? 'dropdown' : 'grid');
        root.dataset.underlineStyle = settings.underlineStyle || configLayout.underlineStyle || 'dither';
        root.dataset.underlineDir   = settings.underlineDir || configLayout.underlineDir || 'center';
        root.dataset.underlineSpeed = settings.underlineSpeed || configLayout.underlineSpeed || 'normal';
        root.dataset.underlineGap   = settings.underlineGap || configLayout.underlineGap || 'normal';
        root.dataset.timeFormat     = settings.timeFormat || configLayout.timeFormat || '12h-noam';
        root.dataset.showSeconds    = (settings.showSeconds !== undefined ? settings.showSeconds : configLayout.showSeconds) ? 'true' : 'false';
        root.dataset.clockStyle     = settings.clockStyle || configLayout.clockStyle || 'sans';
        root.dataset.dateStyle      = settings.dateStyle || configLayout.dateStyle || 'sans';
        root.dataset.clockSize      = settings.clockSize || configLayout.clockSize || 'normal';
        root.dataset.dateFormat     = settings.dateFormat || configLayout.dateFormat || 'full';

        var SESSION_TIMEOUT_MS = 15 * 60 * 1000;
        var now = Date.now();
        var lastActive = Number(get('last_active_time', '0'));
        var navEntry = (window.performance && window.performance.getEntriesByType &&
                        window.performance.getEntriesByType('navigation')[0]);
        var isReload = navEntry ? navEntry.type === 'reload' : false;
        var isNewSession = !lastActive || (now - lastActive > SESSION_TIMEOUT_MS) || isReload;

        root.dataset.session = isNewSession ? 'new' : 'active';
        root.dataset.criticalPhase1Done = 'true';
    }

    // ============================================================
    // PHASE 2: Synchronously render stage components if parsed
    // ============================================================
    if (document.getElementById('clock') || document.getElementById('link-container')) {
        renderClock();
        renderLinks();
        renderLogo();
        root.dataset.ready = 'true';
    }

    function renderClock() {
        var clockEl = document.getElementById('clock');
        var dateEl = document.getElementById('date');
        if (!clockEl && !dateEl) return;

        var now = new Date();
        var timeFormat = root.dataset.timeFormat || '12h-noam';
        var showSeconds = root.dataset.showSeconds === 'true';
        var dateFormat = root.dataset.dateFormat || 'full';

        var hours = now.getHours();
        var ampm = '';

        if (timeFormat === '12h' || timeFormat === '12h-noam') {
            ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12;
            if (hours === 0) hours = 12;
        }

        var hStr = timeFormat === '24h' ? (hours < 10 ? '0' + hours : '' + hours) : '' + hours;
        var min = now.getMinutes();
        var mStr = min < 10 ? '0' + min : '' + min;
        var sec = now.getSeconds();
        var sStr = sec < 10 ? '0' + sec : '' + sec;

        if (clockEl) {
            clockEl.textContent = '';
            clockEl.appendChild(document.createTextNode(hStr));

            var colon = document.createElement('span');
            colon.className = 'colon';
            colon.textContent = ':';
            clockEl.appendChild(colon);
            clockEl.appendChild(document.createTextNode(mStr));

            if (showSeconds) {
                var secSpan = document.createElement('span');
                secSpan.className = 'clock-sec';
                secSpan.textContent = ':' + sStr;
                clockEl.appendChild(secSpan);
            }

            if (timeFormat === '12h') {
                var ampmSpan = document.createElement('span');
                ampmSpan.className = 'clock-ampm';
                ampmSpan.textContent = ampm;
                clockEl.appendChild(ampmSpan);
            }
        }

        if (dateEl) {
            var dateStr = '';
            if (dateFormat === 'short') {
                dateStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
            } else if (dateFormat === 'iso') {
                var y = now.getFullYear();
                var m = now.getMonth() + 1;
                var d = now.getDate();
                dateStr = y + '-' + (m < 10 ? '0' + m : '' + m) + '-' + (d < 10 ? '0' + d : '' + d);
            } else if (dateFormat === 'retro') {
                var d2 = now.getDate();
                var m2 = now.getMonth() + 1;
                var y2 = now.getFullYear();
                var day = now.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase();
                dateStr = (d2 < 10 ? '0' + d2 : '' + d2) + '.' + (m2 < 10 ? '0' + m2 : '' + m2) + '.' + y2 + ' // ' + day;
            } else {
                dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
            }
            dateEl.textContent = dateStr;
        }
    }

    function renderLinks() {
        var linkContainer = document.getElementById('link-container');
        if (!linkContainer || linkContainer.childElementCount > 0) return;

        var sites = get('sites', 'null');
        if (!Array.isArray(sites)) {
            sites = (window.CONFIG && window.CONFIG.links) || [
                { name: 'Youtube', url: 'https://www.youtube.com/' },
                { name: 'Reddit', url: 'https://www.reddit.com/' },
                { name: 'Forums', url: 'https://cracked.st/' },
                { name: 'Anime', url: 'https://reanime.to/' },
                { name: 'Pinterest', url: 'https://in.pinterest.com/' },
                { name: 'Fmhy', url: 'https://fmhy.net', icon: 'fmhy.png' },
                { name: 'Linux', url: 'https://archive.org/details/native-linux-games-collection?tab=collection' },
                { name: 'Cobalt', url: 'https://cobalt.meowing.de/' }
            ];
        }

        var ICON_PREFIX = 'helium_icon-v5:';
        linkContainer.textContent = '';

        sites.forEach(function (site, i) {
            if (!site || !site.url || !site.name) return;
            var row = document.createElement('div');
            row.className = 'link';

            var a = document.createElement('a');
            a.href = site.url;
            if (site.icon) a.dataset.icon = site.icon;

            var cachedIcon = site.icon || null;
            try {
                var origin = new URL(site.url, window.location.href).origin;
                if (!cachedIcon) {
                    var cached = localStorage.getItem(ICON_PREFIX + origin);
                    if (cached) cachedIcon = JSON.parse(cached);
                }
            } catch (e) { }

            var iconEl;
            if (cachedIcon) {
                iconEl = document.createElement('img');
                iconEl.className = 'icon';
                iconEl.src = cachedIcon;
                iconEl.alt = '';
                iconEl.width = 20;
                iconEl.height = 20;
                iconEl.decoding = 'async';
                iconEl.referrerPolicy = 'no-referrer';
            } else {
                iconEl = document.createElement('span');
                iconEl.className = 'icon glyph';
                iconEl.setAttribute('aria-hidden', 'true');
                iconEl.textContent = (site.name && site.name.trim().charAt(0)) || '\u00b7';
            }

            var label = document.createElement('span');
            label.className = 'label';
            label.textContent = site.name;
            a.appendChild(iconEl);
            a.appendChild(label);

            var rm = document.createElement('button');
            rm.className = 'remove';
            rm.type = 'button';
            rm.textContent = '\u00d7';
            rm.dataset.index = i;
            rm.title = 'Remove';
            rm.setAttribute('aria-label', 'Remove ' + site.name);

            row.appendChild(a);
            row.appendChild(rm);
            linkContainer.appendChild(row);
        });
    }

    function renderLogo() {
        var canvas = document.getElementById('app-3d');
        if (!canvas || canvas._glReady) return;

        var gl = canvas.getContext('webgl', {
            alpha: true,
            antialias: false,
            depth: true,
            powerPreference: 'low-power'
        }) || canvas.getContext('experimental-webgl');
        if (!gl) return;

        var vertexShader = 'attribute vec3 aPos; attribute vec3 aNormal; uniform mat4 uProjection; uniform mat4 uModelView; varying vec3 vNormal; void main() { vNormal = mat3(uModelView) * aNormal; gl_Position = uProjection * uModelView * vec4(aPos, 1.0); }';
        var fragmentShader = 'precision mediump float; varying vec3 vNormal; uniform vec3 uShadowColor; uniform vec3 uHighlightColor; void main() { vec3 n = normalize(vNormal); vec3 lightDir = normalize(vec3(0.5, 1.0, 1.0)); float diff = max(dot(n, lightDir), 0.0); vec2 pos = floor(gl_FragCoord.xy); float dither = mod(pos.x + pos.y, 2.0); float stepDiff = step(0.5, diff + (dither * 0.3 - 0.15)); gl_FragColor = vec4(mix(uShadowColor, uHighlightColor, stepDiff), 1.0); }';

        function compileShader(type, src) {
            var s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            return s;
        }

        var prog = gl.createProgram();
        gl.attachShader(prog, compileShader(gl.VERTEX_SHADER, vertexShader));
        gl.attachShader(prog, compileShader(gl.FRAGMENT_SHADER, fragmentShader));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
        gl.useProgram(prog);

        /* NixOS snowflake: one arm polygon extruded in 3D, repeated every 60 degrees. */
        var points = [
            [-97.563, 5.399], [24.634, 217.074], [-31.523, 217.601],
            [-64.147, 160.732], [-97.003, 217.297], [-124.906, 217.286],
            [-139.196, 192.596], [-92.386, 112.106], [-125.615, 54.280]
        ].map(function (p) { return [p[0] * 0.0138, -p[1] * 0.0138]; });

        var area = 0;
        for (var ai = 0; ai < points.length; ai++) {
            var ap = points[ai], aq = points[(ai + 1) % points.length];
            area += ap[0] * aq[1] - aq[0] * ap[1];
        }
        if (area < 0) points.reverse();

        var inTri = function (p, a, b, c) {
            var s1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
            var s2 = (c[0] - b[0]) * (p[1] - b[1]) - (c[1] - b[1]) * (p[0] - b[0]);
            var s3 = (a[0] - c[0]) * (p[1] - c[1]) - (a[1] - c[1]) * (p[0] - c[0]);
            return s1 >= 0 && s2 >= 0 && s3 >= 0;
        };

        var idx = points.map(function (_, i) { return i; });
        var tris = [];
        var guard = 0;
        while (idx.length > 3 && guard++ < 100) {
            var clipped = false;
            for (var ti = 0; ti < idx.length; ti++) {
                var ia = idx[(ti + idx.length - 1) % idx.length];
                var ib = idx[ti];
                var ic = idx[(ti + 1) % idx.length];
                var ta = points[ia], tb = points[ib], tc = points[ic];
                var cross = (tb[0] - ta[0]) * (tc[1] - ta[1]) - (tb[1] - ta[1]) * (tc[0] - ta[0]);
                if (cross <= 1e-8) continue;
                var inside = false;
                for (var k = 0; k < idx.length; k++) {
                    var ik = idx[k];
                    if (ik === ia || ik === ib || ik === ic) continue;
                    if (inTri(points[ik], ta, tb, tc)) { inside = true; break; }
                }
                if (inside) continue;
                tris.push(ia, ib, ic);
                idx.splice(ti, 1);
                clipped = true;
                break;
            }
            if (!clipped) break;
        }
        if (idx.length === 3) tris.push(idx[0], idx[1], idx[2]);

        var depth = 0.35;
        var verts = [];
        var push = function (p, n) { verts.push(p[0], p[1], p[2], n[0], n[1], n[2]); };

        for (var arm = 0; arm < 6; arm++) {
            var ra = (Math.PI / 3) * arm;
            var rc = Math.cos(ra), rs = Math.sin(ra);
            var rot = (function (c, s) {
                return function (p) { return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };
            })(rc, rs);
            var rn = (function (c, s) {
                return function (n) { return [n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]]; };
            })(rc, rs);

            for (var t = 0; t < tris.length; t += 3) {
                var tia = tris[t], tib = tris[t + 1], tic = tris[t + 2];
                var pa = points[tia], pb = points[tib], pc = points[tic];
                push(rot([pa[0], pa[1], depth]), rn([0, 0, 1]));
                push(rot([pb[0], pb[1], depth]), rn([0, 0, 1]));
                push(rot([pc[0], pc[1], depth]), rn([0, 0, 1]));
                push(rot([pa[0], pa[1], -depth]), rn([0, 0, -1]));
                push(rot([pc[0], pc[1], -depth]), rn([0, 0, -1]));
                push(rot([pb[0], pb[1], -depth]), rn([0, 0, -1]));
            }

            for (var pi = 0; pi < points.length; pi++) {
                var pp = points[pi], pq = points[(pi + 1) % points.length];
                var dx = pq[0] - pp[0], dy = pq[1] - pp[1];
                var len = Math.sqrt(dx * dx + dy * dy) || 1;
                var norm = rn([dy / len, -dx / len, 0]);
                var v0 = rot([pp[0], pp[1], -depth]);
                var v1 = rot([pp[0], pp[1], depth]);
                var v2 = rot([pq[0], pq[1], depth]);
                var v3 = rot([pq[0], pq[1], -depth]);
                push(v0, norm); push(v1, norm); push(v2, norm);
                push(v0, norm); push(v2, norm); push(v3, norm);
            }
        }
        var geometry = new Float32Array(verts);
        var vertexCount = geometry.length / 6;

        var buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);

        var aPos = gl.getAttribLocation(prog, 'aPos');
        var aNormal = gl.getAttribLocation(prog, 'aNormal');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
        gl.enableVertexAttribArray(aNormal);
        gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 24, 12);

        var uProjection = gl.getUniformLocation(prog, 'uProjection');
        var uModelView = gl.getUniformLocation(prog, 'uModelView');
        var uShadowColor = gl.getUniformLocation(prog, 'uShadowColor');
        var uHighlightColor = gl.getUniformLocation(prog, 'uHighlightColor');

        var currentTheme = root.dataset.theme || 'caroline';
        var themeData = THEME_COLORS[currentTheme] || THEME_COLORS.caroline;
        var currentShadow = themeData.shadow.slice();
        var currentHighlight = themeData.highlight.slice();
        var targetShadow = themeData.shadow.slice();
        var targetHighlight = themeData.highlight.slice();

        var anim = (window.CONFIG && window.CONFIG.animation) || {};
        var displayScale = anim.scale || 1.5;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = 64 * dpr;
        canvas.height = 64 * dpr;
        root.style.setProperty('--logo-size', (64 * displayScale) + 'px');
        gl.viewport(0, 0, canvas.width, canvas.height);

        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(0, 0, 0, 0);

        var fov = Math.PI / 4, near = 0.1, far = 100;
        var f = 1 / Math.tan(fov / 2);
        var nf = 1 / (near - far);
        var projection = new Float32Array([
            f, 0, 0, 0,
            0, f, 0, 0,
            0, 0, (far + near) * nf, -1,
            0, 0, 2 * far * near * nf, 0
        ]);
        gl.uniformMatrix4fv(uProjection, false, projection);

        var speedX = anim.speedX || 0.0003;
        var speedY = anim.speedY || 0.0005;
        var modelView = new Float32Array(16);
        var rotationAnchor = Number(get('rotation_anchor', '0')) || Date.now();

        function draw() {
            var scale = 1;
            var totalElapsed = Date.now() - rotationAnchor;
            var rx = (totalElapsed * speedX) % (Math.PI * 2);
            var ry = (totalElapsed * speedY) % (Math.PI * 2);
            var sa = Math.sin(rx), ca = Math.cos(rx);
            var sb = Math.sin(ry), cb = Math.cos(ry);

            modelView.set([
                cb * scale, sa * sb * scale, -ca * sb * scale, 0,
                0, ca * scale, sa * scale, 0,
                sb * scale, -sa * cb * scale, ca * cb * scale, 0,
                0, 0, -10, 1
            ]);

            gl.uniform3f(uShadowColor, targetShadow[0], targetShadow[1], targetShadow[2]);
            gl.uniform3f(uHighlightColor, targetHighlight[0], targetHighlight[1], targetHighlight[2]);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.uniformMatrix4fv(uModelView, false, modelView);
            gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
        }

        draw();
        canvas._glReady = true;

        window.__heliumLogo = {
            gl: gl,
            prog: prog,
            draw: draw,
            setColors: function (shadow, highlight, immediate) {
                targetShadow = shadow;
                targetHighlight = highlight;
                if (immediate) {
                    currentShadow = shadow.slice();
                    currentHighlight = highlight.slice();
                }
            }
        };
    }
})();
