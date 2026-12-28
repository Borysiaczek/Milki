import { SpatialGrid } from '../physics/SpatialGrid.js';
import { Creature } from './Creature.js?v=9';
import { NeuralNetwork, gaussianRandom } from '../math/NeuralNetwork.js';
import { ConsciousMind } from '../math/ConsciousMind.js?v=9';
import { FoodChain } from './FoodChain.js';
import { resetPopulations, getPopulationInfo, getAllPopulations, createNewPopulation } from './Populations.js?v=9';
import { Society } from './Society.js?v=9';

const THERMAL_WARM = { zone: 'warm', speedMult: 1.25, basalMult: 1.28 };
const THERMAL_COLD = { zone: 'cold', speedMult: 0.78, basalMult: 0.68 };
const THERMAL_TEMPERATE = { zone: 'temperate', speedMult: 1.0, basalMult: 1.0 };

export class World {
  constructor(width = 3000, height = 2000, options = null) {
    this.width = width;
    this.height = height;
    this.simTime = 0;

    this.mutationRate = 0.08;
    this.foodSpawnRate = 16;
    this.carnivoreEnergyMultiplier = 1.45;

    this.features = {
      thermalZones: true,
      obstacles: true,
      currents: true,
      crystalsAndVents: true,
      kelp: true
    };

    this.foodChain = new FoodChain();
    this.society = new Society();
    this.sanctuaries = [];

    this.maxCreatures = 380;
    this.maxFood = 900;
    this.maxCarrion = 280;
    this.maxPoison = 260;

    this.creatureGrid = new SpatialGrid(width, height, 80, 1024);
    this.foodGrid = new SpatialGrid(width, height, 80, 2048);
    this.carrionGrid = new SpatialGrid(width, height, 80, 512);
    this.poisonGrid = new SpatialGrid(width, height, 80, 512);

    this.queryCreatures = [];
    this.queryFood = [];
    this.queryCarrion = [];
    this.queryPoison = [];
    this.queryMates = [];
    this.newborns = [];

    this.creatures = [];
    this.food = [];
    this.carrion = [];
    this.poison = [];
    this.biomes = [];
    this.obstacles = [];
    this.currents = [];
    this.vents = [];
    this.warmZones = [];
    this.coldZones = [];
    this.whirlpools = [];
    this.kelpClusters = [];
    this.crystals = [];
    this.hallOfFame = [];
    this.fxEvents = [];

    this.foodSpawnAccumulator = 0;
    this.telemetryTimer = 0;
    this.telemetryHistory = [];
    this.maxTelemetrySamples = 160;
    this.eventLog = [];
    this.topDynasties = [];
    this.populationStats = [];
    this.highestLoggedGen = 1;
    this.highestLoggedPhi = 55;
    this.dynastyMap = new Map();

    this.stats = {
      total: 0,
      herbivores: 0,
      scavengers: 0,
      omnivores: 0,
      predatorsRed: 0,
      predatorsApex: 0,
      carnivores: 0,
      avgGeneration: 1,
      maxGeneration: 1,
      avgSize: 10,
      avgRange: 120,
      avgFovDeg: 90,
      avgClockFreq: 3.5,
      avgFitness: 0,
      avgSurvival: 55,
      avgPhi: 25,
      maxPhi: 25,
      avgPlasticity: 18,
      avgEmpathy: 48,
      avgCuriosity: 50,
      dreamingCount: 0,
      altruismEvents: 0,
      sanctuaries: 0,
      alliances: 0,
      teachEvents: 0,
      defendEvents: 0,
      packHuntEvents: 0,
      preyMemorySearches: 0,
      groupFleeEvents: 0,
      maxStage: 0,
      totalEnergy: 0,
      totalBirths: 0,
      sexualBirths: 0,
      asexualBirths: 0,
      totalDeaths: 0
    };

    this._statsTick = 0;
    this.initEnvironment();
    if (options && options.scenario) {
      this.applyScenario(options.scenario);
    } else {
      this.seedInitialEcosystem();
    }
  }

  logEvent(text, category = 'eco') {
    const mins = String(Math.floor(this.simTime / 60)).padStart(2, '0');
    const secs = String(Math.floor(this.simTime % 60)).padStart(2, '0');
    this.eventLog.unshift({ time: `${mins}:${secs}`, text, category });
    if (this.eventLog.length > 10) this.eventLog.length = 10;
  }

  pushFx(type, x, y, color, radius = 10) {
    if (this.fxEvents.length >= 64) return;
    this.fxEvents.push({ type, x, y, color, radius });
  }

  getEnvironmentPhase() {
    const cycle = (this.simTime % 90) / 90;
    if (cycle < 0.38) {
      return { id: 'bloom', label: 'Rozkwit', foodMult: 1.25, tint: 0 };
    }
    if (cycle < 0.72) {
      return { id: 'tide', label: 'Przypływ', foodMult: 1.0, tint: 0.5 };
    }
    return { id: 'abyss', label: 'Mrok', foodMult: 0.72, tint: 1 };
  }

  getThermalEffect(x, y) {
    if (!this.features.thermalZones) return THERMAL_TEMPERATE;
    for (let i = 0; i < this.warmZones.length; i++) {
      const z = this.warmZones[i];
      const dx = x - z.x;
      const dy = y - z.y;
      if (dx * dx + dy * dy <= z.radius * z.radius) {
        return THERMAL_WARM;
      }
    }
    for (let i = 0; i < this.coldZones.length; i++) {
      const z = this.coldZones[i];
      const dx = x - z.x;
      const dy = y - z.y;
      if (dx * dx + dy * dy <= z.radius * z.radius) {
        return THERMAL_COLD;
      }
    }
    return THERMAL_TEMPERATE;
  }

