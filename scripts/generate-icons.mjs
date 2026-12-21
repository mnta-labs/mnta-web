import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const SOURCE_LOGO = path.join(ROOT, "public", "brand", "mnta-logo-navy.png");
const MARGIN_RATIO = 0.08;
const WHITE_BG = { r: 255, g: 255, b: 255, alpha: 1 };

async function renderSquareIconBuffer(size) {
  const innerSize = Math.max(1, Math.round(size * (1 - MARGIN_RATIO * 2)));

  const resizedLogo = await sharp(SOURCE_LOGO)
    .resize(innerSize, innerSize, {
      fit: "contain",
      background: WHITE_BG,
      kernel: sharp.kernel.lanczos3,
    })
    .toBuffer();

  return sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: WHITE_BG,
    },
  })
    .composite([{ input: resizedLogo, gravity: "centre" }])
    .png()
    .toBuffer();
}

/**
 * Build a multi-resolution Windows ICO container embedding PNG images
 * (16x16, 32x32, 48x48) without extra dependencies.
 */
function buildIcoFromPngs(entries) {
  const count = entries.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  let offset = headerSize + dirEntrySize * count;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = 1 (ICO)
  header.writeUInt16LE(count, 4);

  const directories = [];
  const dataChunks = [];

  for (const { size, buffer } of entries) {
    const dir = Buffer.alloc(dirEntrySize);
    dir.writeUInt8(size >= 256 ? 0 : size, 0); // width
    dir.writeUInt8(size >= 256 ? 0 : size, 1); // height
    dir.writeUInt8(0, 2); // color palette
    dir.writeUInt8(0, 3); // reserved
    dir.writeUInt16LE(1, 4); // color planes
    dir.writeUInt16LE(32, 6); // bits per pixel
    dir.writeUInt32LE(buffer.length, 8);
    dir.writeUInt32LE(offset, 12);

    directories.push(dir);
    dataChunks.push(buffer);
    offset += buffer.length;
  }

  return Buffer.concat([header, ...directories, ...dataChunks]);
}

async function main() {
  if (!fs.existsSync(SOURCE_LOGO)) {
    throw new Error(`Source logo not found: ${SOURCE_LOGO}`);
  }

  const targets = [
    { out: path.join(ROOT, "app", "icon.png"), size: 512 },
    { out: path.join(ROOT, "app", "apple-icon.png"), size: 180 },
    { out: path.join(ROOT, "public", "icon-192.png"), size: 192 },
    { out: path.join(ROOT, "public", "icon-512.png"), size: 512 },
  ];

  for (const target of targets) {
    const buf = await renderSquareIconBuffer(target.size);
    fs.writeFileSync(target.out, buf);
    console.log(`Generated ${path.relative(ROOT, target.out)} (${target.size}x${target.size})`);
  }

  const icoSizes = [16, 32, 48];
  const icoEntries = await Promise.all(
    icoSizes.map(async (size) => ({
      size,
      buffer: await renderSquareIconBuffer(size),
    })),
  );
  const icoBuffer = buildIcoFromPngs(icoEntries);
  const icoPath = path.join(ROOT, "app", "favicon.ico");
  fs.writeFileSync(icoPath, icoBuffer);
  console.log(`Generated app/favicon.ico (${icoSizes.join(", ")} px)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
