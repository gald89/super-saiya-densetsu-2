const spriteCache = new Map();

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.imageSmoothingEnabled = false;
  return { canvas, context };
}

function paintSprite(spec, palette) {
  const { canvas, context } = makeCanvas(spec.width, spec.height);
  context.clearRect(0, 0, spec.width, spec.height);
  for (const [token, x, y, width, height] of spec.ops) {
    const color = palette[token];
    if (!color) {
      continue;
    }
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }
  return canvas;
}

function getSpriteCacheKey(key, palette) {
  return `${key}:${JSON.stringify(palette)}`;
}

function getSprite(specKey, spec, palette) {
  const cacheKey = getSpriteCacheKey(specKey, palette);
  if (!spriteCache.has(cacheKey)) {
    spriteCache.set(cacheKey, paintSprite(spec, palette));
  }
  return spriteCache.get(cacheKey);
}

function drawCachedSprite(target, sprite, x, y, scale = 1, flipX = false, alpha = 1) {
  target.save();
  target.imageSmoothingEnabled = false;
  target.globalAlpha = alpha;
  if (flipX) {
    target.translate(x + sprite.width * scale, y);
    target.scale(-1, 1);
    target.drawImage(sprite, 0, 0, sprite.width * scale, sprite.height * scale);
  } else {
    target.drawImage(sprite, x, y, sprite.width * scale, sprite.height * scale);
  }
  target.restore();
}

function drawAura(target, x, y, width, height, color, alpha = 0.28) {
  target.save();
  target.globalAlpha = alpha;
  target.fillStyle = color;
  target.fillRect(x - 2, y + 1, width + 4, height - 2);
  target.fillRect(x + 1, y - 2, width - 2, height + 4);
  target.restore();
}

function rect(x, y, width, height) {
  return { x, y, width, height };
}

const sheetCanvasCache = new Map();
const sheetFrameCache = new Map();

const SHEET_LIBRARY = {
  goku: { src: "/assets/sheets/goku-playable.png", transparent: "magenta" },
  frieza: { src: "/assets/sheets/frieza-final-form.png", transparent: "magenta" },
  saibaman: { src: "/assets/sheets/saibaman.png", transparent: "topLeft" },
  overworld: { src: "/assets/sheets/overworld-characters.png", transparent: "topLeft" },
  portraits: { src: "/assets/sheets/portraits.png", transparent: null },
  cards: { src: "/assets/sheets/battle-cards.png", transparent: "topLeft" }
};

const SPRITE_ANIMATIONS = {
  gokuBattle: {
    sheetId: "goku",
    canvasWidth: 56,
    canvasHeight: 60,
    fps: 7,
    frames: [
      rect(9, 18, 50, 48),
      rect(123, 14, 29, 48),
      rect(245, 11, 48, 46),
      rect(379, 11, 53, 48)
    ]
  },
  friezaBattle: {
    sheetId: "frieza",
    canvasWidth: 56,
    canvasHeight: 60,
    fps: 7,
    frames: [
      rect(5, 19, 51, 40),
      rect(127, 12, 27, 54),
      rect(249, 14, 48, 40),
      rect(376, 13, 56, 40)
    ]
  },
  mechaFriezaBattle: {
    sheetId: "frieza",
    canvasWidth: 56,
    canvasHeight: 60,
    fps: 1,
    frames: [
      rect(5, 19, 51, 40)
    ]
  },
  saibamanBattle: {
    sheetId: "saibaman",
    canvasWidth: 46,
    canvasHeight: 48,
    fps: 8,
    frames: [
      rect(4, 10, 34, 32),
      rect(43, 10, 34, 32),
      rect(84, 6, 18, 36),
      rect(114, 2, 24, 40),
      rect(147, 9, 36, 30),
      rect(189, 10, 42, 32)
    ]
  },
  saibamanWildBattle: {
    sheetId: "saibaman",
    canvasWidth: 46,
    canvasHeight: 48,
    fps: 1,
    frames: [
      rect(4, 10, 34, 32)
    ]
  },
  overworldWalk: {
    sheetId: "overworld",
    canvasWidth: 18,
    canvasHeight: 24,
    directionalFrames: {
      down: [rect(12, 127, 11, 16), rect(25, 127, 11, 16)],
      right: [rect(38, 127, 10, 16), rect(63, 127, 10, 16)],
      left: [rect(50, 127, 10, 16), rect(75, 127, 10, 16)],
      up: [rect(86, 127, 11, 16), rect(99, 127, 11, 16)]
    }
  },
  bulmaOverworld: {
    sheetId: "overworld",
    canvasWidth: 16,
    canvasHeight: 24,
    fps: 2,
    frames: [
      rect(154, 137, 13, 21),
      rect(169, 137, 13, 21)
    ]
  },
  mechanicOverworld: {
    sheetId: "overworld",
    canvasWidth: 18,
    canvasHeight: 24,
    fps: 2,
    frames: [
      rect(188, 138, 15, 20),
      rect(205, 138, 15, 20)
    ]
  },
  scoutOverworld: {
    sheetId: "overworld",
    canvasWidth: 18,
    canvasHeight: 24,
    fps: 2,
    frames: [
      rect(226, 138, 15, 20),
      rect(243, 138, 15, 20)
    ]
  }
};

