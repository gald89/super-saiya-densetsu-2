import {
  ACTOR_LIBRARY,
  CARD_LIBRARY,
  CHAPTERS,
  STORY_SCENES,
  TILE_SIZE,
  createNewSave,
  getBattle,
  getMap,
  getObjectiveText,
  visibleEntities,
} from "./content.js";
import { drawActorSprite, drawBattleBackdrop, drawBattleCardSprite, drawEntitySprite, drawMapDecor, drawPortraitSprite } from "./sprites.js";

const STORAGE_KEY = "dbz3-browser-remake-slots";
const VIRTUAL_WIDTH = 320;
const VIRTUAL_HEIGHT = 240;
const FIXED_STEP = 1 / 60;
const MAP_VIEW_HEIGHT = 192;
const MAP_HUD_TOP = 176;
const BATTLE_SCENE_HEIGHT = 166;
const BATTLE_HUD_TOP = 168;
const BATTLE_HUD_HEIGHT = 64;
const BATTLE_CARD_WIDTH = 24;
const BATTLE_CARD_HEIGHT = 52;
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
canvas.width = VIRTUAL_WIDTH;
canvas.height = VIRTUAL_HEIGHT;
ctx.imageSmoothingEnabled = false;
canvas.focus();

const state = {
  scene: "title",
  titleIndex: 0,
  titleOptions: ["New Game", "Continue", "Controls"],
  slotIndex: 0,
  slotMode: "new",
  slots: loadSlots(),
  save: null,
  selectedSlot: 0,
  systemMenuIndex: 0,
  systemOptions: ["Save", "Battle Mode", "Return Title", "Cancel"],
  story: {
    pages: [],
    index: 0,
    onComplete: null,
  },
  mapMessage: null,
  notificationTimer: 0,
  input: createInput(),
  mouse: createMouse(),
  battle: null,
  time: 0,
  mapWalkTimer: 0,
  mapWalkFrame: 0,
};

const audio = createAudio();

function loadSlots() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [null, null, null];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? [parsed[0] || null, parsed[1] || null, parsed[2] || null] : [null, null, null];
  } catch {
    return [null, null, null];
  }
}

function persistSlots() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.slots));
}

function createInput() {
  return {
    down: new Set(),
    pressed: new Set(),
  };
}

function createMouse() {
  return {
    x: 0,
    y: 0,
    clicked: false,
  };
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function addNotification(text, ttl = 2.2) {
  state.mapMessage = text;
  state.notificationTimer = ttl;
}

function setScene(scene) {
  state.scene = scene;
  state.mapWalkTimer = 0;
  state.mapWalkFrame = 0;
}

function startStory(pages, onComplete) {
  state.story.pages = pages;
  state.story.index = 0;
  state.story.onComplete = onComplete;
  setScene("story");
}

function startNewGame(slotIndex) {
  state.selectedSlot = slotIndex;
  state.save = createNewSave(slotIndex);
  startStory(STORY_SCENES.openingIntro, () => startBattle("opening_frieza", { source: "scripted" }));
}

function enterAct1() {
  const chapter = CHAPTERS.act1;
  state.save.chapterId = "act1";
  state.save.currentMapId = chapter.startMap;
  state.save.currentX = chapter.startX;
  state.save.currentY = chapter.startY;
  state.save.facing = "right";
  state.save.encounterMeter = 0;
  addNotification("Act 1 start. Search West City.");
  setScene("map");
}

function loadGame(slotIndex) {
  const slot = state.slots[slotIndex];
  if (!slot) {
    return;
  }
  state.selectedSlot = slotIndex;
  state.save = deepClone(slot);
  addNotification(`Loaded Slot ${slotIndex + 1}`);
  setScene("map");
}

function saveGame() {
  if (!state.save) {
    return;
  }
  state.slots[state.selectedSlot] = deepClone(state.save);
  persistSlots();
  addNotification(`Saved to Slot ${state.selectedSlot + 1}`);
}

function getParty() {
  return state.save ? state.save.party : [];
}

function currentMap() {
  return state.save ? getMap(state.save.currentMapId) : null;
}

function currentVisibleEntities() {
  const mapDef = currentMap();
  if (!mapDef || !state.save) {
    return { npcs: [], objects: [] };
  }
  return visibleEntities(mapDef, state.save.flags);
}

function rand() {
  if (!state.save) {
    return 0.5;
  }
  state.save.rngState = (state.save.rngState * 1664525 + 1013904223) >>> 0;
  return state.save.rngState / 0xffffffff;
}

function createBattleActor(actorId, index, team, partyMember) {
  const base = ACTOR_LIBRARY[actorId];
  const member = partyMember || {
    hp: base.maxHp,
    ki: Math.round(base.maxKi * 0.45),
    form: "base",
    alive: true,
  };
  return {
    actorId,
    name: base.name,
    portrait: base.portrait,
    team,
    index,
    hp: member.hp,
    ki: member.ki,
    maxHp: base.maxHp,
    maxKi: base.maxKi,
    power: base.power,
    defense: base.defense,
    speed: base.speed,
    blast: base.blast,
    techniqueName: base.techniqueName,
    color: base.color,
    transform: base.transform || null,
    form: member.form || "base",
    position: team === "ally" ? 2 + index : 10 + index,
    guard: 0,
    turnFlash: 0,
  };
}

function drawHand() {
  const hand = [];
  for (let i = 0; i < 5; i += 1) {
    hand.push(deepClone(CARD_LIBRARY[Math.floor(rand() * CARD_LIBRARY.length)]));
  }
  return hand;
}

function startBattle(battleId, context = {}) {
  const def = getBattle(battleId);
  const allies = (def.allies || getParty().map((member) => member.actorId)).map((actorId, index) =>
    createBattleActor(actorId, index, "ally", def.allies ? null : getParty()[index]),
  );
  const enemies = def.enemies.map((actorId, index) => createBattleActor(actorId, index, "enemy", null));
  if (def.id === "opening_frieza") {
    allies[0].form = allies[0].transform?.name || "base";
    allies[0].ki = allies[0].maxKi;
    enemies.forEach((enemy, index) => {
      enemy.hp = Math.round(enemy.maxHp * (index === 0 ? 0.52 : 0.44));
      enemy.ki = Math.round(enemy.maxKi * 0.3);
    });
  }
  state.battle = {
    id: def.id,
    name: def.name,
    mode: state.save?.battleMode || "3d",
    phase: "intro",
    introTimer: 1.2,
    result: null,
    resultTimer: 0.8,
    hand: drawHand(),
    selectedCardIndex: 0,
    commandIndex: 0,
    specialIndex: 0,
    itemIndex: 0,
    targetIndex: 0,
    selectedActorIndex: 0,
    attackAssignments: allies.map(() => null),
    confirmIndex: 0,
    commands: ["Attack", "Item", "Run", "Menu"],
    allies,
    enemies,
    log: [`${def.name} starts.`],
    rewardZeni: def.rewardZeni,
    rewardItems: def.rewardItems || [],
    onWinEvent: def.onWinEvent,
    source: context.source || "map",
    menuMode: "command",
    selectedItemName: null,
    selectedCommand: "Attack",
  };
  setScene("battle");
}

function wrapIndex(index, length) {
  return (index + length) % length;
}

function consumePress(key) {
  if (state.input.pressed.has(key)) {
    state.input.pressed.delete(key);
    return true;
  }
  return false;
}

function mouseClickInside(x, y, w, h) {
  if (!state.mouse.clicked) {
    return false;
  }
  return state.mouse.x >= x && state.mouse.x <= x + w && state.mouse.y >= y && state.mouse.y <= y + h;
}

function updateTitle() {
  if (consumePress("ArrowUp")) {
    state.titleIndex = wrapIndex(state.titleIndex - 1, state.titleOptions.length);
    audio.ui();
  }
  if (consumePress("ArrowDown")) {
    state.titleIndex = wrapIndex(state.titleIndex + 1, state.titleOptions.length);
    audio.ui();
  }
  if (mouseClickInside(90, 90, 140, 16)) {
    state.titleIndex = 0;
  }
  if (mouseClickInside(90, 108, 140, 16)) {
    state.titleIndex = 1;
  }
  if (mouseClickInside(90, 126, 140, 16)) {
    state.titleIndex = 2;
  }
  if (consumePress("Enter") || consumePress("Space") || state.mouse.clicked) {
    audio.confirm();
    if (state.titleIndex === 0) {
      state.slotMode = "new";
      state.slotIndex = 0;
      setScene("slot");
    } else if (state.titleIndex === 1) {
      state.slotMode = "continue";
      state.slotIndex = 0;
      setScene("slot");
    } else {
      addNotification("Map: arrows. Interact: space. Menu: esc. Battle mode: T. Fullscreen: F.");
    }
  }
}

function updateSlotSelect() {
  if (consumePress("ArrowUp")) {
    state.slotIndex = wrapIndex(state.slotIndex - 1, 3);
    audio.ui();
  }
  if (consumePress("ArrowDown")) {
    state.slotIndex = wrapIndex(state.slotIndex + 1, 3);
    audio.ui();
  }
  for (let i = 0; i < 3; i += 1) {
    if (mouseClickInside(74, 66 + i * 30, 172, 24)) {
      state.slotIndex = i;
    }
  }
  if (consumePress("Escape")) {
    setScene("title");
  }
  if (consumePress("Enter") || consumePress("Space") || state.mouse.clicked) {
    if (state.slotMode === "continue" && !state.slots[state.slotIndex]) {
      addNotification("Empty slot.");
      return;
    }
    audio.confirm();
    if (state.slotMode === "new") {
      startNewGame(state.slotIndex);
    } else {
      loadGame(state.slotIndex);
    }
  }
}

function updateStory() {
  if (consumePress("Enter") || consumePress("Space") || state.mouse.clicked) {
    audio.confirm();
    state.story.index += 1;
    if (state.story.index >= state.story.pages.length) {
      const next = state.story.onComplete;
      state.story.pages = [];
      state.story.index = 0;
      state.story.onComplete = null;
      if (next) {
        next();
      } else {
        setScene("map");
      }
    }
  }
}

function attemptMove(dx, dy, facing) {
  const mapDef = currentMap();
  if (!mapDef || !state.save) {
    return;
  }
  const nextX = state.save.currentX + dx;
  const nextY = state.save.currentY + dy;
  state.save.facing = facing;
  if (nextX < 0 || nextX >= mapDef.width || nextY < 0 || nextY >= mapDef.height) {
    return;
  }
  if (mapDef.blocked.includes(`${nextX},${nextY}`)) {
    audio.bump();
    return;
  }
  const occupied = [...currentVisibleEntities().npcs, ...currentVisibleEntities().objects].some((entity) => entity.x === nextX && entity.y === nextY);
  if (occupied) {
    audio.bump();
    return;
  }
  state.save.currentX = nextX;
  state.save.currentY = nextY;
  state.mapWalkTimer = 0.18;
  state.mapWalkFrame = (state.mapWalkFrame + 1) % 2;
  state.save.totalSteps += 1;
  state.save.encounterMeter += 1;
  audio.step();
  const exit = mapDef.exits.find((candidate) => candidate.x === nextX && candidate.y === nextY && (!candidate.requiresFlag || state.save.flags[candidate.requiresFlag]));
  if (exit) {
    state.save.currentMapId = exit.to;
    state.save.currentX = exit.spawnX;
    state.save.currentY = exit.spawnY;
    addNotification(getMap(exit.to).name);
    return;
  }
  maybeTriggerEncounter(mapDef);
}

function maybeTriggerEncounter(mapDef) {
  if (!mapDef.encounterTable.length || state.scene !== "map") {
    return;
  }
  if (state.save.encounterMeter < 7) {
    return;
  }
  const chance = 0.16 + Math.min(0.12, state.save.encounterMeter * 0.01);
  if (rand() < chance) {
    state.save.encounterMeter = 0;
    const battleId = mapDef.encounterTable[Math.floor(rand() * mapDef.encounterTable.length)];
    startBattle(battleId, { source: "encounter" });
  }
}

function currentMapInteractionTarget() {
  const mapDef = currentMap();
  if (!mapDef || !state.save) {
    return null;
  }
  const facingOffset = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
  }[state.save.facing] || [1, 0];
  const targetX = state.save.currentX + facingOffset[0];
  const targetY = state.save.currentY + facingOffset[1];
  const entities = [...currentVisibleEntities().npcs, ...currentVisibleEntities().objects];
  return entities.find((entity) => entity.x === targetX && entity.y === targetY)
    || entities.find((entity) => entity.x === state.save.currentX && entity.y === state.save.currentY)
    || null;
}

