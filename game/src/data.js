// Ember Banner Tactics — static game data: terrain, unit classes and the
// three-chapter campaign. Everything here is original: names, maps, numbers.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;

// Terrain keyed by the map characters used in CHAPTERS below.
//   cost   movement points to enter (Infinity = impassable)
//   def    flat damage reduction for a defender standing here
//   avoid  hit-chance penalty (percent) for attackers shooting into it
//   heal   hit points restored at the start of the owner's phase
export const TERRAIN = {
  ".": { name: "Grassland", cost: 1, def: 0, avoid: 0, heal: 0,
         blurb: "Open ground. No cover, no hindrance." },
  "=": { name: "Old road", cost: 1, def: 0, avoid: 0, heal: 0,
         blurb: "A worn marching road. Fast, but exposed." },
  "F": { name: "Pine forest", cost: 2, def: 2, avoid: 20, heal: 0,
         blurb: "+2 defence, attackers suffer −20% to hit. Costs 2 to enter." },
  "M": { name: "High crag", cost: 3, def: 3, avoid: 10, heal: 0,
         blurb: "+3 defence, attackers suffer −10% to hit. Costs 3 to enter." },
  "W": { name: "River", cost: Infinity, def: 0, avoid: 0, heal: 0,
         blurb: "Too deep and fast to cross. Archers and mages shoot over it." },
  "C": { name: "Keep gate", cost: 1, def: 3, avoid: 15, heal: 4,
         blurb: "+3 defence, −15% to be hit, restores 4 HP each phase." },
  "V": { name: "Village", cost: 1, def: 1, avoid: 10, heal: 3,
         blurb: "+1 defence, −10% to be hit, restores 3 HP each phase." },
};

// Unit classes. range is [min, max] in Manhattan tiles; a unit whose range
// covers its attacker counterattacks after surviving a blow.
export const CLASSES = {
  lord:     { label: "Banner Lord", glyph: "♞", hp: 30, atk: 11, def: 6, move: 5,
              range: [1, 1], weapon: "Emberbrand sword",
              skill: "Rallying Banner — adjacent allies deal +2 damage." },
  infantry: { label: "Spearman", glyph: "♟", hp: 28, atk: 10, def: 7, move: 4,
              range: [1, 1], weapon: "Ash spear",
              skill: "Shieldwall — +2 defence against cavalry charges." },
  archer:   { label: "Longbowman", glyph: "➶", hp: 21, atk: 10, def: 4, move: 5,
              range: [2, 3], weapon: "Yew longbow",
              skill: "High Ground — +2 damage when shooting from forest or crag. Cannot counter adjacent foes." },
  cavalry:  { label: "Lancer", glyph: "♜", hp: 27, atk: 12, def: 5, move: 7,
              range: [1, 1], weapon: "Boar lance",
              skill: "Charge — +3 damage if she moved 4+ tiles this turn." },
  mage:     { label: "Pyromancer", glyph: "✦", hp: 20, atk: 13, def: 3, move: 4,
              range: [1, 2], weapon: "Cinder tome",
              skill: "Cinder — ignores terrain defence; fire finds you anywhere." },
  healer:   { label: "Field Sister", glyph: "✚", hp: 20, atk: 0, def: 4, move: 5,
              range: [1, 1], weapon: "Mending staff", heals: 12,
              skill: "Mend — restore 12 HP to an adjacent ally instead of attacking." },
  brigand:  { label: "Brigand", glyph: "♟", hp: 26, atk: 10, def: 5, move: 4,
              range: [1, 1], weapon: "Notched axe", skill: "No quarter — hunts the weakest foe." },
  raider:   { label: "Raider", glyph: "♜", hp: 25, atk: 11, def: 4, move: 7,
              range: [1, 1], weapon: "Hooked sabre", skill: "Fast and cruel — strikes the wounded first." },
  cultist:  { label: "Ash Cultist", glyph: "✦", hp: 19, atk: 12, def: 3, move: 4,
              range: [1, 2], weapon: "Ash canticle", skill: "Ash canticle — ignores terrain defence." },
  crossbow: { label: "Crossbowman", glyph: "➶", hp: 22, atk: 11, def: 4, move: 4,
              range: [2, 3], weapon: "Windlass crossbow", skill: "Bolts from the treeline, never up close." },
  warlord:  { label: "Warlord", glyph: "♞", hp: 38, atk: 14, def: 8, move: 5,
              range: [1, 1], weapon: "Grave-iron maul", skill: "Dread Presence — adjacent foes deal −2 damage." },
};