const ACTOR_BATTLE_ANIMATIONS = {
  trunks: "gokuBattle",
  gohan: "gokuBattle",
  piccolo: "gokuBattle",
  krillin: "gokuBattle",
  tien: "gokuBattle",
  mecha_frieza: "mechaFriezaBattle",
  king_cold: "friezaBattle",
  scout_bot: "saibamanWildBattle",
  raider: "saibamanWildBattle",
  soy: "saibamanBattle"
};

const ACTOR_MAP_ANIMATIONS = {
  trunks: "overworldWalk",
  gohan: "overworldWalk",
  piccolo: "overworldWalk",
  krillin: "overworldWalk",
  tien: "overworldWalk",
  mecha_frieza: "overworldWalk",
  king_cold: "overworldWalk",
  scout_bot: "overworldWalk",
  raider: "overworldWalk",
  soy: "overworldWalk"
};

const ENTITY_MAP_ANIMATIONS = {
  bulma: "bulmaOverworld",
  scout: "scoutOverworld",
  mechanic: "mechanicOverworld",
  ranger: "overworldWalk",
  scientist: "overworldWalk",
  soy: "overworldWalk"
};

const PORTRAIT_CELLS = {
  trunks: { column: 0, row: 0 },
  gohan: { column: 3, row: 0 },
  piccolo: { column: 2, row: 0 },
  krillin: { column: 4, row: 0 },
  tien: { column: 1, row: 1 },
  mecha_frieza: { column: 7, row: 7 },
  king_cold: { column: 7, row: 4 },
  scout_bot: { column: 6, row: 8 },
  raider: { column: 7, row: 8 },
  dinosaur: { column: 8, row: 8 },
  soy: { column: 6, row: 4 },
  bulma: { column: 0, row: 8 },
  scout: { column: 6, row: 8 },
  mechanic: { column: 1, row: 8 },
  ranger: { column: 2, row: 8 },
  scientist: { column: 5, row: 8 },
  scanner_face: { column: 8, row: 9 },
  dragon_ball: { column: 0, row: 10 }
};

const CARD_ART_FRAMES = {
  rush: rect(81, 8, 16, 16),
  assault: rect(102, 8, 16, 16),
  blast: rect(123, 8, 16, 16),
  focus: rect(143, 8, 16, 16),
  guard: rect(81, 28, 16, 16),
  burst: rect(102, 28, 16, 16),
  lance: rect(123, 28, 16, 16),
  surge: rect(143, 28, 16, 16)
};

const PORTRAIT_CELL_SIZE = 32;
const PORTRAIT_CELL_STEP = 35;

function ensureSheet(sheetId) {
  const definition = SHEET_LIBRARY[sheetId];
  if (!definition) {
    return null;
  }
  if (sheetCanvasCache.has(sheetId)) {
    return sheetCanvasCache.get(sheetId);
  }
  const image = new Image();
  image.decoding = "async";
  image.src = definition.src;
  const entry = {
    ready: false,
    image,
    background: null,
    canvas: null,
    context: null
  };
  image.addEventListener("load", () => {
    const { canvas, context } = makeCanvas(image.width, image.height);
    context.drawImage(image, 0, 0);
    const pixel = context.getImageData(0, 0, 1, 1).data;
    entry.background = [pixel[0], pixel[1], pixel[2]];
    entry.canvas = canvas;
    entry.context = context;
    entry.ready = true;
  });
  sheetCanvasCache.set(sheetId, entry);
  return entry;
}

function isTransparentPixel(sheetId, red, green, blue, alpha) {
  if (alpha < 8) {
    return true;
  }
  const sheet = SHEET_LIBRARY[sheetId];
  const cacheEntry = ensureSheet(sheetId);
  if (!sheet || !sheet.transparent) {
    return false;
  }
  if (sheet.transparent === "magenta") {
    return red > 220 && green < 90 && blue > 220;
  }
  if (sheet.transparent === "topLeft" && cacheEntry?.background) {
    return Math.abs(red - cacheEntry.background[0]) < 4
      && Math.abs(green - cacheEntry.background[1]) < 4
      && Math.abs(blue - cacheEntry.background[2]) < 4;
  }
  return false;
}

