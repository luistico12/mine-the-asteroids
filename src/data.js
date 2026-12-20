export const SAVE_KEY = 'mine-the-asteroids-save-v2';
export const SAVE_SLOTS = 5;
export const LAST_SLOT_KEY = 'mine-the-asteroids-last-slot-v1';
export const SETTINGS_KEY = 'mine-the-asteroids-settings-v1';

// The asteroid has 5,000,000 m³. Every dug cubic metre counts a few hundred
// times on the big counter so a session shows real progress.
export const ASTEROID_TOTAL = 5000000;
export const PROGRESS_PER_M3 = 500;
// The first asteroid (normal mode) flies towards Earth: 90 days until impact.
// Later asteroids stay far out in space and are mining contracts of 4 months
// (120 days) each.
export const IMPACT_DAYS = 90;
export const CONTRACT_DAYS = 120;
// Every new asteroid multiplies all sale income by this step (×1.00, ×1.25 …).
export const MONEY_MULT_STEP = 0.25;
export const moneyMultiplier = (asteroidLevel = 0) => 1 + MONEY_MULT_STEP * Math.max(0, Math.floor(asteroidLevel || 0));

export const ROCK_ID = 'gestein';

export const ITEMS = {
  gestein: {
    id: 'gestein', name: 'Gestein', short: 'Gestein', value: 2, weight: 2.0, color: '#b3ada3', icon: 'rock',
    desc: 'Graues Gestein vom Asteroiden. Schwer und billig – im Anzug-Frachtraum zahlt die Erde 2 Credits pro Stück.',
  },
  eis: {
    id: 'eis', name: 'Raumeis', short: 'Eis', value: 5, weight: 0.9, color: '#bfe6ff', icon: 'ice',
    desc: 'Gefrorenes Wasser aus den hellen Adern der Asteroidenkruste. Leicht, billig und immer gefragt.',
  },
  eisen: {
    id: 'eisen', name: 'Meteoreisen', short: 'Eisen', value: 14, weight: 2.2, color: '#d09a72', icon: 'iron',
    desc: 'Rostbraunes Eisen aus gewöhnlichen Gesteinsadern. Bringt solide Credits, drückt aber auf die Waage.',
  },
  kobalt: {
    id: 'kobalt', name: 'Kobaltblau', short: 'Kobalt', value: 38, weight: 1.2, color: '#5fa8ff', icon: 'cobalt',
    desc: 'Tiefblaue Erzknollen, die überall auf dem Asteroiden verstreut sind. Gutes Geld für mittleres Gewicht.',
  },
  gold: {
    id: 'gold', name: 'Sternengold', short: 'Gold', value: 55, weight: 1.0, color: '#ffc94a', icon: 'gold',
    desc: 'Glühendes Gold aus leuchtenden Adern. Gibt gutes Geld für wenig Gewicht.',
  },
  amethyst: {
    id: 'amethyst', name: 'Amethyst', short: 'Amethyst', value: 85, weight: 0.55, color: '#b65cff', icon: 'amethyst',
    desc: 'Satt violetter Kristall aus mittleren Tiefen. Leicht und deutlich mehr wert als Eisen.',
  },
  kryo: {
    id: 'kryo', name: 'Raumkristall', short: 'Kristall', value: 130, weight: 0.5, color: '#c39bff', icon: 'crystal',
    desc: 'Violetter Kristall, der nur in tieferen Gesteinsschichten ab etwa 5 m steckt. Sehr leicht und auf der Erde heiß begehrt.',
  },
  smaragd: {
    id: 'smaragd', name: 'Sternensmaragd', short: 'Smaragd', value: 170, weight: 0.5, color: '#4fe08a', icon: 'emerald',
    desc: 'Grüner Kristall mit klarem Glanz. Er kommt nur in tieferen Gesteinsschichten ab etwa 7 m vor.',
  },
  rubin: {
    id: 'rubin', name: 'Rubin', short: 'Rubin', value: 240, weight: 0.4, color: '#ff4d6a', icon: 'ruby',
    desc: 'Blutroter Kristall, selten und sehr begehrt. Nur wenige Adern tragen ihn, und nur in Tiefen ab etwa 8 m.',
  },
  plasmit: {
    id: 'plasmit', name: 'Plasmit', short: 'Plasmit', value: 280, weight: 0.6, color: '#ff9448', icon: 'plasma',
    desc: 'Energiegeladenes Mineral mit orangem Leuchten. Der wertvollste Fund im Asteroiden – und der seltenste. Er steckt nur tief im Fels ab etwa 10 m.',
  },
};

export const ITEM_ORDER = ['gestein', 'eis', 'eisen', 'kobalt', 'gold', 'amethyst', 'kryo', 'smaragd', 'rubin', 'plasmit'];

// Mining yield: one dug cubic metre of rock or ore fills exactly 1 kg of
// cargo (before yield bonuses). The holds count whole pieces, so every
// material yields (1 kg / its piece weight) pieces per cubic metre.
export const KG_PER_M3 = 1;
export const unitsPerM3 = (id) => KG_PER_M3 / ITEMS[id].weight;

// Ship cargo: everything the station's guns dig lands in its own hold. The
// guns cut compact blocks, so plain stone is the expensive bulk good here.
export const SHIP_ITEM_VALUE = {
  gestein: 48, eis: 12, eisen: 30, kobalt: 72, gold: 110, amethyst: 160, kryo: 230, smaragd: 300, rubin: 400, plasmit: 480,
};
export const shipItemValue = (id) => SHIP_ITEM_VALUE[id] || ITEMS[id].value;

