export const TILE_SIZE = 16;
export const SAVE_VERSION = 1;

/**
 * @typedef {{
 *   id: string,
 *   label: string,
 *   initiative: number,
 *   range: number,
 *   move: number,
 *   kiGain: number,
 *   power: number,
 *   guard: number,
 *   color: string
 * }} CardDefinition
 */

/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   portrait: string,
 *   color: string,
 *   maxHp: number,
 *   maxKi: number,
 *   power: number,
 *   defense: number,
 *   speed: number,
 *   blast: number,
 *   techniqueName: string,
 *   transform?: {
 *     name: string,
 *     threshold: number,
 *     cost: number,
 *     powerBonus: number,
 *     defenseBonus: number,
 *     speedBonus: number,
 *     color: string
 *   }
 * }} ActorDefinition
 */

/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   width: number,
 *   height: number,
 *   theme: string,
 *   blocked: string[],
 *   exits: Array<{ x: number, y: number, to: string, spawnX: number, spawnY: number, requiresFlag?: string }>,
 *   npcs: Array<{ id: string, name: string, x: number, y: number, color: string, eventId: string, showIf?: string, hideIf?: string }>,
 *   objects: Array<{ id: string, label: string, x: number, y: number, color: string, eventId: string, showIf?: string, hideIf?: string }>,
 *   encounterTable: string[]
 * }} MapDefinition
 */

/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   chapterId: string,
 *   allies?: string[],
 *   enemies: string[],
 *   rewardZeni: number,
 *   rewardItems?: string[],
 *   onWinEvent: string,
 *   allowRetreat?: boolean
 * }} BattleDefinition
 */

export const CARD_LIBRARY = /** @type {CardDefinition[]} */ ([
  { id: "rush", label: "Rush", initiative: 5, range: 2, move: 3, kiGain: 5, power: 4, guard: 0, color: "#ffd56a" },
  { id: "assault", label: "Assault", initiative: 4, range: 1, move: 2, kiGain: 6, power: 6, guard: 0, color: "#ff8f5a" },
  { id: "blast", label: "Blast", initiative: 3, range: 4, move: 1, kiGain: 8, power: 5, guard: 0, color: "#7bd4ff" },
  { id: "focus", label: "Focus", initiative: 2, range: 3, move: 1, kiGain: 12, power: 3, guard: 1, color: "#9affc9" },
  { id: "guard", label: "Guard", initiative: 1, range: 1, move: 1, kiGain: 10, power: 1, guard: 5, color: "#c5b5ff" },
  { id: "burst", label: "Burst", initiative: 6, range: 2, move: 2, kiGain: 4, power: 5, guard: 0, color: "#ffed8a" },
  { id: "lance", label: "Lance", initiative: 4, range: 3, move: 2, kiGain: 6, power: 4, guard: 1, color: "#93b7ff" },
  { id: "surge", label: "Surge", initiative: 5, range: 2, move: 2, kiGain: 9, power: 4, guard: 0, color: "#94ffa1" }
]);