function getSheetFrame(sheetId, source, options = {}) {
  const cacheKey = sheetId + ":" + [source.x, source.y, source.width, source.height, options.canvasWidth || source.width, options.canvasHeight || source.height].join(",");
  if (sheetFrameCache.has(cacheKey)) {
    return sheetFrameCache.get(cacheKey);
  }
  const sheetEntry = ensureSheet(sheetId);
  if (!sheetEntry?.ready || !sheetEntry.context) {
    return null;
  }
  const canvasWidth = options.canvasWidth || source.width;
  const canvasHeight = options.canvasHeight || source.height;
  const alignX = options.alignX || "center";
  const alignY = options.alignY || "bottom";
  const frame = makeCanvas(canvasWidth, canvasHeight);
  const offsetX = alignX === "center"
    ? Math.floor((canvasWidth - source.width) / 2)
    : alignX === "right"
      ? canvasWidth - source.width
      : 0;
  const offsetY = alignY === "middle"
    ? Math.floor((canvasHeight - source.height) / 2)
    : alignY === "top"
      ? 0
      : canvasHeight - source.height;
  const imageData = sheetEntry.context.getImageData(source.x, source.y, source.width, source.height);
  const frameData = frame.context.createImageData(source.width, source.height);
  for (let i = 0; i < imageData.data.length; i += 4) {
    const red = imageData.data[i];
    const green = imageData.data[i + 1];
    const blue = imageData.data[i + 2];
    const alpha = imageData.data[i + 3];
    if (isTransparentPixel(sheetId, red, green, blue, alpha)) {
      frameData.data[i + 3] = 0;
      continue;
    }
    frameData.data[i] = red;
    frameData.data[i + 1] = green;
    frameData.data[i + 2] = blue;
    frameData.data[i + 3] = alpha;
  }
  const sprite = makeCanvas(source.width, source.height);
  sprite.context.putImageData(frameData, 0, 0);
  frame.context.drawImage(sprite.canvas, offsetX, offsetY);
  sheetFrameCache.set(cacheKey, frame.canvas);
  return frame.canvas;
}

function resolveAnimationFrame(animationId, options = {}) {
  const animation = SPRITE_ANIMATIONS[animationId];
  if (!animation) {
    return null;
  }
  if (animation.directionalFrames) {
    const facing = animation.directionalFrames[options.facing] ? options.facing : "down";
    const frames = animation.directionalFrames[facing];
    const frameIndex = options.walking ? ((options.walkFrame || 0) % frames.length) : 0;
    return getSheetFrame(animation.sheetId, frames[frameIndex], {
      canvasWidth: animation.canvasWidth,
      canvasHeight: animation.canvasHeight
    });
  }
  if (!animation.frames?.length) {
    return null;
  }
  const frameIndex = Math.floor((options.time || 0) * animation.fps) % animation.frames.length;
  return getSheetFrame(animation.sheetId, animation.frames[frameIndex], {
    canvasWidth: animation.canvasWidth,
    canvasHeight: animation.canvasHeight
  });
}

function portraitRectForId(entityId) {
  const cell = PORTRAIT_CELLS[entityId];
  if (!cell) {
    return null;
  }
  return rect(
    4 + cell.column * PORTRAIT_CELL_STEP,
    4 + cell.row * PORTRAIT_CELL_STEP,
    PORTRAIT_CELL_SIZE,
    PORTRAIT_CELL_SIZE
  );
}

function resolveActorAnimation(actorId, mode) {
  if (mode === "map") {
    return ACTOR_MAP_ANIMATIONS[actorId] || null;
  }
  return ACTOR_BATTLE_ANIMATIONS[actorId] || null;
}

function resolveEntityAnimation(entityId) {
  return ENTITY_MAP_ANIMATIONS[entityId] || ACTOR_MAP_ANIMATIONS[entityId] || null;
}

Object.keys(SHEET_LIBRARY).forEach((sheetId) => {
  ensureSheet(sheetId);
});