// The campaign. Map rows are 12 characters wide, 9 tall. Units list their
// class, display name, side and starting tile; `lord: true` marks the unit
// whose death loses the battle (for the enemy, the warlord is just tough).
export const CHAPTERS = [
  {
    title: "Chapter 1 · The Ford of Ashes",
    objective: "Rout every brigand. If Lord Rowan falls, the banner falls with him.",
    intro: "Brigands hold the far bank of the Ashwater. Cross by the old road, keep your bowman in the pines, and break them before dusk.",
    map: [
      "....FF..MM..",
      ".F...F..M...",
      "..==...F..F.",
      "WWWW==WWWWWW",
      "WWWW==WWWWFW",
      "..F.==..F...",
      ".V..==....F.",
      "...F==.F....",
      "....==...V..",
    ],
    units: [
      { cls: "lord",     name: "Rowan",  side: "player", x: 5, y: 7, lord: true },
      { cls: "infantry", name: "Bram",   side: "player", x: 4, y: 7 },
      { cls: "archer",   name: "Wren",   side: "player", x: 3, y: 8 },
      { cls: "cavalry",  name: "Sella",  side: "player", x: 6, y: 8 },
      { cls: "mage",     name: "Odile",  side: "player", x: 6, y: 7 },
      { cls: "healer",   name: "Maren",  side: "player", x: 5, y: 8 },
      { cls: "brigand",  name: "Garr",   side: "enemy",  x: 5, y: 2 },
      { cls: "brigand",  name: "Hob",    side: "enemy",  x: 7, y: 2 },
      { cls: "crossbow", name: "Vex",    side: "enemy",  x: 8, y: 1 },
      { cls: "raider",   name: "Kett",   side: "enemy",  x: 9, y: 2 },
      { cls: "brigand",  name: "Moss",   side: "enemy",  x: 3, y: 2 },
      { cls: "cultist",  name: "Sibil",  side: "enemy",  x: 6, y: 1 },
    ],
  },
  {
    title: "Chapter 2 · Pines of the Toll-Keep",
    objective: "Seize the toll-keep road: rout the garrison. Rowan must survive.",
    intro: "The toll-keep's garrison has sold the road to the Ash Cult. Forests guard both flanks — let them guard you instead.",
    map: [
      "FF....CC..FF",
      "F..F..==..F.",
      "..F...==.F..",
      ".M....==....",
      ".MM.F.==.F..",
      "..F...==...M",
      "....F.==.MM.",
      ".V....==....",
      "....F.==..V.",
    ],
    units: [
      { cls: "lord",     name: "Rowan",  side: "player", x: 6, y: 8, lord: true },
      { cls: "infantry", name: "Bram",   side: "player", x: 5, y: 8 },
      { cls: "archer",   name: "Wren",   side: "player", x: 4, y: 8 },
      { cls: "cavalry",  name: "Sella",  side: "player", x: 8, y: 8 },
      { cls: "mage",     name: "Odile",  side: "player", x: 7, y: 8 },
      { cls: "healer",   name: "Maren",  side: "player", x: 6, y: 7 },
      { cls: "brigand",  name: "Tollman Ulf", side: "enemy", x: 6, y: 2 },
      { cls: "crossbow", name: "Pike",   side: "enemy",  x: 5, y: 1 },
      { cls: "crossbow", name: "Rook",   side: "enemy",  x: 8, y: 1 },
      { cls: "cultist",  name: "Sibil",  side: "enemy",  x: 7, y: 0 },
      { cls: "raider",   name: "Kett",   side: "enemy",  x: 2, y: 3 },
      { cls: "raider",   name: "Yara",   side: "enemy",  x: 10, y: 3 },
      { cls: "brigand",  name: "Dain",   side: "enemy",  x: 9, y: 4 },
    ],
  },
  {
    title: "Chapter 3 · The Warlord's Gate",
    objective: "Final battle — destroy Warlord Cinderjaw and his host. Rowan must survive.",
    intro: "Cinderjaw waits at his gate with cultists on the crags. Heal on the villages, bait the raiders, and bring the banner home.",
    map: [
      "MM...CC...MM",
      "M..F.==.F..M",
      "..F..==..F..",
      ".F...==...F.",
      "....F==F....",
      "..M..==..M..",
      ".V...==...V.",
      "...F.==.F...",
      "....V==V....",
    ],
    units: [
      { cls: "lord",     name: "Rowan",  side: "player", x: 5, y: 8, lord: true },
      { cls: "infantry", name: "Bram",   side: "player", x: 4, y: 8 },
      { cls: "archer",   name: "Wren",   side: "player", x: 3, y: 8 },
      { cls: "cavalry",  name: "Sella",  side: "player", x: 7, y: 8 },
      { cls: "mage",     name: "Odile",  side: "player", x: 6, y: 8 },
      { cls: "healer",   name: "Maren",  side: "player", x: 5, y: 7 },
      { cls: "warlord",  name: "Cinderjaw", side: "enemy", x: 6, y: 1 },
      { cls: "cultist",  name: "Sibil",  side: "enemy",  x: 5, y: 0 },
      { cls: "cultist",  name: "Morvain", side: "enemy", x: 7, y: 0 },
      { cls: "crossbow", name: "Rook",   side: "enemy",  x: 3, y: 2 },
      { cls: "crossbow", name: "Vex",    side: "enemy",  x: 9, y: 2 },
      { cls: "raider",   name: "Yara",   side: "enemy",  x: 1, y: 4 },
      { cls: "raider",   name: "Kett",   side: "enemy",  x: 10, y: 4 },
      { cls: "brigand",  name: "Ulf",    side: "enemy",  x: 6, y: 3 },
    ],
  },
];
