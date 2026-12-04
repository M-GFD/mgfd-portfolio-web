// Genera public/images/grain.webp: tesela de grano monocromo y sin costuras para la capa sobre el
// video de fondo (.bg-video-layer__grain). Grano de un píxel con apenas grumo: se dibuja a un píxel
// físico por píxel de la tesela (grainTileCssPx), así se lee como parte del video.
// Granos sobre todo oscuros con alfa: se compone en modo normal (sin mix-blend-mode).
// Uso: node scripts/video/build-grain.mjs
import sharp from 'sharp';

const SIZE = 320;
/** Mezcla de grano fino (1 px) y un poco de grumo apenas desenfocado: fino pero no digital. */
const FINE = 1;
const CLUMP = 0.3;
const CLUMP_SIGMA = 0.7;
/**
 * Un grano oscuro oscurece en proporción a la luz del video (como el grano real: casi nada en los
 * negros); uno claro destaca sobre el negro y delata la capa. Por eso los claros van muy atenuados.
 */
const LIGHT = 0.2;
const DARK = 1;
const ALPHA_GAIN = 0.5;
const ALPHA_LEVELS = 24;

// PRNG con semilla: la tesela es reproducible.
let seed = 0x2545f491;
const rand = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
const gauss = () => {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
};

const field = () => Float32Array.from({ length: SIZE * SIZE }, gauss);

/** Desenfoque gaussiano separable con envoltura: la tesela sigue sin costuras. */
function blurWrap(src, sigma) {
  const r = Math.ceil(sigma * 3);
  const k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const sum = k.reduce((a, b) => a + b, 0);
  const wrap = (i) => ((i % SIZE) + SIZE) % SIZE;
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += src[y * SIZE + wrap(x + i)] * k[i + r];
      tmp[y * SIZE + x] = acc / sum;
    }
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      let acc = 0;
      for (let i = -r; i <= r; i++) acc += tmp[wrap(y + i) * SIZE + x] * k[i + r];
      out[y * SIZE + x] = acc / sum;
    }
  return out;
}

function normalize(a) {
  const mean = a.reduce((s, v) => s + v, 0) / a.length;
  const sd = Math.sqrt(a.reduce((s, v) => s + (v - mean) ** 2, 0) / a.length);
  return a.map((v) => (v - mean) / sd);
}

const fine = field();
const clump = normalize(blurWrap(field(), CLUMP_SIGMA));
const grain = normalize(fine.map((v, i) => FINE * v + CLUMP * clump[i]));

const rgba = Buffer.alloc(SIZE * SIZE * 4);
for (let i = 0; i < grain.length; i++) {
  const n = grain[i];
  const light = n > 0;
  const a = Math.min(1, Math.abs(n) * ALPHA_GAIN * (light ? LIGHT : DARK));
  const q = Math.round(a * (ALPHA_LEVELS - 1)) / (ALPHA_LEVELS - 1);
  const c = light ? 255 : 0;
  rgba[i * 4] = c;
  rgba[i * 4 + 1] = c;
  rgba[i * 4 + 2] = c;
  rgba[i * 4 + 3] = Math.round(q * 255);
}

// WebP sin pérdida: conserva todos los niveles de alfa (la cuantización a paleta los reducía a 16).
const out = 'public/images/grain.webp';
const info = await sharp(rgba, { raw: { width: SIZE, height: SIZE, channels: 4 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(out);
console.log(`${out}  ${info.width}x${info.height}  ${Math.round(info.size / 1024)} KB`);