function drawMapPortrait(x, y, focusTarget) {
  drawRetroBattleWindow(x, y, 42, 44, "#fff7de", "#d85f1c");
  const portraitId = focusTarget?.id || getParty()[0]?.actorId || "gohan";
  let drew = drawPortraitSprite(ctx, portraitId, x + 5, y + 6);
  if (!drew && focusTarget && focusTarget.name) {
    drew = drawEntitySprite(ctx, focusTarget.id, x + 7, y + 6, {
      scale: 1.6,
      mode: "map",
      facing: state.save?.facing || "down",
      walking: false,
    });
  }
  if (!drew) {
    drew = drawActorSprite(ctx, getParty()[0]?.actorId || "gohan", x + 6, y + 6, {
      scale: 1.6,
      facing: state.save?.facing || "down",
      mode: "map",
      walking: false,
    });
  }
  if (!drew) {
    ctx.fillStyle = "#d85f1c";
    ctx.fillRect(x + 10, y + 8, 22, 28);
  }
}

function interactOnMap() {
  const target = currentMapInteractionTarget();
  if (!target) {
    addNotification("Nothing to inspect.");
    return;
  }
  audio.confirm();
  runMapEvent(target.eventId);
}

function runMapEvent(eventId) {
  const flags = state.save.flags;
  switch (eventId) {
    case "bulmaBriefing":
      flags.bulmaBriefing = true;
      startStory(
        [
          { speaker: "Bulma", text: "A machine convoy vanished north of the city. Somebody moved the lab already." },
          { speaker: "Bulma", text: "Get a route clue, borrow a Scanner Lens, and secure any Dragon Ball before the androids do." },
        ],
        () => setScene("map"),
      );
      break;
    case "briefTerminal":
      startStory(
        [
          { speaker: "Terminal", text: "Objective log updated." },
          { speaker: "Terminal", text: getObjectiveText(state.save) },
        ],
        () => setScene("map"),
      );
      break;
    case "cityScout":
      flags.cityScout = true;
      startStory(
        [
          { speaker: "City Scout", text: "I saw scorched tracks leaving the north field and turning toward the mountain wall." },
          { speaker: "City Scout", text: "The signal vanished near a cliff face. It looked like a hidden entrance." },
        ],
        () => setScene("map"),
      );
      break;
    case "mechanicLens":
      if (!flags.cityScout) {
        startStory([{ speaker: "Mechanic", text: "If you need sensor gear, first tell me where the machine trail goes." }], () => setScene("map"));
        break;
      }
      if (!flags.receivedScannerLens) {
        flags.receivedScannerLens = true;
        state.save.inventory.items.push("Scanner Lens");
        startStory(
          [
            { speaker: "Mechanic", text: "Take this Scanner Lens. It reads hollow steel behind stone if you face the seam directly." },
            { speaker: "Gohan", text: "Perfect. We'll use it on the mountain wall." },
          ],
          () => setScene("map"),
        );
      } else {
        startStory([{ speaker: "Mechanic", text: "Line up with the rock face and use the Scanner Lens." }], () => setScene("map"));
      }
      break;
    case "fieldHint":
      flags.fieldHint = true;
      startStory([{ speaker: "Ranger", text: "The animals stopped crossing the south gate. Something metallic is humming under the ridge." }], () => setScene("map"));
      break;
    case "rockFaceScan":
      if (!flags.receivedScannerLens) {
        startStory([{ speaker: "Gohan", text: "Bulma's clue said we need a Scanner Lens before this wall makes sense." }], () => setScene("map"));
        break;
      }
      if (!flags.caveRevealed) {
        flags.caveRevealed = true;
        startStory(
          [
            { speaker: "Scanner Lens", text: "Hollow chamber detected. Door seam opened." },
            { speaker: "Piccolo", text: "The cave is live. Stay sharp." },
          ],
          () => setScene("map"),
        );
      } else {
        startStory([{ speaker: "Gohan", text: "The hidden cave is open." }], () => setScene("map"));
      }
      break;
    case "dinosaurBoss":
      startBattle("cave_dinosaur", { source: "scripted" });
      break;
    case "dragonBallPickup":
      startStory([{ speaker: "Narrator", text: "The Five-Star Ball pulses in the cave light. Bulma can use this resonance to trace the hidden base." }], () => setScene("map"));
      break;
    case "gateConsole":
      if (!flags.gotFiveStarBall) {
        startStory([{ speaker: "Console", text: "Signal mismatch. A Dragon Ball resonance is required." }], () => setScene("map"));
        break;
      }
      if (!flags.labGateOpen) {
        flags.labGateOpen = true;
        startStory(
          [
            { speaker: "Console", text: "Five-Star Ball signature accepted. Gate unlocked." },
            { speaker: "Piccolo", text: "The lab is open. Move." },
          ],
          () => setScene("map"),
        );
      } else {
        startStory([{ speaker: "Console", text: "Lab gate remains unlocked." }], () => setScene("map"));
      }
      break;
    case "scientistPrisoner":
      flags.scientistPrisoner = true;
      startStory(
        [
          { speaker: "Scientist", text: "Soy stayed near the reactor core. Shut him down and the lab goes dark." },
          { speaker: "Scientist", text: "He reroutes ki from the android prototypes. Expect heavy ranged fire." },
        ],
        () => setScene("map"),
      );
      break;
    case "soyBoss":
      if (!flags.scientistPrisoner) {
        startStory([{ speaker: "Soy", text: "No sightseeing. Find the scientist first if you want answers." }], () => setScene("map"));
        break;
      }
      startBattle("soy_core", { source: "scripted" });
      break;
    default:
      addNotification(`Unhandled event: ${eventId}`);
      break;
  }
}

function updateMap(dt) {
  if (!state.save) {
    setScene("title");
    return;
  }
  state.mapWalkTimer = Math.max(0, state.mapWalkTimer - dt);
  if (consumePress("Escape")) {
    state.systemMenuIndex = 0;
    setScene("system");
    return;
  }
  if (consumePress("KeyT")) {
    toggleBattleMode();
  }
  if (consumePress("KeyS")) {
    saveGame();
  }
  if (consumePress("Space") || consumePress("Enter")) {
    interactOnMap();
    return;
  }
  if (consumePress("ArrowUp")) {
    attemptMove(0, -1, "up");
  } else if (consumePress("ArrowDown")) {
    attemptMove(0, 1, "down");
  } else if (consumePress("ArrowLeft")) {
    attemptMove(-1, 0, "left");
  } else if (consumePress("ArrowRight")) {
    attemptMove(1, 0, "right");
  }
  if (state.notificationTimer > 0) {
    state.notificationTimer = Math.max(0, state.notificationTimer - dt);
    if (state.notificationTimer === 0) {
      state.mapMessage = null;
    }
  }
}

function toggleBattleMode() {
  if (!state.save) {
    return;
  }
  state.save.battleMode = state.save.battleMode === "3d" ? "2d" : "3d";
  if (state.battle) {
    state.battle.mode = state.save.battleMode;
  }
  addNotification(`Battle mode: ${state.save.battleMode.toUpperCase()}`);
}

function updateSystemMenu() {
  if (consumePress("ArrowUp")) {
    state.systemMenuIndex = wrapIndex(state.systemMenuIndex - 1, state.systemOptions.length);
    audio.ui();
  }
  if (consumePress("ArrowDown")) {
    state.systemMenuIndex = wrapIndex(state.systemMenuIndex + 1, state.systemOptions.length);
    audio.ui();
  }
  if (consumePress("Escape")) {
    setScene("map");
    return;
  }
  if (consumePress("Enter") || consumePress("Space")) {
    const choice = state.systemOptions[state.systemMenuIndex];
    if (choice === "Save") {
      saveGame();
      setScene("map");
    } else if (choice === "Battle Mode") {
      toggleBattleMode();
      setScene("map");
    } else if (choice === "Return Title") {
      state.save = null;
      state.battle = null;
      setScene("title");
    } else {
      setScene("map");
    }
  }
}

function battleMenuOptions(battle) {
  return battle.commands;
}

function availableBattleSpecialCommands(battle) {
  const leader = battle.allies.find((actor) => actor.hp > 0);
  const commands = ["Blast", "Guard"];
  if (Boolean(leader?.transform) && leader.form === "base" && leader.ki >= leader.transform.threshold) {
    commands.push("Transform");
  }
  if (state.save.dragonBalls.length >= 7) {
    commands.push("Wish");
  }
  commands.push("Auto");
  return commands;
}

function battleInventoryEntries() {
  const counts = new Map();
  for (const itemName of state.save.inventory.items) {
    counts.set(itemName, (counts.get(itemName) || 0) + 1);
  }
  return [...counts.entries()].map(([name, count]) => ({
    name,
    count,
    usable: isBattleUsableItem(name),
  }));
}

function isBattleUsableItem(itemName) {
  return itemName === "Senzu Bean" || itemName === "Capsule Charge";
}

function firstLivingBattleAllyIndex(battle) {
  const index = battle.allies.findIndex((actor) => actor.hp > 0);
  return index >= 0 ? index : 0;
}

function stepBattleAllyIndex(battle, currentIndex, delta, includeKo = false) {
  if (!battle.allies.length) {
    return 0;
  }
  let nextIndex = clamp(currentIndex, 0, battle.allies.length - 1);
  for (let attempt = 0; attempt < battle.allies.length; attempt += 1) {
    nextIndex = wrapIndex(nextIndex + delta, battle.allies.length);
    if (includeKo || battle.allies[nextIndex].hp > 0) {
      return nextIndex;
    }
  }
  return nextIndex;
}

function createBattleAttackAssignments(battle) {
  return battle.allies.map(() => null);
}

function clearBattleAttackAssignments(battle) {
  battle.attackAssignments = createBattleAttackAssignments(battle);
  battle.confirmIndex = 0;
}

function assignedBattleActorIndices(battle, includeKo = false) {
  const indices = [];
  const assignments = battle.attackAssignments || [];
  for (let index = 0; index < assignments.length; index += 1) {
    if (assignments[index] == null) {
      continue;
    }
    const actor = battle.allies[index];
    if (!actor) {
      continue;
    }
    if (includeKo || actor.hp > 0) {
      indices.push(index);
    }
  }
  return indices;
}

function assignedBattleActorCount(battle, includeKo = false) {
  return assignedBattleActorIndices(battle, includeKo).length;
}

function allLivingBattleAlliesAssigned(battle) {
  return battle.allies.every((actor, index) => actor.hp <= 0 || battle.attackAssignments[index] != null);
}

function nextUnassignedBattleAllyIndex(battle, currentIndex = -1) {
  if (!battle.allies.length) {
    return 0;
  }
  for (let attempt = 0; attempt < battle.allies.length; attempt += 1) {
    const nextIndex = wrapIndex(currentIndex + 1 + attempt, battle.allies.length);
    if (battle.allies[nextIndex].hp > 0 && battle.attackAssignments[nextIndex] == null) {
      return nextIndex;
    }
  }
  return firstLivingBattleAllyIndex(battle);
}