// Daily prices: every day each good gets its own rate between 70 % and 140 %
// of its base value. The hash is deterministic, so the trade terminal, the
// sale payouts and a reloaded save always agree on today's price.
export function dayPriceMul(day, id) {
  const s = `${Math.max(1, Math.floor(day || 1))}:${id}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (70 + (h % 71)) / 100;
}
// Today's price of a suit-cargo good (before the Verdichter bonus).
export const dayPrice = (id, day = 1) => Math.max(1, Math.round(ITEMS[id].value * dayPriceMul(day, id)));
// Today's price of one piece from a ship-cargo lot (times the asteroid
// contract multiplier).
export const shipDayPrice = (id, day = 1, mul = 1) => Math.max(1, Math.round(shipItemValue(id) * dayPriceMul(day, `schiff-${id}`) * mul));

// The ship's hold is measured in kilograms. The guns cut compact blocks, so
// the hold grows in big steps: 800 kg at the start, +1,600 kg per tank level.
export const SHIP_HOLD_BASE_KG = 800;
export const SHIP_HOLD_STEP_KG = 1600;
export const shipHoldKg = (level = 0) => SHIP_HOLD_BASE_KG + SHIP_HOLD_STEP_KG * Math.max(0, level || 0);
export function shipCargoKg(shipCargo) {
  let kg = 0;
  for (const id of ITEM_ORDER) kg += ((shipCargo && shipCargo[id]) || 0) * ITEMS[id].weight;
  return kg;
}
export function shipCargoValue(shipCargo, day = 1, mul = 1) {
  let v = 0;
  for (const id of ITEM_ORDER) v += ((shipCargo && shipCargo[id]) || 0) * shipDayPrice(id, day, mul);
  return v;
}

// Tabs of the space station terminal. Schiffsbau is opened at the holo
// terminal in the hangar and sells guns and ship machinery.
export const CATEGORIES = [
  { id: 'handel', name: 'Handelsterminal', color: 'teal' },
  { id: 'schiff', name: 'Schiffsbau', color: 'pink' },
  { id: 'werkzeuge', name: 'Werkzeuge', color: 'yellow' },
  { id: 'anzug', name: 'Anzug', color: 'lilac' },
  { id: 'lager', name: 'Lagerterminal', color: 'green' },
];

export const CATEGORY_TITLES = {
  handel: 'HANDELSTERMINAL',
  schiff: 'SCHIFFSBAU',
  werkzeuge: 'WERKSTATT',
  anzug: 'ANZUG',
  lager: 'LAGERTERMINAL',
};

// Unlock chain: a tool is only visible once the previous one is owned.
// Tools chip only a shallow layer per strike (depth, in metres). Together with
// the small radius and the rest after every hit the asteroid stays intact
// around the miner instead of collapsing in one click.
export const TOOLS = [
  {
    id: 'pickaxe', name: 'Spitzhacke', icon: 'pickaxe', kind: 'melee', range: 3.0, radius: 0.85, depth: 0.45, swing: 0.34, cooldown: 0.30, hitAt: 0.5, req: null,
    desc: 'Die Hacke, die du mitgebracht hast. Jeder Hieb löst nur eine kleine Schicht Fels aus dem Zielkreis – nach einem kurzen Cooldown folgt der nächste Hieb.',
  },
  {
    id: 'sledge', name: 'Vorschlaghammer', icon: 'sledge', kind: 'melee', range: 3.4, radius: 1.05, depth: 0.65, swing: 0.52, cooldown: 0.42, hitAt: 0.46, req: 'pickaxe',
    desc: 'Schwerer Hammer mit größerem Kreis. Jeder Schlag bricht eine dickere Schicht heraus – danach braucht der Hammer kurz Ruhe.',
  },
  {
    id: 'drill', name: 'Bohrer', icon: 'drill', kind: 'drill', range: 3.8, radius: 0.9, depth: 0.42, round: 0.55, req: 'sledge',
    desc: 'Motorisierter Bohrhammer. Jede Runde fräst eine flache Mulde in den Zielkreis. Hältst du die Maustaste gedrückt, wird der Cooldown zwischen den Runden mit der Zeit immer kürzer – bis zu 40 % schneller.',
  },
  {
    id: 'laser', name: 'Laser', icon: 'laser', kind: 'beam', range: 12, radius: 0.95, depth: 0.5, round: 0.65, req: 'drill',
    desc: 'Laserstrahl mit großer Reichweite. Jede Runde trägt eine dünne Schicht ab und erreicht Adern aus der Entfernung. Dauerfeuer lohnt sich: Nach kurzer Zeit lädt der Laser bis zu 40 % schneller nach.',
  },
  {
    id: 'plasma', name: 'Plasmaschneider', icon: 'plasma', kind: 'beam', range: 14, radius: 1.15, depth: 0.65, round: 0.85, req: 'laser',
    desc: 'Breiter Plasmastrom. Schneidet Schicht für Schicht in den Asteroiden – mit dem größten Zielkreis. Hältst du die Maustaste gedrückt, verkürzt sich der Cooldown bis auf 60 %.',
  },
  {
    id: 'swarm', name: 'Raketenschwarm', icon: 'missile', kind: 'swarm', range: 16, radius: 1.25, depth: 0.8, interval: 0.9, req: 'plasma',
    desc: 'Zielsuchende Mini-Raketen. Jeder Einschlag sprengt eine flache Mulde in den Zielkreis. Im Dauerfeuer startet der Schwarm schneller.',
  },
];

// Suit hold + tool tanks: the suit itself carries CARGO_BASE_KG. Every tool
// has a tank on top of that, raised by one shared upgrade path (10 kg at the
// start, 60 kg at level 1, +25 kg per further level up to 160 kg). Each tool
// also has its own tank that adds a percentage on top – better tools get more
// percent and cost more per level. The active tool's tank is the extra cargo
// capacity shown in the HUD and used for collecting.
export const CARGO_BASE_KG = 46.4;
export const TOOL_TANK_ALL_ID = 'werkzeugtanks';
export const TOOL_TANKS = TOOLS.map((t) => ({ id: `tank_${t.id}`, tool: t.id, name: `${t.name}-Tank`, icon: 'tank' }));
export const TOOL_TANK_BASE_KG = 10;
export const TOOL_TANK_FIRST_KG = 60;
export const TOOL_TANK_STEP_KG = 25;
export const TOOL_TANK_PCT = [10, 15, 20, 25, 30, 40];
export const TOOL_TANK_COST = [420, 650, 950, 1400, 2100, 3200];
export const toolTankKg = (level = 0) => {
  const l = Math.max(0, Math.floor(level || 0));
  return l <= 0 ? TOOL_TANK_BASE_KG : TOOL_TANK_FIRST_KG + TOOL_TANK_STEP_KG * (l - 1);
};
// Cargo capacity for the active tool: suit base plus that tool's tank in kg.
export const cargoMaxFor = (stats, toolId = 'pickaxe') => CARGO_BASE_KG + ((stats && stats.toolTanks && stats.toolTanks[toolId]) || 0);

// Ship guns fire at the asteroid on their own while you dig. Levels are
// counts of mounted guns (0..3), never "stages".
const gunStats = (name, icon, req, baseCost, costMul, intervals, radius, power, desc) => ({
  id: name.id, name: name.name, icon, gun: true, req, baseCost, costMul, max: 3, intervals, radius, power, desc,
});
export const SHIP_GUNS = {
  kanone: gunStats({ id: 'kanone', name: 'Turret' }, 'cannon', null, 500, 2.1, [0, 4.2, 3.6, 3.0], [0, 1.7, 1.9, 2.1], [0, 0.4, 0.5, 0.6],
    'Das erste Geschütz der Raumstation. Es feuert von allein auf den Asteroiden, während du gräbst. Jedes weitere Exemplar wird an einer freien Montage angebaut.'),
  autocannon: gunStats({ id: 'autocannon', name: 'Autokanone' }, 'autocannon', 'kanone', 1600, 2.0, [0, 2.6, 2.2, 1.8], [0, 1.3, 1.45, 1.6], [0, 0.3, 0.38, 0.46],
    'Schnellfeuer-Doppellauf. Kleine Einschläge, aber ein dichter Hagel, der die Turret-Flanken sauber nachzieht.'),
  seismic: gunStats({ id: 'seismic', name: 'Seismisches Geschütz' }, 'seismic', 'autocannon', 4200, 2.0, [0, 8.5, 7.5, 6.5], [0, 2.8, 3.2, 3.6], [0, 0.6, 0.72, 0.85],
    'Schwere Ramme, die den Fels in Schwingung versetzt. Großer Wirkungsradius für breite Krater.'),
  raketen: gunStats({ id: 'raketen', name: 'Raketenwerfer' }, 'missile', 'seismic', 9000, 2.0, [0, 7.5, 6.2, 5.2], [0, 2.6, 2.9, 3.2], [0, 0.62, 0.76, 0.9],
    'Vierfach-Raketenwerfer mit großem Sprengradius. Jeder Treffer bricht ein Stück Asteroid heraus.'),
  railgun: gunStats({ id: 'railgun', name: 'Railgun' }, 'railgun', 'raketen', 22000, 2.0, [0, 10, 8.5, 7.0], [0, 2.2, 2.5, 2.8], [0, 0.85, 1.0, 1.15],
    'Ein Wolframstab aus der Raumstation. Schlägt tiefe Schächte in den Fels und trifft fast immer.'),
  massdriver: gunStats({ id: 'massdriver', name: 'Massenbeschleuniger' }, 'massdriver', 'railgun', 48000, 2.0, [0, 12, 10, 8.5], [0, 1.6, 1.8, 2.0], [0, 1.1, 1.3, 1.5],
    'Ein langes Rohr, das schwere Brocken im Dauerfeuer in die Oberfläche rammt. Extrem tiefe, schmale Schächte.'),
  laserbeam: gunStats({ id: 'laserbeam', name: 'Laserstrahl' }, 'laserbeam', 'massdriver', 95000, 2.0, [0, 3.4, 2.8, 2.3], [0, 1.8, 2.0, 2.2], [0, 0.5, 0.62, 0.74],
    'Ein gebündelter Dauerstrahl, der den Fels verdampft. Schnelle, saubere Schnitte über die ganze Oberfläche.'),
  orbital: gunStats({ id: 'orbital', name: 'Orbitalschlag' }, 'orbital', 'laserbeam', 180000, 2.0, [0, 16, 13.5, 11], [0, 3.4, 3.9, 4.4], [0, 1.4, 1.65, 1.9],
    'Goldene Lichtlanzen aus der Umlaufbahn. Ein einzelner Schlag reißt einen gewaltigen Krater in den Asteroiden.'),
  collapsar: gunStats({ id: 'collapsar', name: 'Kollapsar' }, 'blackhole', 'orbital', 380000, 2.0, [0, 24, 20, 16], [0, 4.2, 4.8, 5.4], [0, 2.0, 2.4, 2.8],
    'Ein künstliches schwarzes Loch. Seine Spiralen saugen Fels und Trümmer in einem riesigen Radius ein.'),
};
export const SHIP_GUN_IDS = ['kanone', 'autocannon', 'seismic', 'raketen', 'railgun', 'massdriver', 'laserbeam', 'orbital', 'collapsar'];

const gunNum = (v) => String(v).replace('.', ',');
const gunLine = (kind, l) => `Schaden\u00a0${gunNum(SHIP_GUNS[kind].power[l])} · Radius\u00a0${gunNum(SHIP_GUNS[kind].radius[l])}\u00a0m · alle\u00a0${gunNum(SHIP_GUNS[kind].intervals[l])}\u00a0s`;
const gunNow = (kind, l) => (l === 0 ? 'Nicht montiert' : gunLine(kind, l));
const gunNext = (kind, l) => gunLine(kind, l + 1);
const tankNow = (l) => `${toolTankKg(l)} kg Tank`;
const tankNext = (l) => `${toolTankKg(l + 1)} kg Tank`;
const holdText = (l) => `${shipHoldKg(l).toLocaleString('de-DE')} kg`;

const toolUpgrade = (t, cost) => ({
  id: t.id, cat: 'werkzeuge', name: t.name, icon: t.icon, max: 1, baseCost: cost, costMul: 1, tool: true, req: t.req,
  desc: t.desc, now: () => 'Nicht im Besitz', next: () => 'Im Besitz',
});
const tankUpgrade = (t, i) => {
  const tk = TOOL_TANKS[i];
  const pct = TOOL_TANK_PCT[i] || 20;
  return {
    id: tk.id, cat: 'werkzeuge', name: tk.name, icon: 'tank', max: 5, baseCost: TOOL_TANK_COST[i] || 420, costMul: 1.75, reqTool: t.id, tank: true, tankPct: pct,
    desc: `Ein größerer Zusatztank für ${t.name}: Jede Stufe erhöht das Tankvolumen um ${pct} % – zusätzlich zu den gemeinsamen Werkzeugtanks. Mehr Tankvolumen heißt mehr Frachtkapazität.`,
    now: (l) => `+${pct * l} % Tank`, next: (l) => `+${pct * (l + 1)} % Tank`,
  };
};
const gunUpgrade = (kind) => {
  const g = SHIP_GUNS[kind];
  return {
    id: kind, cat: 'geschuetze', name: g.name, icon: g.icon, gun: true, req: g.req, max: g.max, baseCost: g.baseCost, costMul: g.costMul,
    desc: g.desc, now: (l) => gunNow(kind, l), next: (l) => gunNext(kind, l),
  };
};

export const UPGRADES = [
  // --- Werkzeuge: Freischaltkette ---
  toolUpgrade(TOOLS[1], 1200),
  toolUpgrade(TOOLS[2], 3200),
  toolUpgrade(TOOLS[3], 7800),
  toolUpgrade(TOOLS[4], 22000),
  toolUpgrade(TOOLS[5], 58000),
  // --- Werkzeuge: gemeinsamer Tank-Pfad für alle Werkzeuge ---
  { id: TOOL_TANK_ALL_ID, cat: 'werkzeuge', name: 'Werkzeugtanks', icon: 'tank', max: 5, baseCost: 900, costMul: 2.0, tank: true,
    desc: `Ein Satz größerer Werkzeugtanks für alle Werkzeuge. Der Tank des aktiven Werkzeugs kommt zur Frachtkapazität des Anzugs (${CARGO_BASE_KG.toString().replace('.', ',')} kg) hinzu. Stufe 1 bringt ${toolTankKg(1)} kg Tank, jede weitere +${TOOL_TANK_STEP_KG} kg bis ${toolTankKg(5)} kg.`,
    now: (l) => tankNow(l), next: (l) => tankNext(l) },
  // --- Werkzeuge: Zusatztanks je Werkzeug (Prozent) ---
  ...TOOLS.map((t, i) => tankUpgrade(t, i)),
  // --- Werkzeuge: allgemeine Verbesserungen ---
  { id: 'schlagkraft', cat: 'werkzeuge', name: 'Schlagkraft', icon: 'hammer', max: 5, baseCost: 320, costMul: 1.85,
    desc: 'Härtere Schläge und stärkere Strahlen. Jede Stufe bringt 15 % mehr Abbaulleistung – tiefere Hiebe und ein etwas größerer Zielkreis.',
    now: (l) => `+${15 * l} % Abbaulleistung`, next: (l) => `+${15 * (l + 1)} % Abbaulleistung` },
  { id: 'tempo', cat: 'werkzeuge', name: 'Tempo', icon: 'bolt', max: 5, baseCost: 300, costMul: 1.85,
    desc: 'Schnellere Schwünge, Bohrer-Runden und Strahlen. Jede Stufe bringt 12 % mehr Abbaurate.',
    now: (l) => `+${12 * l} % Abbaurate`, next: (l) => `+${12 * (l + 1)} % Abbaurate` },
  { id: 'reichweite', cat: 'werkzeuge', name: 'Reichweite', icon: 'range', max: 3, baseCost: 400, costMul: 2.0,
    desc: 'Längere Arme und stärkere Fokussierung. Jede Stufe reicht 2,5 m weiter.',
    now: (l) => `+${(2.5 * l).toFixed(1).replace('.', ',')} m Reichweite`, next: (l) => `+${(2.5 * (l + 1)).toFixed(1).replace('.', ',')} m Reichweite` },
  { id: 'glueck', cat: 'werkzeuge', name: 'Glück', icon: 'sort', max: 3, baseCost: 650, costMul: 2.2,
    desc: 'Du triffst die ergiebigen Stellen. Jede Stufe bringt 10 % mehr Erz pro Abbau.',
    now: (l) => `+${10 * l} % Ausbeute`, next: (l) => `+${10 * (l + 1)} % Ausbeute` },
  // --- Werkzeuge: Lategame ---
  { id: 'tiefenbohrer', cat: 'werkzeuge', name: 'Tiefenbohrer', icon: 'drill', max: 5, baseCost: 18000, costMul: 2.25, req: 'schlagkraft', reqLv: 3,
    desc: 'Verlängerte Bohrstangen und starke Fokussierlinsen für tiefe Schächte bis zum Kern. Jede Stufe gräbt 20 % tiefer pro Hieb.',
    now: (l) => `+${20 * l} % Grabtiefe`, next: (l) => `+${20 * (l + 1)} % Grabtiefe` },
  { id: 'feinabsiebung', cat: 'werkzeuge', name: 'Feinabsiebung', icon: 'sort', max: 5, baseCost: 26000, costMul: 2.3, req: 'glueck', reqLv: 3,
    desc: 'Siebtrommeln trennen auch feine Erzkörner aus dem Staub. Jede Stufe bringt 15 % mehr Erz pro Abbau.',
    now: (l) => `+${15 * l} % Ausbeute`, next: (l) => `+${15 * (l + 1)} % Ausbeute` },
  // --- Anzug ---
  { id: 'scanner', cat: 'anzug', name: 'Mineralienscanner', icon: 'scanner', max: 6, baseCost: 300, costMul: 1.55,
    desc: 'Ein stärkerer Scanner vergrößert den Radarradius. Jede Stufe reicht 10 % weiter über den Fels.',
    now: (l) => `Radar +${10 * l} % Reichweite`, next: (l) => `Radar +${10 * (l + 1)} % Reichweite` },
  { id: 'sauerstofftank', cat: 'anzug', name: 'Sauerstofftank', icon: 'tank', max: 4, baseCost: 450, costMul: 2.1,
    desc: 'Ein größerer Tank hält mehr Luft bereit. So bleibst du länger draußen, bevor du zum Lander zurückkehrst.',
    now: (l) => `${100 + 25 * l} O₂`, next: (l) => `${100 + 25 * (l + 1)} O₂` },
  { id: 'sauerstofffilter', cat: 'anzug', name: 'Sauerstofffilter', icon: 'filter', max: 3, baseCost: 650, costMul: 2.2,
    desc: 'Die Rückgewinnung im Helm spart Luft. Jede Stufe senkt den Verbrauch um 20 %.',
    now: (l) => `−${Math.round((1 - Math.pow(0.8, l)) * 100)} % Verbrauch`,
    next: (l) => `−${Math.round((1 - Math.pow(0.8, l + 1)) * 100)} % Verbrauch` },
  { id: 'anzugmotor', cat: 'anzug', name: 'Anzugmotor', icon: 'boot', max: 4, baseCost: 380, costMul: 2.0,
    desc: 'Beinservos in den Stiefeln. Du gehst und läufst schneller über das Gestein.',
    now: (l) => `+${15 * l} % Tempo`, next: (l) => `+${15 * (l + 1)} % Tempo` },
  { id: 'jetpack', cat: 'anzug', name: 'Jetpack-Düsen', icon: 'jetpack', max: 4, baseCost: 520, costMul: 2.0,
    desc: 'Stärkere Düsen und ein größerer Treibstofftank. So kommst du aus tiefen Kratern wieder heraus.',
    now: (l) => `${100 + 25 * l} Treibstoff · +${15 * l} % Schub`,
    next: (l) => `${100 + 25 * (l + 1)} Treibstoff · +${15 * (l + 1)} % Schub` },
  { id: 'magnetstiefel', cat: 'anzug', name: 'Magnetstiefel', icon: 'shield', max: 3, baseCost: 480, costMul: 2.0,
    desc: 'Haftsohlen für loses Gestein. Du springst höher und landest weicher.',
    now: (l) => `+${15 * l} % Sprungkraft`, next: (l) => `+${15 * (l + 1)} % Sprungkraft` },
  // --- Anzug: Lategame ---
  { id: 'sauerstoffkompressor', cat: 'anzug', name: 'Sauerstoffkompressor', icon: 'o2', max: 4, baseCost: 12000, costMul: 2.2, req: 'sauerstofffilter', reqLv: 3,
    desc: 'Ein Hochdruckkompressor presst die Atemluft zusammen. Jede Stufe senkt den Verbrauch um weitere 15 %.',
    now: (l) => `−${Math.round((1 - Math.pow(0.85, l)) * 100)} % Verbrauch`,
    next: (l) => `−${Math.round((1 - Math.pow(0.85, l + 1)) * 100)} % Verbrauch` },
  { id: 'schubduesen', cat: 'anzug', name: 'Schubdüsen', icon: 'jetpack', max: 4, baseCost: 16000, costMul: 2.2, req: 'jetpack', reqLv: 3,
    desc: 'Große Hauptdüsen für den Jetpack. Jede Stufe bringt 25 % mehr Schub, um aus tiefen Schächten zu steigen.',
    now: (l) => `+${25 * l} % Schub`, next: (l) => `+${25 * (l + 1)} % Schub` },
  // --- Lagerterminal: Lagertanks (kg), Verdichter, Sicherungsnetz ---
  { id: 'schiffslager', cat: 'lager', name: 'Lagertanks', icon: 'tank', max: 5, baseCost: 900, costMul: 1.8,
    desc: 'Zusätzliche Lagertanks für das Schiff. Die Geschütze können viel mehr Erz lagern, bevor das Schiffslager voll ist – und große Posten bringen beim Verkauf richtig viele Credits.',
    now: (l) => holdText(l), next: (l) => holdText(l + 1) },
  { id: 'verdichter', cat: 'lager', name: 'Verdichter', icon: 'sort', max: 4, baseCost: 600, costMul: 2.0,
    desc: 'Presst das Erz in kompakte Ballen. Die Handelsrakete zahlt für jede Ladung einen höheren Preis.',
    now: (l) => `+${8 * l} % Verkaufserlös`, next: (l) => `+${8 * (l + 1)} % Verkaufserlös` },
  { id: 'sicherungsnetz', cat: 'lager', name: 'Sicherungsnetz', icon: 'shield', max: 4, baseCost: 420, costMul: 2.0,
    desc: 'Netze im Frachtraum halten die Ladung fest. Bei Luftmangel verlierst du weniger Fracht.',
    now: (l) => `Frachtverlust ${Math.round((0.5 - 0.05 * l) * 100)} %`, next: (l) => `Frachtverlust ${Math.round((0.5 - 0.05 * (l + 1)) * 100)} %` },
  // --- Lagerterminal: Lategame ---
  { id: 'frachtkran', cat: 'lager', name: 'Frachtkran', icon: 'crate', max: 5, baseCost: 22000, costMul: 2.3, req: 'schiffslager', reqLv: 3,
    desc: 'Ein Schwerlastkran stapelt die Erzblöcke dichter im Schiff. Jede Stufe bringt 2.400 kg mehr Schiffslager.',
    now: (l) => `+${(2400 * l).toLocaleString('de-DE')} kg Schiffslager`,
    next: (l) => `+${(2400 * (l + 1)).toLocaleString('de-DE')} kg Schiffslager` },
  { id: 'handelslizenz', cat: 'lager', name: 'Handelslizenz', icon: 'sell', max: 5, baseCost: 30000, costMul: 2.35, req: 'verdichter', reqLv: 4,
    desc: 'Eine feste Lizenz der Erde mit besseren Tageskursen. Jede Stufe bringt 10 % mehr Verkaufserlös auf alle Waren.',
    now: (l) => `+${10 * l} % Verkaufserlös`, next: (l) => `+${10 * (l + 1)} % Verkaufserlös` },
  // --- Geschütze: Freischaltkette, jeweils Anzahl 0..3 ---
  ...SHIP_GUN_IDS.map(gunUpgrade),
  // --- Schiffsausbau: verbessert alle Geschütze ---
  { id: 'feuerkraft', cat: 'schiff', name: 'Feuerkraft', icon: 'hammer', max: 5, baseCost: 600, costMul: 1.85,
    desc: 'Stärkere Munition für alle Geschütze der Raumstation. Jede Stufe bringt 12 % mehr Schaden.',
    now: (l) => `+${12 * l} % Geschützschaden`, next: (l) => `+${12 * (l + 1)} % Geschützschaden` },
  { id: 'kaliber', cat: 'schiff', name: 'Kaliber', icon: 'range', max: 5, baseCost: 700, costMul: 1.85,
    desc: 'Größere Sprengwirkung für alle Geschütze. Jede Stufe bringt 8 % mehr Radius.',
    now: (l) => `+${8 * l} % Wirkungsradius`, next: (l) => `+${8 * (l + 1)} % Wirkungsradius` },
  { id: 'feuerrate', cat: 'schiff', name: 'Feuerrate', icon: 'bolt', max: 5, baseCost: 650, costMul: 1.85,
    desc: 'Schnellere Nachladung für alle Geschütze. Jede Stufe bringt 8 % mehr Schussrate.',
    now: (l) => `+${8 * l} % Schussrate`, next: (l) => `+${8 * (l + 1)} % Schussrate` },
  // --- Schiffsausbau: Lategame ---
  { id: 'reaktorkern', cat: 'schiff', name: 'Reaktorkern', icon: 'gear', max: 5, baseCost: 32000, costMul: 2.3, req: 'feuerkraft', reqLv: 3,
    desc: 'Ein zweiter Reaktorkern versorgt alle Geschütze mit mehr Energie. Jede Stufe bringt 15 % mehr Schaden und 10 % mehr Schussrate.',
    now: (l) => `+${15 * l} % Schaden · +${10 * l} % Schussrate`, next: (l) => `+${15 * (l + 1)} % Schaden · +${10 * (l + 1)} % Schussrate` },
  { id: 'zielcomputer', cat: 'schiff', name: 'Zielcomputer', icon: 'target', max: 4, baseCost: 28000, costMul: 2.3, req: 'kaliber', reqLv: 3,
    desc: 'Ein Rechner lenkt die Einschläge der Geschütze. Jede Stufe bringt 10 % mehr Wirkungsradius.',
    now: (l) => `+${10 * l} % Wirkungsradius`, next: (l) => `+${10 * (l + 1)} % Wirkungsradius` },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
export const TOTAL_UPGRADE_LEVELS = UPGRADES.reduce((s, u) => s + u.max, 0);

export function upgradeCost(u, level) {
  return Math.round((u.baseCost * Math.pow(u.costMul, level)) / 10) * 10;
}

// The pickaxe is the starting tool; every other chain item must be bought.
const owned = (upgrades, id) => id === 'pickaxe' || (upgrades[id] || 0) > 0;
// A requirement is met when the predecessor is owned (level 1) or has the
// requested level. The starting pickaxe counts as owned, so the first
// buyable tool (Vorschlaghammer) is available right from the start.
const reqMet = (upgrades, id, lv = 1) => (lv > 1 ? (upgrades[id] || 0) >= lv : owned(upgrades, id));

// A purchase is allowed only when the predecessor in its chain is owned.
export function isUnlocked(u, upgrades) {
  if (!u) return false;
  if ((upgrades[u.id] || 0) > 0) return true;
  if (u.req && !reqMet(upgrades, u.req, u.reqLv || 1)) return false;
  if (u.reqTool && !owned(upgrades, u.reqTool)) return false;
  return true;
}
// Visible in the list: owned, free, or the direct successor of an owned item.
export function isVisible(u, upgrades) {
  if (!u) return false;
  if ((upgrades[u.id] || 0) > 0) return true;
  if (!u.req && !u.reqTool) return true;
  if (u.reqTool) return owned(upgrades, u.reqTool);
  return reqMet(upgrades, u.req, u.reqLv || 1);
}

// ---------------------------------------------------------------------------
// Custom mode
// ---------------------------------------------------------------------------
export const SIZE_PRESETS = [100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000, 25000000];
export const DAY_PRESETS = [30, 60, 90, 120, 180, 365];
export const DIFFICULTIES = [
  { id: 'leicht', name: 'Leicht', yieldMul: 1.3, o2Mul: 0.75, desc: 'Mehr Erz pro Abbau, langsamerer Luftverbrauch.' },
  { id: 'normal', name: 'Normal', yieldMul: 1.0, o2Mul: 1.0, desc: 'Die Standardwerte des Asteroiden.' },
  { id: 'schwer', name: 'Schwer', yieldMul: 0.85, o2Mul: 1.25, desc: 'Weniger Ausbeute, schnellerer Luftverbrauch.' },
  { id: 'extrem', name: 'Extrem', yieldMul: 0.7, o2Mul: 1.5, desc: 'Zäher Fels, knappe Luft. Nur für Profis.' },
];
export const DEFAULT_CUSTOM = { deadlineOn: true, days: CONTRACT_DAYS, sizeM3: 5000000, difficulty: 'normal' };

// Every finished asteroid unlocks a bigger one: each level adds 50 % of the
// base volume (5,000,000 → 7,500,000 → 10,000,000 → …).
export function runTotal(state) {
  const c = state && state.custom;
  const base = c && Number.isFinite(c.sizeM3) && c.sizeM3 >= 10000 ? Math.round(c.sizeM3) : ASTEROID_TOTAL;
  const level = Math.max(0, Math.floor((state && state.asteroidLevel) || 0));
  return Math.round(base * (1 + 0.5 * level));
}
// Normal mode: the first asteroid reaches Earth after 90 days, every later
// asteroid is a 120-day mining contract. Custom mode uses its own deadline.
export function runDeadline(state) {
  const c = state && state.custom;
  if (!c) return Math.max(0, Math.floor((state && state.asteroidLevel) || 0)) > 0 ? CONTRACT_DAYS : IMPACT_DAYS;
  return c.deadlineOn ? Math.max(1, Math.round(c.days || CONTRACT_DAYS)) : null;
}
// True while the asteroid is heading for Earth (normal mode, first asteroid).
export function runIsImpact(state) {
  return !(state && state.custom) && Math.max(0, Math.floor((state && state.asteroidLevel) || 0)) === 0;
}
export function difficultyOf(state) {
  const c = state && state.custom;
  return DIFFICULTIES.find((d) => d.id === (c && c.difficulty)) || DIFFICULTIES[1];
}

export function getStats(upgrades, custom = null, asteroidLevel = 0) {
  const lv = (id) => upgrades[id] || 0;
  const contractMul = moneyMultiplier(asteroidLevel);
  const diff = DIFFICULTIES.find((d) => d.id === (custom && custom.difficulty)) || DIFFICULTIES[1];
  const shipPow = (1 + 0.12 * lv('feuerkraft')) * (1 + 0.15 * lv('reaktorkern'));
  const shipRad = (1 + 0.08 * lv('kaliber')) * (1 + 0.10 * lv('zielcomputer'));
  const shipRate = (1 + 0.08 * lv('feuerrate')) * (1 + 0.10 * lv('reaktorkern'));
  const gun = (kind) => {
    const g = SHIP_GUNS[kind];
    const l = lv(kind);
    if (!g || l <= 0) return { lv: 0, interval: 0, radius: 0, power: 0 };
    return {
      lv: l,
      interval: g.intervals[l] / shipRate,
      radius: g.radius[l] * shipRad,
      power: g.power[l] * shipPow,
    };
  };
  const ship = {};
  let shipLevels = 0, shipMax = 0;
  for (const kind of SHIP_GUN_IDS) {
    ship[kind] = gun(kind);
    shipLevels += lv(kind);
    shipMax += SHIP_GUNS[kind].max;
  }
  const tools = { pickaxe: true };
  for (const t of TOOLS) tools[t.id] = t.id === 'pickaxe' ? true : lv(t.id) > 0;
  const tankBaseKg = toolTankKg(lv(TOOL_TANK_ALL_ID));
  const toolTanks = {};
  for (const t of TOOLS) {
    const id = `tank_${t.id}`;
    const pct = (UPGRADE_BY_ID[id] && UPGRADE_BY_ID[id].tankPct || 0) * lv(id);
    toolTanks[t.id] = tankBaseKg * (1 + pct / 100);
  }
  return {
    o2Max: 100 + 25 * lv('sauerstofftank'),
    o2DrainMul: Math.pow(0.8, lv('sauerstofffilter')) * Math.pow(0.85, lv('sauerstoffkompressor')) * diff.o2Mul,
    speedMul: 1 + 0.15 * lv('anzugmotor'),
    powerMul: 1 + 0.15 * lv('schlagkraft'),
    powerLv: lv('schlagkraft'),
    depthMul: 1 + 0.20 * lv('tiefenbohrer'),
    rateMul: 1 + 0.12 * lv('tempo'),
    rangeBonus: 2.5 * lv('reichweite'),
    yieldMul: (1 + 0.1 * lv('glueck') + 0.15 * lv('feinabsiebung')) * diff.yieldMul,
    scannerMul: 1 + 0.10 * lv('scanner'),
    sellMul: (1 + 0.08 * lv('verdichter') + 0.10 * lv('handelslizenz')) * contractMul,
    contractMul,
    cargoLossFrac: Math.max(0.15, 0.5 - 0.05 * lv('sicherungsnetz')),
    jetFuelMax: 100 + 25 * lv('jetpack'),
    jetThrustMul: (1 + 0.15 * lv('jetpack')) * (1 + 0.25 * lv('schubduesen')),
    jumpMul: 1 + 0.15 * lv('magnetstiefel'),
    tools,
    toolTanks,
    ship,
    shipLevels,
    shipMax,
    shipHoldKg: shipHoldKg(lv('schiffslager')) + 2400 * lv('frachtkran'),
    shipUpgrades: lv('feuerkraft') + lv('kaliber') + lv('feuerrate'),
    difficulty: diff,
  };
}

// Total sale value of the suit hold for the given day. UI and payout both
// use this so the shown erlös always matches the credits actually paid.
export function cargoValueOf(cargo, sellMul = 1, day = 1) {
  let value = 0;
  for (const id of ITEM_ORDER) {
    const n = cargo[id] || 0;
    if (n > 0) value += n * Math.round(dayPrice(id, day) * sellMul);
  }
  return value;
}

// The asteroid holds runTotal(state) m³ of ore (5,000,000 by default), but
// only the diggable shell around its core can really be mined. Every real
// cubic metre dug counts for its true share of that total, so the counter
// only reaches zero when the whole asteroid has been mined.
export function progressPerM3(state, diggableM3) {
  const total = runTotal(state);
  return diggableM3 > 1 ? total / diggableM3 : PROGRESS_PER_M3;
}

export function toolStats(tool, stats) {
  return {
    range: tool.range + stats.rangeBonus,
    // Schlagkraft: more digging power per hit = a deeper chip and a slightly
    // larger target circle (the circle stays compact so hits remove little).
    radius: tool.radius * (1 + 0.04 * (stats.powerLv || 0)),
    depth: tool.depth * stats.powerMul * (stats.depthMul || 1),
    rate: stats.rateMul,
  };
}

export function asteroidClock(progress, restDays = 0, total = ASTEROID_TOTAL, impactDays = IMPACT_DAYS) {
  const tot = Math.max(1, total || ASTEROID_TOTAL);
  const frac = Math.max(0, Math.min(1, progress / tot));
  // Every night slept in the crew cabin moves the calendar one day ahead.
  const away = Math.max(0, Math.floor(restDays || 0));
  if (!impactDays) return { day: 1 + away, impactIn: null, frac };
  // Digging never uses up the last day on its own: the deadline day is only
  // reached by sleeping (or by finishing the asteroid, which wins the run),
  // so a nearly finished asteroid can still be completed.
  const digDay = Math.floor(frac * Math.max(1, impactDays - 1));
  const day = 1 + Math.min(impactDays - 1, digDay + away);
  return { day, impactIn: Math.max(0, impactDays - day), frac };
}
export function runClock(state) {
  return asteroidClock(state.progress || 0, state.restDays || 0, runTotal(state), runDeadline(state));
}

export const DEFAULT_SETTINGS = {
  quality: 2,
  renderScale: 100,
  fov: 85,
  fpsLimit: 0,
  sensitivity: 1.0,
  volume: 70,
  sfx: true,
  shake: true,
  bob: true,
  autosave: true,
};

export const QUALITY_NAMES = ['Niedrig', 'Mittel', 'Hoch', 'Ultra'];
export const FPS_OPTIONS = [0, 30, 60, 120, 144];
export const SCALE_OPTIONS = [50, 75, 100];

export function newSaveState() {
  return {
    credits: 0,
    upgrades: {},
    cargo: {},
    shipCargo: {},
    stats: { playtime: 0, sold: 0, mined: 0, dug: 0, shipDug: 0, lostCargo: 0, deaths: 0, earned: 0 },
    progress: 0,
    restDays: 0,
    asteroidLevel: 0,
    tool: 0,
    terrain: null,
    custom: null,
    savedAt: null,
  };
}

export function cargoWeight(cargo) {
  let w = 0;
  for (const id of ITEM_ORDER) w += (cargo[id] || 0) * ITEMS[id].weight;
  return w;
}

export function fmtInt(n) {
  return Math.round(n).toLocaleString('de-DE');
}

export function fmtSpace(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function fmtKg(n) {
  return n.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

export function fmtDuration(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

export function fmtTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtDate(ts) {
  if (!ts) return '–';
  const d = new Date(ts);
  return `${d.toLocaleDateString('de-DE')}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
}