const TEMPLATES = {
  spikyHero: {
    width: 10,
    height: 14,
    ops: [
      ["h", 3, 0, 4, 1],
      ["h", 2, 1, 6, 1],
      ["h", 1, 2, 2, 1],
      ["h", 3, 2, 4, 1],
      ["h", 7, 2, 2, 1],
      ["s", 2, 3, 6, 3],
      ["k", 3, 4, 1, 1],
      ["k", 6, 4, 1, 1],
      ["s", 4, 5, 2, 1],
      ["u", 2, 6, 6, 1],
      ["p", 1, 7, 8, 2],
      ["a", 3, 9, 4, 1],
      ["p", 2, 10, 2, 2],
      ["p", 6, 10, 2, 2],
      ["k", 2, 12, 2, 2],
      ["k", 6, 12, 2, 2]
    ]
  },
  baldFighter: {
    width: 10,
    height: 14,
    ops: [
      ["s", 2, 0, 6, 2],
      ["s", 1, 2, 8, 1],
      ["s", 2, 3, 6, 3],
      ["k", 3, 4, 1, 1],
      ["k", 6, 4, 1, 1],
      ["s", 4, 5, 2, 1],
      ["u", 2, 6, 6, 1],
      ["p", 1, 7, 8, 2],
      ["a", 3, 9, 4, 1],
      ["p", 2, 10, 2, 2],
      ["p", 6, 10, 2, 2],
      ["k", 2, 12, 2, 2],
      ["k", 6, 12, 2, 2]
    ]
  },
  capedNamek: {
    width: 10,
    height: 14,
    ops: [
      ["a", 1, 3, 8, 5],
      ["h", 3, 0, 4, 1],
      ["s", 2, 1, 6, 4],
      ["k", 3, 2, 1, 1],
      ["k", 6, 2, 1, 1],
      ["s", 4, 4, 2, 1],
      ["p", 2, 5, 6, 4],
      ["u", 3, 7, 4, 1],
      ["p", 2, 9, 2, 3],
      ["p", 6, 9, 2, 3],
      ["k", 2, 12, 2, 2],
      ["k", 6, 12, 2, 2]
    ]
  },
  bulma: {
    width: 10,
    height: 14,
    ops: [
      ["h", 3, 0, 4, 1],
      ["h", 2, 1, 5, 1],
      ["h", 6, 2, 2, 2],
      ["s", 2, 2, 4, 3],
      ["k", 3, 3, 1, 1],
      ["k", 5, 3, 1, 1],
      ["p", 2, 5, 6, 3],
      ["a", 3, 8, 4, 2],
      ["p", 2, 10, 2, 2],
      ["p", 6, 10, 2, 2],
      ["k", 2, 12, 2, 2],
      ["k", 6, 12, 2, 2]
    ]
  },
  scientist: {
    width: 10,
    height: 14,
    ops: [
      ["h", 2, 0, 6, 1],
      ["s", 2, 1, 6, 4],
      ["k", 3, 2, 1, 1],
      ["k", 6, 2, 1, 1],
      ["a", 1, 5, 8, 5],
      ["p", 3, 6, 4, 2],
      ["k", 2, 10, 2, 2],
      ["k", 6, 10, 2, 2],
      ["w", 1, 10, 2, 2],
      ["w", 7, 10, 2, 2],
      ["k", 2, 12, 2, 2],
      ["k", 6, 12, 2, 2]
    ]
  },
  civilian: {
    width: 10,
    height: 14,
    ops: [
      ["h", 2, 0, 6, 2],
      ["s", 2, 2, 6, 3],
      ["k", 3, 3, 1, 1],
      ["k", 6, 3, 1, 1],
      ["p", 2, 5, 6, 4],
      ["a", 3, 9, 4, 1],
      ["p", 2, 10, 2, 2],
      ["p", 6, 10, 2, 2],
      ["k", 2, 12, 2, 2],
      ["k", 6, 12, 2, 2]
    ]
  },
  frostDemon: {
    width: 10,
    height: 14,
    ops: [
      ["h", 1, 1, 2, 1],
      ["h", 7, 1, 2, 1],
      ["s", 2, 1, 6, 4],
      ["k", 3, 2, 1, 1],
      ["k", 6, 2, 1, 1],
      ["p", 4, 0, 2, 1],
      ["m", 1, 5, 1, 3],
      ["m", 8, 5, 1, 3],
      ["w", 2, 5, 6, 3],
      ["p", 3, 6, 4, 1],
      ["w", 2, 8, 6, 2],
      ["m", 1, 8, 1, 3],
      ["m", 8, 8, 1, 3],
      ["w", 2, 10, 2, 2],
      ["w", 6, 10, 2, 2],
      ["k", 2, 12, 2, 2],
      ["k", 6, 12, 2, 2]
    ]
  },
  coldKing: {
    width: 12,
    height: 15,
    ops: [
      ["h", 1, 1, 2, 1],
      ["h", 9, 1, 2, 1],
      ["h", 4, 0, 4, 1],
      ["s", 3, 1, 6, 4],
      ["k", 4, 2, 1, 1],
      ["k", 7, 2, 1, 1],
      ["w", 1, 5, 10, 3],
      ["p", 3, 6, 6, 1],
      ["a", 2, 8, 8, 2],
      ["w", 3, 10, 2, 2],
      ["w", 7, 10, 2, 2],
      ["k", 3, 12, 2, 2],
      ["k", 7, 12, 2, 2]
    ]
  },
  robotScout: {
    width: 10,
    height: 12,
    ops: [
      ["m", 2, 0, 6, 2],
      ["w", 2, 2, 6, 3],
      ["a", 4, 3, 2, 1],
      ["m", 1, 5, 8, 4],
      ["w", 3, 6, 1, 1],
      ["w", 6, 6, 1, 1],
      ["m", 2, 9, 2, 2],
      ["m", 6, 9, 2, 2],
      ["k", 2, 11, 2, 1],
      ["k", 6, 11, 2, 1]
    ]
  },
  raider: {
    width: 10,
    height: 13,
    ops: [
      ["h", 2, 0, 6, 2],
      ["s", 3, 2, 4, 2],
      ["k", 4, 3, 1, 1],
      ["a", 2, 4, 6, 2],
      ["p", 1, 6, 8, 3],
      ["u", 2, 7, 6, 1],
      ["p", 2, 9, 2, 2],
      ["p", 6, 9, 2, 2],
      ["k", 2, 11, 2, 2],
      ["k", 6, 11, 2, 2]
    ]
  },
  soy: {
    width: 10,
    height: 14,
    ops: [
      ["h", 2, 0, 6, 2],
      ["s", 2, 2, 6, 3],
      ["k", 3, 3, 1, 1],
      ["k", 6, 3, 1, 1],
      ["a", 1, 5, 8, 2],
      ["p", 2, 7, 6, 3],
      ["u", 3, 8, 4, 1],
      ["p", 2, 10, 2, 2],
      ["p", 6, 10, 2, 2],
      ["k", 2, 12, 2, 2],
      ["k", 6, 12, 2, 2]
    ]
  },
  dinosaur: {
    width: 14,
    height: 12,
    ops: [
      ["p", 2, 3, 8, 4],
      ["a", 10, 4, 3, 2],
      ["p", 10, 2, 2, 2],
      ["s", 11, 2, 2, 2],
      ["k", 11, 3, 1, 1],
      ["w", 3, 2, 4, 1],
      ["p", 1, 7, 3, 2],
      ["p", 6, 7, 3, 2],
      ["k", 2, 9, 2, 2],
      ["k", 7, 9, 2, 2],
      ["a", 0, 4, 2, 1]
    ]
  },
  terminal: {
    width: 10,
    height: 12,
    ops: [
      ["k", 1, 0, 8, 10],
      ["m", 2, 1, 6, 4],
      ["w", 3, 2, 4, 2],
      ["a", 2, 6, 6, 2],
      ["k", 4, 10, 2, 2]
    ]
  },
  console: {
    width: 10,
    height: 10,
    ops: [
      ["k", 1, 1, 8, 6],
      ["m", 2, 2, 6, 3],
      ["w", 3, 3, 4, 1],
      ["a", 2, 7, 6, 1],
      ["k", 3, 8, 4, 1]
    ]
  },
  dragonBall: {
    width: 10,
    height: 10,
    ops: [
      ["e", 2, 1, 6, 1],
      ["e", 1, 2, 8, 4],
      ["e", 2, 6, 6, 2],
      ["w", 4, 2, 1, 1],
      ["a", 4, 4, 2, 2]
    ]
  },
  rockFace: {
    width: 12,
    height: 12,
    ops: [
      ["k", 1, 1, 10, 9],
      ["p", 2, 2, 8, 7],
      ["a", 3, 3, 2, 1],
      ["a", 7, 4, 2, 1],
      ["w", 4, 6, 4, 1],
      ["k", 5, 8, 2, 1]
    ]
  }
};