function refreshBattleOutcome(battle) {
  const enemiesAlive = battle.enemies.some((entry) => entry.hp > 0);
  const alliesAlive = battle.allies.some((entry) => entry.hp > 0);
  if (!enemiesAlive) {
    battle.result = "win";
    return battle.result;
  }
  if (!alliesAlive) {
    battle.result = "lose";
    return battle.result;
  }
  battle.result = null;
  return null;
}

function normalizeBattleMenuState(battle) {
  if (!battle.attackAssignments || battle.attackAssignments.length !== battle.allies.length) {
    clearBattleAttackAssignments(battle);
  }
  battle.commandIndex = clamp(battle.commandIndex, 0, battleMenuOptions(battle).length - 1);
  const specials = availableBattleSpecialCommands(battle);
  battle.specialIndex = clamp(battle.specialIndex, 0, Math.max(0, specials.length - 1));
  const items = battleInventoryEntries();
  battle.itemIndex = clamp(battle.itemIndex, 0, Math.max(0, items.length - 1));
  battle.targetIndex = clamp(battle.targetIndex, 0, Math.max(0, battle.allies.length - 1));
  battle.selectedActorIndex = clamp(battle.selectedActorIndex, 0, Math.max(0, battle.allies.length - 1));
  battle.selectedCardIndex = clamp(battle.selectedCardIndex, 0, Math.max(0, battle.hand.length - 1));
  if ((battle.menuMode === "attackActor" || battle.menuMode === "attackCard" || battle.menuMode === "attackConfirm") && battle.allies.some((actor) => actor.hp > 0) && battle.allies[battle.selectedActorIndex]?.hp <= 0) {
    battle.selectedActorIndex = nextUnassignedBattleAllyIndex(battle, battle.selectedActorIndex);
  }
  if (battle.menuMode === "special") {
    battle.selectedCommand = specials[battle.specialIndex] || "Blast";
  } else if (battle.menuMode === "item" || battle.menuMode === "itemTarget") {
    battle.selectedCommand = "Item";
  } else if (battle.menuMode === "attackActor" || battle.menuMode === "attackCard" || battle.menuMode === "attackConfirm") {
    battle.selectedCommand = "Attack";
    battle.confirmIndex = clamp(battle.confirmIndex || 0, 0, 1);
  } else {
    battle.selectedCommand = battleMenuOptions(battle)[battle.commandIndex] || "Attack";
  }
}

function openBattleAttackMenu(battle) {
  clearBattleAttackAssignments(battle);
  battle.menuMode = "attackActor";
  battle.selectedActorIndex = firstLivingBattleAllyIndex(battle);
  normalizeBattleMenuState(battle);
  audio.ui();
}

function openBattleAttackConfirm(battle) {
  if (!assignedBattleActorCount(battle, true)) {
    battleLog("Choose at least one fighter.");
    audio.ui();
    return;
  }
  battle.menuMode = "attackConfirm";
  battle.confirmIndex = 0;
  normalizeBattleMenuState(battle);
  audio.ui();
}

function assignBattleCardToSelectedActor(battle) {
  const actor = battle.allies[battle.selectedActorIndex];
  const card = battle.hand[battle.selectedCardIndex];
  if (!actor || actor.hp <= 0 || !card) {
    return;
  }
  const wasAssigned = battle.attackAssignments[battle.selectedActorIndex] != null;
  battle.attackAssignments[battle.selectedActorIndex] = battle.selectedCardIndex;
  battleLog(`${actor.name} is ready with ${card.label}.`);
  if (!wasAssigned && allLivingBattleAlliesAssigned(battle)) {
    audio.confirm();
    resolveBattleRound("Attack");
    return;
  }
  battle.selectedActorIndex = nextUnassignedBattleAllyIndex(battle, battle.selectedActorIndex);
  battle.menuMode = "attackActor";
  normalizeBattleMenuState(battle);
  audio.confirm();
}

function openBattleSpecialMenu(battle) {
  battle.menuMode = "special";
  battle.specialIndex = 0;
  normalizeBattleMenuState(battle);
  audio.ui();
}

function openBattleItemMenu(battle) {
  battle.menuMode = "item";
  battle.itemIndex = 0;
  battle.targetIndex = 0;
  battle.selectedItemName = null;
  normalizeBattleMenuState(battle);
  audio.ui();
}

function closeBattleSubmenu(battle) {
  if (battle.menuMode === "attackActor" || battle.menuMode === "attackCard" || battle.menuMode === "attackConfirm") {
    clearBattleAttackAssignments(battle);
  }
  battle.menuMode = "command";
  battle.selectedItemName = null;
  normalizeBattleMenuState(battle);
}

function canUseBattleItemOnTarget(itemName, target) {
  if (itemName === "Senzu Bean") {
    return target.hp <= 0 || target.hp < target.maxHp || target.ki < target.maxKi;
  }
  if (itemName === "Capsule Charge") {
    return target.ki < target.maxKi || target.hp < target.maxHp;
  }
  return false;
}

function useBattleItemOnTarget(itemName, target) {
  if (!canUseBattleItemOnTarget(itemName, target)) {
    battleLog(`${target.name} does not need ${itemName}.`);
    audio.ui();
    return false;
  }
  if (!consumeInventoryItem(itemName)) {
    battleLog(`${itemName} is not available.`);
    audio.ui();
    return false;
  }
  if (itemName === "Senzu Bean") {
    target.hp = Math.max(target.hp, Math.round(target.maxHp * 0.72));
    target.ki = Math.max(target.ki, Math.round(target.maxKi * 0.5));
    target.form = "base";
    battleLog(`${target.name} recovers with a Senzu Bean.`);
  } else if (itemName === "Capsule Charge") {
    target.hp = clamp(target.hp + 18, 0, target.maxHp);
    target.ki = clamp(target.ki + 34, 0, target.maxKi);
    battleLog(`${target.name} is recharged by Capsule tech.`);
  }
  audio.item();
  return true;
}

function attemptBattleRetreat() {
  const battle = state.battle;
  if (!battle) {
    return;
  }
  if (battle.onWinEvent !== "randomEncounterWon") {
    battleLog("No escape from this battle.");
    audio.ui();
    return;
  }
  if (rand() > 0.34) {
    battleLog("Retreated safely.");
    state.battle = null;
    addNotification("Retreated from battle.");
    setScene("map");
    audio.ui();
    return;
  }
  battleLog("Retreat failed.");
  audio.ui();
  resolveBattleRound("Guard");
}

function updateBattle(dt) {
  const battle = state.battle;
  if (!battle) {
    setScene("map");
    return;
  }
  if (refreshBattleOutcome(battle) && battle.phase !== "result") {
    battle.menuMode = "command";
    clearBattleAttackAssignments(battle);
    battle.phase = "result";
    battle.resultTimer = 0.2;
    return;
  }
  if (battle.phase === "intro") {
    battle.introTimer -= dt;
    if (battle.introTimer <= 0) {
      battle.phase = "command";
      battle.menuMode = "command";
      battle.selectedActorIndex = firstLivingBattleAllyIndex(battle);
      normalizeBattleMenuState(battle);
    }
    return;
  }
  if (battle.phase === "command") {
    normalizeBattleMenuState(battle);
    if (consumePress("KeyT")) {
      toggleBattleMode();
      battle.mode = state.save.battleMode;
    }
    if (battle.menuMode === "item") {
      const items = battleInventoryEntries();
      if (!items.length) {
        battleLog("The item bag is empty.");
        closeBattleSubmenu(battle);
        return;
      }
      if (consumePress("ArrowUp")) {
        battle.itemIndex = wrapIndex(battle.itemIndex - 1, items.length);
        audio.ui();
      }
      if (consumePress("ArrowDown")) {
        battle.itemIndex = wrapIndex(battle.itemIndex + 1, items.length);
        audio.ui();
      }
      if (consumePress("Escape")) {
        closeBattleSubmenu(battle);
        audio.ui();
      }
      if (consumePress("Enter") || consumePress("Space")) {
        const choice = items[battle.itemIndex];
        if (!choice.usable) {
          battleLog(`${choice.name} cannot be used in battle.`);
          audio.ui();
        } else {
          battle.selectedItemName = choice.name;
          battle.targetIndex = 0;
          battle.menuMode = "itemTarget";
          audio.ui();
        }
      }
      return;
    }
    if (battle.menuMode === "itemTarget") {
      if (consumePress("ArrowUp")) {
        battle.targetIndex = stepBattleAllyIndex(battle, battle.targetIndex, -1, true);
        audio.ui();
      }
      if (consumePress("ArrowDown")) {
        battle.targetIndex = stepBattleAllyIndex(battle, battle.targetIndex, 1, true);
        audio.ui();
      }
      if (consumePress("Escape")) {
        battle.menuMode = "item";
        audio.ui();
      }
      if (consumePress("Enter") || consumePress("Space")) {
        const target = battle.allies[battle.targetIndex];
        if (target && battle.selectedItemName && useBattleItemOnTarget(battle.selectedItemName, target)) {
          closeBattleSubmenu(battle);
        }
      }
      return;
    }
    if (battle.menuMode === "attackActor") {
      if (consumePress("ArrowUp")) {
        battle.selectedActorIndex = stepBattleAllyIndex(battle, battle.selectedActorIndex, -1);
        audio.ui();
      }
      if (consumePress("ArrowDown")) {
        battle.selectedActorIndex = stepBattleAllyIndex(battle, battle.selectedActorIndex, 1);
        audio.ui();
      }
      if (consumePress("KeyN")) {
        openBattleAttackConfirm(battle);
        return;
      }
      if (consumePress("Escape")) {
        closeBattleSubmenu(battle);
        audio.ui();
      }
      if (consumePress("Enter") || consumePress("Space")) {
        battle.menuMode = "attackCard";
        battle.selectedCardIndex = battle.attackAssignments[battle.selectedActorIndex] ?? 0;
        audio.ui();
      }
      return;
    }
    if (battle.menuMode === "attackCard") {
      if (consumePress("ArrowLeft")) {
        battle.selectedCardIndex = wrapIndex(battle.selectedCardIndex - 1, battle.hand.length);
        audio.ui();
      }
      if (consumePress("ArrowRight")) {
        battle.selectedCardIndex = wrapIndex(battle.selectedCardIndex + 1, battle.hand.length);
        audio.ui();
      }
      if (consumePress("KeyN")) {
        openBattleAttackConfirm(battle);
        return;
      }
      if (consumePress("Escape")) {
        battle.menuMode = "attackActor";
        audio.ui();
      }
      if (consumePress("Enter") || consumePress("Space")) {
        assignBattleCardToSelectedActor(battle);
      }
      return;
    }
    if (battle.menuMode === "attackConfirm") {
      if (consumePress("ArrowUp") || consumePress("ArrowLeft")) {
        battle.confirmIndex = wrapIndex(battle.confirmIndex - 1, 2);
        audio.ui();
      }
      if (consumePress("ArrowDown") || consumePress("ArrowRight")) {
        battle.confirmIndex = wrapIndex(battle.confirmIndex + 1, 2);
        audio.ui();
      }
      if (consumePress("Escape")) {
        battle.menuMode = "attackActor";
        audio.ui();
      }
      if (consumePress("Enter") || consumePress("Space")) {
        if (battle.confirmIndex === 0) {
          audio.confirm();
          resolveBattleRound("Attack");
        } else {
          battle.menuMode = "attackActor";
          audio.ui();
        }
      }
      return;
    }
    if (battle.menuMode === "special") {
      const commands = availableBattleSpecialCommands(battle);
      if (consumePress("ArrowLeft")) {
        battle.selectedCardIndex = wrapIndex(battle.selectedCardIndex - 1, battle.hand.length);
        audio.ui();
      }
      if (consumePress("ArrowRight")) {
        battle.selectedCardIndex = wrapIndex(battle.selectedCardIndex + 1, battle.hand.length);
        audio.ui();
      }
      if (consumePress("ArrowUp")) {
        battle.specialIndex = wrapIndex(battle.specialIndex - 1, commands.length);
        audio.ui();
      }
      if (consumePress("ArrowDown")) {
        battle.specialIndex = wrapIndex(battle.specialIndex + 1, commands.length);
        audio.ui();
      }
      if (consumePress("Escape")) {
        closeBattleSubmenu(battle);
        audio.ui();
      }
      if (consumePress("Enter") || consumePress("Space")) {
        resolveBattleRound(commands[battle.specialIndex] || "Blast", battle.allies[firstLivingBattleAllyIndex(battle)]);
      }
      return;
    }
    const commands = battleMenuOptions(battle);
    if (consumePress("ArrowUp")) {
      battle.commandIndex = wrapIndex(battle.commandIndex - 1, commands.length);
      normalizeBattleMenuState(battle);
      audio.ui();
    }
    if (consumePress("ArrowDown")) {
      battle.commandIndex = wrapIndex(battle.commandIndex + 1, commands.length);
      normalizeBattleMenuState(battle);
      audio.ui();
    }
    if (consumePress("Enter") || consumePress("Space")) {
      const selected = commands[battle.commandIndex] || "Attack";
      if (selected === "Attack") {
        openBattleAttackMenu(battle);
      } else if (selected === "Item") {
        openBattleItemMenu(battle);
      } else if (selected === "Run") {
        attemptBattleRetreat();
      } else {
        openBattleSpecialMenu(battle);
      }
    }
    return;
  }
  if (battle.phase === "resolve") {
    battle.resultTimer -= dt;
    if (battle.resultTimer <= 0) {
      if (battle.result) {
        battle.phase = "result";
      } else {
        battle.phase = "command";
        battle.menuMode = "command";
        battle.hand = drawHand();
        battle.selectedCardIndex = 0;
        battle.commandIndex = 0;
        battle.specialIndex = 0;
        battle.targetIndex = 0;
        battle.selectedActorIndex = firstLivingBattleAllyIndex(battle);
        battle.selectedItemName = null;
        clearBattleAttackAssignments(battle);
        normalizeBattleMenuState(battle);
      }
    }
    return;
  }
  if (battle.phase === "result" && (consumePress("Enter") || consumePress("Space") || state.mouse.clicked)) {
    finishBattle();
  }
}

