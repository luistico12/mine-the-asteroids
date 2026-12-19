// Fetches the CC0 Kenney source kits (https://kenney.nl) into public/kenney
// when the files are not in the checkout yet (fresh clone, CI build). A local
// checkout with public/kenney already present skips every download. Any
// network error is only logged: the game then falls back to its procedural
// models, so a build never fails because of a missing asset pack.
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'public', 'kenney');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';

// target file under public/kenney/<pack>/ -> path inside the Kenney ZIP
const PACKS = {
  space: {
    slug: 'space-kit',
    files: {
      'barrel.glb': 'Models/GLTF format/barrel.glb',
      'barrels.glb': 'Models/GLTF format/barrels.glb',
      'craft_cargoB.glb': 'Models/GLTF format/craft_cargoB.glb',
      'machine_generator.glb': 'Models/GLTF format/machine_generator.glb',
      'meteor.glb': 'Models/GLTF format/meteor.glb',
      'meteor_detailed.glb': 'Models/GLTF format/meteor_detailed.glb',
      'rock_crystals.glb': 'Models/GLTF format/rock_crystals.glb',
      'rock_crystalsLargeA.glb': 'Models/GLTF format/rock_crystalsLargeA.glb',
      'rock_crystalsLargeB.glb': 'Models/GLTF format/rock_crystalsLargeB.glb',
      'rock_largeA.glb': 'Models/GLTF format/rock_largeA.glb',
      'rock_largeB.glb': 'Models/GLTF format/rock_largeB.glb',
      'rocks_smallA.glb': 'Models/GLTF format/rocks_smallA.glb',
      'rocks_smallB.glb': 'Models/GLTF format/rocks_smallB.glb',
      'rover.glb': 'Models/GLTF format/rover.glb',
      'satelliteDish_detailed.glb': 'Models/GLTF format/satelliteDish_detailed.glb',
      'turret_double.glb': 'Models/GLTF format/turret_double.glb',
      'turret_single.glb': 'Models/GLTF format/turret_single.glb',
      'License.txt': 'License.txt',
    },
  },
  station: {
    slug: 'space-station-kit',
    files: {
      'computer-system.glb': 'Models/GLB format/computer-system.glb',
      'container-flat-open.glb': 'Models/GLB format/container-flat-open.glb',
      'container-tall.glb': 'Models/GLB format/container-tall.glb',
      'container-wide.glb': 'Models/GLB format/container-wide.glb',
      'rocks.glb': 'Models/GLB format/rocks.glb',
      'skip.glb': 'Models/GLB format/skip.glb',
      'table-display-planet.glb': 'Models/GLB format/table-display-planet.glb',
      'Textures/colormap.png': 'Models/GLB format/Textures/colormap.png',
      'License.txt': 'License.txt',
    },
  },
  modular: {
    slug: 'modular-space-kit',
    files: {
      'cables.glb': 'Models/GLB format/cables.glb',
      'Textures/colormap.png': 'Models/GLB format/Textures/colormap.png',
      'License.txt': 'License.txt',
    },
  },
};

// Minimal ZIP reader (central directory + stored/deflated entries).
function readZipEntries(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ZIP end record not found');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Bad ZIP central directory');
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    entries.push({
      name: buf.toString('utf8', p + 46, p + 46 + nameLen),
      method: buf.readUInt16LE(p + 10),
      compSize: buf.readUInt32LE(p + 20),
      localOffset: buf.readUInt32LE(p + 42),
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function readZipEntry(buf, entry) {
  const p = entry.localOffset;
  if (buf.readUInt32LE(p) !== 0x04034b50) throw new Error('Bad ZIP local header');
  const nameLen = buf.readUInt16LE(p + 26);
  const extraLen = buf.readUInt16LE(p + 28);
  const start = p + 30 + nameLen + extraLen;
  const data = buf.subarray(start, start + entry.compSize);
  if (entry.method === 0) return Buffer.from(data);
  if (entry.method === 8) return inflateRawSync(data);
  throw new Error(`Unsupported ZIP method ${entry.method}`);
}

async function exists(path) {
  try { await stat(path); return true; } catch { return false; }
}

async function downloadKit(slug) {
  const hex = Buffer.from(`assets/${slug}`, 'utf8').toString('hex');
  const headers = { 'User-Agent': UA, Referer: `https://kenney.nl/assets/${slug}` };
  const res = await fetch(`https://kenney.nl/download-link/${hex}`, { headers: { ...headers, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`download link: HTTP ${res.status}`);
  const { url } = await res.json();
  if (!url) throw new Error('download link: no url');
  const zipRes = await fetch(url, { headers });
  if (!zipRes.ok) throw new Error(`kit archive: HTTP ${zipRes.status}`);
  return Buffer.from(await zipRes.arrayBuffer());
}

export async function ensureKenneyAssets({ log = console } = {}) {
  for (const [pack, { slug, files }] of Object.entries(PACKS)) {
    const missing = [];
    for (const rel of Object.keys(files)) {
      if (!(await exists(join(OUT, pack, rel)))) missing.push(rel);
    }
    if (!missing.length) continue;
    try {
      const zip = await downloadKit(slug);
      const entries = readZipEntries(zip);
      let written = 0;
      for (const rel of missing) {
        const suffix = files[rel];
        const entry = entries.find((e) => e.name === suffix || e.name.endsWith(`/${suffix}`));
        if (!entry) { log.warn?.(`[kenney] ${suffix} not found in the ${slug} archive`); continue; }
        const target = join(OUT, pack, rel);
        await mkdir(dirname(target), { recursive: true });
        await writeFile(target, readZipEntry(zip, entry));
        written++;
      }
      log.info?.(`[kenney] ${pack}: fetched ${written} file(s) from kenney.nl`);
    } catch (err) {
      log.warn?.(`[kenney] ${pack} could not be fetched, procedural fallback stays active: ${err.message}`);
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await ensureKenneyAssets();
}