export const ACTOR_LIBRARY = /** @type {Record<string, ActorDefinition>} */ ({
  trunks: {
    id: "trunks",
    name: "Future Trunks",
    portrait: "TR",
    color: "#c891ff",
    maxHp: 144,
    maxKi: 84,
    power: 21,
    defense: 15,
    speed: 17,
    blast: 23,
    techniqueName: "Burning Attack",
    transform: {
      name: "Super Saiyan",
      threshold: 26,
      cost: 20,
      powerBonus: 8,
      defenseBonus: 3,
      speedBonus: 5,
      color: "#ffd25a"
    }
  },
  gohan: {
    id: "gohan",
    name: "Gohan",
    portrait: "GH",
    color: "#f7e37d",
    maxHp: 118,
    maxKi: 70,
    power: 16,
    defense: 13,
    speed: 15,
    blast: 18,
    techniqueName: "Masenko"
  },
  piccolo: {
    id: "piccolo",
    name: "Piccolo",
    portrait: "PC",
    color: "#71d67b",
    maxHp: 132,
    maxKi: 78,
    power: 18,
    defense: 15,
    speed: 13,
    blast: 19,
    techniqueName: "Special Beam"
  },
  krillin: {
    id: "krillin",
    name: "Krillin",
    portrait: "KR",
    color: "#ffb05a",
    maxHp: 104,
    maxKi: 74,
    power: 14,
    defense: 12,
    speed: 16,
    blast: 17,
    techniqueName: "Kienzan"
  },
  tien: {
    id: "tien",
    name: "Tien",
    portrait: "TN",
    color: "#ff9e82",
    maxHp: 110,
    maxKi: 72,
    power: 15,
    defense: 13,
    speed: 14,
    blast: 18,
    techniqueName: "Tri-Beam"
  },
  mecha_frieza: {
    id: "mecha_frieza",
    name: "Mecha Frieza",
    portrait: "MF",
    color: "#fb7ad0",
    maxHp: 124,
    maxKi: 72,
    power: 18,
    defense: 14,
    speed: 16,
    blast: 20,
    techniqueName: "Death Beam"
  },
  king_cold: {
    id: "king_cold",
    name: "King Cold",
    portrait: "KC",
    color: "#9bd4ff",
    maxHp: 112,
    maxKi: 60,
    power: 16,
    defense: 13,
    speed: 12,
    blast: 17,
    techniqueName: "Cold Crusher"
  },
  scout_bot: {
    id: "scout_bot",
    name: "Scout Bot",
    portrait: "SB",
    color: "#82d6ff",
    maxHp: 42,
    maxKi: 28,
    power: 8,
    defense: 6,
    speed: 10,
    blast: 8,
    techniqueName: "Pulse Shot"
  },
  raider: {
    id: "raider",
    name: "Android Raider",
    portrait: "AR",
    color: "#ff7d6a",
    maxHp: 58,
    maxKi: 36,
    power: 10,
    defense: 8,
    speed: 11,
    blast: 9,
    techniqueName: "Rotor Kick"
  },
  dinosaur: {
    id: "dinosaur",
    name: "Cave Dinosaur",
    portrait: "DN",
    color: "#6ab96a",
    maxHp: 162,
    maxKi: 40,
    power: 19,
    defense: 14,
    speed: 8,
    blast: 10,
    techniqueName: "Tail Crash"
  },
  soy: {
    id: "soy",
    name: "Android Soy",
    portrait: "SY",
    color: "#fbad5b",
    maxHp: 188,
    maxKi: 88,
    power: 21,
    defense: 16,
    speed: 15,
    blast: 22,
    techniqueName: "Pressure Cannon"
  }
});

export const STORY_SCENES = {
  openingIntro: [
    { speaker: "Narrator", text: "Age 767. A sword cuts through the remains of Frieza's empire before Earth can react." },
    { speaker: "Narrator", text: "A lone youth steps into the wasteland. His power spikes, and the horizon turns gold." },
    { speaker: "Trunks", text: "So this is the place. Frieza returns here. I end it now." }
  ],
  afterOpening: [
    { speaker: "Narrator", text: "With Frieza and King Cold erased, the stranger leaves a warning: three years remain until the androids appear." },
    { speaker: "Bulma", text: "West City picked up another machine signature already. We move before the trail goes cold." },
    { speaker: "Gohan", text: "We'll search the northern routes, find the Dragon Ball, and trace whoever built this base." }
  ],
  chapterClear: [
    { speaker: "Narrator", text: "The hidden lab collapses. Soy falls, but the android project is still moving somewhere deeper underground." },
    { speaker: "Bulma", text: "The Five-Star Ball is safe. I'll keep scanning and prepare the next strike route." },
    { speaker: "Narrator", text: "Act 1 clear. The hunt for Dr. Gero continues." }
  ]
};

export const CHAPTERS = {
  opening: {
    id: "opening",
    name: "Opening - Frieza Returns"
  },
  act1: {
    id: "act1",
    name: "Act 1 - Search Route",
    startMap: "west_city",
    startX: 3,
    startY: 8,
    startingParty: ["gohan", "piccolo", "krillin", "tien"]
  }
};