function resolveBattleRound(commandOverride = null, actorOverride = null) {
  const battle = state.battle;
  const playerCommand = commandOverride || battle.selectedCommand || "Attack";
  const turnOrder = [];
  const assignedIndices = playerCommand === "Attack" ? assignedBattleActorIndices(battle) : [];
  const activeParticipantIndices = [];
  let actingActor = null;
  let playerCard = battle.hand[battle.selectedCardIndex];

  if (playerCommand === "Attack" && assignedIndices.length) {
    for (const actorIndex of assignedIndices) {
      const actor = battle.allies[actorIndex];
      const cardIndex = battle.attackAssignments[actorIndex];
      const card = cardIndex == null ? null : battle.hand[cardIndex];
      if (!actor || actor.hp <= 0 || !card) {
        continue;
      }
      activeParticipantIndices.push(actorIndex);
      turnOrder.push({
        actor,
        team: "ally",
        card,
        command: "Attack",
        initiative: card.initiative + actor.speed + Math.floor(rand() * 4),
      });
    }
    if (activeParticipantIndices.length) {
      const leadActor = battle.allies[activeParticipantIndices[0]];
      const leadCard = battle.hand[battle.attackAssignments[activeParticipantIndices[0]]];
      battle.log = activeParticipantIndices.length > 1
        ? [`${leadActor.name} leads ${activeParticipantIndices.length} fighters into the clash.`]
        : [`${leadActor.name} takes the lead with ${leadCard.label}.`];
    } else {
      battle.log = ["No fighters were ready."];
    }
  } else {
    actingActor = actorOverride && actorOverride.hp > 0 ? actorOverride : battle.allies.find((entry) => entry.hp > 0);
    if (actingActor && playerCard) {
      const allyCommand = playerCommand === "Auto" ? (actingActor.ki > 18 ? "Blast" : "Attack") : playerCommand;
      turnOrder.push({
        actor: actingActor,
        team: "ally",
        card: playerCard,
        command: allyCommand,
        initiative: playerCard.initiative + actingActor.speed + Math.floor(rand() * 4),
      });
      const actingActorIndex = battle.allies.indexOf(actingActor);
      if (actingActorIndex >= 0) {
        activeParticipantIndices.push(actingActorIndex);
      }
    }
    battle.log = [actingActor ? `${actingActor.name} takes the lead with ${playerCard.label}.` : `Round card: ${playerCard?.label || "-"}.`];
  }

  for (const actor of battle.enemies.filter((entry) => entry.hp > 0)) {
    const card = deepClone(CARD_LIBRARY[Math.floor(rand() * CARD_LIBRARY.length)]);
    const command = actor.ki > 18 && rand() > 0.35 ? "Blast" : "Attack";
    turnOrder.push({
      actor,
      team: "enemy",
      card,
      command,
      initiative: card.initiative + actor.speed + Math.floor(rand() * 4),
    });
  }

  if (refreshBattleOutcome(battle)) {
    battle.menuMode = "command";
    clearBattleAttackAssignments(battle);
    battle.phase = "resolve";
    battle.resultTimer = 0.6;
    return;
  }

  const activeParticipantSet = new Set(activeParticipantIndices);
  turnOrder.sort((left, right) => right.initiative - left.initiative);
  for (const turn of turnOrder) {
    if (battle.result || turn.actor.hp <= 0) {
      continue;
    }
    const defenders = turn.team === "ally"
      ? battle.enemies.filter((entry) => entry.hp > 0)
      : battle.allies.filter((entry, index) => entry.hp > 0 && (!activeParticipantSet.size || activeParticipantSet.has(index)));
    const target = defenders.sort((a, b) => a.position - b.position)[0];
    if (!target) {
      if (turn.team === "ally") {
        battle.result = "win";
        break;
      }
      if (!battle.allies.some((entry) => entry.hp > 0)) {
        battle.result = "lose";
        break;
      }
      battleLog(`${turn.actor.name} finds no active target.`);
      continue;
    }
    applyBattleTurn(turn.actor, target, turn.card, turn.command);
    const aliveEnemies = battle.enemies.some((entry) => entry.hp > 0);
    const aliveAllies = battle.allies.some((entry) => entry.hp > 0);
    if (!aliveEnemies) {
      battle.result = "win";
    } else if (!aliveAllies) {
      battle.result = "lose";
    }
  }
  clearBattleAttackAssignments(battle);
  battle.phase = "resolve";
  battle.resultTimer = battle.result ? 0.6 : 1;
}

function applyBattleTurn(actor, target, card, command) {
  actor.guard = 0;
  actor.turnFlash = 0.3;
  actor.ki = clamp(actor.ki + card.kiGain, 0, actor.maxKi);
  if (command === "Transform" && actor.transform && actor.form === "base" && actor.ki >= actor.transform.threshold) {
    actor.ki = clamp(actor.ki - actor.transform.cost, 0, actor.maxKi);
    actor.form = actor.transform.name;
    battleLog(`${actor.name} becomes ${actor.transform.name}.`);
    audio.powerUp();
    return;
  }

  if (command === "Wish" && actor.team === "ally") {
    for (const ally of state.battle.allies) {
      ally.hp = clamp(ally.hp + 28, 0, ally.maxHp);
      ally.ki = clamp(ally.ki + 18, 0, ally.maxKi);
    }
    battleLog("Shenron restores the team.");
    audio.powerUp();
    return;
  }
  if (command === "Guard") {
    actor.guard = card.guard + 4;
    battleLog(`${actor.name} guards and gathers ki.`);
    return;
  }
  const desiredMode = command === "Auto" ? (actor.ki > 18 ? "Blast" : "Strike") : command === "Attack" ? "Strike" : command;
  const desiredRange = desiredMode === "Blast" ? Math.max(card.range, 3) : card.range;
  const distance = Math.abs(actor.position - target.position);
  if (distance > desiredRange) {
    const direction = actor.team === "ally" ? 1 : -1;
    actor.position += direction * card.move;
    const afterDistance = Math.abs(actor.position - target.position);
    battleLog(`${actor.name} closes the distance.`);
    if (afterDistance > desiredRange) {
      return;
    }
  }
  const wantsBlast = desiredMode === "Blast";
  const techniqueCost = wantsBlast ? 12 : 0;
  const actualBlast = wantsBlast && actor.ki >= techniqueCost;
  if (actualBlast) {
    actor.ki = clamp(actor.ki - techniqueCost, 0, actor.maxKi);
  }
  const attackStat = actualBlast ? actor.blast : actor.power;
  const formPower = actor.form !== "base" && actor.transform ? actor.transform.powerBonus : 0;
  const formDefense = target.form !== "base" && target.transform ? target.transform.defenseBonus : 0;
  const damage = Math.max(
    1,
    Math.round(attackStat + formPower + card.power + (actualBlast ? 6 : 0) - (target.defense + formDefense + target.guard) * 0.6 + Math.floor(rand() * 5)),
  );
  target.hp = clamp(target.hp - damage, 0, target.maxHp);
  if (target.hp <= 0) {
    target.position += target.team === "ally" ? -1 : 1;
  }
  battleLog(actualBlast ? `${actor.name} fires ${actor.techniqueName} for ${damage}.` : `${actor.name} hits ${target.name} for ${damage}.`);
  if (target.hp <= 0) {
    battleLog(`${target.name} is down.`);
    audio.hit(true);
  } else {
    audio.hit(false);
  }
}

function battleLog(line) {
  state.battle.log.push(line);
  state.battle.log = state.battle.log.slice(-6);
}

function consumeInventoryItem(itemName) {
  const index = state.save.inventory.items.indexOf(itemName);
  if (index === -1) {
    return false;
  }
  state.save.inventory.items.splice(index, 1);
  return true;
}

function syncPartyFromBattle() {
  const party = state.save.party;
  for (let i = 0; i < party.length; i += 1) {
    const actor = state.battle.allies[i];
    if (!actor) {
      continue;
    }
    party[i].hp = actor.hp;
    party[i].ki = actor.ki;
    party[i].alive = actor.hp > 0;
    party[i].form = "base";
  }
}

function restoreParty(amountFactor = 1) {
  for (const member of state.save.party) {
    const base = ACTOR_LIBRARY[member.actorId];
    member.hp = Math.round(base.maxHp * amountFactor);
    member.ki = Math.round(base.maxKi * 0.45);
    member.form = "base";
    member.alive = true;
  }
}

function handleBattleWinEvent(eventName) {
  switch (eventName) {
    case "openingBattleWon":
      startStory(STORY_SCENES.afterOpening, () => {
        enterAct1();
      });
      break;
    case "randomEncounterWon":
      addNotification("Encounter cleared.");
      setScene("map");
      break;
    case "dinosaurDefeated":
      restoreParty(0.72);
      addNotification("Five-Star Ball recovered.");
      setScene("map");
      break;
    case "soyDefeated":
      state.save.flags.soyDefeated = true;
      state.save.flags.chapterClear = true;
      if (!state.save.clearedChapters.includes("act1")) {
        state.save.clearedChapters.push("act1");
      }
      restoreParty(1);
      startStory(STORY_SCENES.chapterClear, () => {
        saveGame();
        setScene("chapterClear");
      });
      break;
    default:
      setScene("map");
      break;
  }
}

