import fs from 'node:fs';

const file = process.argv[2];
const buffer = fs.readFileSync(file);
let offset = 4;

function align4() {
  offset = (offset + 3) & ~3;
}

function readU32() {
  const value = buffer.readUInt32LE(offset);
  offset += 4;
  return value;
}

function readI64() {
  const value = Number(buffer.readBigInt64LE(offset));
  offset += 8;
  return value;
}

function readI32() {
  const value = buffer.readInt32LE(offset);
  offset += 4;
  return value;
}

function readF64() {
  const value = buffer.readDoubleLE(offset);
  offset += 8;
  return value;
}

function readF32() {
  const value = buffer.readFloatLE(offset);
  offset += 4;
  return value;
}

function readString() {
  const length = readU32();
  const raw = buffer.subarray(offset, offset + length);
  offset += length;
  align4();
  return raw.toString('utf8').replace(/\0+$/, '');
}

function readPackedByteArray() {
  const length = readU32();
  const start = offset;
  offset += length;
  align4();
  return { __bytes: true, length, start };
}

function readArray(depth) {
  const length = readU32();
  const values = [];
  for (let index = 0; index < length; index += 1) {
    values.push(readVariant(depth + 1));
  }
  return values;
}

function readDictionary(depth) {
  const length = readU32();
  const value = {};
  for (let index = 0; index < length; index += 1) {
    const key = readVariant(depth + 1);
    value[String(key)] = readVariant(depth + 1);
  }
  return value;
}

function readVector2(use64Bit) {
  const readFloat = use64Bit ? readF64 : readF32;
  const x = readFloat();
  const y = readFloat();
  return { x, y };
}

function readColor(use64Bit) {
  const readFloat = use64Bit ? readF64 : readF32;
  const r = readFloat();
  const g = readFloat();
  const b = readFloat();
  const a = readFloat();
  return { r, g, b, a };
}

function readVariant(depth = 0) {
  const header = readU32();
  const type = header & 0xffff;
  const use64Bit = Boolean(header & (1 << 16));

  switch (type) {
    case 0:
      return null;
    case 1:
      return Boolean(readU32());
    case 2:
      return use64Bit ? readI64() : readI32();
    case 3:
      return use64Bit ? readF64() : readF32();
    case 4:
    case 21:
      return readString();
    case 5:
      return readVector2(use64Bit);
    case 20:
      return readColor(use64Bit);
    case 27:
      return readDictionary(depth);
    case 28:
      return readArray(depth);
    case 29:
      return readPackedByteArray();
    default:
      throw new Error(`Unsupported type ${type} at offset ${offset - 4}`);
  }
}

const root = readVariant();
console.log(Object.keys(root));
console.log('version', root.version);
console.log('sprites', Array.isArray(root.sprites_array) ? root.sprites_array.length : 'none');
console.log('imageManagerKeys', Object.keys(root.image_manager_data || {}));

for (const [index, sprite] of (root.sprites_array || []).entries()) {
  if (!sprite || typeof sprite !== 'object') continue;
  const summary = {
    index,
    keys: Object.keys(sprite),
    name: sprite.name,
    unique_name: sprite.unique_name,
    display_name: sprite.display_name,
    sprite_name: sprite.sprite_name,
    texture_data: sprite.texture_data?.length ? `${sprite.texture_data.length} bytes` : undefined,
    image_data: sprite.image_data?.length ? `${sprite.image_data.length} bytes` : undefined,
    position: sprite.position,
    pos: sprite.pos,
    offset: sprite.offset,
    scale: sprite.scale,
    visible: sprite.visible,
    texture: sprite.texture?.length ? `${sprite.texture.length} bytes` : undefined,
  };
  console.log(JSON.stringify(summary));
}

console.log('selectedDetails');
for (const index of [26, 27, 28, 32, 37, 38, 39, 40, 41, 42]) {
  console.log(index, JSON.stringify(root.sprites_array?.[index], null, 2));
}

if (Array.isArray(root.image_manager_data)) {
  root.image_manager_data.forEach((item, index) => {
    console.log('image', index, JSON.stringify({
      keys: Object.keys(item || {}),
      name: item?.name,
      id: item?.id,
      data: item?.data?.length,
      image: item?.image?.length,
      texture: item?.texture?.length,
    }));
  });
} else if (root.image_manager_data && typeof root.image_manager_data === 'object') {
  for (const [key, item] of Object.entries(root.image_manager_data)) {
    console.log('image', key, JSON.stringify({
      keys: Object.keys(item || {}),
      name: item?.name,
      id: item?.id,
      data: item?.data?.length,
      image: item?.image?.length,
      texture: item?.texture?.length,
    }));
  }
}