const ACTOR_SPECS = {
  trunks: {
    template: "spikyHero",
    palette: { h: "#a28aca", s: "#f6d1b0", p: "#4e67cf", a: "#2b3248", u: "#d8e2ff", k: "#15131a" },
    transformedHair: "#ffd95a",
    aura: "#f2cd61"
  },
  gohan: {
    template: "spikyHero",
    palette: { h: "#1a1821", s: "#f3cfab", p: "#7956c9", a: "#284aa8", u: "#b28cff", k: "#13131a" },
    aura: "#d9b44f"
  },
  piccolo: {
    template: "capedNamek",
    palette: { h: "#3d7f3d", s: "#67c964", p: "#7a46a9", a: "#f3f1e7", u: "#c94aa6", k: "#132215" },
    aura: "#9cff90"
  },
  krillin: {
    template: "baldFighter",
    palette: { s: "#f1cfaa", p: "#ec8f33", a: "#315ac6", u: "#f6e3b7", k: "#2b241e" },
    overlays: [["k", 3, 1, 1, 1], ["k", 5, 1, 1, 1], ["k", 7, 1, 1, 1]],
    aura: "#ffd26a"
  },
  tien: {
    template: "baldFighter",
    palette: { s: "#e6c49e", p: "#55a18d", a: "#ef8a45", u: "#dff7ee", k: "#292522" },
    overlays: [["u", 4, 2, 2, 1]],
    aura: "#7be7d6"
  },
  mecha_frieza: {
    template: "frostDemon",
    palette: { h: "#dbc5ff", s: "#f5f1f8", p: "#c870d5", w: "#e8edf5", m: "#8fb1d8", k: "#202230" }
  },
  king_cold: {
    template: "coldKing",
    palette: { h: "#7f9fe2", s: "#d6d7f3", p: "#6b5bc6", a: "#90dbff", w: "#eef0ff", k: "#20233a" }
  },
  scout_bot: {
    template: "robotScout",
    palette: { m: "#6aafd3", w: "#d6eef8", a: "#ff6a62", k: "#18232a" }
  },
  raider: {
    template: "raider",
    palette: { h: "#cf5b40", s: "#f0c29c", p: "#8f3537", a: "#ff8b5c", u: "#ffc889", k: "#23151a" }
  },
  dinosaur: {
    template: "dinosaur",
    palette: { p: "#6eba58", a: "#efe0a7", s: "#9be77d", w: "#7ed367", k: "#203121" }
  },
  soy: {
    template: "soy",
    palette: { h: "#e8a755", s: "#f0ceb0", p: "#df6f35", a: "#5bc0d9", u: "#f2d26f", k: "#2b1e18" }
  }
};