function finishBattle() {
  const battle = state.battle;
  if (!battle) {
    return;
  }
  if (battle.result === "lose") {
    addNotification("Party defeated. Returning to title.");
    state.save = null;
    state.battle = null;
    setScene("title");
    return;
  }
  state.save.inventory.zeni += battle.rewardZeni;
  for (const rewardItem of battle.rewardItems) {
    if (rewardItem === "Five-Star Ball") {
      if (!state.save.dragonBalls.includes("Five-Star Ball")) {
        state.save.dragonBalls.push("Five-Star Ball");
      }
      state.save.flags.gotFiveStarBall = true;
    } else if (!state.save.inventory.items.includes(rewardItem)) {
      state.save.inventory.items.push(rewardItem);
    }
  }
  const eventName = battle.onWinEvent;
  if (eventName === "randomEncounterWon") {
    syncPartyFromBattle();
  }
  state.battle = null;
  handleBattleWinEvent(eventName);
}

function updateChapterClear() {
  if (consumePress("Enter") || consumePress("Space") || state.mouse.clicked) {
    state.save = null;
    setScene("title");
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function update(dt) {
  state.time += dt;
  if (consumePress("KeyF")) {
    toggleFullscreen().catch(() => {});
  }
  switch (state.scene) {
    case "title":
      updateTitle();
      break;
    case "slot":
      updateSlotSelect();
      break;
    case "story":
      updateStory();
      break;
    case "map":
      updateMap(dt);
      break;
    case "battle":
      updateBattle(dt);
      break;
    case "system":
      updateSystemMenu();
      break;
    case "chapterClear":
      updateChapterClear();
      break;
    default:
      break;
  }
  if (state.battle) {
    for (const actor of [...state.battle.allies, ...state.battle.enemies]) {
      actor.turnFlash = Math.max(0, actor.turnFlash - dt);
    }
  }
}

function clearScreen(color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
}

function drawPanel(x, y, w, h, fill = "#09101c", stroke = "#dec171") {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

function drawText(text, x, y, color = "#f7efda", align = "left") {
  ctx.fillStyle = color;
  ctx.font = "8px monospace";
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function drawBigText(text, x, y, color = "#fff8d7", align = "left") {
  ctx.fillStyle = color;
  ctx.font = "12px monospace";
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function wrapText(text, x, y, width, lineHeight, color = "#f7efda") {
  const words = text.split(" ");
  let line = "";
  let lineIndex = 0;
  ctx.fillStyle = color;
  ctx.font = "8px monospace";
  ctx.textAlign = "left";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width) {
      ctx.fillText(line, x, y + lineIndex * lineHeight);
      line = word;
      lineIndex += 1;
    } else {
      line = next;
    }
  }
  if (line) {
    ctx.fillText(line, x, y + lineIndex * lineHeight);
  }
}

function fitTextToWidth(text, width) {
  if (ctx.measureText(text).width <= width) {
    return text;
  }
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}..`).width > width) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}..`;
}

function drawWrappedLimitedText(text, x, y, width, lineHeight, maxLines, color = "#f7efda") {
  const words = text.split(" ");
  let line = "";
  let lineIndex = 0;
  ctx.fillStyle = color;
  ctx.font = "8px monospace";
  ctx.textAlign = "left";
  for (const word of words) {
    const next = line ? line + " " + word : word;
    if (ctx.measureText(next).width > width) {
      if (lineIndex >= maxLines - 1) {
        ctx.fillText(fitTextToWidth(next, width), x, y + lineIndex * lineHeight);
        return;
      }
      ctx.fillText(line, x, y + lineIndex * lineHeight);
      line = word;
      lineIndex += 1;
    } else {
      line = next;
    }
  }
  if (line && lineIndex < maxLines) {
    ctx.fillText(line, x, y + lineIndex * lineHeight);
  }
}
function renderTitle() {
  clearScreen("#0b1220");
  for (let i = 0; i < 80; i += 1) {
    ctx.fillStyle = i % 4 === 0 ? "#254581" : "#15284c";
    ctx.fillRect((i * 41) % VIRTUAL_WIDTH, (i * 23) % 64, 1, 1);
  }
  const glow = 0.55 + Math.sin(state.time * 2.5) * 0.25;
  ctx.fillStyle = `rgba(255, 208, 92, ${glow})`;
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, 52);
  drawBigText("DRAGON BALL Z III", 160, 42, "#08111e", "center");
  drawText("Ressen Jinzoningen - Browser Remake", 160, 55, "#d35b2c", "center");
  drawText("Faithful chapter RPG / card battle prototype", 160, 72, "#b5d8ff", "center");
  state.titleOptions.forEach((option, index) => {
    const y = 112 + index * 20;
    const active = index === state.titleIndex;
    drawPanel(90, y - 10, 140, 16, active ? "#31210c" : "#101726", active ? "#ffd279" : "#6e84a9");
    drawText(option, 160, y, active ? "#fff4ca" : "#b9cce8", "center");
  });
  drawText("Enter: confirm  Arrows: move  F: fullscreen", 160, 220, "#95a7c2", "center");
}

function slotSummary(slot) {
  if (!slot) {
    return "Empty";
  }
  return `${slot.chapterId.toUpperCase()}  ${getObjectiveText(slot).slice(0, 16)}...`;
}

function renderSlots() {
  clearScreen("#121a29");
  drawBigText(state.slotMode === "new" ? "Select Save Slot" : "Continue", 160, 34, "#ffecb0", "center");
  for (let i = 0; i < 3; i += 1) {
    const active = i === state.slotIndex;
    drawPanel(74, 76 + i * 34, 172, 26, active ? "#2a1c0b" : "#0d1522", active ? "#ffd279" : "#6882a4");
    drawText(`Slot ${i + 1}`, 88, 92 + i * 34, active ? "#fff5d9" : "#bdd2ed");
    drawText(slotSummary(state.slots[i]), 164, 92 + i * 34, "#9ec7ff", "center");
  }
  drawText("Esc: back", 160, 220, "#95a7c2", "center");
}

function renderStory() {
  clearScreen("#05070d");
  ctx.fillStyle = "#1b325f";
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, 90);
  ctx.fillStyle = "#ffcf5d";
  ctx.fillRect(0, 90, VIRTUAL_WIDTH, 2);
  drawBigText("Story", 160, 28, "#fff0c4", "center");
  const page = state.story.pages[state.story.index];
  if (!page) {
    return;
  }
  drawPanel(18, 106, 284, 84);
  drawText(page.speaker, 28, 122, "#ffd97c");
  wrapText(page.text, 28, 138, 264, 10, "#f3f7ff");
  drawText("Enter / Space", 286, 182, "#9fb1ca", "right");
}

function mapTileSeed(x, y, salt = 0) {
  return Math.abs((x * 97 + y * 57 + x * y * 13 + salt * 31) % 23);
}

function isBlockedMapTile(mapDef, blockedLookup, x, y) {
  if (x < 0 || x >= mapDef.width || y < 0 || y >= mapDef.height) {
    return true;
  }
  return blockedLookup.has(x + "," + y);
}

function isRouteTile(mapDef, x, y) {
  if (x < 0 || x >= mapDef.width || y < 0 || y >= mapDef.height) {
    return false;
  }
  switch (mapDef.id) {
    case "west_city":
      return (y >= 6 && y <= 8 && x >= 1 && x <= 18)
        || (x >= 6 && x <= 8 && y >= 4 && y <= 10)
        || (x >= 10 && x <= 12 && y >= 4 && y <= 10)
        || (x >= 14 && x <= 16 && y >= 4 && y <= 10);
    case "field_route":
      return (y >= 7 && y <= 9 && x >= 1 && x <= 11)
        || (x >= 10 && x <= 12 && y >= 7 && y <= 10)
        || (x >= 11 && x <= 18 && y >= 3 && y <= 5);
    case "mountain_path":
      return (y >= 7 && y <= 9 && x >= 1 && x <= 8)
        || (x >= 7 && x <= 10 && y >= 5 && y <= 8)
        || (x >= 9 && x <= 14 && y >= 4 && y <= 6)
        || (x >= 14 && x <= 15 && y >= 4 && y <= 5);
    case "dino_cave":
      return (y >= 7 && y <= 9 && x >= 1 && x <= 16)
        || (x >= 14 && x <= 16 && y >= 5 && y <= 9);
    case "lab_gate":
      return (y >= 8 && y <= 10 && x >= 6 && x <= 13)
        || (x >= 9 && x <= 11 && y >= 4 && y <= 10);
    case "lab_core":
      return (y >= 8 && y <= 10 && x >= 4 && x <= 15)
        || (x >= 8 && x <= 11 && y >= 4 && y <= 10);
    default:
      return false;
  }
}

function drawGrassRouteTile(mapDef, x, y) {
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;
  const seed = mapTileSeed(x, y);
  const grass = mapDef.theme === "mountain" ? "#56a44b" : "#5ab84f";
  const grassDark = mapDef.theme === "mountain" ? "#39713a" : "#3d8738";
  const grassLight = mapDef.theme === "mountain" ? "#7ccc67" : "#85da6f";
  ctx.fillStyle = grass;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = grassLight;
  ctx.fillRect(px + (seed % 4), py + 2 + (seed % 3), 3, 2);
  ctx.fillRect(px + 8, py + 5 + (seed % 2), 2, 2);
  ctx.fillStyle = grassDark;
  ctx.fillRect(px + 2 + (seed % 5), py + 10, 2, 2);
  ctx.fillRect(px + 11, py + 12 - (seed % 3), 2, 2);
  if (!isRouteTile(mapDef, x, y)) {
    return;
  }
  const north = isRouteTile(mapDef, x, y - 1);
  const south = isRouteTile(mapDef, x, y + 1);
  const west = isRouteTile(mapDef, x - 1, y);
  const east = isRouteTile(mapDef, x + 1, y);
  ctx.fillStyle = mapDef.theme === "city" ? "#d5dbe4" : "#e8d49a";
  ctx.fillRect(px + 4, py + 4, 8, 8);
  if (north) ctx.fillRect(px + 4, py, 8, 8);
  if (south) ctx.fillRect(px + 4, py + 8, 8, 8);
  if (west) ctx.fillRect(px, py + 4, 8, 8);
  if (east) ctx.fillRect(px + 8, py + 4, 8, 8);
  if ((west || east) && !north && !south) ctx.fillRect(px + 2, py + 5, 12, 6);
  if ((north || south) && !west && !east) ctx.fillRect(px + 5, py + 2, 6, 12);
  ctx.fillStyle = mapDef.theme === "city" ? "#9aa6b8" : "#c5a968";
  ctx.fillRect(px + 5, py + 6, 6, 1);
  ctx.fillRect(px + 6, py + 10, 4, 1);
}

