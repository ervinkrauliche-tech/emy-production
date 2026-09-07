import fs from 'node:fs';

const file = process.argv[2];
const buffer = fs.readFileSync(file);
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
const imagesById = new Map();
Object.values(root.image_manager_data || {}).forEach((image, index) => {
  const data = image.image_data;
  const raw = data ? buffer.subarray(data.start, data.start + data.length) : null;
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const pngStart = raw ? raw.indexOf(signature) : -1;
  const png = pngStart >= 0 ? raw.subarray(pngStart) : raw;
  const isPng = png?.length > 24 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47;
  imagesById.set(image.id, {
    index,
    name: image.image_name,
    id: image.id,
    width: isPng ? png.readUInt32BE(16) : undefined,
    height: isPng ? png.readUInt32BE(20) : undefined,
    trimmed: image.trimmed,
    imageOffset: image.offset,
    bytes: data?.length,
    startBytes: png ? Array.from(png.subarray(0, 8)).map((v) => v.toString(16).padStart(2, '0')).join(' ') : undefined,
  });
});

for (const [index, sprite] of root.sprites_array.entries()) {
  if (sprite.sprite_type !== 'Sprite2D') continue;
  const state = sprite.states?.[0] || {};
  const image = imagesById.get(sprite.image_id);
  console.log(JSON.stringify({
    index,
    name: sprite.sprite_name,
    spriteId: sprite.sprite_id,
    parent: sprite.parent_id,
    imageId: sprite.image_id,
    imageIndex: image?.index,
    imageName: image?.name,
    width: image?.width,
    height: image?.height,
    position: state.position,
    offset: state.offset,
    scale: state.scale,
    z: state.z_index,
    visible: state.visible,
  }));
}
