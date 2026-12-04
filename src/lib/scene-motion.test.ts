import { expect, it } from 'vitest';
import { poseAt, sceneProgress, sceneRestScrollY, slotsFor, SCENE_PHASES } from './scene-motion';

const slot = slotsFor(['laptop', 'phone'])[1];

it('entra desde fuera y con opacidad 0', () => {
  const p = poseAt(slot, 0);
  expect(p.opacity).toBe(0);
  expect(Math.abs(p.x - slot.rest.x) + Math.abs(p.y - slot.rest.y)).toBeGreaterThan(2);
});
it('reposo exacto en todo el tramo de hold', () => {
  for (const t of [SCENE_PHASES.enterEnd, 0.5, SCENE_PHASES.holdEnd]) expect(poseAt(slot, t)).toEqual(slot.rest);
});
it('sale con opacidad 0 al final', () => {
  expect(poseAt(slot, 1).opacity).toBe(0);
});
it('recorta el progreso fuera de rango (fling / salto)', () => {
  expect(poseAt(slot, -3)).toEqual(poseAt(slot, 0));
  expect(poseAt(slot, 7)).toEqual(poseAt(slot, 1));
});
it('sceneProgress mapea el tramo fijado a 0..1', () => {
  expect(sceneProgress({ top: 0, height: 2200 }, 1000)).toBe(0);
  expect(sceneProgress({ top: -1200, height: 2200 }, 1000)).toBe(1);
  expect(sceneProgress({ top: -600, height: 2200 }, 1000)).toBeCloseTo(0.5);
  expect(sceneProgress({ top: 500, height: 2200 }, 1000)).toBe(0);
});
it('sceneRestScrollY cae en el centro del reposo', () => {
  expect(sceneRestScrollY(3000, 2200, 1000)).toBeCloseTo(3000 + 1200 * 0.55);
});
it('slotsFor da un slot por equipo y composiciones distintas', () => {
  expect(slotsFor(['laptop']).length).toBe(1);
  expect(slotsFor(['laptop', 'tablet', 'phone']).map((s) => s.device)).toEqual(['laptop', 'tablet', 'phone']);
});

it('textPoseAt: el texto entra desde abajo, reposa nítido y sale hacia arriba', async () => {
  const { textPoseAt } = await import('./scene-motion');
  expect(textPoseAt(0)).toEqual({ opacity: 0, y: 24 });
  expect(textPoseAt(0.5)).toEqual({ opacity: 1, y: 0 });
  expect(textPoseAt(1)).toEqual({ opacity: 0, y: -24 });
  expect(textPoseAt(-2)).toEqual(textPoseAt(0));
});

it('en reposo, ningún equipo lateral se superpone con la base de la notebook', async () => {
  const { DEVICE_HALF_EXTENTS, LAPTOP_BASE_HALF_W } = await import('./scene-motion');
  const combos: ('laptop' | 'tablet' | 'phone')[][] = [
    ['laptop', 'tablet'],
    ['laptop', 'phone'],
    ['laptop', 'tablet', 'phone'],
  ];
  for (const combo of combos) {
    const slots = slotsFor(combo);
    const laptop = slots.find((s) => s.device === 'laptop')!;
    for (const s of slots.filter((s) => s.device !== 'laptop')) {
      // Medio ancho proyectado del equipo girado en Y.
      const half = DEVICE_HALF_EXTENTS[s.device][0] * Math.cos(s.rest.rotY);
      const gap = Math.abs(s.rest.x - laptop.rest.x) - half - LAPTOP_BASE_HALF_W;
      expect(gap, `${combo.join('+')}: ${s.device}`).toBeGreaterThanOrEqual(0.15);
    }
  }
});

it('screenScrollAt: arriba al entrar, recorre la página en el reposo y queda abajo al salir', async () => {
  const { screenScrollAt } = await import('./scene-motion');
  expect(screenScrollAt(0)).toBe(0);
  expect(screenScrollAt(SCENE_PHASES.enterEnd)).toBe(0);
  const mid = (SCENE_PHASES.enterEnd + SCENE_PHASES.holdEnd) / 2;
  expect(screenScrollAt(mid)).toBeCloseTo(0.5, 5);
  expect(screenScrollAt(SCENE_PHASES.holdEnd)).toBe(1);
  expect(screenScrollAt(1)).toBe(1);
  expect(screenScrollAt(Number.NaN)).toBe(0);
});

it('screenWindow: ventana del alto de la pantalla que baja por una captura larga', async () => {
  const { screenWindow } = await import('./scene-motion');
  // Pantalla 16:10 (alto/ancho 0.625) sobre una captura 2.5 veces más alta.
  expect(screenWindow(0.625, 1.5625, 0)).toEqual({ repeat: 0.4, offset: 0.6 }); // arriba
  expect(screenWindow(0.625, 1.5625, 1)).toEqual({ repeat: 0.4, offset: 0 }); // abajo
  expect(screenWindow(0.625, 1.5625, 0.5).offset).toBeCloseTo(0.3, 10);
  // Captura del mismo formato (o más baja): se muestra entera, sin desplazamiento.
  expect(screenWindow(0.625, 0.625, 0.7)).toEqual({ repeat: 1, offset: 0 });
  expect(screenWindow(0.625, 0.5, 0.7)).toEqual({ repeat: 1, offset: 0 });
});

it('stackedScreenScroll: en móvil la pantalla baja mientras la escena cruza el viewport', async () => {
  const { stackedScreenScroll } = await import('./scene-motion');
  const vh = 800;
  const h = 400;
  // Centro de la escena al 75 % del alto: arriba; al 15 %: abajo; en medio, a la mitad.
  expect(stackedScreenScroll(vh * 0.75 - h / 2, h, vh)).toBe(0);
  expect(stackedScreenScroll(vh * 0.15 - h / 2, h, vh)).toBe(1);
  expect(stackedScreenScroll(vh * 0.45 - h / 2, h, vh)).toBeCloseTo(0.5, 5);
  expect(stackedScreenScroll(vh * 2, h, vh)).toBe(0);
  expect(stackedScreenScroll(-vh * 2, h, vh)).toBe(1);
});

it('compositionBounds encuadra la base de la notebook, que asoma por debajo y a los lados de la tapa', async () => {
  const { compositionBounds, DEVICE_HALF_EXTENTS } = await import('./scene-motion');
  const [laptop] = slotsFor(['laptop']);
  const b = compositionBounds([laptop]);
  const [hw, hh] = DEVICE_HALF_EXTENTS.laptop;
  // La base proyectada baja ~0.75 por debajo de la tapa y se ve más ancha que ella.
  expect(b.minY).toBeLessThanOrEqual(laptop.rest.y - hh - 0.75);
  expect(b.halfW).toBeGreaterThanOrEqual(hw + 0.3);
  // Otros equipos se encuadran con su tamaño real.
  const [phone] = slotsFor(['phone']);
  expect(compositionBounds([phone]).minY).toBeCloseTo(phone.rest.y - DEVICE_HALF_EXTENTS.phone[1], 10);
});