export const BATTLES = /** @type {Record<string, BattleDefinition>} */ ({
  opening_frieza: {
    id: "opening_frieza",
    name: "Frieza Returns",
    chapterId: "opening",
    allies: ["trunks"],
    enemies: ["mecha_frieza", "king_cold"],
    rewardZeni: 0,
    onWinEvent: "openingBattleWon"
  },
  wild_pack: {
    id: "wild_pack",
    name: "Wild Pack",
    chapterId: "act1",
    enemies: ["scout_bot", "raider"],
    rewardZeni: 24,
    rewardItems: [],
    onWinEvent: "randomEncounterWon"
  },
  patrol_line: {
    id: "patrol_line",
    name: "Patrol Line",
    chapterId: "act1",
    enemies: ["raider", "scout_bot", "scout_bot"],
    rewardZeni: 38,
    rewardItems: ["Capsule Charge"],
    onWinEvent: "randomEncounterWon"
  },
  cave_dinosaur: {
    id: "cave_dinosaur",
    name: "Guardian of the Five-Star Ball",
    chapterId: "act1",
    enemies: ["dinosaur"],
    rewardZeni: 90,
    rewardItems: ["Five-Star Ball"],
    onWinEvent: "dinosaurDefeated"
  },
  soy_core: {
    id: "soy_core",
    name: "Soy Assault",
    chapterId: "act1",
    enemies: ["soy", "scout_bot"],
    rewardZeni: 180,
    rewardItems: ["Lab Key"],
    onWinEvent: "soyDefeated"
  }
});