function drawCliffTile(mapDef, blockedLookup, x, y, palette) {
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;
  const southOpen = !isBlockedMapTile(mapDef, blockedLookup, x, y + 1);
  const eastOpen = !isBlockedMapTile(mapDef, blockedLookup, x + 1, y);
  const westOpen = !isBlockedMapTile(mapDef, blockedLookup, x - 1, y);
  const northOpen = !isBlockedMapTile(mapDef, blockedLookup, x, y - 1);
  const seed = mapTileSeed(x, y, 7);
  ctx.fillStyle = palette.top;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = palette.highlight;
  ctx.fillRect(px, py, TILE_SIZE, 2);
  ctx.fillRect(px + 2, py + 2, 4, 1);
  ctx.fillRect(px + 9, py + 3, 3, 1);
  ctx.fillStyle = palette.detail;
  ctx.fillRect(px + 3 + (seed % 4), py + 5, 2, 1);
  ctx.fillRect(px + 10, py + 7 + (seed % 3), 2, 1);
  if (northOpen) {
    ctx.fillStyle = palette.rim;
    ctx.fillRect(px, py, TILE_SIZE, 3);
  }
  if (southOpen) {
    ctx.fillStyle = palette.face;
    ctx.fillRect(px, py + 8, TILE_SIZE, 8);
    ctx.fillStyle = palette.shadow;
    ctx.fillRect(px, py + 10, TILE_SIZE, 1);
    ctx.fillRect(px, py + 13, TILE_SIZE, 1);
    ctx.fillRect(px + 2 + (seed % 5), py + 15, 8, 1);
  }
  if (eastOpen) {
    ctx.fillStyle = palette.side;
    ctx.fillRect(px + 10, py + 2, 6, southOpen ? 12 : 14);
    ctx.fillStyle = palette.shadow;
    ctx.fillRect(px + 12, py + 3, 1, southOpen ? 11 : 13);
    ctx.fillRect(px + 15, py + 4, 1, southOpen ? 10 : 12);
  }
  if (westOpen) {
    ctx.fillStyle = palette.sideShadow;
    ctx.fillRect(px, py + 2, 3, southOpen ? 12 : 14);
  }
}

function drawFacilityTile(mapDef, blockedLookup, x, y) {
  const px = x * TILE_SIZE;
  const py = y * TILE_SIZE;
  const blocked = blockedLookup.has(x + "," + y);
  const themeColors = mapDef.theme === "core"
    ? { floor: "#6d3344", panel: "#8a4c62", line: "#2b1620", wall: "#47212d", wallLight: "#a95f79" }
    : { floor: "#617b88", panel: "#7f9aa7", line: "#22313a", wall: "#2f4048", wallLight: "#9dd6ea" };
  if (blocked) {
    ctx.fillStyle = themeColors.wall;
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = themeColors.wallLight;
    ctx.fillRect(px, py, TILE_SIZE, 2);
    ctx.fillRect(px + 2, py + 4, TILE_SIZE - 4, 2);
    ctx.fillStyle = themeColors.line;
    ctx.fillRect(px + 2, py + 10, TILE_SIZE - 4, 4);
    return;
  }
  ctx.fillStyle = themeColors.floor;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
  ctx.fillStyle = themeColors.panel;
  ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
  ctx.fillStyle = themeColors.line;
  ctx.fillRect(px, py + 7, TILE_SIZE, 1);
  ctx.fillRect(px + 7, py, 1, TILE_SIZE);
  if (isRouteTile(mapDef, x, y)) {
    ctx.fillStyle = mapDef.theme === "core" ? "#d7a25f" : "#d3eef8";
    ctx.fillRect(px + 5, py + 1, 6, TILE_SIZE - 2);
  }
}
function drawMapTiles(mapDef) {
  const palettes = {
    city: { bg: "#8cc46a", cliff: { top: "#4d6d97", highlight: "#80a3d4", detail: "#31486d", rim: "#688dbc", face: "#243449", side: "#2b3d57", shadow: "#182230", sideShadow: "#1d2b3d" } },
    field: { bg: "#5db650", cliff: { top: "#d9c47f", highlight: "#f0dfac", detail: "#c4a76a", rim: "#ccb16f", face: "#9e733f", side: "#866036", shadow: "#5f4121", sideShadow: "#6d4b28" } },
    mountain: { bg: "#56a44b", cliff: { top: "#dcc37f", highlight: "#f2dfaa", detail: "#c09f61", rim: "#d2b06f", face: "#a77842", side: "#8e6338", shadow: "#654522", sideShadow: "#77512c" } },
    cave: { bg: "#2a211d", cliff: { top: "#6b5748", highlight: "#8a725f", detail: "#4b3a30", rim: "#7a6452", face: "#3c2d25", side: "#31241e", shadow: "#1e1613", sideShadow: "#241a16" } },
  };
  const palette = palettes[mapDef.theme] || palettes.field;
  const blockedLookup = new Set(mapDef.blocked);
  clearScreen(palette.bg);
  for (let y = 0; y < mapDef.height; y += 1) {
    for (let x = 0; x < mapDef.width; x += 1) {
      const blocked = blockedLookup.has(x + "," + y);
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;
      if (mapDef.theme === "city") {
        if (blocked) {
          drawCliffTile(mapDef, blockedLookup, x, y, palette.cliff);
        } else {
          drawGrassRouteTile(mapDef, x, y);
          ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
          ctx.fillRect(px + 1, py + 1, TILE_SIZE - 2, 1);
        }
        continue;
      }
      if (mapDef.theme === "field" || mapDef.theme === "mountain") {
        if (blocked) {
          drawCliffTile(mapDef, blockedLookup, x, y, palette.cliff);
        } else {
          drawGrassRouteTile(mapDef, x, y);
        }
        continue;
      }
      if (mapDef.theme === "cave") {
        if (blocked) {
          drawCliffTile(mapDef, blockedLookup, x, y, palette.cliff);
        } else {
          ctx.fillStyle = "#47372e";
          ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = "#2b211c";
          ctx.fillRect(px + 3, py + 5, 3, 1);
          ctx.fillRect(px + 9, py + 10, 2, 1);
          if (isRouteTile(mapDef, x, y)) {
            ctx.fillStyle = "#7d664d";
            ctx.fillRect(px + 4, py + 4, 8, 8);
          }
        }
        continue;
      }
      drawFacilityTile(mapDef, blockedLookup, x, y);
    }
  }
  drawMapDecor(ctx, mapDef.theme, VIRTUAL_WIDTH, MAP_VIEW_HEIGHT, state.time);
  for (const exit of mapDef.exits) {
    if (!exit.requiresFlag || state.save.flags[exit.requiresFlag]) {
      ctx.fillStyle = "#fff3a8";
      ctx.fillRect(exit.x * TILE_SIZE + 4, exit.y * TILE_SIZE + 4, 8, 8);
      ctx.fillStyle = "#d85f1c";
      ctx.fillRect(exit.x * TILE_SIZE + 6, exit.y * TILE_SIZE + 6, 4, 4);
    }
  }
}

function drawSpriteShadow(x, y, width = 10, alpha = 0.22) {
  ctx.fillStyle = `rgba(3, 6, 10, ${alpha})`;
  ctx.fillRect(x, y, width, 2);
}

function drawMapEntity(tileX, tileY, spriteId, fallbackColor, fallbackGlyph, options = {}) {
  const x = tileX * TILE_SIZE;
  const y = tileY * TILE_SIZE;
  drawSpriteShadow(x + 3, y + 13, spriteId === "scanner_face" ? 12 : 10, 0.18);
  const drewSprite = drawEntitySprite(ctx, spriteId, x + 3, y + 1, {
    facing: options.facing || "down",
    mode: "map",
    time: state.time,
    walking: false,
  });
  if (!drewSprite) {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(x + 2, y + 2, 12, 12);
    drawText(fallbackGlyph, x + 8, y + 11, "#07111f", "center");
  }
}

function drawMapActor(tileX, tileY, actorId, facing) {
  const x = tileX * TILE_SIZE;
  const y = tileY * TILE_SIZE;
  drawSpriteShadow(x + 3, y + 13, 10, 0.2);
  const drewSprite = drawActorSprite(ctx, actorId, x + 3, y + 1, {
    scale: 1,
    mode: "map",
    facing,
    walking: state.mapWalkTimer > 0,
    walkFrame: state.mapWalkFrame,
  });
  if (!drewSprite) {
    ctx.fillStyle = "#ffe288";
    ctx.fillRect(x + 2, y + 2, 12, 12);
  }
  ctx.fillStyle = "#ffe288";
  ctx.fillRect(x + 6, y + 14, 4, 1);
}

function arrowForFacing(facing) {
  return { up: "^", down: "v", left: "<", right: ">" }[facing] || ">";
}

function renderMap() {
  const mapDef = currentMap();
  if (!mapDef || !state.save) {
    return;
  }
  drawMapTiles(mapDef);
  const visible = currentVisibleEntities();
  const focusTarget = currentMapInteractionTarget();
  for (const object of visible.objects) {
    drawMapEntity(object.x, object.y, object.id, object.color, object.label[0]);
  }
  for (const npc of visible.npcs) {
    drawMapEntity(npc.x, npc.y, npc.id, npc.color, npc.name[0], { facing: npc.x > state.save.currentX ? "left" : "right" });
  }
  drawMapActor(state.save.currentX, state.save.currentY, getParty()[0]?.actorId || "gohan", state.save.facing);
  drawRetroBattleWindow(4, MAP_HUD_TOP, VIRTUAL_WIDTH - 8, VIRTUAL_HEIGHT - MAP_HUD_TOP - 4, "#fff7de", "#d85f1c");
  drawMapPortrait(10, MAP_HUD_TOP + 8, focusTarget);
  const header = focusTarget ? (focusTarget.name || focusTarget.label || mapDef.name) : mapDef.name;
  const primaryText = state.mapMessage || "Objective: " + getObjectiveText(state.save);
  const nearbyNames = [...visible.npcs, ...visible.objects].map((entry) => entry.name || entry.label).join(", ");
  const nearbyLabel = nearbyNames ? "Nearby: " + nearbyNames : "Route is clear. Keep moving.";
  const supportText = focusTarget ? "Enter inspect. Facing " + (focusTarget.name || focusTarget.label) + "." : nearbyLabel;
  const statusText = "Team " + getParty().length + "  Mode " + state.save.battleMode.toUpperCase() + "  Items " + state.save.inventory.items.length + "  DB " + state.save.dragonBalls.length + "/7  Zeni " + state.save.inventory.zeni;
  drawText(fitTextToWidth(header, 240), 60, MAP_HUD_TOP + 16, "#25190e");
  drawWrappedLimitedText(primaryText, 60, MAP_HUD_TOP + 28, 250, 10, 2, state.mapMessage ? "#a73414" : "#243046");
  drawWrappedLimitedText(supportText, 60, MAP_HUD_TOP + 44, 250, 10, 1, "#4d422c");
  drawText(fitTextToWidth(statusText, 250), 60, MAP_HUD_TOP + 54, "#4d422c");
}

function drawBattleFighter(actor, x, y) {
  const transformed = actor.form !== "base";
  const isLarge = actor.actorId === "king_cold" || actor.actorId === "dinosaur";
  const spriteX = x - (isLarge ? 12 : 10);
  const spriteY = y - (actor.actorId === "dinosaur" ? 22 : isLarge ? 30 : 28);
  drawSpriteShadow(x - (isLarge ? 12 : 10), y + 7, isLarge ? 24 : 20, 0.24);
  const drewSprite = drawActorSprite(ctx, actor.actorId, spriteX, spriteY, {
    scale: 2,
    flipX: actor.team === "enemy",
    transformed,
    showAura: transformed,
    flash: actor.turnFlash > 0,
    mode: "battle",
    time: state.time,
  });
  if (!drewSprite) {
    const baseColor = transformed && actor.transform ? actor.transform.color : actor.color;
    ctx.fillStyle = baseColor;
    ctx.fillRect(x - 10, y - 22, 20, 30);
    drawText(actor.portrait, x, y - 4, "#08101c", "center");
  }
  if (transformed) {
    drawText("SS", x, y - 32, "#ffe26d", "center");
  }
}

