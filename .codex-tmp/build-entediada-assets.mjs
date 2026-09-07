import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const source = 'C:/Users/ervin/Downloads/emyreal/ENTEDIADA.pngRemix';
const outputDir = 'C:/dev/emy-production/public/emy/pngremix/emyreal/emy-v2';
const canvas = { width: 1024, height: 2000 };
const buffer = fs.readFileSync(source);
let offset = 4;

function align4() { offset = (offset + 3) & ~3; }
function u32() { const v = buffer.readUInt32LE(offset); offset += 4; return v; }
function i32() { const v = buffer.readInt32LE(offset); offset += 4; return v; }
function i64() { const v = Number(buffer.readBigInt64LE(offset)); offset += 8; return v; }
function f32() { const v = buffer.readFloatLE(offset); offset += 4; return v; }
function f64() { const v = buffer.readDoubleLE(offset); offset += 8; return v; }
function str() {
  const length = u32();
  const value = buffer.subarray(offset, offset + length).toString('utf8').replace(/\0+$/, '');
  offset += length;
  align4();
  return value;
}
function bytes() {
  const length = u32();
  const start = offset;
  offset += length;
  align4();
  return { length, start };
}
function variant() {
  const header = u32();
  const type = header & 0xffff;
  const wide = Boolean(header & (1 << 16));
  switch (type) {
    case 0: return null;
    case 1: return Boolean(u32());
    case 2: return wide ? i64() : i32();
    case 3: return wide ? f64() : f32();
    case 4:
    case 21: return str();
    case 5: return { x: wide ? f64() : f32(), y: wide ? f64() : f32() };
    case 20: return {
      r: wide ? f64() : f32(),
      g: wide ? f64() : f32(),
      b: wide ? f64() : f32(),
      a: wide ? f64() : f32(),
    };
    case 27: {
      const count = u32();
      const object = {};
      for (let i = 0; i < count; i += 1) object[String(variant())] = variant();
      return object;
    }
    case 28: {
      const count = u32();
      return Array.from({ length: count }, () => variant());
    }
    case 29: return bytes();
    default: throw new Error(`Unsupported type ${type} at ${offset - 4}`);
  }
}

const root = variant();
const sprites = root.sprites_array || [];
const spritesById = new Map(sprites.map((sprite) => [sprite.sprite_id, sprite]));
const imagesById = new Map();
const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const iend = Buffer.from([0x49, 0x45, 0x4e, 0x44]);

Object.values(root.image_manager_data || {}).forEach((image) => {
  const data = image.image_data;
  if (!data) return;

  const raw = buffer.subarray(data.start, data.start + data.length);
  const start = raw.indexOf(signature);
  const endMarker = start >= 0 ? raw.indexOf(iend, start) : -1;
  if (start < 0 || endMarker < 0) return;

  const png = raw.subarray(start, endMarker + 8);
  imagesById.set(image.id, {
    name: image.image_name,
    png,
    width: png.readUInt32BE(16),
    height: png.readUInt32BE(20),
  });
});

function getState(sprite) {
  return sprite?.states?.[0] || {};
}

function add(a, b) {
  return {
    x: Number(a?.x || 0) + Number(b?.x || 0),
    y: Number(a?.y || 0) + Number(b?.y || 0),
  };
}

function getGlobalPosition(sprite) {
  const state = getState(sprite);
  const parent = null;
  const parentPosition = parent ? getGlobalPosition(parent) : { x: 0, y: 0 };

  return add(parentPosition, state.position);
}

const exportMap = {
  0: 'noite-pose-entediada.png',
  1: 'noite-entediada-rosto.png',
  3: 'noite-entediada-boca-triste.png',
  4: 'noite-entediada-nariz.png',
  6: 'noite-entediada-franja-esq.png',
  7: 'noite-entediada-franja-dir.png',
  8: 'noite-entediada-franja-atras.png',
  9: 'noite-entediada-franja-frente.png',
  12: 'noite-entediada-sobrancelha-principal.png',
  17: 'noite-entediada-olho-principal-esq-branco.png',
  18: 'noite-entediada-olho-principal-esq-iris.png',
  19: 'noite-entediada-olho-principal-esq-cilios.png',
  22: 'noite-entediada-olho-principal-dir-branco.png',
  23: 'noite-entediada-olho-principal-dir-iris.png',
  24: 'noite-entediada-olho-principal-dir-cilios.png',
  37: 'noite-entediada-colar-sparks.png',
  38: 'noite-entediada-colar-insight.png',
  39: 'noite-entediada-colar-mind.png',
  40: 'noite-entediada-braco-apoiado-esq.png',
  41: 'noite-entediada-braco-apoiado-frente.png',
  42: 'noite-entediada-cabelo-atras.png',
};

fs.mkdirSync(outputDir, { recursive: true });

const jobs = Object.entries(exportMap).map(([index, fileName]) => {
  const sprite = sprites[Number(index)];
  const state = getState(sprite);
  const image = imagesById.get(sprite.image_id);
  const position = getGlobalPosition(sprite);
  const originalSourcePath = path.join(outputDir, fileName);
  const fallbackPng = fs.readFileSync(originalSourcePath);
  const width = image?.width || fallbackPng.readUInt32BE(16);
  const height = image?.height || fallbackPng.readUInt32BE(20);
  const x = canvas.width / 2 + position.x + Number(state.offset?.x || 0) - width / 2;
  const y = canvas.height / 2 + position.y + Number(state.offset?.y || 0) - height / 2;
  const sourcePath = path.join(outputDir, `.tmp-${fileName}`);
  const targetPath = path.join(outputDir, fileName);
  const outputPath = path.join(outputDir, `.out-${fileName}`);

  fs.writeFileSync(sourcePath, image?.png || fallbackPng);

  return {
    name: sprite.sprite_name,
    imageName: image?.name || fileName,
    fileName,
    sourcePath,
    targetPath,
    outputPath,
    x: Math.round(x),
    y: Math.round(y),
    width,
    height,
  };
});

const psJobs = JSON.stringify(jobs);
const ps = `
try {
  Add-Type -AssemblyName System.Drawing.Common
} catch {
  Add-Type -AssemblyName System.Drawing
}
$jobs = '${psJobs.replaceAll("'", "''")}' | ConvertFrom-Json
foreach ($job in $jobs) {
  $canvas = New-Object System.Drawing.Bitmap ${canvas.width}, ${canvas.height}, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($canvas)
  $graphics.Clear([System.Drawing.Color]::Transparent)
  $image = [System.Drawing.Image]::FromFile($job.sourcePath)
  $graphics.DrawImage($image, [float]$job.x, [float]$job.y, [float]$job.width, [float]$job.height)
  $image.Dispose()
  $graphics.Dispose()
  $canvas.Save($job.outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $canvas.Dispose()
  Move-Item -LiteralPath $job.outputPath -Destination $job.targetPath -Force
  Remove-Item -LiteralPath $job.sourcePath -Force
  Write-Output "$($job.fileName) <= $($job.imageName) @ $($job.x),$($job.y) $($job.width)x$($job.height)"
}
`;

const psPath = 'C:/dev/emy-production/.codex-tmp/build-entediada-assets.ps1';
fs.writeFileSync(psPath, ps);

const result = spawnSync('pwsh', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', psPath], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
});

if (result.status !== 0) {
  process.stderr.write(result.stderr);
  process.exit(result.status || 1);
}

process.stdout.write(result.stdout);