const ENTITY_SPECS = {
  bulma: { template: "bulma", palette: { h: "#59d3e1", s: "#f4d2b4", p: "#f3f4fb", a: "#ff79c6", k: "#17303a" } },
  scout: { template: "civilian", palette: { h: "#7a542a", s: "#efc9a2", p: "#9d8144", a: "#d9c58e", k: "#271d17" } },
  mechanic: { template: "civilian", palette: { h: "#d86c3f", s: "#f0caa4", p: "#395789", a: "#f3d38f", k: "#231a17" } },
  ranger: { template: "civilian", palette: { h: "#58371c", s: "#efc9a3", p: "#4d8d4d", a: "#d7d08a", k: "#211914" } },
  scientist: { template: "scientist", palette: { h: "#d5d5d8", s: "#f0d7bc", p: "#8aa0c0", a: "#f5f7fb", w: "#eceff5", k: "#23242a" } },
  brief_terminal: { template: "terminal", palette: { k: "#172334", m: "#76c4ff", w: "#d7f1ff", a: "#9a7eff" } },
  guard: { template: "console", palette: { k: "#172334", m: "#86dbff", w: "#f1fbff", a: "#5e89ff" } },
  scanner_face: { template: "rockFace", palette: { k: "#302722", p: "#8c7460", a: "#b39a84", w: "#685544" } },
  dragon_ball: { template: "dragonBall", palette: { e: "#ffb93f", w: "#fff3b0", a: "#c85835" } }
};

function mergeSpec(baseSpec, overlays = []) {
  return {
    width: baseSpec.width,
    height: baseSpec.height,
    ops: [...baseSpec.ops, ...overlays]
  };
}

function resolveActorSpec(actorId, transformed = false) {
  const actor = ACTOR_SPECS[actorId];
  if (!actor) {
    return null;
  }
  const palette = { ...actor.palette };
  if (transformed && actor.transformedHair) {
    palette.h = actor.transformedHair;
  }
  return {
    key: `${actorId}:${transformed ? "ss" : "base"}`,
    spec: mergeSpec(TEMPLATES[actor.template], actor.overlays),
    palette,
    aura: transformed ? actor.aura || "#ffd86b" : null
  };
}

function resolveEntitySpec(entityId) {
  if (ACTOR_SPECS[entityId]) {
    return resolveActorSpec(entityId, false);
  }
  const entity = ENTITY_SPECS[entityId];
  if (!entity) {
    return null;
  }
  return {
    key: entityId,
    spec: mergeSpec(TEMPLATES[entity.template], entity.overlays),
    palette: { ...entity.palette },
    aura: null
  };
}