function drawSideView(actor, x, y, leftSide) {
  if (actor.hp <= 0) {
    drawText(`${actor.name} KO`, x, y, "#ff8b8b", leftSide ? "left" : "right");
    return;
  }
  const transformed = actor.form !== "base";
  const spriteX = leftSide ? x : x - 14;
  const spriteY = y - 11;
  drawSpriteShadow(leftSide ? x + 1 : x - 13, y + 3, actor.actorId === "dinosaur" ? 14 : 10, 0.18);
  const drewSprite = drawActorSprite(ctx, actor.actorId, spriteX, spriteY, {
    scale: 1,
    flipX: !leftSide,
    transformed,
    flash: actor.turnFlash > 0,
    mode: "battle",
    time: state.time,
  });
  if (!drewSprite) {
    const baseColor = transformed && actor.transform ? actor.transform.color : actor.color;
    ctx.fillStyle = baseColor;
    ctx.fillRect(leftSide ? x : x - 20, y - 10, 20, 16);
  }
  drawText(actor.name, leftSide ? x + 18 : x - 18, y - 1, "#fff4cf", leftSide ? "left" : "right");
  const barX = leftSide ? x + 18 : x - 60;
  ctx.fillStyle = "#101726";
  ctx.fillRect(barX, y + 3, 42, 5);
  ctx.fillStyle = actor.hp / actor.maxHp > 0.5 ? "#8cff8c" : actor.hp / actor.maxHp > 0.2 ? "#ffd15d" : "#ff6a6a";
  ctx.fillRect(barX + 1, y + 4, Math.max(0, 40 * (actor.hp / actor.maxHp)), 3);
}

function drawCenteredEnemyFormation(battle, baseY, spacing, arc = 0) {
  const visibleEnemies = battle.enemies.filter((actor) => actor.hp > 0);
  if (!visibleEnemies.length) {
    return;
  }
  const midpoint = (visibleEnemies.length - 1) / 2;
  const startX = Math.round(VIRTUAL_WIDTH / 2 - ((visibleEnemies.length - 1) * spacing) / 2);
  visibleEnemies.forEach((actor, index) => {
    const depthOffset = Math.abs(index - midpoint) * arc;
    drawBattleFighter(actor, startX + index * spacing, baseY - depthOffset);
  });
}

function renderBattle3d(battle) {
  drawBattleBackdrop(ctx, battle.id, "3d", VIRTUAL_WIDTH, BATTLE_SCENE_HEIGHT, state.time);
  ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
  ctx.fillRect(0, 126, VIRTUAL_WIDTH, 1);
  drawCenteredEnemyFormation(battle, 136, 42, 8);
}

function renderBattle2d(battle) {
  drawBattleBackdrop(ctx, battle.id, "2d", VIRTUAL_WIDTH, BATTLE_SCENE_HEIGHT, state.time);
  ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
  ctx.fillRect(0, 126, VIRTUAL_WIDTH, 1);
  drawCenteredEnemyFormation(battle, 138, 38, 4);
}

function drawBattleStatusCard(actor, x, y, width, align = "left") {
  drawPanel(x, y, width, 14, "rgba(4, 8, 14, 0.82)", "#6f83a4");
  const label = actor.name.length > 13 ? `${actor.name.slice(0, 11)}..` : actor.name;
  const hpLabel = actor.hp > 0 ? `H${actor.hp}/${actor.maxHp}` : "KO";
  const kiLabel = actor.hp > 0 ? `K${actor.ki}` : "";
  drawText(label, align === "left" ? x + 4 : x + width - 4, y + 5, "#fff4cf", align);
  drawText(hpLabel, x + 4, y + 12, actor.hp > 0 ? "#cce3ff" : "#ff8d8d");
  if (kiLabel) {
    drawText(kiLabel, x + width - 4, y + 12, "#ffd67c", "right");
  }
}

function drawPartyStatus(battle) {
  battle.allies.forEach((actor, index) => {
    drawBattleStatusCard(actor, 4, 4 + index * 15, 116);
  });
  battle.enemies.forEach((actor, index) => {
    drawBattleStatusCard(actor, 200, 4 + index * 15, 116, "right");
  });
}

function drawRetroBattleWindow(x, y, width, height, fill = "#fff7de", stroke = "#d85f1c") {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = stroke;
  ctx.strokeRect(x, y, width, height);
  ctx.strokeStyle = "#51210d";
  ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
}

function battlePower(actor) {
  const formBonus = actor.form !== "base" && actor.transform ? actor.transform.powerBonus + actor.transform.defenseBonus : 0;
  return actor.power + actor.blast + actor.defense + actor.speed + formBonus;
}

function drawBattleEnemyTags(battle) {
  battle.enemies.forEach((actor, index) => {
    const y = 10 + index * 20;
    drawRetroBattleWindow(208, y, 104, 16, "rgba(255, 247, 222, 0.92)");
    drawText(fitTextToWidth(actor.name, 72), 212, y + 6, "#2e2617");
    drawText(actor.hp > 0 ? `H${actor.hp}` : "KO", 308, y + 6, actor.hp > 0 ? "#4c3543" : "#b44747", "right");
  });
}

function activeBattlePartySelectionIndex(battle) {
  if (battle.phase !== "command") {
    return -1;
  }
  if (battle.menuMode === "attackActor" || battle.menuMode === "attackCard" || battle.menuMode === "attackConfirm") {
    return battle.selectedActorIndex;
  }
  if (battle.menuMode === "itemTarget") {
    return battle.targetIndex;
  }
  return -1;
}

