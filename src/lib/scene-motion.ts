import type { DeviceKind } from '@/data/mockup-screens';

/**
 * Coreografía de las escenas fijadas de Works (matemática pura, sin DOM).
 * Progreso 0..1 del tramo fijado: entrada [0, enterEnd], reposo [enterEnd, holdEnd], salida [holdEnd, 1].
 */
export const SCENE_PHASES = { enterEnd: 0.35, holdEnd: 0.75 } as const;

/** x/y en unidades de mundo; rotaciones en radianes. */
export type Pose = { x: number; y: number; rotX: number; rotY: number; opacity: number };

export type Slot = { device: DeviceKind; rest: Pose; from: 'left' | 'right' | 'bottom' };

const ENTER_SHIFT_X = 6;
const ENTER_SHIFT_Y = -4;
const ENTER_ROT_Y = 0.35;
const EXIT_SHIFT_Y = 3;
const EXIT_ROT_X = -0.15;

const clamp01 = (v: number) => (v <= 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInCubic = (t: number) => t ** 3;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

export function poseAt(slot: Slot, progress: number): Pose {
  const t = clamp01(Number.isFinite(progress) ? progress : 0);
  const { rest, from } = slot;
  const { enterEnd, holdEnd } = SCENE_PHASES;

  if (t >= enterEnd && t <= holdEnd) return { ...rest };

  if (t < enterEnd) {
    const u = t / enterEnd;
    const k = 1 - easeOutCubic(u); // 1 → fuera, 0 → reposo
    const side = from === 'left' ? -1 : from === 'right' ? 1 : 0;
    return {
      x: rest.x + side * ENTER_SHIFT_X * k,
      y: rest.y + (from === 'bottom' ? ENTER_SHIFT_Y * k : 0),
      rotX: rest.rotX,
      // Giro extra que se resuelve en reposo: revela biseles y reflejos al entrar.
      rotY: rest.rotY + (side === 0 ? 1 : -side) * ENTER_ROT_Y * k,
      opacity: smoothstep(0, 0.6, u),
    };
  }

  const v = (t - holdEnd) / (1 - holdEnd);
  const k = easeInCubic(v);
  return {
    x: rest.x,
    y: rest.y + EXIT_SHIFT_Y * k,
    rotX: rest.rotX + EXIT_ROT_X * k,
    rotY: rest.rotY,
    opacity: 1 - smoothstep(0.4, 1, v),
  };
}

/** 0 cuando el contenedor empieza a fijarse (top = 0) y 1 cuando se suelta (bottom = viewport). */
export function sceneProgress(rect: { top: number; height: number }, viewportH: number): number {
  const range = rect.height - viewportH;
  if (range <= 0) return rect.top <= 0 ? 1 : 0;
  return clamp01(-rect.top / range);
}

/** scrollY absoluto donde el progreso cae en el centro del reposo. */
export function sceneRestScrollY(containerTop: number, containerHeight: number, viewportH: number): number {
  const mid = (SCENE_PHASES.enterEnd + SCENE_PHASES.holdEnd) / 2;
  return containerTop + Math.max(0, containerHeight - viewportH) * mid;
}

/** Medio ancho / medio alto de cada equipo (unidades de mundo), sin girar. */
export const DEVICE_HALF_EXTENTS: Record<DeviceKind, [number, number]> = {
  laptop: [1.52, 1.04],
  tablet: [0.9, 1.24],
  phone: [0.36, 0.75],
};

/**
 * Medio ancho visible de la base de la notebook: el borde frontal avanza 2.1 hacia la cámara y en
 * perspectiva se ve más ancho que la tapa. Los equipos laterales tienen que quedar fuera de este ancho.
 */
export const LAPTOP_BASE_HALF_W = 1.72;

/** Cuánto asoma la base de la notebook por debajo de la tapa y a cada lado, vista desde la cámara. */
const LAPTOP_BASE_FRAME = { below: 0.8, side: 0.33 };

/** Rectángulo (en X/Y del reposo) que la cámara tiene que encuadrar entero. */
export function compositionBounds(slots: Slot[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, floorY = Infinity;
  for (const s of slots) {
    const [hw, hh] = DEVICE_HALF_EXTENTS[s.device];
    floorY = Math.min(floorY, s.rest.y - hh);
    const side = s.device === 'laptop' ? hw + LAPTOP_BASE_FRAME.side : hw;
    const below = s.device === 'laptop' ? hh + LAPTOP_BASE_FRAME.below : hh;
    minX = Math.min(minX, s.rest.x - side);
    maxX = Math.max(maxX, s.rest.x + side);
    minY = Math.min(minY, s.rest.y - below);
    maxY = Math.max(maxY, s.rest.y + hh);
  }
  // floorY: apoyo real de los equipos (sombras de contacto); minY incluye lo que la base asoma en perspectiva.
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, halfW: (maxX - minX) / 2, halfH: (maxY - minY) / 2, minY, floorY };
}

const pose = (x: number, y: number, rotX = 0, rotY = 0): Pose => ({ x, y, rotX, rotY, opacity: 1 });

/** Composiciones de reposo en X/Y. La escala la da el tamaño real de cada equipo. */
const COMPOSITIONS: Record<string, Partial<Record<DeviceKind, Omit<Slot, 'device'>>>> = {
  laptop: { laptop: { rest: pose(0, 0, 0, -0.12), from: 'bottom' } },
  tablet: { tablet: { rest: pose(0, 0, 0, -0.18), from: 'right' } },
  phone: { phone: { rest: pose(0, 0, 0, 0.2), from: 'left' } },
  'laptop+phone': {
    laptop: { rest: pose(0.4, 0.15, 0, -0.1), from: 'bottom' },
    phone: { rest: pose(-1.9, -0.5, 0, 0.25), from: 'left' },
  },
  'laptop+tablet': {
    laptop: { rest: pose(-0.55, 0.15, 0, 0.08), from: 'bottom' },
    tablet: { rest: pose(2.25, -0.2, 0, -0.22), from: 'right' },
  },
  'phone+tablet': {
    tablet: { rest: pose(0.45, 0, 0, -0.18), from: 'right' },
    phone: { rest: pose(-1.05, -0.4, 0, 0.25), from: 'left' },
  },
  'laptop+phone+tablet': {
    laptop: { rest: pose(0, 0.25, 0, -0.04), from: 'bottom' },
    tablet: { rest: pose(2.8, -0.2, 0, -0.24), from: 'right' },
    phone: { rest: pose(-2.3, -0.55, 0, 0.26), from: 'left' },
  },
};

export function slotsFor(devices: DeviceKind[]): Slot[] {
  const unique = [...new Set(devices)];
  const comp = COMPOSITIONS[[...unique].sort().join('+')];
  return unique.map((device, i) => {
    const entry = comp?.[device];
    if (entry) return { device, rest: { ...entry.rest }, from: entry.from };
    // Respaldo: fila centrada en X.
    return { device, rest: pose((i - (unique.length - 1) / 2) * 2.4, 0), from: 'bottom' };
  });
}

/**
 * Recorrido de una captura de página larga dentro de la pantalla: arriba durante la entrada, baja
 * con el scroll a lo largo del reposo y queda abajo en la salida.
 */
export function screenScrollAt(progress: number): number {
  const t = Number.isFinite(progress) ? progress : 0;
  return smoothstep(SCENE_PHASES.enterEnd, SCENE_PHASES.holdEnd, t);
}

/**
 * Versión apilada (móvil): la escena no se fija, así que la pantalla baja mientras la escena cruza el
 * viewport, con su centro del 75 % al 15 % del alto.
 */
export function stackedScreenScroll(top: number, height: number, viewportH: number): number {
  const center = top + height / 2;
  return smoothstep(viewportH * 0.75, viewportH * 0.15, center);
}

/**
 * Ventana vertical de la textura que entra en la pantalla (repeat/offset en UV, flipY de three).
 * Los aspectos son alto/ancho. Si la captura no es más alta que la pantalla, se ve entera.
 */
export function screenWindow(screenAspect: number, imageAspect: number, scroll: number) {
  const repeat = screenAspect / imageAspect;
  if (!(repeat < 1)) return { repeat: 1, offset: 0 };
  return { repeat, offset: (1 - repeat) * (1 - clamp01(scroll)) };
}

const TEXT_SHIFT_PX = 24;

/** Fase del bloque de texto de una escena: misma cronología que los equipos, en px de pantalla. */
export function textPoseAt(progress: number): { opacity: number; y: number } {
  const t = clamp01(Number.isFinite(progress) ? progress : 0);
  const { enterEnd, holdEnd } = SCENE_PHASES;
  if (t >= enterEnd && t <= holdEnd) return { opacity: 1, y: 0 };
  if (t < enterEnd) {
    const u = t / enterEnd;
    return { opacity: smoothstep(0, 0.6, u), y: TEXT_SHIFT_PX * (1 - easeOutCubic(u)) };
  }
  const v = (t - holdEnd) / (1 - holdEnd);
  return { opacity: 1 - smoothstep(0.4, 1, v), y: -TEXT_SHIFT_PX * easeInCubic(v) };
}