export const MAPS = /** @type {Record<string, MapDefinition>} */ ({
  west_city: {
    id: "west_city",
    name: "West City",
    width: 20,
    height: 12,
    theme: "city",
    blocked: [
      "0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0", "10,0", "11,0", "12,0", "13,0", "14,0", "15,0", "16,0", "17,0", "18,0", "19,0",
      "0,11", "1,11", "2,11", "3,11", "4,11", "5,11", "6,11", "7,11", "8,11", "9,11", "10,11", "11,11", "12,11", "13,11", "14,11", "15,11", "16,11", "17,11", "18,11", "19,11",
      "0,1", "0,2", "0,3", "0,4", "0,5", "0,6", "0,7", "0,8", "0,9", "0,10",
      "19,1", "19,2", "19,3", "19,4", "19,5", "19,6", "19,7", "19,8", "19,9", "19,10",
      "2,2", "3,2", "4,2", "5,2", "2,3", "3,3", "4,3", "5,3", "2,4", "3,4", "4,4", "5,4",
      "12,2", "13,2", "14,2", "15,2", "12,3", "13,3", "14,3", "15,3", "12,4", "13,4", "14,4", "15,4"
    ],
    exits: [{ x: 18, y: 8, to: "field_route", spawnX: 1, spawnY: 8 }],
    npcs: [
      { id: "bulma", name: "Bulma", x: 7, y: 7, color: "#6ec1ff", eventId: "bulmaBriefing" },
      { id: "scout", name: "City Scout", x: 11, y: 7, color: "#f5bf6d", eventId: "cityScout" },
      { id: "mechanic", name: "Mechanic", x: 15, y: 7, color: "#ff926f", eventId: "mechanicLens" }
    ],
    objects: [
      { id: "brief_terminal", label: "Capsule Terminal", x: 7, y: 5, color: "#b7d4ff", eventId: "briefTerminal" }
    ],
    encounterTable: []
  },
  field_route: {
    id: "field_route",
    name: "North Field",
    width: 20,
    height: 12,
    theme: "field",
    blocked: [
      "0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0", "10,0", "11,0", "12,0", "13,0", "14,0", "15,0", "16,0", "17,0", "18,0", "19,0",
      "0,11", "1,11", "2,11", "3,11", "4,11", "5,11", "6,11", "7,11", "8,11", "9,11", "10,11", "11,11", "12,11", "13,11", "14,11", "15,11", "16,11", "17,11", "18,11", "19,11",
      "0,1", "0,2", "0,3", "0,4", "0,5", "0,6", "0,7", "0,8", "0,9", "0,10",
      "19,1", "19,2", "19,3", "19,4", "19,5", "19,6", "19,7", "19,8", "19,9", "19,10",
      "8,5", "8,6", "8,7", "9,7", "10,7", "11,7", "13,3", "13,4", "14,4"
    ],
    exits: [
      { x: 1, y: 8, to: "west_city", spawnX: 17, spawnY: 8 },
      { x: 18, y: 3, to: "mountain_path", spawnX: 1, spawnY: 8 },
      { x: 12, y: 10, to: "lab_gate", spawnX: 10, spawnY: 1 }
    ],
    npcs: [
      { id: "ranger", name: "Ranger", x: 5, y: 8, color: "#f2d67a", eventId: "fieldHint" }
    ],
    objects: [],
    encounterTable: ["wild_pack", "patrol_line"]
  },
  mountain_path: {
    id: "mountain_path",
    name: "Mountain Path",
    width: 20,
    height: 12,
    theme: "mountain",
    blocked: [
      "0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0", "10,0", "11,0", "12,0", "13,0", "14,0", "15,0", "16,0", "17,0", "18,0", "19,0",
      "0,11", "1,11", "2,11", "3,11", "4,11", "5,11", "6,11", "7,11", "8,11", "9,11", "10,11", "11,11", "12,11", "13,11", "14,11", "15,11", "16,11", "17,11", "18,11", "19,11",
      "0,1", "0,2", "0,3", "0,4", "0,5", "0,6", "0,7", "0,8", "0,9", "0,10",
      "19,1", "19,2", "19,3", "19,4", "19,5", "19,6", "19,7", "19,8", "19,9", "19,10",
      "7,2", "8,2", "9,2", "10,2", "11,2", "12,2", "13,2", "14,2",
      "12,6", "13,6", "14,6", "15,6", "16,6", "17,6"
    ],
    exits: [
      { x: 1, y: 8, to: "field_route", spawnX: 17, spawnY: 3 },
      { x: 15, y: 4, to: "dino_cave", spawnX: 2, spawnY: 8, requiresFlag: "caveRevealed" }
    ],
    npcs: [],
    objects: [
      { id: "scanner_face", label: "Rock Face", x: 14, y: 4, color: "#cccccc", eventId: "rockFaceScan" }
    ],
    encounterTable: ["wild_pack", "patrol_line"]
  },
  dino_cave: {
    id: "dino_cave",
    name: "Dino Cave",
    width: 20,
    height: 12,
    theme: "cave",
    blocked: [
      "0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0", "10,0", "11,0", "12,0", "13,0", "14,0", "15,0", "16,0", "17,0", "18,0", "19,0",
      "0,11", "1,11", "2,11", "3,11", "4,11", "5,11", "6,11", "7,11", "8,11", "9,11", "10,11", "11,11", "12,11", "13,11", "14,11", "15,11", "16,11", "17,11", "18,11", "19,11",
      "0,1", "0,2", "0,3", "0,4", "0,5", "0,6", "0,7", "0,8", "0,9", "0,10",
      "19,1", "19,2", "19,3", "19,4", "19,5", "19,6", "19,7", "19,8", "19,9", "19,10",
      "9,4", "10,4", "11,4", "6,7", "7,7", "8,7"
    ],
    exits: [{ x: 1, y: 8, to: "mountain_path", spawnX: 14, spawnY: 5 }],
    npcs: [
      { id: "dinosaur", name: "Guardian", x: 15, y: 8, color: "#79c479", eventId: "dinosaurBoss", hideIf: "gotFiveStarBall" }
    ],
    objects: [
      { id: "dragon_ball", label: "Five-Star Ball", x: 16, y: 8, color: "#ffcf5d", eventId: "dragonBallPickup", showIf: "gotFiveStarBall" }
    ],
    encounterTable: []
  },
  lab_gate: {
    id: "lab_gate",
    name: "Lab Gate",
    width: 20,
    height: 12,
    theme: "base",
    blocked: [
      "0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0", "10,0", "11,0", "12,0", "13,0", "14,0", "15,0", "16,0", "17,0", "18,0", "19,0",
      "0,11", "1,11", "2,11", "3,11", "4,11", "5,11", "6,11", "7,11", "8,11", "9,11", "10,11", "11,11", "12,11", "13,11", "14,11", "15,11", "16,11", "17,11", "18,11", "19,11",
      "0,1", "0,2", "0,3", "0,4", "0,5", "0,6", "0,7", "0,8", "0,9", "0,10",
      "19,1", "19,2", "19,3", "19,4", "19,5", "19,6", "19,7", "19,8", "19,9", "19,10",
      "6,2", "7,2", "8,2", "9,2", "10,2", "11,2", "12,2", "13,2",
      "6,3", "13,3", "6,4", "13,4"
    ],
    exits: [
      { x: 10, y: 1, to: "field_route", spawnX: 12, spawnY: 9 },
      { x: 10, y: 5, to: "lab_core", spawnX: 10, spawnY: 9, requiresFlag: "labGateOpen" }
    ],
    npcs: [
      { id: "guard", name: "Console", x: 10, y: 4, color: "#97dbff", eventId: "gateConsole" }
    ],
    objects: [],
    encounterTable: ["wild_pack"]
  },
  lab_core: {
    id: "lab_core",
    name: "Lab Core",
    width: 20,
    height: 12,
    theme: "core",
    blocked: [
      "0,0", "1,0", "2,0", "3,0", "4,0", "5,0", "6,0", "7,0", "8,0", "9,0", "10,0", "11,0", "12,0", "13,0", "14,0", "15,0", "16,0", "17,0", "18,0", "19,0",
      "0,11", "1,11", "2,11", "3,11", "4,11", "5,11", "6,11", "7,11", "8,11", "9,11", "10,11", "11,11", "12,11", "13,11", "14,11", "15,11", "16,11", "17,11", "18,11", "19,11",
      "0,1", "0,2", "0,3", "0,4", "0,5", "0,6", "0,7", "0,8", "0,9", "0,10",
      "19,1", "19,2", "19,3", "19,4", "19,5", "19,6", "19,7", "19,8", "19,9", "19,10",
      "7,3", "8,3", "9,3", "10,3", "11,3", "12,3", "7,7", "8,7", "9,7", "10,7", "11,7", "12,7"
    ],
    exits: [{ x: 10, y: 9, to: "lab_gate", spawnX: 10, spawnY: 6 }],
    npcs: [
      { id: "scientist", name: "Scientist", x: 4, y: 8, color: "#f1f1f1", eventId: "scientistPrisoner", hideIf: "soyDefeated" },
      { id: "soy", name: "Soy", x: 15, y: 5, color: "#ffb56a", eventId: "soyBoss", hideIf: "soyDefeated" }
    ],
    objects: [],
    encounterTable: ["patrol_line"]
  }
});