export function drawActorSprite(target, actorId, x, y, options = {}) {
  const animationId = resolveActorAnimation(actorId, options.mode || "battle");
  if (animationId) {
    const animation = SPRITE_ANIMATIONS[animationId];
    const sprite = resolveAnimationFrame(animationId, {
      time: options.time || 0,
      facing: options.facing || "down",
      walking: Boolean(options.walking),
      walkFrame: options.walkFrame || 0
    });
    const scale = (options.scale || 1) * (options.mode === "map" ? 1 : 0.35);
    if (options.transformed && options.showAura) {
      drawAura(target, x, y, animation.canvasWidth * scale, animation.canvasHeight * scale, "#ffd86b");
    }
    if (sprite) {
      const shouldFlip = animation.directionalFrames ? false : options.flipX;
      drawCachedSprite(target, sprite, x, y, scale, shouldFlip, options.flash ? 0.95 : 1);
      if (options.flash) {
        drawAura(target, x, y, sprite.width * scale, sprite.height * scale, "#ffffff", 0.18);
      }
      return true;
    }
    ensureSheet(animation.sheetId);
  }
  const resolved = resolveActorSpec(actorId, options.transformed);
  if (!resolved) {
    return false;
  }
  const sprite = getSprite(resolved.key, resolved.spec, resolved.palette);
  const scale = options.scale || 1;
  if (resolved.aura && options.showAura) {
    drawAura(target, x, y, sprite.width * scale, sprite.height * scale, resolved.aura);
  }
  drawCachedSprite(target, sprite, x, y, scale, options.flipX, options.flash ? 0.95 : 1);
  if (options.flash) {
    drawAura(target, x, y, sprite.width * scale, sprite.height * scale, "#ffffff", 0.18);
  }
  return true;
}

export function drawEntitySprite(target, entityId, x, y, options = {}) {
  const animationId = resolveEntityAnimation(entityId);
  if (animationId) {
    const animation = SPRITE_ANIMATIONS[animationId];
    const sprite = resolveAnimationFrame(animationId, {
      time: options.time || 0,
      facing: options.facing || "down",
      walking: Boolean(options.walking),
      walkFrame: options.walkFrame || 0
    });
    if (sprite) {
      const shouldFlip = animation.directionalFrames ? false : options.flipX;
      drawCachedSprite(target, sprite, x, y, options.scale || 1, shouldFlip, options.alpha || 1);
      return true;
    }
    ensureSheet(animation.sheetId);
  }
  const resolved = resolveEntitySpec(entityId);
  if (!resolved) {
    return false;
  }
  const sprite = getSprite(resolved.key, resolved.spec, resolved.palette);
  drawCachedSprite(target, sprite, x, y, options.scale || 1, options.flipX, options.alpha || 1);
  return true;
}

export function drawPortraitSprite(target, entityId, x, y, options = {}) {
  const source = portraitRectForId(entityId);
  if (!source) {
    return false;
  }
  const sprite = getSheetFrame("portraits", source);
  if (!sprite) {
    ensureSheet("portraits");
    return false;
  }
  drawCachedSprite(target, sprite, x, y, options.scale || 1, false, options.alpha || 1);
  return true;
}

export function drawBattleCardSprite(target, cardId, x, y, options = {}) {
  const source = CARD_ART_FRAMES[cardId];
  if (!source) {
    return false;
  }
  const sprite = getSheetFrame("cards", source, { canvasWidth: source.width, canvasHeight: source.height, alignX: "left", alignY: "top" });
  if (!sprite) {
    ensureSheet("cards");
    return false;
  }
  drawCachedSprite(target, sprite, x, y, options.scale || 1, false, options.alpha || 1);
  return true;
}

