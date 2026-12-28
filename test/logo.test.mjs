import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const appSource = fs.readFileSync(new URL('../site/js/app.js', import.meta.url), 'utf8');
const paletteSource = fs.readFileSync(new URL('../site/js/palette.js', import.meta.url), 'utf8');
const faviconSource = fs.readFileSync(new URL('../site/assets/icons/favicon.svg', import.meta.url), 'utf8');

const parsePoints = (text) => [...text.matchAll(/\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/g)]
    .map((match) => [Number(match[1]), Number(match[2])]);

test('3D logo points, palette favicon path and static favicon describe one shape', () => {
    const appBlock = appSource.match(/const points = \[([\s\S]*?)\]\.map\(/);
    assert.ok(appBlock, 'app.js should define the logo points');
    const rawPoints = parsePoints(appBlock[1]);

    const pathMatch = paletteSource.match(/const NIXOS_ARM_PATH = '([^']+)'/);
    assert.ok(pathMatch, 'palette.js should define the arm path');
    const palettePath = pathMatch[1];
    const pathPoints = [...palettePath.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)]
        .map((match) => [Number(match[1]), Number(match[2])]);

    const staticPaths = [...faviconSource.matchAll(/\bd="([^"]+)"/g)].map((match) => match[1]);
    assert.ok(staticPaths.length > 0, 'favicon.svg should contain the arm path');
    assert.ok(staticPaths.every((path) => path === palettePath), 'favicon.svg path should match palette.js');

    assert.equal(rawPoints.length, 9);
    assert.equal(pathPoints.length, 9);

    const [[x0, y0], [x1, y1], [x2, y2]] = rawPoints;
    const [[u0, v0], [u1, v1], [u2, v2]] = pathPoints;
    const det = (x0 - x2) * (y1 - y2) - (x1 - x2) * (y0 - y2);
    const a = ((u0 - u2) * (y1 - y2) - (u1 - u2) * (y0 - y2)) / det;
    const b = ((x0 - x2) * (u1 - u2) - (x1 - x2) * (u0 - u2)) / det;
    const c = u0 - a * x0 - b * y0;
    const d = ((v0 - v2) * (y1 - y2) - (v1 - v2) * (y0 - y2)) / det;
    const e = ((x0 - x2) * (v1 - v2) - (x1 - x2) * (v0 - v2)) / det;
    const f = v0 - d * x0 - e * y0;

    rawPoints.forEach(([x, y], i) => {
        const u = a * x + b * y + c;
        const v = d * x + e * y + f;
        assert.ok(Math.abs(u - pathPoints[i][0]) <= 0.02, `point ${i} x should match`);
        assert.ok(Math.abs(v - pathPoints[i][1]) <= 0.02, `point ${i} y should match`);
    });
});