export function createNewSave(slotIndex = 0) {
  const chapter = CHAPTERS.act1;
  return {
    version: SAVE_VERSION,
    slotIndex,
    chapterId: "opening",
    currentMapId: "",
    currentX: 0,
    currentY: 0,
    facing: "right",
    battleMode: "3d",
    flags: {
      bulmaBriefing: false,
      cityScout: false,
      receivedScannerLens: false,
      fieldHint: false,
      caveRevealed: false,
      gotFiveStarBall: false,
      labGateOpen: false,
      scientistPrisoner: false,
      soyDefeated: false,
      chapterClear: false
    },
    inventory: {
      items: ["Senzu Bean", "Senzu Bean"],
      zeni: 120
    },
    dragonBalls: [],
    party: chapter.startingParty.map((actorId, index) => createPartyMember(actorId, index)),
    reserve: [],
    clearedChapters: [],
    rngState: 1000 + slotIndex * 97,
    totalSteps: 0,
    encounterMeter: 0
  };
}

export function createPartyMember(actorId, index = 0) {
  const base = ACTOR_LIBRARY[actorId];
  return {
    actorId,
    slot: index,
    hp: base.maxHp,
    ki: Math.round(base.maxKi * 0.35),
    form: "base",
    alive: true
  };
}

export function getObjectiveText(save) {
  const flags = save.flags;
  if (save.chapterId === "opening") {
    return "Defeat Mecha Frieza and King Cold.";
  }
  if (!flags.bulmaBriefing) {
    return "Talk to Bulma in West City.";
  }
  if (!flags.cityScout) {
    return "Find someone in West City who saw the android route.";
  }
  if (!flags.receivedScannerLens) {
    return "Take the clue to the mechanic and get a Scanner Lens.";
  }
  if (!flags.caveRevealed) {
    return "Use the Scanner Lens on the sealed rock face in Mountain Path.";
  }
  if (!flags.gotFiveStarBall) {
    return "Defeat the cave guardian and recover the Five-Star Ball.";
  }
  if (!flags.labGateOpen) {
    return "Bring the Five-Star Ball signal to the Lab Gate console.";
  }
  if (!flags.scientistPrisoner) {
    return "Search the Lab Core and locate the imprisoned scientist.";
  }
  if (!flags.soyDefeated) {
    return "Defeat Soy and shut down the hidden lab.";
  }
  return "Act 1 complete. Save from the system menu or return to the title screen.";
}

export function getMap(mapId) {
  return MAPS[mapId];
}

export function getBattle(battleId) {
  return BATTLES[battleId];
}

export function visibleEntities(mapDef, flags) {
  const matches = (entity) => {
    if (entity.showIf && !flags[entity.showIf]) {
      return false;
    }
    if (entity.hideIf && flags[entity.hideIf]) {
      return false;
    }
    return true;
  };
  return {
    npcs: mapDef.npcs.filter(matches),
    objects: mapDef.objects.filter(matches)
  };
}