  regenerateTerrain() {
    this.initEnvironment();
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      const pos = this.pushOutOfObstacles(c.x, c.y, c.size + 4);
      c.x = pos.x;
      c.y = pos.y;
    }
  }

  initEnvironment() {
    this.biomes.length = 0;
    this.obstacles.length = 0;
    this.currents.length = 0;
    this.vents.length = 0;
    this.warmZones.length = 0;
    this.coldZones.length = 0;
    this.whirlpools.length = 0;
    this.kelpClusters.length = 0;
    this.crystals.length = 0;

    const warmPresets = [
      { x: 640, y: 1460, radius: 390 },
      { x: 1620, y: 860, radius: 360 },
      { x: 2440, y: 1500, radius: 370 }
    ];
    for (let i = 0; i < warmPresets.length; i++) {
      const p = warmPresets[i];
      this.warmZones.push({
        x: p.x + (Math.random() - 0.5) * 140,
        y: p.y + (Math.random() - 0.5) * 120,
        radius: p.radius,
        phase: Math.random() * Math.PI * 2
      });
    }

    const coldPresets = [
      { x: 560, y: 440, radius: 390 },
      { x: 2420, y: 460, radius: 410 },
      { x: 1480, y: 1700, radius: 330 }
    ];
    for (let i = 0; i < coldPresets.length; i++) {
      const p = coldPresets[i];
      this.coldZones.push({
        x: p.x + (Math.random() - 0.5) * 140,
        y: p.y + (Math.random() - 0.5) * 100,
        radius: p.radius,
        phase: Math.random() * Math.PI * 2
      });
    }

    const biomeCount = 6;
    for (let i = 0; i < biomeCount; i++) {
      const angle = (i / biomeCount) * Math.PI * 2 + Math.random() * 0.5;
      this.biomes.push({
        x: 350 + Math.random() * (this.width - 700),
        y: 300 + Math.random() * (this.height - 600),
        vx: Math.cos(angle) * (9 + Math.random() * 12),
        vy: Math.sin(angle) * (9 + Math.random() * 12),
        radius: 175 + Math.random() * 105,
        phase: Math.random() * Math.PI * 2
      });
    }

    const obstacleCount = 7;
    let attempts = 0;
    while (this.obstacles.length < obstacleCount && attempts < 120) {
      attempts++;
      const radius = 52 + Math.random() * 58;
      const x = 240 + Math.random() * (this.width - 480);
      const y = 220 + Math.random() * (this.height - 440);
      let overlap = false;
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        const minD = o.radius + radius + 170;
        if (Math.hypot(o.x - x, o.y - y) < minD) {
          overlap = true;
          break;
        }
      }
      if (overlap) continue;
      const verts = [];
      const sides = 10 + ((Math.random() * 5) | 0);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        const rScale = 0.84 + Math.random() * 0.24;
        verts.push({ a, r: radius * rScale });
      }
      this.obstacles.push({
        x,
        y,
        radius,
        verts,
        hue: 195 + Math.random() * 35
      });
    }

    const currentPresets = [
      { x: 760, y: 540, radius: 290, angle: 0.22, strength: 88 },
      { x: 2220, y: 620, radius: 310, angle: 2.35, strength: 82 },
      { x: 1500, y: 1460, radius: 330, angle: -0.35, strength: 92 },
      { x: 640, y: 1520, radius: 260, angle: -1.15, strength: 78 }
    ];
    for (let i = 0; i < currentPresets.length; i++) {
      const p = currentPresets[i];
      const ang = p.angle + (Math.random() - 0.5) * 0.45;
      this.currents.push({
        x: p.x + (Math.random() - 0.5) * 140,
        y: p.y + (Math.random() - 0.5) * 120,
        radius: p.radius,
        angle: ang,
        fx: Math.cos(ang) * p.strength,
        fy: Math.sin(ang) * p.strength,
        phase: Math.random() * Math.PI * 2
      });
    }

    const ventSpots = [
      { x: 520, y: 1020 },
      { x: 1520, y: 960 },
      { x: 2480, y: 1060 }
    ];
    for (let i = 0; i < ventSpots.length; i++) {
      let vx = ventSpots[i].x + (Math.random() - 0.5) * 200;
      let vy = ventSpots[i].y + (Math.random() - 0.5) * 200;
      for (let j = 0; j < this.obstacles.length; j++) {
        const o = this.obstacles[j];
        const d = Math.hypot(vx - o.x, vy - o.y);
        if (d < o.radius + 95) {
          vx = o.x + ((vx - o.x) / (d || 1)) * (o.radius + 115);
          vy = o.y + ((vy - o.y) / (d || 1)) * (o.radius + 115);
        }
      }
      this.vents.push({
        x: Math.max(180, Math.min(this.width - 180, vx)),
        y: Math.max(180, Math.min(this.height - 180, vy)),
        radius: 34,
        phase: Math.random() * Math.PI * 2,
        eruptTimer: 2 + Math.random() * 4
      });
    }

    const whirlPresets = [
      { x: 1050, y: 1050, radius: 225, dir: 1, strength: 118 },
      { x: 2020, y: 1120, radius: 215, dir: -1, strength: 112 }
    ];
    for (let i = 0; i < whirlPresets.length; i++) {
      const p = whirlPresets[i];
      const pos = this.pushOutOfObstacles(
        p.x + (Math.random() - 0.5) * 160,
        p.y + (Math.random() - 0.5) * 160,
        110
      );
      this.whirlpools.push({
        x: pos.x,
        y: pos.y,
        radius: p.radius,
        dir: p.dir,
        strength: p.strength,
        phase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < 6; i++) {
      const pos = this.pushOutOfObstacles(
        260 + Math.random() * (this.width - 520),
        220 + Math.random() * (this.height - 440),
        90
      );
      const stalks = [];
      const stalkCount = 7 + ((Math.random() * 5) | 0);
      for (let s = 0; s < stalkCount; s++) {
        const a = Math.random() * Math.PI * 2;
        const d = Math.random() * 68;
        stalks.push({
          ox: Math.cos(a) * d,
          oy: Math.sin(a) * d,
          len: 28 + Math.random() * 34,
          phase: Math.random() * Math.PI * 2
        });
      }
      this.kelpClusters.push({
        x: pos.x,
        y: pos.y,
        radius: 95,
        hue: 145 + Math.random() * 35,
        stalks
      });
    }

    for (let i = 0; i < 4; i++) {
      const pos = this.pushOutOfObstacles(
        300 + Math.random() * (this.width - 600),
        260 + Math.random() * (this.height - 520),
        85
      );
      this.crystals.push({
        x: pos.x,
        y: pos.y,
        radius: 22,
        hue: i % 2 === 0 ? 185 : 278,
        phase: Math.random() * Math.PI * 2,
        pulseTimer: 4 + Math.random() * 6
      });
    }
  }

  isInsideObstacle(x, y, pad = 12) {
    if (!this.features.obstacles) return false;
    for (let i = 0; i < this.obstacles.length; i++) {
      const o = this.obstacles[i];
      const dx = x - o.x;
      const dy = y - o.y;
      const minD = o.radius + pad;
      if (dx * dx + dy * dy < minD * minD) return true;
    }
    return false;
  }

  pushOutOfObstacles(x, y, pad = 16) {
    let px = x;
    let py = y;
    if (this.features.obstacles) {
      for (let i = 0; i < this.obstacles.length; i++) {
        const o = this.obstacles[i];
        const dx = px - o.x;
        const dy = py - o.y;
        const minD = o.radius + pad;
        const dSq = dx * dx + dy * dy;
        if (dSq < minD * minD) {
          const d = Math.sqrt(dSq) || 1;
          px = o.x + (dx / d) * minD;
          py = o.y + (dy / d) * minD;
        }
      }
    }
    return {
      x: Math.max(30, Math.min(this.width - 30, px)),
      y: Math.max(30, Math.min(this.height - 30, py))
    };
  }

  seedInitialEcosystem(preset = {}) {
    this.creatures.length = 0;
    this.food.length = 0;
    this.carrion.length = 0;
    this.poison.length = 0;
    this.hallOfFame.length = 0;
    this.telemetryHistory.length = 0;
    this.fxEvents.length = 0;
    this.eventLog.length = 0;
    this.sanctuaries.length = 0;
    this.society.reset();
    this.highestLoggedGen = 1;
    this.highestLoggedPhi = 55;
    this.simTime = 0;
    this.stats.totalBirths = 0;
    this.stats.sexualBirths = 0;
    this.stats.asexualBirths = 0;
    this.stats.totalDeaths = 0;
    this.stats.altruismEvents = 0;
    this.stats.teachEvents = 0;
    this.stats.defendEvents = 0;
    this.stats.packHuntEvents = 0;
    this.stats.preyMemorySearches = 0;
    this.stats.groupFleeEvents = 0;
    this.stats.sanctuaries = 0;
    this.stats.alliances = 0;
    this.stats.maxStage = 0;
    resetPopulations();
    this.logEvent('Zainicjowano ekosystem głębinowy (6 populacji)', 'sys');

    if (preset.reinitEnvironment) {
      this.initEnvironment();
    }

    const initialFood = preset.initialFood !== undefined ? preset.initialFood : 380;
    const initialCarrion = preset.initialCarrion !== undefined ? preset.initialCarrion : 36;
    const initialPoison = preset.initialPoison !== undefined ? preset.initialPoison : 26;
    const initialCount = preset.initialCount !== undefined ? preset.initialCount : 120;
    const herbShare = preset.herbShare !== undefined ? preset.herbShare : 0.42;
    const scavShare = preset.scavShare !== undefined ? preset.scavShare : 0.20;
    const omniShare = preset.omniShare !== undefined ? preset.omniShare : 0.18;

    for (let i = 0; i < initialFood; i++) {
      this.spawnBiomeFood();
    }

    for (let i = 0; i < initialCarrion; i++) {
      const rx = 180 + Math.random() * (this.width - 360);
      const ry = 180 + Math.random() * (this.height - 360);
      this.spawnCarrion(rx, ry, 1, 14, 52);
    }

    for (let i = 0; i < initialPoison; i++) {
      this.spawnPoison(
        160 + Math.random() * (this.width - 320),
        160 + Math.random() * (this.height - 320),
        1,
        0
      );
    }

    const popAnchors = [
      { x: this.width * 0.2, y: this.height * 0.26 },
      { x: this.width * 0.5, y: this.height * 0.24 },
      { x: this.width * 0.8, y: this.height * 0.27 },
      { x: this.width * 0.22, y: this.height * 0.74 },
      { x: this.width * 0.5, y: this.height * 0.76 },
      { x: this.width * 0.8, y: this.height * 0.73 }
    ];

    for (let i = 0; i < initialCount; i++) {
      const popId = i % 6;
      const anchor = popAnchors[popId];
      const rawX = Math.max(90, Math.min(this.width - 90, anchor.x + gaussianRandom() * 145));
      const rawY = Math.max(90, Math.min(this.height - 90, anchor.y + gaussianRandom() * 135));
      const pos = this.pushOutOfObstacles(rawX, rawY, 22);
      const r = Math.random();
      let diet;
      if (r < herbShare) diet = Math.random() * 0.22;
      else if (r < herbShare + scavShare) diet = 0.26 + Math.random() * 0.14;
      else if (r < herbShare + scavShare + omniShare) diet = 0.44 + Math.random() * 0.14;
      else if (r < herbShare + scavShare + omniShare + (1 - herbShare - scavShare - omniShare) * 0.72) {
        diet = 0.62 + Math.random() * 0.16;
      } else {
        diet = 0.82 + Math.random() * 0.18;
      }

      const creatureOpts = { diet, popId };
      if (preset.highConsciousnessSeed) {
        creatureOpts.plasticityRate = 0.24 + Math.random() * 0.25;
        creatureOpts.empathyGene = 0.52 + Math.random() * 0.42;
        creatureOpts.curiosityGene = 0.55 + Math.random() * 0.40;
      }
      this.creatures.push(new Creature(pos.x, pos.y, creatureOpts));
    }

    this.rebuildGrids();
    this.updateStats();
    this.recordTelemetrySample();
  }

  applyScenario(scenarioId) {
    if (scenarioId === 'balanced') {
      this.mutationRate = 0.08;
      this.foodSpawnRate = 16;
      this.carnivoreEnergyMultiplier = 1.45;
      this.seedInitialEcosystem({ reinitEnvironment: true });
    } else if (scenarioId === 'arms_race') {
      this.mutationRate = 0.12;
      this.foodSpawnRate = 20;
      this.carnivoreEnergyMultiplier = 2.35;
      this.seedInitialEcosystem({
        initialFood: 420,
        initialCarrion: 45,
        initialPoison: 18,
        initialCount: 125,
        herbShare: 0.36,
        scavShare: 0.18,
        omniShare: 0.14
      });
    } else if (scenarioId === 'famine') {
      this.mutationRate = 0.09;
      this.foodSpawnRate = 6;
      this.carnivoreEnergyMultiplier = 1.6;
      this.seedInitialEcosystem({
        initialFood: 140,
        initialCarrion: 48,
        initialPoison: 20,
        initialCount: 100,
        herbShare: 0.45,
        scavShare: 0.25,
        omniShare: 0.16
      });
    } else if (scenarioId === 'toxic') {
      this.mutationRate = 0.1;
      this.foodSpawnRate = 18;
      this.carnivoreEnergyMultiplier = 1.4;
      this.seedInitialEcosystem({
        initialFood: 360,
        initialCarrion: 40,
        initialPoison: 135,
        initialCount: 120,
        herbShare: 0.40,
        scavShare: 0.28,
        omniShare: 0.16
      });
    } else if (scenarioId === 'chaos') {
      this.mutationRate = 0.32;
      this.foodSpawnRate = 18;
      this.carnivoreEnergyMultiplier = 1.45;
      this.seedInitialEcosystem({ initialFood: 380, initialCarrion: 36, initialPoison: 24, initialCount: 115 });
    } else if (scenarioId === 'scavenger_realm') {
      this.mutationRate = 0.1;
      this.foodSpawnRate = 10;
      this.carnivoreEnergyMultiplier = 1.85;
      this.seedInitialEcosystem({
        initialFood: 210,
        initialCarrion: 115,
        initialPoison: 42,
        initialCount: 125,
        herbShare: 0.24,
        scavShare: 0.38,
        omniShare: 0.14
      });
    } else if (scenarioId === 'awakening') {
      this.mutationRate = 0.11;
      this.foodSpawnRate = 19;
      this.carnivoreEnergyMultiplier = 1.5;
      this.seedInitialEcosystem({
        reinitEnvironment: true,
        initialFood: 420,
        initialCarrion: 42,
        initialPoison: 22,
        initialCount: 130,
        herbShare: 0.44,
        scavShare: 0.20,
        omniShare: 0.18,
        highConsciousnessSeed: true
      });
    } else if (scenarioId === 'civilization') {
      this.mutationRate = 0.10;
      this.foodSpawnRate = 17;
      this.carnivoreEnergyMultiplier = 1.45;
      this.seedInitialEcosystem({
        reinitEnvironment: true,
        initialFood: 400,
        initialCarrion: 40,
        initialPoison: 18,
        initialCount: 130,
        herbShare: 0.46,
        scavShare: 0.20,
        omniShare: 0.16,
        highConsciousnessSeed: true
      });
    }
  }

  spawnFromHallOfFame(index, x, y) {
    const seed = this.hallOfFame[index];
    if (!seed) return null;
    const rawX = x !== undefined ? x : this.width * 0.5 + gaussianRandom() * 140;
    const rawY = y !== undefined ? y : this.height * 0.5 + gaussianRandom() * 140;
    const pos = this.pushOutOfObstacles(rawX, rawY, 20);
    const brain = seed.brain.clone().mutate(Math.max(0.06, this.mutationRate), 0.25);
    const mind = seed.mind
      ? seed.mind.clone(0.08).mutate(Math.max(0.06, this.mutationRate), 0.26)
      : new ConsciousMind(12, 8, 6, true);
    const child = new Creature(pos.x, pos.y, {
      brain,
      mind,
      popId: seed.popId !== undefined ? seed.popId : (Math.random() * 6) | 0,
      diet: seed.diet,
      trophicGenes: seed.trophicGenes,
      size: seed.size,
      fovAngle: seed.fovAngle,
      sensorRange: seed.sensorRange,
      hue: seed.hue,
      clockFreq: seed.clockFreq,
      plasticityRate: seed.plasticityRate,
      empathyGene: seed.empathyGene,
      curiosityGene: seed.curiosityGene,
      generation: seed.generation + 1
    });
    this.creatures.push(child);
    this.stats.totalBirths++;
    this.stats.asexualBirths++;
    this.pushFx('birth', pos.x, pos.y, child.fillColor, child.size * 2.2);
    return child;
  }

  spawnBiomeFood() {
    if (this.food.length >= this.maxFood) return;
    let x;
    let y;
    if (Math.random() < 0.88 && this.biomes.length > 0) {
      const b = this.biomes[(Math.random() * this.biomes.length) | 0];
      x = b.x + gaussianRandom() * (b.radius * 0.52);
      y = b.y + gaussianRandom() * (b.radius * 0.52);
    } else {
      x = 80 + Math.random() * (this.width - 160);
      y = 80 + Math.random() * (this.height - 160);
    }
    if (this.isInsideObstacle(x, y, 10)) return;
    x = Math.max(30, Math.min(this.width - 30, x));
    y = Math.max(30, Math.min(this.height - 30, y));
    this.food.push({
      x,
      y,
      radius: 3.4 + Math.random() * 1.8,
      energy: 36 + Math.random() * 10,
      phase: Math.random() * Math.PI * 2,
      alive: true
    });
  }

  spawnFood(x, y, count = 1, spread = 18) {
    for (let i = 0; i < count; i++) {
      if (this.food.length >= this.maxFood) break;
      const fx = Math.max(20, Math.min(this.width - 20, x + (Math.random() - 0.5) * spread * 2));
      const fy = Math.max(20, Math.min(this.height - 20, y + (Math.random() - 0.5) * spread * 2));
      if (this.isInsideObstacle(fx, fy, 8)) continue;
      this.food.push({
        x: fx,
        y: fy,
        radius: 3.6 + Math.random() * 1.6,
        energy: 38 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        alive: true
      });
    }
  }

  spawnCarrion(x, y, count = 1, spread = 14, energy = 54) {
    for (let i = 0; i < count; i++) {
      if (this.carrion.length >= this.maxCarrion) {
        this.carrion.shift();
      }
      const cx = Math.max(20, Math.min(this.width - 20, x + (Math.random() - 0.5) * spread * 2));
      const cy = Math.max(20, Math.min(this.height - 20, y + (Math.random() - 0.5) * spread * 2));
      if (this.isInsideObstacle(cx, cy, 8)) continue;
      const ttl = 48 + Math.random() * 24;
      this.carrion.push({
        x: cx,
        y: cy,
        radius: 4.6 + Math.random() * 2.2,
        energy,
        phase: Math.random() * Math.PI * 2,
        angle: Math.random() * Math.PI * 2,
        ttl,
        maxTtl: ttl,
        alive: true
      });
    }
  }

  spawnPoison(x, y, count = 1, spread = 18) {
    for (let i = 0; i < count; i++) {
      if (this.poison.length >= this.maxPoison) {
        this.poison.shift();
      }
      const px = Math.max(20, Math.min(this.width - 20, x + (Math.random() - 0.5) * spread * 2));
      const py = Math.max(20, Math.min(this.height - 20, y + (Math.random() - 0.5) * spread * 2));
      if (this.isInsideObstacle(px, py, 8)) continue;
      this.poison.push({
        x: px,
        y: py,
        radius: 5.5 + Math.random() * 2.2,
        damage: 34,
        phase: Math.random() * Math.PI * 2,
        ttl: 110 + Math.random() * 60,
        alive: true
      });
    }
  }

  cloneAndMutateCreature(source) {
    if (!source) return null;
    const angle = Math.random() * Math.PI * 2;
    const dist = source.size * 2.5 + 14;
    const pos = this.pushOutOfObstacles(
      source.x + Math.cos(angle) * dist,
      source.y + Math.sin(angle) * dist,
      source.size + 4
    );
    const clone = source.createOffspring(null, Math.max(0.06, this.mutationRate), pos.x, pos.y, source.maxEnergy * 0.72);
    this.creatures.push(clone);
    this.stats.totalBirths++;
    this.stats.asexualBirths++;
    this.pushFx('birth', pos.x, pos.y, clone.fillColor, clone.size * 2.2);
    return clone;
  }

  recordHallOfFame(creature) {
    if (creature.age < 6) return;
    const hof = this.hallOfFame;
    if (hof.length < 3 || creature.age > hof[hof.length - 1].age) {
      hof.push(creature.snapshotGenome());
      hof.sort((a, b) => b.age - a.age);
      if (hof.length > 3) hof.length = 3;
    }
  }

  enforceExtinctionFailsafe() {
    if (this.creatures.length >= 16) return;
    const needed = 20 - this.creatures.length;
    this.logEvent(`Interwencja elitarna: zasiedlono ${needed} potomków weteranów`, 'warn');
    for (let i = 0; i < needed; i++) {
      const biome = this.biomes[i % this.biomes.length];
      const pos = this.pushOutOfObstacles(
        biome.x + gaussianRandom() * biome.radius * 0.8,
        biome.y + gaussianRandom() * biome.radius * 0.8,
        20
      );

      if (this.hallOfFame.length > 0) {
        const seed = this.hallOfFame[i % this.hallOfFame.length];
        const brain = seed.brain.clone().mutate(Math.max(0.1, this.mutationRate * 1.4), 0.35);
        const mind = seed.mind
          ? seed.mind.clone(0.08).mutate(Math.max(0.1, this.mutationRate * 1.4), 0.32)
          : new ConsciousMind(12, 8, 6, true);
        const dietDrift = i % 4 === 0 ? Math.random() * 0.28 : i % 4 === 1 ? 0.35 + Math.random() * 0.14 : seed.diet + gaussianRandom() * 0.08;
        this.creatures.push(
          new Creature(pos.x, pos.y, {
            brain,
            mind,
            popId: seed.popId !== undefined ? seed.popId : i % 6,
            diet: Math.max(0, Math.min(1, dietDrift)),
            trophicGenes: seed.trophicGenes,
            size: seed.size + gaussianRandom() * 0.8,
            fovAngle: seed.fovAngle + gaussianRandom() * 0.15,
            sensorRange: seed.sensorRange + gaussianRandom() * 12,
            hue: seed.hue + gaussianRandom() * 0.05,
            clockFreq: seed.clockFreq + gaussianRandom() * 0.3,
            plasticityRate: seed.plasticityRate,
            empathyGene: seed.empathyGene,
            curiosityGene: seed.curiosityGene,
            generation: seed.generation + 1
          })
        );
      } else {
        this.creatures.push(new Creature(pos.x, pos.y, { diet: Math.random() * 0.5, popId: i % 6 }));
      }
      this.stats.totalBirths++;
    }
  }

  rebuildGrids() {
    this.creatureGrid.clear();
    this.foodGrid.clear();
    this.carrionGrid.clear();
    this.poisonGrid.clear();

    const creatures = this.creatures;
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (c.alive) {
        this.creatureGrid.insert(c, c.x, c.y, c.size);
      }
    }

    const food = this.food;
    for (let i = 0; i < food.length; i++) {
      const f = food[i];
      if (f.alive) {
        this.foodGrid.insert(f, f.x, f.y, f.radius);
      }
    }

    const carrion = this.carrion;
    for (let i = 0; i < carrion.length; i++) {
      const m = carrion[i];
      if (m.alive) {
        this.carrionGrid.insert(m, m.x, m.y, m.radius);
      }
    }

    const poison = this.poison;
    for (let i = 0; i < poison.length; i++) {
      const p = poison[i];
      if (p.alive) {
        this.poisonGrid.insert(p, p.x, p.y, p.radius);
      }
    }
  }

  updateBiomesAndVents(dt) {
    const margin = 220;
    for (let i = 0; i < this.biomes.length; i++) {
      const b = this.biomes[i];
      b.phase += dt * 0.35;
      b.x += (b.vx + Math.cos(b.phase) * 8) * dt;
      b.y += (b.vy + Math.sin(b.phase * 1.13) * 8) * dt;

      if (b.x < margin) {
        b.x = margin;
        b.vx = Math.abs(b.vx);
      } else if (b.x > this.width - margin) {
        b.x = this.width - margin;
        b.vx = -Math.abs(b.vx);
      }
      if (b.y < margin) {
        b.y = margin;
        b.vy = Math.abs(b.vy);
      } else if (b.y > this.height - margin) {
        b.y = this.height - margin;
        b.vy = -Math.abs(b.vy);
      }
    }

    if (this.features.currents) {
      for (let i = 0; i < this.currents.length; i++) {
        this.currents[i].phase += dt * 1.4;
      }
      for (let i = 0; i < this.whirlpools.length; i++) {
        this.whirlpools[i].phase += dt * 1.6 * this.whirlpools[i].dir;
      }
    }

    if (this.features.crystalsAndVents) {
      for (let i = 0; i < this.vents.length; i++) {
        const v = this.vents[i];
        v.phase += dt * 2.2;
        v.eruptTimer -= dt;
        if (v.eruptTimer <= 0) {
          v.eruptTimer = 4.5 + Math.random() * 3.5;
          this.spawnFood(v.x, v.y, 6, 68);
          if (Math.random() < 0.45) {
            this.spawnPoison(v.x, v.y, 1, 55);
          }
          this.pushFx('vent', v.x, v.y, '#fb923c', 42);
        }
      }

      for (let i = 0; i < this.crystals.length; i++) {
        const cr = this.crystals[i];
        cr.phase += dt * 2.0;
        cr.pulseTimer -= dt;
        if (cr.pulseTimer <= 0) {
          cr.pulseTimer = 7.5 + Math.random() * 4.5;
          this.spawnFood(cr.x, cr.y, 5, 58);
          this.pushFx('crystal', cr.x, cr.y, `hsl(${cr.hue}, 92%, 68%)`, 54);
        }
      }
    }

    const phase = this.getEnvironmentPhase();
    this.foodSpawnAccumulator += this.foodSpawnRate * phase.foodMult * dt;
    while (this.foodSpawnAccumulator >= 1) {
      this.foodSpawnAccumulator -= 1;
      this.spawnBiomeFood();
    }
  }

  driftPelletInCurrents(item, dt, scale = 0.22) {
    if (!this.features.currents) return;
    const currents = this.currents;
    for (let j = 0; j < currents.length; j++) {
      const cur = currents[j];
      const dx = item.x - cur.x;
      const dy = item.y - cur.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < cur.radius * cur.radius) {
        const f = (1 - Math.sqrt(dSq) / cur.radius) * scale * dt;
        item.x = Math.max(24, Math.min(this.width - 24, item.x + cur.fx * f));
        item.y = Math.max(24, Math.min(this.height - 24, item.y + cur.fy * f));
      }
    }
  }

  step(dt) {
    this.simTime += dt;
    this.updateBiomesAndVents(dt);

    for (let i = 0; i < this.carrion.length; i++) {
      const m = this.carrion[i];
      m.ttl -= dt;
      if (m.ttl <= 0) {
        m.alive = false;
      } else {
        this.driftPelletInCurrents(m, dt, 0.25);
      }
    }

    for (let i = 0; i < this.poison.length; i++) {
      const p = this.poison[i];
      p.ttl -= dt;
      if (p.ttl <= 0) p.alive = false;
    }

    this.rebuildGrids();
    this.society.update(dt, this);

    const creatures = this.creatures;
    const qC = this.queryCreatures;
    const qF = this.queryFood;
    const qM = this.queryCarrion;
    const qP = this.queryPoison;

    const chain = this.foodChain;

    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (!c.alive) continue;
      this.creatureGrid.queryRadius(c.x, c.y, c.sensorRange, qC);
      if (chain.canEatPlant(c)) {
        this.foodGrid.queryRadius(c.x, c.y, c.sensorRange, qF);
      } else {
        qF.length = 0;
      }
      if (chain.canEatCarrion(c)) {
        this.carrionGrid.queryRadius(c.x, c.y, c.sensorRange, qM);
      } else {
        qM.length = 0;
      }
      this.poisonGrid.queryRadius(c.x, c.y, c.sensorRange, qP);
      c._nearMask = (qF.length > 0 ? 1 : 0) | (qM.length > 0 ? 2 : 0) | (qP.length > 0 ? 4 : 0);
      c.sense(this, qC, qF, qM, qP);
    }

    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (!c.alive) continue;
      c.update(dt, this);
    }

    this.newborns.length = 0;

    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (!c.alive) continue;

      const plantEff = chain.getPlantEfficiency(c);
      if (plantEff > 0 && (c._nearMask & 1)) {
        this.foodGrid.queryRadius(c.x, c.y, c.size + 6, qF);
        for (let j = 0; j < qF.length; j++) {
          const f = qF[j];
          if (!f.alive) continue;
          const dx = f.x - c.x;
          const dy = f.y - c.y;
          const rad = c.size + f.radius + 1.5;
          if (dx * dx + dy * dy <= rad * rad) {
            f.alive = false;
            const gained = f.energy * plantEff;
            c.energy = Math.min(c.maxEnergy, c.energy + gained);
            c.energyGained += gained;
            c.foodEaten++;
            c.eatFlash = 1.0;
            c.pleasureSignal = Math.min(1, c.pleasureSignal + 0.45);
            this.pushFx('eat', f.x, f.y, '#4ade80', 8);
          }
        }
      }

      const carrionEff = chain.getCarrionEfficiency(c);
      if (carrionEff > 0 && (c._nearMask & 2)) {
        this.carrionGrid.queryRadius(c.x, c.y, c.size + 8, qM);
        for (let j = 0; j < qM.length; j++) {
          const m = qM[j];
          if (!m.alive) continue;
          const dx = m.x - c.x;
          const dy = m.y - c.y;
          const rad = c.size + m.radius + 2.0;
          if (dx * dx + dy * dy <= rad * rad) {
            m.alive = false;
            const freshness = 0.45 + 0.55 * (m.ttl / m.maxTtl);
            const gained = m.energy * carrionEff * freshness;
            c.energy = Math.min(c.maxEnergy, c.energy + gained);
            c.energyGained += gained;
            c.foodEaten++;
            c.eatFlash = 1.0;
            c.pleasureSignal = Math.min(1, c.pleasureSignal + 0.52);
            this.pushFx('eat', m.x, m.y, '#c084fc', 10);
          }
        }
      }

      if (c._nearMask & 4) {
        this.poisonGrid.queryRadius(c.x, c.y, c.size + 8, qP);
        const toxinMult = c.speciesIdx === 1 ? 0.42 : 1.0;
        for (let j = 0; j < qP.length; j++) {
          const p = qP[j];
          if (!p.alive) continue;
          const dx = p.x - c.x;
          const dy = p.y - c.y;
          const rad = c.size + p.radius;
          if (dx * dx + dy * dy <= rad * rad) {
            p.alive = false;
            c.energy -= p.damage * toxinMult;
            c.toxinsHit++;
            c.hitFlash = 1.0;
            c.painSignal = Math.min(1, c.painSignal + 0.85);
            c.addMemory('toxin', -0.75, 'Zatrucie toksyną wywołało silny wstrząs.');
            this.pushFx('hit', p.x, p.y, '#e879f9', 12);
            if (c.energy <= 0) {
              c.energy = 0;
              c.alive = false;
              break;
            }
          }
        }
      }
      if (!c.alive) continue;

      this.creatureGrid.queryRadius(c.x, c.y, c.size + 18, qC);
      for (let j = 0; j < qC.length; j++) {
        const other = qC[j];
        if (other === c || !other.alive) continue;
        const dx = other.x - c.x;
        const dy = other.y - c.y;
        const minDist = c.size + other.size;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const overlap = (minDist - dist) * 0.35;
          const nx = dx / dist;
          const ny = dy / dist;
          c.x -= nx * overlap;
          c.y -= ny * overlap;
          other.x += nx * overlap;
          other.y += ny * overlap;

          if (
            c.defendTimer > 0 &&
            c.defendCooldown <= 0 &&
            !this.society.areAllied(c.popId, other.popId) &&
            (other.id === c.defendPredId || chain.canEatCreature(other, c) || other.speciesIdx >= 3)
          ) {
            const knock = 85 + c.size * 5.0;
            other.vx += nx * knock;
            other.vy += ny * knock;
            const shock = Math.min(other.energy * 0.22, 6 + c.size * 0.7);
            other.energy = Math.max(1, other.energy - shock);
            other.hitFlash = 1.0;
            other.painSignal = 1.0;
            other.preyMemTimer = 0;
            if (other.energy < other.maxEnergy * 0.55) {
              other.fleeDirX = nx;
              other.fleeDirY = ny;
              other.fleeTimer = 1.6;
            }
            c.defendCooldown = 3.2;
            c.defendCount++;
            c.altruismCount++;
            this.stats.defendEvents++;
            this.society.recordAltruism(c.popId);
            c.pleasureSignal = Math.min(1, c.pleasureSignal + 0.65);
            c.addMemory('defend', 0.85, `Obroniłem słabszego (${c.defendWardName || 'ze stada'}) przed drapieżnikiem ${other.name}!`);
            other.addMemory('defend', -0.65, `Obrońca ${c.name} odepchnął mnie od zdobyczy!`);
            this.pushFx('defend', (c.x + other.x) * 0.5, (c.y + other.y) * 0.5, '#38bdf8', 22);
          }

          if (chain.canEatCreature(c, other)) {
            c.preyMemX = other.x;
            c.preyMemY = other.y;
            c.preyMemVx = other.vx;
            c.preyMemVy = other.vy;
            c.preyMemId = other.id;
            c.preyMemName = other.name;
            c.preyMemTimer = 4.5;

            other.fleeDirX = nx;
            other.fleeDirY = ny;
            other.fleeTimer = 2.2;
            other.activeVocalSignal = -0.9;

            const biteMult = c.isBiting ? 1.9 : 1.0;
            const apexMult = c.speciesIdx === 4 ? 1.08 : 1.0;
            const packMult = c.tacticalState === 'pack_hunt' && c.packCount >= 1
              ? 1.0 + Math.min(0.18, c.packCount * 0.08)
              : 1.0;
            const shieldMult = other.defendTimer > 0 ? 0.5 : 1.0;
            const rawDrain = (28 + c.size * 3.8) * biteMult * apexMult * packMult * shieldMult * dt;
            const actualDrain = Math.min(other.energy, rawDrain);
            other.energy -= actualDrain;
            other.hitFlash = 1.0;
            c.biteFlash = 1.0;
            other.painSignal = Math.min(1, other.painSignal + 0.75);
            other.updateBond(c, 'nemesis', -0.65);
            other.addMemory('attack', -0.8, `Atak ze strony drapieżnika: ${c.name}.`);
            c.pleasureSignal = Math.min(1, c.pleasureSignal + 0.35);
            if (c.popId !== other.popId) {
              this.society.modifyRelation(c.popId, other.popId, -0.008, this);
            }

            const dietEff = c.speciesIdx === 4 ? 0.8 : c.speciesIdx === 3 ? 0.96 : 0.7;
            const biteGain = actualDrain * this.carnivoreEnergyMultiplier * dietEff;
            c.energy = Math.min(c.maxEnergy, c.energy + biteGain);
            c.energyGained += biteGain;

            if (other.energy <= 0) {
              other.energy = 0;
              c.kills++;
              c.preyMemTimer = 0;
              c.preyMemId = -1;
              c.pleasureSignal = Math.min(1, c.pleasureSignal + 0.65);
              if (c.popId !== other.popId) {
                this.society.modifyRelation(c.popId, other.popId, -0.07, this);
              }
              const killBonus = 22 * this.carnivoreEnergyMultiplier * dietEff;
              let shared = 0;
              if (c.packCount >= 1) {
                this.creatureGrid.queryRadius(other.x, other.y, 115, this.queryMates);
                const mates = [];
                for (let pm = 0; pm < this.queryMates.length && mates.length < 3; pm++) {
                  const mate = this.queryMates[pm];
                  if (mate === c || !mate.alive) continue;
                  if (this.society.areAllied(c.popId, mate.popId) && chain.canEatCreature(mate, other)) {
                    mates.push(mate);
                  }
                }
                shared = mates.length;
                if (shared > 0) {
                  const shareEach = (killBonus * 0.42) / shared;
                  for (let mIdx = 0; mIdx < shared; mIdx++) {
                    const mate = mates[mIdx];
                    mate.energy = Math.min(mate.maxEnergy, mate.energy + shareEach);
                    mate.energyGained += shareEach;
                    mate.eatFlash = 0.8;
                    mate.pleasureSignal = Math.min(1, mate.pleasureSignal + 0.5);
                    mate.preyMemTimer = 0;
                    c.updateBond(mate, 'friend', 0.25);
                    mate.updateBond(c, 'friend', 0.25);
                  }
                  this.stats.packHuntEvents++;
                  c.addMemory('hunt', 0.8, `Wspólne polowanie w watasze zakończone sukcesem!`);
                }
              }
              const killerBonus = shared > 0 ? killBonus * 0.82 : killBonus;
              c.energy = Math.min(c.maxEnergy, c.energy + killerBonus);
              c.energyGained += killerBonus;

              other.alive = false;
              this.pushFx('bite', other.x, other.y, c.fillColor, other.size * 1.8);
            }
          } else if (!chain.canEatCreature(other, c)) {
            if (
              c.altruismCooldown <= 0 &&
              c.energy > c.maxEnergy * 0.65 &&
              c.socialStance + c.empathyGene * 0.6 > 0.62 &&
              other.energy < other.maxEnergy * 0.38
            ) {
              let hasPositiveBond = false;
              for (let b = 0; b < c.bonds.length; b++) {
                if (c.bonds[b].id === other.id && c.bonds[b].affinity > 0.1) {
                  hasPositiveBond = true;
                  break;
                }
              }
              if (
                hasPositiveBond ||
                this.society.areAllied(c.popId, other.popId) ||
                (c.empathyGene > 0.62 && !this.society.areHostile(c.popId, other.popId) && c.socialStance > 0.35)
              ) {
                const gift = Math.min(16, c.energy * 0.14);
                c.energy -= gift;
                other.energy = Math.min(other.maxEnergy, other.energy + gift);
                other.energyGained += gift;
                other.pleasureSignal = Math.min(1, other.pleasureSignal + 0.7);
                c.pleasureSignal = Math.min(1, c.pleasureSignal + 0.45);
                c.updateBond(other, 'friend', 0.35);
                other.updateBond(c, 'friend', 0.35);
                c.altruismCount++;
                c.altruismCooldown = 4.5;
                this.stats.altruismEvents++;
                this.society.recordAltruism(c.popId);
                if (c.popId !== other.popId) {
                  this.society.modifyRelation(c.popId, other.popId, 0.22, this);
                }
                other.addMemory('empathy', 0.8, `${c.name} podzielił się ze mną energią w chwili słabości.`);
                c.addMemory('empathy', 0.75, `Ocaliłem ${other.name}, oddając część własnej energii.`);
                this.pushFx('empathy', (c.x + other.x) * 0.5, (c.y + other.y) * 0.5, '#fbbf24', 18);
              }
            }

            if (
              c.popId !== other.popId &&
              c.socialStance > 0.2 &&
              other.socialStance > 0.2 &&
              !this.society.areHostile(c.popId, other.popId) &&
              Math.random() < 0.04
            ) {
              this.society.modifyRelation(c.popId, other.popId, 0.025, this);
            }

            if (
              c.teachCooldown <= 0 &&
              c.age > 16 &&
              c.mind.plasticExperience > 0.12 &&
              c.consciousnessPhi > 0.43 &&
              other.age < c.age * 0.68 &&
              this.society.areAllied(c.popId, other.popId)
            ) {
              const pHHC = c.mind.plasticHH;
              const pHHO = other.mind.plasticHH;
              let absSum = 0;
              for (let w = 0; w < pHHC.length; w++) {
                const v = pHHO[w] + (pHHC[w] - pHHO[w]) * 0.2;
                pHHO[w] = v < -1.5 ? -1.5 : v > 1.5 ? 1.5 : v;
                absSum += Math.abs(pHHO[w]);
              }
              const pHOC = c.mind.plasticHO;
              const pHOO = other.mind.plasticHO;
              for (let w = 0; w < pHOC.length; w++) {
                const v = pHOO[w] + (pHOC[w] - pHOO[w]) * 0.2;
                pHOO[w] = v < -1.5 ? -1.5 : v > 1.5 ? 1.5 : v;
                absSum += Math.abs(pHOO[w]);
              }
              other.mind.plasticExperience = Math.min(1, absSum / (pHHO.length + pHOO.length) / 0.38);
              for (let sec = 0; sec < 24; sec++) {
                if (c.visitedSectors[sec] === 1 && other.visitedSectors[sec] === 0) {
                  other.visitedSectors[sec] = 1;
                  other.sectorsExplored++;
                }
              }
              c.teachCount++;
              other.taughtCount++;
              c.teachCooldown = 5.5;
              this.stats.teachEvents++;
              this.society.recordTeaching(c.popId);
              c.updateBond(other, 'pupil', 0.3);
              other.updateBond(c, 'mentor', 0.35);
              c.pleasureSignal = Math.min(1, c.pleasureSignal + 0.45);
              other.pleasureSignal = Math.min(1, other.pleasureSignal + 0.55);
              c.addMemory('teach', 0.75, `Przekazałem zdobytą wiedzę młodszemu: ${other.name}.`);
              other.addMemory('teach', 0.8, `Starszy ${c.name} nauczył mnie swojej ścieżki i mapy wód.`);
              this.pushFx('teach', (c.x + other.x) * 0.5, (c.y + other.y) * 0.5, '#38bdf8', 16);
            }
          }
        }
      }

      const reproThreshold = c.speciesIdx === 4 ? 0.9 : 0.85;
      if (
        c.alive &&
        c.energy >= c.maxEnergy * reproThreshold &&
        c.reproCooldown <= 0 &&
        creatures.length + this.newborns.length < this.maxCreatures
      ) {
        this.creatureGrid.queryRadius(c.x, c.y, 100, this.queryMates);
        let bestMate = null;
        let bestDistSq = 10000;
        for (let m = 0; m < this.queryMates.length; m++) {
          const cand = this.queryMates[m];
          if (cand === c || !cand.alive) continue;
          if (Math.abs(cand.diet - c.diet) > 0.22) continue;
          if (cand.energy < cand.maxEnergy * 0.45) continue;
          const mdx = cand.x - c.x;
          const mdy = cand.y - c.y;
          const dSq = mdx * mdx + mdy * mdy;
          let effDistSq = cand.popId === c.popId ? dSq * 0.45 : dSq;
          let hasPosBond = false;
          for (let b = 0; b < c.bonds.length; b++) {
            if (c.bonds[b].id === cand.id && c.bonds[b].affinity > 0.1) {
              hasPosBond = true;
              break;
            }
          }
          if (hasPosBond || cand.activeVocalSignal > 0.35) {
            effDistSq *= 0.35;
          }
          if (effDistSq < bestDistSq) {
            bestDistSq = effDistSq;
            bestMate = cand;
          }
        }

        const energyTransfer = c.energy * 0.4;
        c.energy -= energyTransfer;
        c.childrenCount++;
        c.reproCooldown = c.speciesIdx === 4 ? 6.8 : 3.2;

        const spawnAngle = c.angle + Math.PI + (Math.random() - 0.5) * 0.8;
        const spawnDist = c.size * 2.1 + 4;
        const pos = this.pushOutOfObstacles(
          c.x + Math.cos(spawnAngle) * spawnDist,
          c.y + Math.sin(spawnAngle) * spawnDist,
          c.size
        );

        const child = c.createOffspring(bestMate, this.mutationRate, pos.x, pos.y, energyTransfer);
        c.updateBond(child, 'child', 0.8);
        child.updateBond(c, 'parent', 0.8);
        if (bestMate) {
          c.updateBond(bestMate, 'partner', 0.45);
          bestMate.updateBond(c, 'partner', 0.45);
          bestMate.updateBond(child, 'child', 0.7);
          child.updateBond(bestMate, 'parent', 0.7);
          if (c.popId !== bestMate.popId) {
            this.society.modifyRelation(c.popId, bestMate.popId, 0.12, this);
          }
          c.addMemory('repro', 0.75, `Nowe życie (${child.name}) poczęte z ${bestMate.name}.`);
        } else {
          c.addMemory('repro', 0.55, `Podział: narodził się mój potomek ${child.name}.`);
        }
        if (c.inSanctuary) {
          const tribe = this.society.getTribe(child.popId);
          child.beliefs.observerTrust = Math.max(-1, Math.min(1, tribe.observerMeme * 0.5));
          child.beliefs.socialTrust = Math.min(1, child.beliefs.socialTrust + 0.15);
        }
        if (child.ownMutations >= 5 && getAllPopulations().length < 10 && Math.random() < 0.06) {
          this.creatureGrid.queryRadius(pos.x, pos.y, 240, this.queryMates);
          let kinNear = 0;
          for (let k = 0; k < this.queryMates.length; k++) {
            const other = this.queryMates[k];
            if (other.alive && other.popId === c.popId) kinNear++;
          }
          if (kinNear < 2) {
            const newPop = createNewPopulation(child.name);
            if (newPop) {
              child.popId = newPop.id;
              this.logEvent(`Specjacja: wyodrębnił się ${newPop.name}`, 'gen');
            }
          }
        }
        this.newborns.push(child);
        this.stats.totalBirths++;
        if (bestMate) this.stats.sexualBirths++;
        else this.stats.asexualBirths++;
        this.pushFx('birth', pos.x, pos.y, child.fillColor, child.size * 2.0);
      }
    }

    let writeIdx = 0;
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (c.alive) {
        creatures[writeIdx++] = c;
      } else {
        this.recordHallOfFame(c);
        this.stats.totalDeaths++;
        this.creatureGrid.queryRadius(c.x, c.y, 180, qC);
        for (let m = 0; m < qC.length; m++) {
          const other = qC[m];
          if (other !== c && other.alive) {
            other.notifyBondDeath(c);
          }
        }
        const chunks = c.size > 11 ? 2 : 1;
        this.spawnCarrion(c.x, c.y, chunks, c.size * 0.9, 36 + c.size * 3.4);
        this.pushFx('death', c.x, c.y, c.fillColor, c.size * 1.6);
      }
    }
    creatures.length = writeIdx;

    for (let i = 0; i < this.newborns.length; i++) {
      creatures.push(this.newborns[i]);
    }

    this.compactAlive(this.food);
    this.compactAlive(this.carrion);
    this.compactAlive(this.poison);

    this.enforceExtinctionFailsafe();
    this.telemetryTimer += dt;
    this._statsTick = (this._statsTick + 1) % 3;
    if (this.telemetryTimer >= 0.5) {
      this.telemetryTimer -= 0.5;
      this._statsTick = 0;
      this.updateStats();
      this.recordTelemetrySample();
    } else if (this._statsTick === 0) {
      this.updateStats();
    } else {
      this.stats.total = this.creatures.length;
    }
  }

  compactAlive(list) {
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      if (list[i].alive) {
        list[w++] = list[i];
      }
    }
    list.length = w;
  }

  updateStats() {
    let herb = 0;
    let scav = 0;
    let omni = 0;
    let predRed = 0;
    let predApex = 0;
    let genSum = 0;
    let sizeSum = 0;
    let rangeSum = 0;
    let fovSum = 0;
    let clockSum = 0;
    let fitSum = 0;
    let energySum = 0;
    let phiSum = 0;
    let maxPhi = 0;
    let maxPhiCreature = null;
    let plastSum = 0;
    let empSum = 0;
    let curSum = 0;
    let dreamCount = 0;
    let maxGen = 1;
    let maxGenCreature = null;
    const creatures = this.creatures;
    const len = creatures.length;
    const dynMap = this.dynastyMap;
    dynMap.clear();
    const pops = getAllPopulations();
    if (!this._popAccum || this._popAccum.length < 10) {
      this._popAccum = [];
      for (let i = 0; i < 10; i++) {
        this._popAccum.push({ count: 0, sumX: 0, sumY: 0, cx: 0, cy: 0, sumDist: 0, sumFit: 0, sumSurv: 0 });
      }
    }
    const accum = this._popAccum;
    for (let i = 0; i < pops.length; i++) {
      const a = accum[i];
      a.count = 0;
      a.sumX = 0;
      a.sumY = 0;
      a.cx = 0;
      a.cy = 0;
      a.sumDist = 0;
      a.sumFit = 0;
      a.sumSurv = 0;
    }

    for (let i = 0; i < len; i++) {
      const c = creatures[i];
      if (c.speciesIdx === 0) herb++;
      else if (c.speciesIdx === 1) scav++;
      else if (c.speciesIdx === 2) omni++;
      else if (c.speciesIdx === 3) predRed++;
      else predApex++;
      genSum += c.generation;
      sizeSum += c.size;
      rangeSum += c.sensorRange;
      fovSum += c.fovAngle;
      clockSum += c.clockFreq;
      const fit = c.getFitnessScore();
      fitSum += fit;
      energySum += c.energy;
      phiSum += c.consciousnessPhi;
      plastSum += c.mind.plasticExperience;
      empSum += c.empathyGene;
      curSum += c.curiosityGene;
      if (c.isDreaming) dreamCount++;
      if (c.consciousnessPhi > maxPhi) {
        maxPhi = c.consciousnessPhi;
        maxPhiCreature = c;
      }
      if (c.generation > maxGen) {
        maxGen = c.generation;
        maxGenCreature = c;
      }

      const fn = c.founderName || c.name;
      const prev = dynMap.get(fn);
      if (prev) {
        prev.count++;
      } else {
        dynMap.set(fn, { name: fn, count: 1, speciesIdx: c.speciesIdx });
      }

      const pIdx = Math.abs(Math.trunc(c.popId || 0)) % pops.length;
      const pAcc = accum[pIdx];
      pAcc.count++;
      pAcc.sumX += c.x;
      pAcc.sumY += c.y;
      pAcc.sumFit += fit;
    }

    for (let i = 0; i < pops.length; i++) {
      const a = accum[i];
      if (a.count > 0) {
        a.cx = a.sumX / a.count;
        a.cy = a.sumY / a.count;
      }
    }

    this.stats.avgFitness = len > 0 ? fitSum / len : 0;

    let survSum = 0;
    for (let i = 0; i < len; i++) {
      const c = creatures[i];
      const surv = c.getSurvivalCapability(this.stats);
      survSum += surv;
      const pIdx = Math.abs(Math.trunc(c.popId || 0)) % pops.length;
      const pAcc = accum[pIdx];
      pAcc.sumSurv += surv;
      pAcc.sumDist += Math.hypot(c.x - pAcc.cx, c.y - pAcc.cy);
    }

    this.populationStats.length = 0;
    for (let i = 0; i < pops.length; i++) {
      const a = accum[i];
      if (a.count === 0) continue;
      const p = pops[i];
      const meanDist = a.sumDist / a.count;
      const tribe = this.society.getTribe(p.id);
      this.populationStats.push({
        id: p.id,
        name: p.name,
        short: p.short,
        color: p.color,
        pattern: p.pattern,
        count: a.count,
        cx: a.cx,
        cy: a.cy,
        spreadRadius: Math.max(85, Math.min(400, meanDist * 1.45 + 36)),
        avgFitness: a.sumFit / a.count,
        avgSurvival: a.sumSurv / a.count,
        stage: tribe.stage,
        stageName: tribe.stageName,
        cultureScore: tribe.cultureScore,
        activeSanctuaries: tribe.activeSanctuaries
      });
    }
    this.populationStats.sort((a, b) => b.count - a.count);

    if (maxGen >= this.highestLoggedGen + 2 && maxGenCreature) {
      this.highestLoggedGen = maxGen;
      this.logEvent(`Rekord ewolucji: pokolenie P${maxGen} (${maxGenCreature.name})`, 'gen');
    }

    const sortedDyn = Array.from(dynMap.values()).sort((a, b) => b.count - a.count);
    this.topDynasties = sortedDyn.slice(0, 3);

    this.stats.total = len;
    this.stats.herbivores = herb;
    this.stats.scavengers = scav;
    this.stats.omnivores = omni;
    this.stats.predatorsRed = predRed;
    this.stats.predatorsApex = predApex;
    this.stats.carnivores = predRed + predApex;
    this.stats.avgGeneration = len > 0 ? genSum / len : 1;
    this.stats.maxGeneration = maxGen;
    this.stats.avgSize = len > 0 ? sizeSum / len : 10;
    this.stats.avgRange = len > 0 ? rangeSum / len : 120;
    this.stats.avgFovDeg = len > 0 ? ((fovSum / len) * 180) / Math.PI : 90;
    this.stats.avgClockFreq = len > 0 ? clockSum / len : 3.5;
    this.stats.avgSurvival = len > 0 ? survSum / len : 55;
    this.stats.avgPhi = len > 0 ? (phiSum / len) * 100 : 25;
    this.stats.maxPhi = len > 0 ? maxPhi * 100 : 25;
    this.stats.avgPlasticity = len > 0 ? (plastSum / len) * 100 : 0;
    this.stats.avgEmpathy = len > 0 ? (empSum / len) * 100 : 48;
    this.stats.avgCuriosity = len > 0 ? (curSum / len) * 100 : 50;
    this.stats.dreamingCount = dreamCount;
    this.stats.sanctuaries = this.sanctuaries.length;
    this.stats.alliances = this.society.getAlliancePairs().length;
    let maxStage = 0;
    for (let i = 0; i < this.society.tribes.length; i++) {
      if (this.society.tribes[i].memberCount > 0 && this.society.tribes[i].stage > maxStage) {
        maxStage = this.society.tribes[i].stage;
      }
    }
    this.stats.maxStage = maxStage;
    this.stats.totalEnergy = energySum;

    if (this.stats.maxPhi >= this.highestLoggedPhi + 15 && maxPhiCreature) {
      this.highestLoggedPhi = Math.floor(this.stats.maxPhi);
      this.logEvent(`Przebudzenie jaźni: Φ=${Math.round(this.stats.maxPhi)}% (${maxPhiCreature.name})`, 'gen');
    }
  }

  recordTelemetrySample() {
    this.telemetryHistory.push({
      herb: this.stats.herbivores,
      scav: this.stats.scavengers,
      omni: this.stats.omnivores,
      predRed: this.stats.predatorsRed,
      predApex: this.stats.predatorsApex,
      carn: this.stats.carnivores,
      avgGen: this.stats.avgGeneration,
      avgSize: this.stats.avgSize,
      avgRange: this.stats.avgRange,
      avgFov: this.stats.avgFovDeg,
      avgFitness: this.stats.avgFitness,
      avgPhi: this.stats.avgPhi,
      maxPhi: this.stats.maxPhi,
      avgPlasticity: this.stats.avgPlasticity,
      avgEmpathy: this.stats.avgEmpathy,
      totalEnergy: this.stats.totalEnergy
    });
    if (this.telemetryHistory.length > this.maxTelemetrySamples) {
      this.telemetryHistory.shift();
    }
  }

  findBestCreature(criterion = 'fitness') {
    let best = null;
    let bestVal = -Infinity;
    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      if (!c.alive) continue;
      const val =
        criterion === 'age'
          ? c.age
          : criterion === 'generation'
            ? c.generation * 1000 + c.age
            : criterion === 'phi'
              ? c.consciousnessPhi * 1000 + c.age
              : c.getFitnessScore();
      if (val > bestVal) {
        bestVal = val;
        best = c;
      }
    }
    return best;
  }

  spawnRandomCreatureAt(x, y) {
    if (this.creatures.length >= this.maxCreatures) return null;
    const pos = this.pushOutOfObstacles(x, y, 20);
    const pops = getAllPopulations();
    const popId = pops.length > 0 ? pops[(Math.random() * pops.length) | 0].id : 0;
    const c = new Creature(pos.x, pos.y, { diet: Math.random(), popId });
    this.creatures.push(c);
    this.stats.totalBirths++;
    this.pushFx('birth', pos.x, pos.y, c.fillColor, c.size * 2.2);
    this.logEvent(`Zasiedlono nowego miłka: ${c.name}`, 'sys');
    return c;
  }

  exportGenomeJSON(c) {
    if (!c) return '';
    const roundArr = (arr) => Array.from(arr).map((n) => Number(n.toFixed(4)));
    return JSON.stringify({
      v: 2,
      name: c.name,
      founderName: c.founderName,
      popId: c.popId,
      generation: c.generation,
      diet: Number(c.diet.toFixed(4)),
      size: Number(c.size.toFixed(3)),
      fovAngle: Number(c.fovAngle.toFixed(4)),
      sensorRange: Number(c.sensorRange.toFixed(2)),
      hue: Number(c.hue.toFixed(4)),
      clockFreq: Number(c.clockFreq.toFixed(3)),
      plasticityRate: Number(c.plasticityRate.toFixed(4)),
      empathyGene: Number(c.empathyGene.toFixed(4)),
      curiosityGene: Number(c.curiosityGene.toFixed(4)),
      trophicGenes: roundArr(c.trophicGenes),
      weightsIH: roundArr(c.brain.weightsIH),
      biasH: roundArr(c.brain.biasH),
      weightsHO: roundArr(c.brain.weightsHO),
      biasO: roundArr(c.brain.biasO),
      mind: {
        weightsIH: roundArr(c.mind.weightsIH),
        weightsHH: roundArr(c.mind.weightsHH),
        biasH: roundArr(c.mind.biasH),
        gateBias: roundArr(c.mind.gateBias),
        weightsHO: roundArr(c.mind.weightsHO),
        biasO: roundArr(c.mind.biasO)
      }
    });
  }

  importGenomeJSON(jsonStr, x, y) {
    try {
      const data = JSON.parse(jsonStr);
      if (!data || !Array.isArray(data.weightsIH)) return null;

      let brain = null;
      let mind = null;

      if (data.weightsIH.length === 216 && data.mind) {
        brain = new NeuralNetwork(18, 12, 3, false);
        brain.weightsIH.set(data.weightsIH);
        brain.biasH.set(data.biasH);
        brain.weightsHO.set(data.weightsHO);
        brain.biasO.set(data.biasO);

        mind = new ConsciousMind(12, 8, 6, false);
        if (Array.isArray(data.mind.weightsIH) && data.mind.weightsIH.length === 96) {
          mind.weightsIH.set(data.mind.weightsIH);
          mind.weightsHH.set(data.mind.weightsHH);
          mind.biasH.set(data.mind.biasH);
          mind.gateBias.set(data.mind.gateBias);
          mind.weightsHO.set(data.mind.weightsHO);
          mind.biasO.set(data.mind.biasO);
          mind.updateAlphas();
        } else {
          mind.randomizeWeights();
        }
      } else if (data.weightsIH.length === 140) {
        brain = new NeuralNetwork(18, 12, 3, false);
        for (let h = 0; h < 10; h++) {
          for (let i = 0; i < 14; i++) {
            brain.weightsIH[h * 18 + i] = data.weightsIH[h * 14 + i];
          }
          brain.biasH[h] = data.biasH[h] || 0;
        }
        for (let o = 0; o < 3; o++) {
          for (let h = 0; h < 10; h++) {
            brain.weightsHO[o * 12 + h] = data.weightsHO[o * 10 + h];
          }
          brain.biasO[o] = data.biasO[o] || 0;
        }
        mind = new ConsciousMind(12, 8, 6, true);
      } else {
        return null;
      }

      const pos = this.pushOutOfObstacles(x, y, 20);
      const child = new Creature(pos.x, pos.y, {
        name: data.name,
        founderName: data.founderName || data.name,
        popId: data.popId !== undefined ? data.popId : 0,
        generation: data.generation || 1,
        birthType: 'Import DNA',
        brain,
        mind,
        diet: data.diet,
        trophicGenes: data.trophicGenes,
        size: data.size,
        fovAngle: data.fovAngle,
        sensorRange: data.sensorRange,
        hue: data.hue,
        clockFreq: data.clockFreq,
        plasticityRate: data.plasticityRate,
        empathyGene: data.empathyGene,
        curiosityGene: data.curiosityGene
      });
      this.creatures.push(child);
      this.stats.totalBirths++;
      this.pushFx('birth', pos.x, pos.y, child.fillColor, child.size * 2.4);
      this.logEvent(`Zaimportowano genom: ${child.name} (P${child.generation})`, 'gen');
      return child;
    } catch {
      return null;
    }
  }

  findCreatureAt(x, y, maxRadius = 28) {
    const candidates = this.creatureGrid.queryRadius(x, y, maxRadius, this.queryCreatures);
    let closest = null;
    let bestDistSq = maxRadius * maxRadius;
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      if (!c.alive) continue;
      const dx = c.x - x;
      const dy = c.y - y;
      const dSq = dx * dx + dy * dy;
      const hitRad = Math.max(c.size + 10, maxRadius);
      if (dSq <= hitRad * hitRad && dSq < bestDistSq) {
        bestDistSq = dSq;
        closest = c;
      }
    }
    return closest;
  }
}