function drawBattlePartyWindow(battle) {
  drawRetroBattleWindow(10, 8, 190, 54);
  drawText("HP", 88, 18, "#4d422c");
  drawText("KI", 118, 18, "#4d422c");
  drawText("BP", 148, 18, "#4d422c");
  const selectedIndex = activeBattlePartySelectionIndex(battle);
  battle.allies.forEach((actor, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = 18 + col * 88;
    const y = 30 + row * 18;
    const isSelected = index === selectedIndex;
    const isAssigned = battle.attackAssignments?.[index] != null;
    if (isSelected) {
      ctx.fillStyle = "rgba(216, 95, 28, 0.14)";
      ctx.fillRect(x - 6, y - 8, 84, 14);
      drawText(">", x - 8, y, "#a73414");
    }
    if (isAssigned) {
      ctx.fillStyle = "#58b84f";
      ctx.beginPath();
      ctx.arc(x - 14, y - 1, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#214f1c";
      ctx.stroke();
    }
    drawText(fitTextToWidth(actor.name, 48), x, y, isSelected ? "#a73414" : actor.hp > 0 ? "#24190f" : "#8d3d33");
    drawText(actor.hp > 0 ? `${actor.hp}` : "KO", x + 38, y + 8, actor.hp > 0 ? "#24190f" : "#8d3d33", "right");
    drawText(actor.hp > 0 ? `${actor.ki}` : "-", x + 62, y + 8, "#24190f", "right");
    drawText(`${battlePower(actor)}`, x + 84, y + 8, "#24190f", "right");
  });
}

function drawBattleCard(card, x, y, selected) {
  drawRetroBattleWindow(
    x,
    y,
    BATTLE_CARD_WIDTH,
    BATTLE_CARD_HEIGHT,
    selected ? "#fff1ce" : "#fffdf8",
    selected ? "#d85f1c" : "#415673",
  );
  ctx.fillStyle = card.color;
  ctx.fillRect(x + 3, y + 3, BATTLE_CARD_WIDTH - 6, 8);
  drawText(fitTextToWidth(card.label, 18), x + BATTLE_CARD_WIDTH / 2, y + 9, "#20180f", "center");
  const drewCardArt = drawBattleCardSprite(ctx, card.id, x + 4, y + 16);
  if (!drewCardArt) {
    drawBigText(String(card.power), x + BATTLE_CARD_WIDTH / 2, y + 30, "#243046", "center");
  }
  drawText("P" + card.power, x + BATTLE_CARD_WIDTH / 2, y + 36, "#243046", "center");
  drawText("R" + card.range, x + 4, y + 44, "#243046");
  drawText("I" + card.initiative, x + 4, y + 50, "#243046");
}

function renderBattleCommandColumn(battle, x, y, width, height) {
  drawRetroBattleWindow(x, y, width, height);
  let options = battleMenuOptions(battle);
  let activeIndex = battle.commandIndex;
  if (battle.menuMode === "special") {
    options = availableBattleSpecialCommands(battle);
    activeIndex = battle.specialIndex;
  } else if (battle.menuMode === "attackConfirm") {
    options = ["Yes", "No"];
    activeIndex = battle.confirmIndex;
  } else if (battle.menuMode === "attackActor" || battle.menuMode === "attackCard") {
    options = ["Attack"];
    activeIndex = 0;
  } else if (battle.menuMode === "item" || battle.menuMode === "itemTarget") {
    options = ["Item"];
    activeIndex = 0;
  }
  options.forEach((option, index) => {
    const isActive = battle.phase === "command" && index === activeIndex;
    const label = option === "Attack" ? "Atk." : option;
    drawText(isActive ? `> ${label}` : label, x + 6, y + 11 + index * 12, isActive ? "#a73414" : "#25190e");
  });
}

function renderBattleInfoPanel(battle, x, y, width, height) {
  drawRetroBattleWindow(x, y, width, height);
  if (battle.phase !== "command") {
    const statusLine = battle.phase === "intro"
      ? "Enemies approach."
      : battle.phase === "resolve"
        ? "Resolving actions..."
        : battle.result === "win"
          ? "Victory. Press Enter."
          : "Defeat. Press Enter.";
    drawText(battle.name, x + 6, y + 10, "#25190e");
    wrapText(statusLine, x + 6, y + 24, width - 12, 10, battle.result === "lose" ? "#a23434" : "#243046");
    return;
  }
  if (battle.menuMode === "item") {
    drawText("Items", x + 6, y + 10, "#25190e");
    const items = battleInventoryEntries();
    items.slice(0, 4).forEach((entry, index) => {
      const isActive = index === battle.itemIndex;
      const suffix = entry.usable ? "" : " x";
      drawText(isActive ? `> ${entry.name} ${entry.count}${suffix}` : `${entry.name} ${entry.count}${suffix}`, x + 6, y + 22 + index * 10, isActive ? "#a73414" : "#243046");
    });
    drawText("Enter item  Esc back", x + 6, y + height - 8, "#4d422c");
    return;
  }
  if (battle.menuMode === "itemTarget") {
    const target = battle.allies[battle.targetIndex];
    drawText(battle.selectedItemName || "Target", x + 6, y + 10, "#25190e");
    if (target) {
      drawText(fitTextToWidth(target.name, width - 12), x + 6, y + 24, "#243046");
      drawText(`HP ${target.hp > 0 ? target.hp : "KO"}  KI ${target.hp > 0 ? target.ki : "-"}`, x + 6, y + 36, target.hp > 0 ? "#243046" : "#a23434");
      drawText(`BP ${battlePower(target)}`, x + 6, y + 48, "#4d422c");
    }
    drawText("Up/Down ally  Enter use", x + 6, y + height - 18, "#4d422c");
    drawText("Esc items", x + 6, y + height - 8, "#4d422c");
    return;
  }
  if (battle.menuMode === "attackActor") {
    const actor = battle.allies[battle.selectedActorIndex];
    const assignedCardIndex = battle.attackAssignments[battle.selectedActorIndex];
    const assignedCard = assignedCardIndex == null ? null : battle.hand[assignedCardIndex];
    const assignedCount = assignedBattleActorCount(battle, true);
    drawText("Choose fighter", x + 6, y + 10, "#25190e");
    if (actor) {
      drawText(fitTextToWidth(actor.name, width - 12), x + 6, y + 24, "#243046");
      drawText(`HP ${actor.hp}  KI ${actor.ki}`, x + 6, y + 36, "#243046");
      drawText(assignedCard ? `Ready ${assignedCard.label}` : `${assignedCount} ready`, x + 6, y + 46, assignedCard ? "#2d6c27" : "#4d422c");
    }
    drawText(fitTextToWidth("Enter card  N attack  Esc back", width - 12), x + 6, y + height - 8, "#4d422c");
    return;
  }
  if (battle.menuMode === "attackCard") {
    const actor = battle.allies[battle.selectedActorIndex];
    const card = battle.hand[battle.selectedCardIndex];
    const assignedCount = assignedBattleActorCount(battle, true);
    drawText(actor ? fitTextToWidth(actor.name, width - 12) : battle.name, x + 6, y + 10, "#25190e");
    if (card) {
      drawText(`Card ${card.label} R${card.range} K${card.kiGain}`, x + 6, y + 24, "#243046");
      drawText(`P${card.power} I${card.initiative}`, x + 6, y + 36, "#243046");
    }
    drawText(`${assignedCount} ready`, x + 6, y + 46, "#2d6c27");
    drawText(fitTextToWidth("Enter set  N attack  Esc ally", width - 12), x + 6, y + height - 8, "#4d422c");
    return;
  }
  if (battle.menuMode === "attackConfirm") {
    const assignedCount = assignedBattleActorCount(battle, true);
    drawText("Attack now?", x + 6, y + 10, "#25190e");
    wrapText("Attack without the others?", x + 6, y + 24, width - 12, 10, "#243046");
    drawText(`${assignedCount} ready`, x + 6, y + 46, "#2d6c27");
    drawText("Enter yes  Esc no", x + 6, y + height - 8, "#4d422c");
    return;
  }
  drawText(battle.name, x + 6, y + 10, "#25190e");
  battle.log.slice(-2).forEach((line, index) => {
    drawText(fitTextToWidth(line, width - 12), x + 6, y + 22 + index * 10, index === battle.log.length - 1 ? "#25190e" : "#243046");
  });
  if (battle.menuMode === "special") {
    const card = battle.hand[battle.selectedCardIndex];
    if (card) {
      drawText(`Card ${card.label} R${card.range} K${card.kiGain}`, x + 6, y + 44, "#4d422c");
    }
    drawText("Choose a support order.", x + 6, y + height - 8, "#4d422c");
    return;
  }
  drawText("Up/Down menu  Enter confirm", x + 6, y + height - 8, "#4d422c");
}

function renderBattleCardsPanel(battle, x, y, width, height) {
  drawRetroBattleWindow(x, y, width, height);
  const cardsActive = battle.phase === "command" && (battle.menuMode === "attackCard" || battle.menuMode === "special");
  battle.hand.forEach((card, index) => {
    drawBattleCard(card, x + 4 + index * 25, y + 6, cardsActive && index === battle.selectedCardIndex);
  });
}

function renderBattle() {
  const battle = state.battle;
  if (!battle) {
    return;
  }
  clearScreen(battle.mode === "3d" ? "#7cc6ff" : "#8fd5ff");
  if (battle.mode === "3d") {
    renderBattle3d(battle);
  } else {
    renderBattle2d(battle);
  }
  drawBattlePartyWindow(battle);
  drawBattleEnemyTags(battle);
  renderBattleCommandColumn(battle, 8, BATTLE_HUD_TOP, 44, BATTLE_HUD_HEIGHT);
  renderBattleInfoPanel(battle, 56, BATTLE_HUD_TOP, 120, BATTLE_HUD_HEIGHT);
  renderBattleCardsPanel(battle, 180, BATTLE_HUD_TOP, 132, BATTLE_HUD_HEIGHT);
}

function renderSystemMenu() {
  renderMap();
  drawPanel(84, 42, 152, 92, "rgba(6, 10, 18, 0.95)");
  drawBigText("System", 160, 58, "#ffe8a2", "center");
  state.systemOptions.forEach((option, index) => {
    const y = 78 + index * 14;
    drawText(index === state.systemMenuIndex ? `> ${option}` : option, 102, y, index === state.systemMenuIndex ? "#fff3d0" : "#b9cde8");
  });
}

function renderChapterClear() {
  clearScreen("#08101a");
  drawBigText("Act 1 Clear", 160, 52, "#ffe39d", "center");
  drawText("The lab falls, but the android route continues.", 160, 82, "#d6e8ff", "center");
  drawText("Progress saved. Press Enter to return to title.", 160, 100, "#9ec7ff", "center");
  drawText(`Dragon Balls: ${state.save?.dragonBalls.join(", ") || "Five-Star Ball"}`, 160, 118, "#ffd67c", "center");
}

function render() {
  if (state.scene === "title") {
    renderTitle();
  } else if (state.scene === "slot") {
    renderSlots();
  } else if (state.scene === "story") {
    renderStory();
  } else if (state.scene === "map") {
    renderMap();
  } else if (state.scene === "system") {
    renderSystemMenu();
  } else if (state.scene === "battle") {
    renderBattle();
  } else if (state.scene === "chapterClear") {
    renderChapterClear();
  }
}

function createAudio() {
  let context = null;
  function ensure() {
    if (!context) {
      context = new AudioContext();
    }
    return context;
  }
  function tone(freq, duration, type = "square", gainValue = 0.02) {
    try {
      const audioContext = ensure();
      const now = audioContext.currentTime;
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainValue, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + duration);
    } catch {
      return;
    }
  }
  return {
    confirm: () => tone(520, 0.07, "square", 0.02),
    ui: () => tone(460, 0.04, "square", 0.015),
    step: () => tone(160, 0.02, "square", 0.01),
    bump: () => tone(90, 0.05, "sawtooth", 0.012),
    hit: (heavy) => tone(heavy ? 120 : 180, heavy ? 0.15 : 0.08, "triangle", 0.025),
    powerUp: () => {
      tone(330, 0.08, "square", 0.02);
      tone(520, 0.12, "square", 0.015);
    },
    item: () => tone(700, 0.12, "triangle", 0.018),
  };
}
function renderGameToText() {
  const payload = {
    mode: state.scene,
    coordinateNote: "origin at top-left, x increases right, y increases down, map positions are tile coordinates",
    battleMode: state.save?.battleMode || "3d",
    chapter: state.save?.chapterId || "title",
    objective: state.save ? getObjectiveText(state.save) : "Select a menu option.",
    saveSlot: state.selectedSlot + 1,
  };
  if (state.scene === "map" && state.save) {
    const mapDef = currentMap();
    const visible = currentVisibleEntities();
    payload.map = {
      id: mapDef.id,
      name: mapDef.name,
      player: {
        x: state.save.currentX,
        y: state.save.currentY,
        facing: state.save.facing,
      },
      party: state.save.party.map((member) => ({
        id: member.actorId,
        name: ACTOR_LIBRARY[member.actorId].name,
        hp: member.hp,
        ki: member.ki,
        form: member.form,
      })),
      npcs: visible.npcs.map((npc) => ({ id: npc.id, name: npc.name, x: npc.x, y: npc.y })),
      objects: visible.objects.map((object) => ({ id: object.id, label: object.label, x: object.x, y: object.y })),
      focus: currentMapInteractionTarget()
        ? {
          id: currentMapInteractionTarget().id,
          name: currentMapInteractionTarget().name || currentMapInteractionTarget().label || null,
          x: currentMapInteractionTarget().x,
          y: currentMapInteractionTarget().y,
        }
        : null,
      dragonBalls: [...state.save.dragonBalls],
      inventory: [...state.save.inventory.items],
      flags: { ...state.save.flags },
    };
  } else if (state.scene === "battle" && state.battle) {
        const battleOptions = state.battle.menuMode === "special"
      ? availableBattleSpecialCommands(state.battle)
      : state.battle.menuMode === "item"
        ? battleInventoryEntries().map((entry) => entry.name + " " + entry.count)
        : state.battle.menuMode === "itemTarget"
          ? state.battle.allies.map((actor) => actor.name)
          : state.battle.menuMode === "attackActor"
            ? state.battle.allies.filter((actor) => actor.hp > 0).map((actor) => actor.name)
            : state.battle.menuMode === "attackCard"
              ? state.battle.hand.map((card) => card.label)
              : state.battle.menuMode === "attackConfirm"
                ? ["Yes", "No"]
                : battleMenuOptions(state.battle);
    payload.battle = {
      id: state.battle.id,
      name: state.battle.name,
      phase: state.battle.phase,
      selectedCard: state.battle.hand[state.battle.selectedCardIndex]?.label || null,
      availableCommands: battleOptions,
      selectedCommand: state.battle.selectedCommand,
      menuMode: state.battle.menuMode,
      itemEntries: battleInventoryEntries().map((entry) => ({ name: entry.name, count: entry.count, usable: entry.usable })),
      selectedItem: state.battle.selectedItemName,
      itemIndex: state.battle.itemIndex,
      selectedActorIndex: state.battle.selectedActorIndex,
      selectedActor: state.battle.allies[state.battle.selectedActorIndex]?.name || null,
      assignedCount: assignedBattleActorCount(state.battle, true),
      assignedActors: assignedBattleActorIndices(state.battle, true).map((index) => ({
        index,
        name: state.battle.allies[index]?.name || null,
        cardIndex: state.battle.attackAssignments[index],
        card: state.battle.hand[state.battle.attackAssignments[index]]?.label || null,
      })),
      confirmIndex: state.battle.confirmIndex,
      targetIndex: state.battle.targetIndex,
      allies: state.battle.allies.map((actor) => ({
        name: actor.name,
        hp: actor.hp,
        ki: actor.ki,
        form: actor.form,
        position: actor.position,
      })),
      enemies: state.battle.enemies.map((actor) => ({
        name: actor.name,
        hp: actor.hp,
        ki: actor.ki,
        form: actor.form,
        position: actor.position,
      })),
      log: [...state.battle.log],
    };
  } else if (state.scene === "story") {
    payload.story = {
      page: state.story.index + 1,
      total: state.story.pages.length,
      speaker: state.story.pages[state.story.index]?.speaker || null,
      text: state.story.pages[state.story.index]?.text || null,
    };
  } else if (state.scene === "title" || state.scene === "slot") {
    payload.menu = {
      titleIndex: state.titleIndex,
      slotIndex: state.slotIndex,
      slots: state.slots.map((slot, index) => ({
        slot: index + 1,
        occupied: Boolean(slot),
        chapter: slot?.chapterId || null,
      })),
    };
  }
  return JSON.stringify(payload);
}

window.render_game_to_text = renderGameToText;
window.advanceTime = async (ms) => {
  const steps = Math.max(1, Math.round(ms / (FIXED_STEP * 1000)));
  for (let i = 0; i < steps; i += 1) {
    update(FIXED_STEP);
  }
  render();
};
window.__dbz3 = { state };

function toggleFullscreen() {
  if (document.fullscreenElement) {
    return document.exitFullscreen();
  }
  return canvas.requestFullscreen();
}

function loop() {
  update(FIXED_STEP);
  render();
  state.input.pressed.clear();
  state.mouse.clicked = false;
  requestAnimationFrame(loop);
}

function translatePointer(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  state.mouse.x = (event.clientX - rect.left) * scaleX;
  state.mouse.y = (event.clientY - rect.top) * scaleY;
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Enter", "Escape", "KeyF", "KeyT", "KeyS", "KeyN"].includes(event.code)) {
    event.preventDefault();
  }
  if (!state.input.down.has(event.code)) {
    state.input.pressed.add(event.code);
  }
  state.input.down.add(event.code);
});

window.addEventListener("keyup", (event) => {
  state.input.down.delete(event.code);
});

canvas.addEventListener("mousemove", translatePointer);
canvas.addEventListener("mousedown", (event) => {
  translatePointer(event);
  state.mouse.clicked = true;
  canvas.focus();
});

document.addEventListener("visibilitychange", () => {
  state.input.down.clear();
  state.input.pressed.clear();
});

render();
requestAnimationFrame(loop);



