export function drawMapDecor(target, theme, width, height, time = 0) {
  target.save();
  if (theme === "city") {
    target.fillStyle = "rgba(10, 18, 34, 0.45)";
    for (let i = 0; i < 8; i += 1) {
      const x = 8 + i * 36;
      const towerHeight = 22 + (i % 3) * 10;
      target.fillRect(x, 22 + (i % 2) * 4, 18, towerHeight);
      target.fillStyle = "rgba(255, 231, 148, 0.18)";
      for (let row = 0; row < 4; row += 1) {
        target.fillRect(x + 3, 28 + row * 7, 2, 2);
        target.fillRect(x + 11, 28 + row * 7, 2, 2);
      }
      target.fillStyle = "rgba(10, 18, 34, 0.45)";
    }
  } else if (theme === "field") {
    target.fillStyle = "rgba(204, 245, 170, 0.22)";
    target.beginPath();
    target.arc(42, 32, 20, Math.PI, Math.PI * 2);
    target.arc(92, 34, 26, Math.PI, Math.PI * 2);
    target.arc(152, 31, 22, Math.PI, Math.PI * 2);
    target.fill();
    target.fillStyle = "rgba(28, 66, 27, 0.36)";
    target.fillRect(0, 54, width, 20);
  } else if (theme === "mountain") {
    target.fillStyle = "rgba(235, 210, 174, 0.22)";
    target.beginPath();
    target.moveTo(8, 56);
    target.lineTo(42, 24);
    target.lineTo(74, 56);
    target.lineTo(92, 40);
    target.lineTo(122, 56);
    target.lineTo(148, 28);
    target.lineTo(182, 56);
    target.lineTo(220, 22);
    target.lineTo(260, 56);
    target.lineTo(320, 56);
    target.lineTo(320, 74);
    target.lineTo(8, 74);
    target.closePath();
    target.fill();
  } else if (theme === "cave") {
    target.fillStyle = "rgba(255, 222, 162, 0.18)";
    for (let i = 0; i < 5; i += 1) {
      const x = 24 + i * 56;
      target.beginPath();
      target.moveTo(x, 18);
      target.lineTo(x + 8, 40);
      target.lineTo(x + 16, 18);
      target.closePath();
      target.fill();
    }
  } else {
    target.fillStyle = "rgba(147, 212, 255, 0.14)";
    for (let i = 0; i < 6; i += 1) {
      const y = 18 + i * 10;
      target.fillRect(18, y, width - 36, 1);
    }
    target.fillStyle = "rgba(255, 129, 86, 0.22)";
    const pulse = 20 + Math.sin(time * 2) * 6;
    target.fillRect(width - 70, 24, pulse, 6);
    target.fillRect(width - 118, 52, pulse + 14, 6);
  }
  target.restore();
}

export function drawBattleBackdrop(target, battleId, mode, width, height, time = 0) {
  target.save();
  if (battleId === "opening_frieza") {
    target.fillStyle = mode === "3d" ? "#5cc3ff" : "#7bd3ff";
    target.fillRect(0, 0, width, height);
    target.fillStyle = "#ffffff";
    const clouds = [
      [22, 20, 20],
      [88, 34, 16],
      [144, 18, 18],
      [216, 30, 22],
      [276, 22, 18],
    ];
    for (const [x, y, span] of clouds) {
      target.fillRect(x, y, span, 4);
      target.fillRect(x + 4, y - 3, span - 8, 3);
      target.fillRect(x + 6, y + 4, span - 12, 2);
    }
    target.fillStyle = "#f4d79f";
    target.fillRect(0, height - 24, width, 24);
    target.fillStyle = "#d29a5a";
    target.fillRect(24, height - 36, 28, 12);
    target.fillRect(98, height - 40, 22, 16);
    target.fillRect(184, height - 34, 26, 10);
    target.fillRect(256, height - 42, 34, 18);
    target.fillStyle = "rgba(18, 69, 120, 0.42)";
    for (let i = 0; i < 6; i += 1) {
      const x = 18 + i * 40;
      const towerHeight = 22 + (i % 3) * 10;
      target.fillRect(x, height - 50 - towerHeight, 14, towerHeight);
      target.fillRect(x + 16, height - 48 - towerHeight, 8, towerHeight + 2);
    }
    target.fillStyle = "rgba(255,255,255,0.16)";
    target.fillRect(0, height - 24, width, 1);
  } else if (battleId === "cave_dinosaur") {
    target.fillStyle = "#291d1b";
    target.fillRect(0, 0, width, height);
    target.fillStyle = "#5a4036";
    target.fillRect(0, 58, width, height - 58);
    target.fillStyle = "rgba(255, 224, 155, 0.18)";
    for (let i = 0; i < 5; i += 1) {
      const x = 20 + i * 58;
      target.beginPath();
      target.moveTo(x, 10);
      target.lineTo(x + 10, 34);
      target.lineTo(x + 20, 10);
      target.closePath();
      target.fill();
    }
  } else if (battleId === "soy_core") {
    target.fillStyle = "#19232c";
    target.fillRect(0, 0, width, height);
    target.fillStyle = "#394d5c";
    for (let i = 0; i < 6; i += 1) {
      target.fillRect(14, 18 + i * 12, width - 28, 2);
    }
    target.fillStyle = "rgba(132, 216, 255, 0.28)";
    const pulse = 20 + Math.sin(time * 3) * 6;
    target.fillRect(30, 22, pulse, 6);
    target.fillRect(width - 86, 46, pulse + 10, 6);
    target.fillRect(90, 70, pulse - 4, 6);
  } else {
    target.fillStyle = mode === "3d" ? "#244b3b" : "#355b4b";
    target.fillRect(0, 0, width, height);
    target.fillStyle = "rgba(240, 255, 211, 0.2)";
    target.beginPath();
    target.arc(72, 28, 14, 0, Math.PI * 2);
    target.fill();
    target.fillStyle = "rgba(18, 54, 28, 0.4)";
    target.fillRect(0, 66, width, height - 66);
  }
  target.restore();
}









