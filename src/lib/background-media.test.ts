import { expect, it } from 'vitest';
import { grainTileCssPx, pickBackgroundSrc } from './background-media';

it('elige resolución por píxeles físicos', () => {
  expect(pickBackgroundSrc(375, 3)).toBe('/images/bg_720.mp4');
  expect(pickBackgroundSrc(1280, 1)).toBe('/images/bg_720.mp4');
  expect(pickBackgroundSrc(1536, 1.25)).toBe('/images/bg_1080.mp4');
});

it('grano: un píxel de la tesela por píxel físico', () => {
  expect(grainTileCssPx(1)).toBe(320);
  expect(grainTileCssPx(1.25)).toBe(256);
  expect(grainTileCssPx(1.5)).toBeCloseTo(213.333, 3);
  expect(grainTileCssPx(2)).toBe(160);
});
it('grano: en pantallas de 3x o más, dos píxeles físicos (uno solo sería invisible)', () => {
  expect(grainTileCssPx(3) * 3).toBeCloseTo(640, 6);
  expect(grainTileCssPx(4) * 4).toBeCloseTo(640, 6);
});
it('grano: DPR inválido cae a 1', () => {
  expect(grainTileCssPx(0)).toBe(320);
  expect(grainTileCssPx(Number.NaN)).toBe(320);
});
