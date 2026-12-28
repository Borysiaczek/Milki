import { NeuralNetwork, gaussianRandom } from '../math/NeuralNetwork.js';
import { ConsciousMind } from '../math/ConsciousMind.js?v=9';
import { getRandomCreatureName } from './Names.js';
import { getSpeciesIndexFromDiet, getSpeciesByIndex, createDefaultTrophicGenes, TOTAL_TARGETS } from './FoodChain.js';
import { generateCreatureThought } from './ThoughtEngine.js?v=9';

let nextCreatureId = 1;

// Preallocated scratch buffers for zero-GC 5-ray sensing
const RAY_DX = new Float32Array(5);
const RAY_DY = new Float32Array(5);
const RAY_DIST = new Float32Array(5);
const RAY_TYPE = new Float32Array(5);
const RAY_HIT = new Uint8Array(5);

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

const RELATION_LABELS = {
  parent: 'Rodzic',
  child: 'Potomek',
  partner: 'Partner',
  friend: 'Towarzysz',
  nemesis: 'Nemezis',
  mentor: 'Mentor',
  pupil: 'Uczeń',
  observer: 'Obserwator'
};

export class Creature {
  constructor(x, y, options = {}) {
    this.id = nextCreatureId++;
    this.name = options.name || getRandomCreatureName();
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = options.angle !== undefined ? options.angle : Math.random() * Math.PI * 2;
    this.angularVelocity = 0;
    this.thermalZone = 'temperate';

    this.diet = options.diet !== undefined ? clamp(options.diet, 0, 1) : Math.random();
    this.speciesIdx = getSpeciesIndexFromDiet(this.diet);
    this.trophicGenes = options.trophicGenes
      ? new Float32Array(options.trophicGenes)
      : createDefaultTrophicGenes(this.speciesIdx);

    this.size = options.size !== undefined ? clamp(options.size, 5, 16) : 6.5 + Math.random() * 6.5;
    this.fovAngle = options.fovAngle !== undefined ? clamp(options.fovAngle, 0.5, 2.6) : 0.9 + Math.random() * 1.1;
    this.sensorRange = options.sensorRange !== undefined ? clamp(options.sensorRange, 60, 180) : 85 + Math.random() * 70;
    this.hue = options.hue !== undefined ? ((options.hue % 1) + 1) % 1 : Math.random();
    this.clockFreq = options.clockFreq !== undefined ? clamp(options.clockFreq, 1.5, 6.0) : 2.2 + Math.random() * 2.5;

    this.plasticityRate = options.plasticityRate !== undefined ? clamp(options.plasticityRate, 0.02, 0.65) : 0.08 + Math.random() * 0.20;
    this.empathyGene = options.empathyGene !== undefined ? clamp(options.empathyGene, 0, 1) : 0.22 + Math.random() * 0.52;
    this.curiosityGene = options.curiosityGene !== undefined ? clamp(options.curiosityGene, 0, 1) : 0.22 + Math.random() * 0.55;

    this.brain = options.brain || new NeuralNetwork(18, 12, 3, true);
    this.mind = options.mind || new ConsciousMind(12, 8, 6, true);

    this.popId = options.popId !== undefined ? options.popId : 0;
    this.generation = options.generation || 1;
    this.parentName = options.parentName || null;
    this.founderName = options.founderName || this.name;
    this.birthType = options.birthType || 'Pierwotny';
    this.ownMutations = options.ownMutations || 0;
    this.lineageMutations = options.lineageMutations || 0;
    this.age = 0;
    this.childrenCount = 0;
    this.foodEaten = 0;
    this.kills = 0;
    this.toxinsHit = 0;
    this.energyGained = 0;
    this.currentBurnRate = 0;
    this.sprintTime = 0;
    this.maxSpeedReached = 0;
    this.distanceTraveled = 0;
    this.reproCooldown = this.speciesIdx === 4 ? 3.5 : 1.5;
    this.biteFlash = 0;
    this.hitFlash = 0;
    this.eatFlash = 0;
    this.alive = true;

    this.maxEnergy = 90 + this.size * 14;
    this.energy = options.energy !== undefined ? Math.min(options.energy, this.maxEnergy) : this.maxEnergy * 0.65;

    this.thrust = 0;
    this.torque = 0;
    this.sprintOrBite = 0;
    this.isSprinting = false;
    this.isBiting = false;
    this.tailPhase = Math.random() * Math.PI * 2;
    this.kinForceX = 0;
    this.kinForceY = 0;

    this.inputs = new Float32Array(18);
    this.mindInputs = new Float32Array(12);
    this.rayDistances = new Float32Array(5);
    this.rayTypes = new Float32Array(5);
    this.rayHitX = new Float32Array(5);
    this.rayHitY = new Float32Array(5);
    this.rayAngles = new Float32Array(5);
    this.rayHitX.fill(x);
    this.rayHitY.fill(y);

    // Consciousness & inner state
    this.valence = 0;
    this.arousal = 0;
    this.focusDrive = 0;
    this.socialVoice = 0;
    this.socialStance = 0;
    this.predictedWellbeing = 0;
    this.predictionError = 0;
    this.consciousnessPhi = 0.25;
    this.dopamine = 0;
    this.isDreaming = false;
    this.dreamTime = 0;
    this.hasDreamedBefore = false;
    this.griefTimer = 0;
    this.telepathyTimer = 0;
    this.lastTelepathyType = null;
    this.activeVocalSignal = 0;
    this.vocalPulseTimer = 0;
    this.vocalCount = 0;
    this.altruismCount = 0;
    this.altruismCooldown = 0;

    this.teachCount = 0;
    this.taughtCount = 0;
    this.teachCooldown = 2.0;
    this.buildCount = 0;
    this.buildScore = 0;
    this.inSanctuary = false;
    this.observerAttentionTimer = 0;
    this.beliefs = options.beliefs
      ? { ...options.beliefs }
      : { worldTrust: 0.1, socialTrust: 0.2, observerTrust: 0 };
    this.thoughtLog = [];
    this.dialogueLog = [];
    this.thoughtTimer = 1.2 + Math.random() * 2.5;
    this.bubbleText = null;
    this.bubbleTimer = 0;
    this.mindTick = this.id % 3;
    this.dopamineAccum = 0;

    this.foodSalience = 0;
    this.threatSalience = 0;
    this.kinCountNorm = 0;
    this.heardVoice = 0;
    this.bondPresence = 0;
    this.socialVec = 0;
    this.loneliness = 0.25;
    this.selfAgency = 1.0;
    this.noveltySignal = 0;
    this.painSignal = 0;
    this.pleasureSignal = 0;
    this.lastNearestBondName = null;
    this.lastNearestBondRelation = null;
    this.lastNearestNemesisName = null;
    this.lastHeardVoiceName = null;
    this.lastHeardVoiceSignal = 0;

    // Tactical cognition, working memory & group coordination
    this.tacticalState = 'roam';
    this.preyMemTimer = 0;
    this.preyMemX = x;
    this.preyMemY = y;
    this.preyMemVx = 0;
    this.preyMemVy = 0;
    this.preyMemId = -1;
    this.preyMemName = null;
    this.seesPreyDirectly = false;
    this.searchSweepPhase = Math.random() * Math.PI * 2;

    this.foodMemTimer = 0;
    this.foodMemX = x;
    this.foodMemY = y;

    this.packCount = 0;
    this.flockHeadingX = 0;
    this.flockHeadingY = 0;

    this.fleeTimer = 0;
    this.fleeDirX = 0;
    this.fleeDirY = 0;

    this.defendTimer = 0;
    this.defendCooldown = 0;
    this.defendX = x;
    this.defendY = y;
    this.defendWardName = null;
    this.defendPredId = -1;
    this.defendCount = 0;
    this._nearMask = 7;

    this.visitedSectors = new Uint8Array(24);
    this.sectorsExplored = 0;
    this.sectorCheckTimer = 0;
    this.bonds = [];
    this.memories = [];
    this.lastMemoryTimeByType = Object.create(null);

    if (options.birthMemoryText) {
      this.addMemory('birth', 0.35, options.birthMemoryText, true);
    } else if (this.parentName) {
      this.addMemory('birth', 0.35, `Narodziny z linii: ${this.parentName}.`, true);
    } else {
      this.addMemory('birth', 0.2, `Przebudzenie w głębinie jako ${this.name}.`, true);
    }

    this.dnaJitterSeed = (((this.id * 2654435761) >>> 0) % 10000) / 10000;
    this.weightIrregularity = 0;
    this.computeWeightIrregularity();

    this.survivalAges = new Float32Array(48);
    this.survivalValues = new Float32Array(48);
    this.survivalCount = 0;
    this.survivalSampleInterval = 0.75;
    this.nextSurvivalSampleAge = 0;
    this.recordSurvivalSample(null);

    this.updateColorCache();
  }

  addMemory(type, valence, text, bypassCooldown = false) {
    const last = this.lastMemoryTimeByType[type];
    if (!bypassCooldown && last !== undefined && this.age - last < 4.0) {
      return false;
    }
    this.lastMemoryTimeByType[type] = this.age;
    this.memories.unshift({ age: this.age, type, valence, text });
    if (this.memories.length > 6) {
      this.memories.length = 6;
    }
    return true;
  }

  updateBond(other, relation, deltaAffinity) {
    if (!other || other === this) return;
    let found = null;
    for (let i = 0; i < this.bonds.length; i++) {
      if (this.bonds[i].id === other.id) {
        found = this.bonds[i];
        break;
      }
    }

    if (found) {
      found.name = other.name;
      found.lastSeenAge = this.age;
      found.dead = !other.alive;
      found.affinity = clamp(found.affinity + deltaAffinity, -1, 1);
      if (relation === 'nemesis' && found.affinity < -0.2) {
        found.relation = 'nemesis';
      } else if (
        relation === 'parent' ||
        relation === 'child' ||
        relation === 'partner' ||
        relation === 'mentor' ||
        relation === 'pupil' ||
        relation === 'observer'
      ) {
        found.relation = relation;
      }
      return;
    }

    const entry = {
      id: other.id,
      name: other.name,
      relation,
      affinity: clamp(deltaAffinity, -1, 1),
      lastSeenAge: this.age,
      dead: !other.alive
    };

    if (this.bonds.length < 6) {
      this.bonds.push(entry);
    } else {
      let weakestIdx = -1;
      let weakestAbs = Infinity;
      for (let i = 0; i < this.bonds.length; i++) {
        if (this.bonds[i].id === -1) continue; // protect Observer bond
        const score = Math.abs(this.bonds[i].affinity) + (this.bonds[i].dead ? -0.4 : 0);
        if (score < weakestAbs) {
          weakestAbs = score;
          weakestIdx = i;
        }
      }
      if (weakestIdx >= 0) {
        this.bonds[weakestIdx] = entry;
      }
    }
  }

  notifyBondDeath(deadCreature) {
    if (!deadCreature || !this.alive) return;
    for (let i = 0; i < this.bonds.length; i++) {
      const b = this.bonds[i];
      if (b.id === deadCreature.id && !b.dead) {
        b.dead = true;
        if (b.affinity > 0.3) {
          this.griefTimer = 9.0;
          this.painSignal = Math.min(1, this.painSignal + 0.9);
          const relLabel = RELATION_LABELS[b.relation] || b.relation;
          this.addMemory('grief', -0.85, `Odejście bliskiego: ${deadCreature.name} (${relLabel}).`);
        }
        break;
      }
    }
  }

  receiveHumanImpulse(type, world) {
    if (!this.alive) return;
    const st = this.mind.state;
    this.observerAttentionTimer = Math.max(this.observerAttentionTimer, 5.0);

    if (type === 'soothe') {
      st[0] = clamp(st[0] + 0.45, -1, 1);
      st[1] = clamp(st[1] - 0.4, -1, 1);
      st[4] = clamp(st[4] + 0.3, -1, 1);
      this.pleasureSignal = Math.max(this.pleasureSignal, 0.85);
      this.griefTimer = Math.max(0, this.griefTimer - 4.0);
      this.telepathyTimer = 4.0;
      this.lastTelepathyType = 'soothe';
      this.beliefs.observerTrust = clamp(this.beliefs.observerTrust + 0.14, -1, 1);
      this.updateBond({ id: -1, name: 'Ty (Obserwator)', alive: true }, 'observer', 0.16);
      this.mind.learnHebbian(0.75, Math.max(0.25, this.plasticityRate), 0.35);
      this.addMemory('telepathy', 0.8, 'Poczułem kojącą obecność Obserwatora w głębinie.', true);
      if (world) {
        world.society?.recordObserverContact(this.popId, 0.14);
        world.pushFx('telepathy', this.x, this.y, '#52d1a0', this.size * 3.0);
      }
    } else if (type === 'warn') {
      st[1] = clamp(st[1] + 0.65, -1, 1);
      st[2] = clamp(st[2] + 0.55, -1, 1);
      st[3] = clamp(st[3] - 0.5, -1, 1);
      this.painSignal = Math.max(this.painSignal, 0.6);
      this.telepathyTimer = 4.0;
      this.lastTelepathyType = 'warn';
      this.beliefs.observerTrust = clamp(this.beliefs.observerTrust + 0.05, -1, 1);
      this.updateBond({ id: -1, name: 'Ty (Obserwator)', alive: true }, 'observer', 0.08);
      this.mind.learnHebbian(-0.65, Math.max(0.25, this.plasticityRate), 0.35);
      this.addMemory('telepathy', -0.5, 'Cichy impuls z zewnątrz ostrzegł mnie przed zagrożeniem.', true);
      if (world) {
        world.society?.recordObserverContact(this.popId, 0.05);
        world.pushFx('telepathy', this.x, this.y, '#e25c52', this.size * 3.0);
      }
    } else if (type === 'inspire') {
      st[2] = clamp(st[2] + 0.6, -1, 1);
      st[5] = clamp(st[5] + 0.4, -1, 1);
      st[0] = clamp(st[0] + 0.35, -1, 1);
      this.noveltySignal = 1.0;
      this.pleasureSignal = Math.max(this.pleasureSignal, 0.7);
      this.telepathyTimer = 4.0;
      this.lastTelepathyType = 'inspire';
      this.beliefs.observerTrust = clamp(this.beliefs.observerTrust + 0.14, -1, 1);
      this.updateBond({ id: -1, name: 'Ty (Obserwator)', alive: true }, 'observer', 0.16);
      this.mind.learnHebbian(0.85, Math.max(0.25, this.plasticityRate), 0.35);
      this.addMemory('telepathy', 0.75, 'Nagły przebłysk inspiracji rozjaśnił mój strumień myśli.', true);
      if (world) {
        world.society?.recordObserverContact(this.popId, 0.14);
        world.pushFx('telepathy', this.x, this.y, '#c084fc', this.size * 3.0);
      }
    }
    generateCreatureThought(this, world, 'OBSERWATOR');
  }

  giftHumanEnergy(world) {
    if (!this.alive) return;
    this.observerAttentionTimer = Math.max(this.observerAttentionTimer, 5.0);
    const gift = this.maxEnergy * 0.3;
    this.energy = Math.min(this.maxEnergy, this.energy + gift);
    this.energyGained += gift;
    this.pleasureSignal = Math.max(this.pleasureSignal, 0.9);
    this.griefTimer = Math.max(0, this.griefTimer - 2.0);
    this.beliefs.observerTrust = clamp(this.beliefs.observerTrust + 0.24, -1, 1);
    this.updateBond({ id: -1, name: 'Ty (Obserwator)', alive: true }, 'observer', 0.28);
    this.mind.state[0] = clamp(this.mind.state[0] + 0.45, -1, 1);
    this.mind.state[4] = clamp(this.mind.state[4] + 0.35, -1, 1);
    this.mind.learnHebbian(0.8, Math.max(0.25, this.plasticityRate), 0.35);
    this.addMemory('telepathy', 0.85, 'Otrzymałem Dar Światła i energii od Obserwatora.', true);
    if (world) {
      world.society?.recordObserverContact(this.popId, 0.24);
      world.pushFx('empathy', this.x, this.y, '#fbbf24', this.size * 2.8);
    }
    generateCreatureThought(this, world, 'OBSERWATOR');
  }

  getEmotionState() {
    if (!this.alive) return { id: 'dead', label: 'Uśpiona Jaźń', color: '#8b929e' };
    if (this.isDreaming) return { id: 'dream', label: 'Marzenie Senne', color: '#a389f4' };
    if (this.griefTimer > 0) return { id: 'grief', label: 'Żałoba', color: '#94a3b8' };
    if (this.threatSalience > 0.42 && this.valence < -0.15) return { id: 'fear', label: 'Trwoga', color: '#e25c52' };
    if (this.valence > 0.48 && this.arousal > 0.25) return { id: 'euphoria', label: 'Euforia', color: '#52d1a0' };
    if (this.socialStance > 0.42 && this.bondPresence > 0.22) return { id: 'tenderness', label: 'Czułość', color: '#fbbf24' };
    if (this.noveltySignal > 0.45 && this.curiosityGene > 0.4) return { id: 'curiosity', label: 'Ciekawość', color: '#38bdf8' };
    if (this.loneliness > 0.68 && this.valence < 0.05) return { id: 'loneliness', label: 'Tęsknota', color: '#818cf8' };
    if (this.focusDrive > 0.45 && this.foodSalience > 0.35) return { id: 'focus', label: 'Łowieckie Skupienie', color: '#fb923c' };
    if (this.energy < this.maxEnergy * 0.22 && this.valence < -0.2) return { id: 'despair', label: 'Desperacja', color: '#f87171' };
    if (this.predictionError > 0.55) return { id: 'wonder', label: 'Zaskoczenie', color: '#e5b045' };
    return { id: 'calm', label: 'Spokój', color: '#7ee2ba' };
  }

  computeWeightIrregularity() {
    const arrays = [
      this.brain.weightsIH,
      this.brain.weightsHO,
      this.mind.weightsIH,
      this.mind.weightsHH,
      this.mind.weightsHO
    ];
    let n = 0;
    let extremeCount = 0;
    let deadCount = 0;
    let sumAbs = 0;
    let sumSq = 0;
    for (let a = 0; a < arrays.length; a++) {
      const arr = arrays[a];
      n += arr.length;
      for (let i = 0; i < arr.length; i++) {
        const w = arr[i];
        const av = Math.abs(w);
        sumAbs += av;
        sumSq += w * w;
        if (av > 2.15) extremeCount++;
        else if (av < 0.03) deadCount++;
      }
    }
    if (n === 0) {
      this.weightIrregularity = 0;
      return 0;
    }
    const meanAbs = sumAbs / n;
    const variance = Math.max(0, sumSq / n - meanAbs * meanAbs);
    const std = Math.sqrt(variance);
    const extremeFrac = extremeCount / n;
    const deadFrac = deadCount / n;
    this.weightIrregularity = clamp(
      extremeFrac * 2.5 + Math.max(0, deadFrac - 0.12) * 1.4 + Math.max(0, std - 0.52) * 0.45,
      0,
      1
    );
    return this.weightIrregularity;
  }

  getSurvivalCapability(worldStats) {
    const energyHealth = clamp(this.energy / Math.max(1, this.maxEnergy), 0, 1);
    const metabolicEff =
      clamp(
        (this.energyGained + 22) / (this.age * Math.max(0.8, this.currentBurnRate) + 28),
        0,
        1.35
      ) / 1.35;
    const avgFit = worldStats && Number.isFinite(worldStats.avgFitness) ? worldStats.avgFitness : 20;
    const fitnessRel = clamp((this.getFitnessScore() + 16) / Math.max(36, avgFit * 1.5 + 28), 0, 1);
    const neuroStability = (1 - this.weightIrregularity * 0.65) * Math.exp(-this.toxinsHit * 0.45);
    const score = energyHealth * 34 + metabolicEff * 28 + fitnessRel * 24 + neuroStability * 14;
    return clamp(score, 4, 99);
  }

  getDnaCoherence(worldStats) {
    const surv = this.getSurvivalCapability(worldStats) / 100;
    const reg = 1 - this.weightIrregularity;
    const provenAdaptation = clamp(
      (this.generation - 1) * 0.22 +
        this.foodEaten * 0.14 +
        this.kills * 0.32 +
        this.childrenCount * 0.35 +
        this.consciousnessPhi * 0.18 +
        clamp(this.age / 40, 0, 0.35),
      0,
      1
    );
    return clamp(surv * 0.48 + reg * 0.18 + provenAdaptation * 0.34, 0.08, 0.98);
  }

  recordSurvivalSample(worldStats) {
    if (this.survivalCount >= 48) {
      for (let i = 0; i < 24; i++) {
        this.survivalAges[i] = this.survivalAges[i * 2];
        this.survivalValues[i] = this.survivalValues[i * 2];
      }
      this.survivalCount = 24;
      this.survivalSampleInterval *= 2;
    }
    this.survivalAges[this.survivalCount] = this.age;
    this.survivalValues[this.survivalCount] = this.alive ? this.getSurvivalCapability(worldStats) : 4;
    this.survivalCount++;
    this.nextSurvivalSampleAge = this.age + this.survivalSampleInterval;
  }

  getDietCategory() {
    return getSpeciesByIndex(this.speciesIdx).id;
  }

  updateColorCache() {
    let h;
    let s;
    let l;
    if (this.speciesIdx === 0) {
      h = 150 + this.hue * 34;
      s = 86;
      l = 55;
    } else if (this.speciesIdx === 1) {
      h = 256 + this.hue * 32;
      s = 82;
      l = 64;
    } else if (this.speciesIdx === 2) {
      h = 34 + this.hue * 20;
      s = 94;
      l = 58;
    } else if (this.speciesIdx === 3) {
      h = (338 + this.hue * 24) % 360;
      s = 90;
      l = 57;
    } else {
      h = 198 + this.hue * 24;
      s = 95;
      l = 60;
    }
    this.displayHue = h;
    this.fillColor = `hsl(${h.toFixed(1)}, ${s}%, ${l}%)`;
    this.strokeColor = `hsla(${h.toFixed(1)}, ${Math.min(100, s + 8)}%, ${Math.min(92, l + 22)}%, 0.78)`;
    this.glowColor = `hsla(${h.toFixed(1)}, ${s}%, ${l + 8}%, 0.36)`;
    this.coreColor = `hsl(${h.toFixed(1)}, ${Math.min(100, s + 10)}%, ${Math.min(95, l + 28)}%)`;
    this.tailColor = `hsla(${h.toFixed(1)}, ${s}%, ${l + 4}%, 0.72)`;
  }

  sense(world, nearbyCreatures, nearbyFood, nearbyCarrion, nearbyPoison) {
    const range = this.sensorRange;
    const x = this.x;
    const y = this.y;
    const fov = this.fovAngle;
    const startAngle = this.angle - fov * 0.5;
    const stepAngle = fov * 0.25;
    const chain = world.foodChain;
    const eatsPlants = chain.canEatPlant(this);
    const eatsCarrion = chain.canEatCarrion(this);
    const worldW = world.width;
    const worldH = world.height;
    const useObstacles = world.features.obstacles;
    const obstacles = world.obstacles;
    const obsLen = useObstacles ? obstacles.length : 0;

    const foodLen = nearbyFood.length;
    const carrionLen = nearbyCarrion.length;
    const poisonLen = nearbyPoison.length;
    const creatureLen = nearbyCreatures.length;

    let foodSal = 0;
    let threatSal = 0;
    const attnGain = 1.0 + Math.max(0, this.focusDrive) * 0.15;

    const fwdX = Math.cos(this.angle);
    const fwdY = Math.sin(this.angle);
    const cullBehind = fov <= Math.PI;

    for (let r = 0; r < 5; r++) {
      const rayAngle = startAngle + r * stepAngle;
      this.rayAngles[r] = rayAngle;
      const dx = Math.cos(rayAngle);
      const dy = Math.sin(rayAngle);
      RAY_DX[r] = dx;
      RAY_DY[r] = dy;

      let bestDist = range;
      let hitSomething = 0;

      if (dx < -0.0001) {
        const t = -x / dx;
        if (t > 0 && t < bestDist) {
          bestDist = t;
          hitSomething = 1;
        }
      } else if (dx > 0.0001) {
        const t = (worldW - x) / dx;
        if (t > 0 && t < bestDist) {
          bestDist = t;
          hitSomething = 1;
        }
      }
      if (dy < -0.0001) {
        const t = -y / dy;
        if (t > 0 && t < bestDist) {
          bestDist = t;
          hitSomething = 1;
        }
      } else if (dy > 0.0001) {
        const t = (worldH - y) / dy;
        if (t > 0 && t < bestDist) {
          bestDist = t;
          hitSomething = 1;
        }
      }

      RAY_DIST[r] = bestDist;
      RAY_TYPE[r] = 0;
      RAY_HIT[r] = hitSomething;
    }

    if (obsLen > 0) {
      for (let i = 0; i < obsLen; i++) {
        const ob = obstacles[i];
        const rad = ob.radius;
        const ox = ob.x - x;
        const oy = ob.y - y;
        if (cullBehind && ox * fwdX + oy * fwdY <= -rad) continue;
        const dSq = ox * ox + oy * oy;
        const maxR = range + rad;
        if (dSq >= maxR * maxR) continue;
        const radSq = rad * rad;
        for (let r = 0; r < 5; r++) {
          const bestD = RAY_DIST[r];
          const proj = ox * RAY_DX[r] + oy * RAY_DY[r];
          if (proj <= -rad || proj >= bestD + rad) continue;
          const perpSq = dSq - proj * proj;
          if (perpSq <= radSq) {
            const t = proj - Math.sqrt(Math.max(0, radSq - perpSq));
            if (t > 0 && t < bestD) {
              RAY_DIST[r] = t;
              RAY_TYPE[r] = 0;
              RAY_HIT[r] = 1;
            }
          }
        }
      }
    }

    let bestFoodHitDist = range;
    let bestFoodHitX = 0;
    let bestFoodHitY = 0;
    let hasFoodHit = false;
    let rayPrey = null;
    let rayPreyDist = range;

    if (eatsPlants && foodLen > 0) {
      const plantSignal = chain.getPlantEfficiency(this);
      for (let i = 0; i < foodLen; i++) {
        const f = nearbyFood[i];
        const rad = f.radius + 2.5;
        const ox = f.x - x;
        const oy = f.y - y;
        if (cullBehind && ox * fwdX + oy * fwdY <= -rad) continue;
        const dSq = ox * ox + oy * oy;
        const maxR = range + rad;
        if (dSq >= maxR * maxR) continue;
        const radSq = rad * rad;
        for (let r = 0; r < 5; r++) {
          const bestD = RAY_DIST[r];
          const proj = ox * RAY_DX[r] + oy * RAY_DY[r];
          if (proj <= 0 || proj >= bestD) continue;
          const perpSq = dSq - proj * proj;
          if (perpSq <= radSq) {
            const t = proj - Math.sqrt(Math.max(0, radSq - perpSq));
            if (t > 0 && t < bestD) {
              RAY_DIST[r] = t;
              RAY_TYPE[r] = plantSignal;
              RAY_HIT[r] = 1;
              if (t < bestFoodHitDist) {
                bestFoodHitDist = t;
                bestFoodHitX = f.x;
                bestFoodHitY = f.y;
                hasFoodHit = true;
              }
            }
          }
        }
      }
    }

    if (eatsCarrion && carrionLen > 0) {
      const carrionSignal = Math.min(1.0, chain.getCarrionEfficiency(this));
      for (let i = 0; i < carrionLen; i++) {
        const m = nearbyCarrion[i];
        const rad = m.radius + 3.0;
        const ox = m.x - x;
        const oy = m.y - y;
        if (cullBehind && ox * fwdX + oy * fwdY <= -rad) continue;
        const dSq = ox * ox + oy * oy;
        const maxR = range + rad;
        if (dSq >= maxR * maxR) continue;
        const radSq = rad * rad;
        for (let r = 0; r < 5; r++) {
          const bestD = RAY_DIST[r];
          const proj = ox * RAY_DX[r] + oy * RAY_DY[r];
          if (proj <= 0 || proj >= bestD) continue;
          const perpSq = dSq - proj * proj;
          if (perpSq <= radSq) {
            const t = proj - Math.sqrt(Math.max(0, radSq - perpSq));
            if (t > 0 && t < bestD) {
              RAY_DIST[r] = t;
              RAY_TYPE[r] = carrionSignal;
              RAY_HIT[r] = 1;
              if (t < bestFoodHitDist) {
                bestFoodHitDist = t;
                bestFoodHitX = m.x;
                bestFoodHitY = m.y;
                hasFoodHit = true;
              }
            }
          }
        }
      }
    }

    if (poisonLen > 0) {
      for (let i = 0; i < poisonLen; i++) {
        const p = nearbyPoison[i];
        const rad = p.radius + 3.0;
        const ox = p.x - x;
        const oy = p.y - y;
        if (cullBehind && ox * fwdX + oy * fwdY <= -rad) continue;
        const dSq = ox * ox + oy * oy;
        const maxR = range + rad;
        if (dSq >= maxR * maxR) continue;
        const radSq = rad * rad;
        for (let r = 0; r < 5; r++) {
          const bestD = RAY_DIST[r];
          const proj = ox * RAY_DX[r] + oy * RAY_DY[r];
          if (proj <= 0 || proj >= bestD) continue;
          const perpSq = dSq - proj * proj;
          if (perpSq <= radSq) {
            const t = proj - Math.sqrt(Math.max(0, radSq - perpSq));
            if (t > 0 && t < bestD) {
              RAY_DIST[r] = t;
              RAY_TYPE[r] = -1.0;
              RAY_HIT[r] = 1;
            }
          }
        }
      }
    }

    if (creatureLen > 0) {
      for (let i = 0; i < creatureLen; i++) {
        const c = nearbyCreatures[i];
        if (c === this || !c.alive) continue;
        const rad = c.size + 1.5;
        const ox = c.x - x;
        const oy = c.y - y;
        if (cullBehind && ox * fwdX + oy * fwdY <= -rad) continue;
        const dSq = ox * ox + oy * oy;
        const maxR = range + rad;
        if (dSq >= maxR * maxR) continue;
        const radSq = rad * rad;
        let sig = 2.0; // Sentinel: lazy-evaluate trophic signal only on first ray hit
        for (let r = 0; r < 5; r++) {
          const bestD = RAY_DIST[r];
          const proj = ox * RAY_DX[r] + oy * RAY_DY[r];
          if (proj <= 0 || proj >= bestD) continue;
          const perpSq = dSq - proj * proj;
          if (perpSq <= radSq) {
            const t = proj - Math.sqrt(Math.max(0, radSq - perpSq));
            if (t > 0 && t < bestD) {
              if (sig === 2.0) {
                if (chain.canEatCreature(this, c)) {
                  sig = 1.0;
                } else if (chain.canEatCreature(c, this)) {
                  sig = -1.0;
                } else {
                  sig = 0.0;
                }
              }
              RAY_DIST[r] = t;
              RAY_TYPE[r] = sig;
              RAY_HIT[r] = 1;
              if (sig === 1.0 && t < rayPreyDist) {
                rayPreyDist = t;
                rayPrey = c;
              }
            }
          }
        }
      }
    }

    for (let r = 0; r < 5; r++) {
      const bestDist = RAY_DIST[r];
      const bestType = RAY_TYPE[r];
      const normDist = RAY_HIT[r] ? clamp(1.0 - bestDist / range, 0, 1) : 0;
      this.rayDistances[r] = normDist;
      this.rayTypes[r] = bestType;
      this.rayHitX[r] = x + RAY_DX[r] * bestDist;
      this.rayHitY[r] = y + RAY_DY[r] * bestDist;

      this.inputs[r] = clamp(normDist * attnGain, 0, 1);
      this.inputs[5 + r] = bestType;

      if (bestType > 0.35) {
        const sVal = normDist * bestType;
        if (sVal > foodSal) foodSal = sVal;
      } else if (bestType < -0.5) {
        const tVal = normDist * Math.abs(bestType);
        if (tVal > threatSal) threatSal = tVal;
      }
    }

    this.foodSalience = clamp(foodSal, 0, 1);
    this.threatSalience = clamp(threatSal, 0, 1);

    if (hasFoodHit) {
      this.foodMemX = bestFoodHitX;
      this.foodMemY = bestFoodHitY;
      this.foodMemTimer = 3.4;
    }

    const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    const maxSpeed = 195;
    this.inputs[10] = clamp(this.energy / this.maxEnergy, 0, 1);
    this.inputs[11] = clamp(speed / maxSpeed, 0, 1);
    this.inputs[12] = clamp(this.angularVelocity / 5.5, -1, 1);
    this.inputs[13] = Math.sin(this.age * this.clockFreq);

    let kinSumX = 0;
    let kinSumY = 0;
    let kinCount = 0;
    let socialNeighbors = 0;

    let voiceSum = 0;
    let voiceWeightSum = 0;
    let strongestVoiceAbs = 0;
    let strongestVoiceName = null;
    let strongestVoiceSig = 0;

    let bondPresSum = 0;
    let bestBondScore = 0;
    let bestBondSin = 0;
    let nearestPosBondName = null;
    let nearestPosBondRel = null;
    let nearestNemesisName = null;
    let vocalSteerSin = 0;
    let vocalSteerBest = 0;

    const rangeSq = range * range;
    const bondLen = this.bonds.length;
    const society = world.society;
    const myPop = this.popId & 15;
    const relMatrix = society ? society.relations : null;

    const isHunter = this.speciesIdx >= 3 || (this.speciesIdx === 2 && this.energy < this.maxEnergy * 0.78);
    const wakeBase = Math.min(range * 0.72, 48 + this.consciousnessPhi * 46);
    let wakePrey = null;
    let wakePreyScore = -1;

    let predEscapeX = 0;
    let predEscapeY = 0;
    let predCount = 0;
    let nearestPred = null;
    let nearestPredDistSq = rangeSq;

    let cohX = 0;
    let cohY = 0;
    let alignVx = 0;
    let alignVy = 0;
    let allyFlockCount = 0;

    let sharedPreyPartner = null;
    let huntingPackMates = 0;

    let groupFleeX = 0;
    let groupFleeY = 0;
    let groupFleeMaxTimer = 0;
    let groupFleeCount = 0;

    let weakWard = null;
    let weakWardScore = 0;
    const canBeProtector =
      this.age > 7 &&
      this.energy > this.maxEnergy * 0.36 &&
      this.size >= 7.0 &&
      this.griefTimer <= 1.5;

    for (let i = 0; i < creatureLen; i++) {
      const other = nearbyCreatures[i];
      if (other === this || !other.alive) continue;
      const dx = other.x - x;
      const dy = other.y - y;
      const dSq = dx * dx + dy * dy;
      if (dSq >= rangeSq && dSq >= 21025) continue;
      const samePop = other.popId === this.popId;
      let isAlly = samePop;
      let isHostile = false;
      if (!samePop && relMatrix) {
        const rel = relMatrix[(myPop % 10) * 10 + (other.popId % 10)];
        isAlly = rel > 0.35;
        isHostile = rel < -0.35;
      }

      const iEatOther = chain.canEatCreature(this, other);
      const otherEatsMe = chain.canEatCreature(other, this);
      let dist = 0;

      if (dSq > 0.25 && dSq < rangeSq) {
        dist = Math.sqrt(dSq);
        const distWeight = 1.0 - dist / range;

        // Vocal signal reception
        const vSig = other.activeVocalSignal;
        if (vSig > 0.1 || vSig < -0.1) {
          voiceSum += vSig * distWeight;
          voiceWeightSum += distWeight;
          const vMag = Math.abs(vSig) * distWeight;
          if (vMag > strongestVoiceAbs) {
            strongestVoiceAbs = vMag;
            strongestVoiceName = other.name;
            strongestVoiceSig = vSig;
          }
          if (isAlly && vMag > vocalSteerBest) {
            vocalSteerBest = vMag;
            const relAng = Math.atan2(dy, dx) - this.angle;
            vocalSteerSin = Math.sin(relAng) * (vSig > 0 ? 0.55 : -0.55);
          }
          if (
            !samePop &&
            !isHostile &&
            society &&
            vSig > 0.44 &&
            this.socialStance > 0.15 &&
            this.empathyGene > 0.48 &&
            !iEatOther &&
            !otherEatsMe
          ) {
            society.modifyRelation(this.popId, other.popId, 0.0035 * distWeight, world);
          }
        }

        // Bond recognition
        let matchedBondAff = 0;
        let matchedBondRel = null;
        for (let b = 0; b < bondLen; b++) {
          const bond = this.bonds[b];
          if (bond.id === other.id) {
            bond.lastSeenAge = this.age;
            bond.dead = false;
            matchedBondAff = bond.affinity;
            matchedBondRel = bond.relation;
            bondPresSum += bond.affinity * distWeight;
            const relAng = Math.atan2(dy, dx) - this.angle;
            const sinRel = Math.sin(relAng);

            if (bond.affinity >= 0) {
              const voiceBoost = other.activeVocalSignal < -0.4 ? 1.5 : other.activeVocalSignal > 0.4 ? 1.25 : 1.0;
              const score = bond.affinity * distWeight * voiceBoost;
              if (score > bestBondScore) {
                bestBondScore = score;
                bestBondSin = sinRel * clamp(bond.affinity, 0.2, 1);
                nearestPosBondName = other.name;
                nearestPosBondRel = bond.relation;
              }
            } else {
              const score = Math.abs(bond.affinity) * distWeight * 1.3;
              if (score > bestBondScore) {
                bestBondScore = score;
                bestBondSin = -sinRel * clamp(Math.abs(bond.affinity), 0.25, 1);
                nearestNemesisName = other.name;
              }
            }
            break;
          }
        }

        // Wake / passed-prey detection around & behind head
        if (isHunter && iEatOther) {
          const otherSpeed = Math.sqrt(other.vx * other.vx + other.vy * other.vy);
          const effWake = other.id === this.preyMemId
            ? range * 0.92
            : Math.min(range * 0.85, wakeBase + otherSpeed * 0.22);
          if (dist < effWake) {
            const pScore =
              (1.0 - dist / range) +
              (other.id === this.preyMemId ? 0.5 : 0) +
              (other.energy < other.maxEnergy * 0.45 ? 0.2 : 0);
            if (pScore > wakePreyScore) {
              wakePreyScore = pScore;
              wakePrey = other;
            }
          }
        }

        // Predator threat detection for escape and defensive interception
        if (!isAlly && (otherEatsMe || (other.speciesIdx >= 3 && other.size > this.size * 0.82))) {
          if (otherEatsMe) {
            const invW = 1.0 / Math.max(12, dist);
            predEscapeX -= (dx / dist) * invW;
            predEscapeY -= (dy / dist) * invW;
            predCount++;
          }
          if (dSq < nearestPredDistSq) {
            nearestPredDistSq = dSq;
            nearestPred = other;
          }
        }

        // Passive friendship formation among peaceful nearby allies
        if (isAlly && dSq < 5200 && !iEatOther && !otherEatsMe) {
          socialNeighbors++;
          if (this.socialStance > -0.2 && Math.random() < 0.015) {
            this.updateBond(other, 'friend', 0.08);
          }
        }

        // Allied group coordination: flocking, pack-hunting, collective escape & defense of the weak
        if (isAlly && !iEatOther && !otherEatsMe) {
          const sepDist = this.size + other.size + 15;
          if (dist < sepDist) {
            kinSumX -= (dx / dist) * 1.25;
            kinSumY -= (dy / dist) * 1.25;
          } else {
            cohX += other.x;
            cohY += other.y;
          }
          alignVx += other.vx;
          alignVy += other.vy;
          allyFlockCount++;

          if (isHunter && other.preyMemTimer > 0.9 && other.preyMemId > 0 && other.preyMemId !== this.id) {
            if (!sharedPreyPartner || other.preyMemTimer > sharedPreyPartner.preyMemTimer) {
              sharedPreyPartner = other;
            }
          }
          if (isHunter && other.speciesIdx >= 2 && (other.preyMemTimer > 0.4 || dist < 135)) {
            huntingPackMates++;
          }

          if (dist < 145 && other.fleeTimer > 0.55) {
            groupFleeX += other.fleeDirX;
            groupFleeY += other.fleeDirY;
            groupFleeCount++;
            if (other.fleeTimer > groupFleeMaxTimer) {
              groupFleeMaxTimer = other.fleeTimer;
            }
          }

          if (canBeProtector) {
            const isYoungOrSmall =
              other.age < 16 ||
              other.size < this.size * 0.92 ||
              other.energy < other.maxEnergy * 0.55 ||
              matchedBondRel === 'child' ||
              matchedBondRel === 'pupil' ||
              matchedBondAff > 0.25;
            const inDanger =
              other.fleeTimer > 0.25 ||
              other.hitFlash > 0.05 ||
              other.painSignal > 0.18 ||
              other.threatSalience > 0.2;
            if (isYoungOrSmall && inDanger) {
              const bondBoost =
                matchedBondRel === 'child' || matchedBondRel === 'pupil'
                  ? 0.65
                  : matchedBondAff > 0.2
                    ? 0.35
                    : 0;
              const protDrive =
                this.empathyGene * 0.65 +
                Math.max(0, this.socialStance) * 0.45 +
                this.consciousnessPhi * 0.35 +
                bondBoost;
              const wScore = protDrive * (1.2 - dist / range);
              if (protDrive > 0.50 && wScore > weakWardScore) {
                weakWardScore = wScore;
                weakWard = other;
              }
            }
          }
        }
      }

      if (isAlly) {
        if (dSq > 784 && dSq < 21025 && !iEatOther && !otherEatsMe) {
          const d = dist || Math.sqrt(dSq);
          kinSumX += dx / d;
          kinSumY += dy / d;
          kinCount++;
        }
      } else if (isHostile) {
        if (dSq > 16 && dSq < 6400 && !iEatOther) {
          const d = dist || Math.sqrt(dSq);
          kinSumX -= (dx / d) * 0.7;
          kinSumY -= (dy / d) * 0.7;
        }
      } else if (dSq > 16 && dSq < 4225 && !iEatOther && !otherEatsMe) {
        const d = dist || Math.sqrt(dSq);
        kinSumX -= (dx / d) * 0.45;
        kinSumY -= (dy / d) * 0.45;
      }
    }

    // Finalize group cohesion & velocity alignment
    if (allyFlockCount > 0) {
      const cx = cohX / allyFlockCount - x;
      const cy = cohY / allyFlockCount - y;
      const cDist = Math.sqrt(cx * cx + cy * cy);
      if (cDist > 24) {
        const cohGain = 0.75 + Math.max(0, this.socialStance) * 0.45 + this.loneliness * 0.35;
        kinSumX += (cx / cDist) * cohGain;
        kinSumY += (cy / cDist) * cohGain;
      }
      const aMag = Math.sqrt(alignVx * alignVx + alignVy * alignVy);
      if (aMag > 8) {
        this.flockHeadingX = alignVx / aMag;
        this.flockHeadingY = alignVy / aMag;
        kinSumX += this.flockHeadingX * 0.55;
        kinSumY += this.flockHeadingY * 0.55;
      } else {
        this.flockHeadingX = 0;
        this.flockHeadingY = 0;
      }
    } else {
      this.flockHeadingX = 0;
      this.flockHeadingY = 0;
    }

    // Finalize Prey Working Memory (direct ray sight, hydrodynamic wake, or pack share)
    const lockedPrey = rayPrey || wakePrey;
    this.seesPreyDirectly = Boolean(rayPrey);
    if (isHunter && lockedPrey) {
      const pdx = lockedPrey.x - x;
      const pdy = lockedPrey.y - y;
      const pDist = Math.sqrt(pdx * pdx + pdy * pdy);
      const leadT = clamp(pDist / 165, 0.06, 0.52) * (0.35 + this.consciousnessPhi * 0.65);
      this.preyMemX = clamp(lockedPrey.x + lockedPrey.vx * leadT, 24, worldW - 24);
      this.preyMemY = clamp(lockedPrey.y + lockedPrey.vy * leadT, 24, worldH - 24);
      this.preyMemVx = lockedPrey.vx;
      this.preyMemVy = lockedPrey.vy;
      this.preyMemId = lockedPrey.id;
      this.preyMemName = lockedPrey.name;
      const memDur = 3.2 + this.consciousnessPhi * 3.0 + this.curiosityGene * 1.2;
      this.preyMemTimer = rayPrey ? memDur : Math.max(this.preyMemTimer, memDur * 0.85);
      if (!rayPrey && world.stats) {
        world.stats.preyMemorySearches = (world.stats.preyMemorySearches || 0) + 1;
      }
    } else if (isHunter && !lockedPrey && sharedPreyPartner && this.preyMemTimer < sharedPreyPartner.preyMemTimer * 0.8) {
      this.preyMemX = sharedPreyPartner.preyMemX;
      this.preyMemY = sharedPreyPartner.preyMemY;
      this.preyMemVx = sharedPreyPartner.preyMemVx;
      this.preyMemVy = sharedPreyPartner.preyMemVy;
      this.preyMemId = sharedPreyPartner.preyMemId;
      this.preyMemName = sharedPreyPartner.preyMemName;
      this.preyMemTimer = sharedPreyPartner.preyMemTimer * 0.85;
      huntingPackMates = Math.max(1, huntingPackMates);
    }

    // Finalize Defense of the Weak
    if (weakWard && (nearestPred || weakWard.fleeTimer > 0.25 || weakWard.hitFlash > 0.05)) {
      this.defendTimer = 2.0;
      this.defendWardName = weakWard.name;
      if (nearestPred) {
        this.defendPredId = nearestPred.id;
        const npdx = nearestPred.x - x;
        const npdy = nearestPred.y - y;
        const dPredToMe = Math.sqrt(npdx * npdx + npdy * npdy);
        if (dPredToMe < 56) {
          this.defendX = nearestPred.x;
          this.defendY = nearestPred.y;
        } else {
          this.defendX = weakWard.x * 0.35 + nearestPred.x * 0.65;
          this.defendY = weakWard.y * 0.35 + nearestPred.y * 0.65;
        }
      } else {
        this.defendPredId = -1;
        this.defendX = clamp(weakWard.x - weakWard.fleeDirX * 26, 24, worldW - 24);
        this.defendY = clamp(weakWard.y - weakWard.fleeDirY * 26, 24, worldH - 24);
      }
    }

    // Nearest allied Sanctuary scan (only when fleeing, hungry, or sleepy)
    let bestSancDistSq = 420 * 420;
    let bestSanc = null;
    const needSanc =
      predCount > 0 ||
      (groupFleeCount > 0 && this.speciesIdx <= 2) ||
      this.energy < this.maxEnergy * 0.55 ||
      this.arousal < -0.15;
    if (needSanc && world.sanctuaries && world.sanctuaries.length > 0) {
      for (let sIdx = 0; sIdx < world.sanctuaries.length; sIdx++) {
        const s = world.sanctuaries[sIdx];
        if (society && !society.areAllied(this.popId, s.popId)) continue;
        const sdx = s.x - x;
        const sdy = s.y - y;
        const sdSq = sdx * sdx + sdy * sdy;
        if (sdSq > 400 && sdSq < bestSancDistSq) {
          bestSancDistSq = sdSq;
          bestSanc = s;
        }
      }
    }

    // Finalize Escape & Collective Group Stampede
    if (this.defendTimer <= 0) {
      if (predCount > 0) {
        const eMag = Math.sqrt(predEscapeX * predEscapeX + predEscapeY * predEscapeY) || 1;
        let fx = predEscapeX / eMag;
        let fy = predEscapeY / eMag;
        if (groupFleeCount > 0) {
          fx = fx * 0.65 + (groupFleeX / groupFleeCount) * 0.35;
          fy = fy * 0.65 + (groupFleeY / groupFleeCount) * 0.35;
        }
        if (bestSanc) {
          const sd = Math.sqrt(bestSancDistSq);
          fx += ((bestSanc.x - x) / sd) * 0.22;
          fy += ((bestSanc.y - y) / sd) * 0.22;
        }
        const fNorm = Math.sqrt(fx * fx + fy * fy) || 1;
        this.fleeDirX = fx / fNorm;
        this.fleeDirY = fy / fNorm;
        this.fleeTimer = 1.8 + this.consciousnessPhi * 0.9;
      } else if (groupFleeCount > 0 && this.speciesIdx <= 2) {
        const gMag = Math.sqrt(groupFleeX * groupFleeX + groupFleeY * groupFleeY);
        if (gMag > 0.05) {
          let fx = groupFleeX / gMag;
          let fy = groupFleeY / gMag;
          if (bestSanc) {
            const sd = Math.sqrt(bestSancDistSq);
            fx = fx * 0.82 + ((bestSanc.x - x) / sd) * 0.18;
            fy = fy * 0.82 + ((bestSanc.y - y) / sd) * 0.18;
          }
          const fNorm = Math.sqrt(fx * fx + fy * fy) || 1;
          this.fleeDirX = fx / fNorm;
          this.fleeDirY = fy / fNorm;
          this.fleeTimer = Math.max(this.fleeTimer, groupFleeMaxTimer * 0.76);
          if (world.stats) {
            world.stats.groupFleeEvents = (world.stats.groupFleeEvents || 0) + 1;
          }
        }
      }
    }

    this.packCount = isHunter && this.preyMemTimer > 0.5 ? huntingPackMates : allyFlockCount;

    // Sanctuary pull when low energy or sleepy
    if ((this.energy < this.maxEnergy * 0.55 || this.arousal < -0.15) && bestSanc && bestSancDistSq < 280 * 280) {
      const d = Math.sqrt(bestSancDistSq);
      kinSumX += ((bestSanc.x - x) / d) * 0.6;
      kinSumY += ((bestSanc.y - y) / d) * 0.6;
    }

    const kinMag = Math.sqrt(kinSumX * kinSumX + kinSumY * kinSumY);
    if (kinMag > 0.001) {
      this.kinForceX = kinSumX / kinMag;
      this.kinForceY = kinSumY / kinMag;
    } else {
      this.kinForceX = 0;
      this.kinForceY = 0;
    }

    this.kinCountNorm = clamp((kinCount + socialNeighbors) / 4, 0, 1);
    this.heardVoice = voiceWeightSum > 0.001 ? clamp(voiceSum / Math.max(0.6, voiceWeightSum), -1, 1) : 0;
    this.bondPresence = clamp(bondPresSum, -1, 1);
    this.socialVec = bestBondScore > 0.02 ? clamp(bestBondSin, -1, 1) : clamp(vocalSteerSin, -1, 1);
    this.lastNearestBondName = nearestPosBondName;
    this.lastNearestBondRelation = nearestPosBondRel;
    this.lastNearestNemesisName = nearestNemesisName;
    this.lastHeardVoiceName = strongestVoiceName;
    this.lastHeardVoiceSignal = strongestVoiceSig;

    if (kinCount + socialNeighbors > 0 || this.bondPresence > 0.25) {
      this.loneliness = Math.max(0, this.loneliness - 0.04);
    } else {
      const lonelinessRate = 0.006 * (1.0 - this.socialStance * 0.25);
      this.loneliness = Math.min(1, this.loneliness + lonelinessRate);
    }

    if (Math.abs(this.thrust) > 0.1) {
      const fwdVel = (this.vx * Math.cos(this.angle) + this.vy * Math.sin(this.angle)) / 140;
      const match = 1.0 - clamp(Math.abs(clamp(this.thrust, -1, 1) - clamp(fwdVel, -1, 1)) * 0.55, 0, 1);
      this.selfAgency = this.selfAgency * 0.85 + match * 0.15;
    }

    // Top-down modulation from ConsciousMind to Motor Brain
    this.inputs[14] = this.focusDrive;
    this.inputs[15] = this.valence;
    this.inputs[16] = this.arousal;
    this.inputs[17] = this.socialVec;
  }

  update(dt, world) {
    this.age += dt;
    if (this.reproCooldown > 0) this.reproCooldown -= dt;
    if (this.altruismCooldown > 0) this.altruismCooldown -= dt;
    if (this.teachCooldown > 0) this.teachCooldown -= dt;
    if (this.defendCooldown > 0) this.defendCooldown = Math.max(0, this.defendCooldown - dt);
    if (this.defendTimer > 0) this.defendTimer = Math.max(0, this.defendTimer - dt);
    if (this.fleeTimer > 0) this.fleeTimer = Math.max(0, this.fleeTimer - dt);
    if (this.foodMemTimer > 0) this.foodMemTimer = Math.max(0, this.foodMemTimer - dt);
    if (!this.seesPreyDirectly && this.preyMemTimer > 0) {
      this.preyMemTimer = Math.max(0, this.preyMemTimer - dt);
      this.preyMemX = clamp(this.preyMemX + this.preyMemVx * dt * 0.65, 28, world.width - 28);
      this.preyMemY = clamp(this.preyMemY + this.preyMemVy * dt * 0.65, 28, world.height - 28);
      const memDamp = Math.exp(-1.15 * dt);
      this.preyMemVx *= memDamp;
      this.preyMemVy *= memDamp;
      this.searchSweepPhase += dt * 3.8;
      if (this.preyMemTimer === 0) {
        this.preyMemId = -1;
        this.preyMemName = null;
      }
    }
    if (this.griefTimer > 0) this.griefTimer = Math.max(0, this.griefTimer - dt);
    if (this.telepathyTimer > 0) this.telepathyTimer = Math.max(0, this.telepathyTimer - dt);
    if (this.observerAttentionTimer > 0) this.observerAttentionTimer = Math.max(0, this.observerAttentionTimer - dt);
    if (this.bubbleTimer > 0) {
      this.bubbleTimer = Math.max(0, this.bubbleTimer - dt);
      if (this.bubbleTimer === 0) this.bubbleText = null;
    }
    if (this.vocalPulseTimer > 0) this.vocalPulseTimer = Math.max(0, this.vocalPulseTimer - dt);
    if (this.biteFlash > 0) this.biteFlash = Math.max(0, this.biteFlash - dt * 3.5);
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt * 4.0);
    if (this.eatFlash > 0) this.eatFlash = Math.max(0, this.eatFlash - dt * 3.5);

    this.sectorCheckTimer -= dt;
    if (this.sectorCheckTimer <= 0) {
      this.sectorCheckTimer = 0.5;
      const col = clamp(Math.floor((this.x / world.width) * 6), 0, 5);
      const row = clamp(Math.floor((this.y / world.height) * 4), 0, 3);
      const secIdx = row * 6 + col;
      if (this.visitedSectors[secIdx] === 0) {
        this.visitedSectors[secIdx] = 1;
        this.sectorsExplored++;
        this.noveltySignal = 1.0;
        if (this.sectorsExplored === 4 || this.sectorsExplored === 8 || this.sectorsExplored === 14) {
          this.addMemory('explore', 0.55, `Odkryłem nieznany rejon oceanu (${this.sectorsExplored}/24 sektorów).`);
        }
      }
    }
    if (this.noveltySignal > 0) {
      this.noveltySignal = Math.max(0, this.noveltySignal - dt * 0.55);
    }

    const decaySig = Math.exp(-2.2 * dt);
    this.painSignal *= decaySig;
    this.pleasureSignal *= decaySig;

    const energyFrac = clamp(this.energy / Math.max(1, this.maxEnergy), 0, 1);
    if (this.inSanctuary) {
      this.pleasureSignal = Math.max(this.pleasureSignal, 0.25);
    }

    const worldImpulse =
      (this.pleasureSignal - this.painSignal) * 0.18 +
      (this.inSanctuary ? 0.08 : 0) -
      (energyFrac < 0.2 ? 0.08 : 0);
    this.beliefs.worldTrust = clamp(this.beliefs.worldTrust + worldImpulse * dt * 0.5, -1, 1);

    const socialImpulse =
      (this.bondPresence > 0.2 ? 0.12 : 0) -
      (this.griefTimer > 0 ? 0.18 : 0) +
      (this.altruismCount > 0 ? 0.04 : 0);
    this.beliefs.socialTrust = clamp(this.beliefs.socialTrust + socialImpulse * dt * 0.4, -1, 1);

    // ConsciousMind forward pass (staggered every 3rd step for smooth 20Hz cognition)
    this.mindTick = (this.mindTick + 1) % 3;
    if (this.mindTick === 0) {
      const mIn = this.mindInputs;
      mIn[0] = Math.max(this.foodSalience, this.preyMemTimer > 0 ? 0.55 : 0);
      mIn[1] = Math.max(this.threatSalience, this.fleeTimer > 0 ? 0.65 : 0);
      mIn[2] = this.kinCountNorm;
      mIn[3] = this.heardVoice;
      mIn[4] = energyFrac;
      mIn[5] = clamp(this.pleasureSignal - this.painSignal, -1, 1);
      mIn[6] = this.predictionError;
      mIn[7] = clamp(this.noveltySignal * (0.5 + this.curiosityGene * 0.7), 0, 1);
      mIn[8] = this.loneliness;
      mIn[9] = clamp(this.age / 60, 0, 1);
      mIn[10] = this.bondPresence;
      mIn[11] = this.selfAgency;

      const mindOut = this.mind.forward(mIn);
      this.valence = mindOut[0];
      this.arousal = mindOut[1];
      this.focusDrive = mindOut[2];
      this.socialVoice = mindOut[3];
      this.socialStance = mindOut[4];
      const nextPrediction = mindOut[5];

      // Predictive coding error
      const actualWellbeing = clamp(
        (energyFrac * 2 - 1) * 0.55 +
          (this.pleasureSignal - this.painSignal) * 0.55 -
          this.threatSalience * 0.45 -
          (this.griefTimer > 0 ? 0.35 : 0),
        -1,
        1
      );
      this.predictionError = clamp(Math.abs(actualWellbeing - this.predictedWellbeing) * 0.85, 0, 1);
      this.predictedWellbeing = nextPrediction;
    }

    // Sleep & dreaming consolidation check
    const instSpeedPre = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    this.isDreaming =
      this.threatSalience < 0.05 &&
      energyFrac > 0.48 &&
      this.arousal < -0.26 &&
      instSpeedPre < 35 &&
      this.griefTimer <= 0;

    if (this.isDreaming) {
      this.dreamTime += dt;
      if (!this.hasDreamedBefore && this.dreamTime > 1.2) {
        this.hasDreamedBefore = true;
        this.addMemory('dream', 0.45, 'Pierwszy głęboki sen i konsolidacja wspomnień.');
      }
    }

    // Bioluminescent / vocal communication
    if (!this.isDreaming && Math.abs(this.socialVoice) > 0.44) {
      this.activeVocalSignal = this.socialVoice;
      if (this.vocalPulseTimer <= 0) {
        this.vocalPulseTimer = 2.5;
        this.vocalCount++;
        world.pushFx(
          'vocal',
          this.x,
          this.y,
          this.activeVocalSignal < 0 ? '#fb7185' : '#38bdf8',
          this.size * 2.4
        );
      }
    } else if (!this.isDreaming && this.fleeTimer > 1.1 && this.defendTimer <= 0) {
      this.activeVocalSignal = -0.82;
      if (this.vocalPulseTimer <= 0) {
        this.vocalPulseTimer = 1.6;
        world.pushFx('vocal', this.x, this.y, '#fb7185', this.size * 2.4);
      }
    } else {
      this.activeVocalSignal = 0;
    }

    // Dopamine & Hebbian plasticity (updated with staggered cortical step)
    let dop = this.pleasureSignal * 0.65;
    if (this.noveltySignal > 0.5) dop += 0.35 * this.curiosityGene;
    if (this.bondPresence > 0.2) dop += 0.18 * this.empathyGene;
    if (this.telepathyTimer > 0) {
      if (this.lastTelepathyType === 'soothe') dop += 0.45;
      else if (this.lastTelepathyType === 'inspire') dop += 0.4;
      else if (this.lastTelepathyType === 'warn') dop -= 0.45;
    }
    dop -= this.painSignal * 0.75;
    if (energyFrac < 0.18) dop -= 0.35;
    if (this.griefTimer > 0) dop -= 0.4;
    if (this.predictionError > 0.55) dop -= 0.25;
    this.dopamine = clamp(dop, -1, 1);

    if (this.mindTick === 0) {
      const learnMult = (this.isDreaming ? 2.2 : 1.0) * (this.inSanctuary ? 1.35 : 1.0);
      const effDopamine = this.isDreaming ? this.dopamine + 0.12 : this.dopamine;
      this.mind.learnHebbian(effDopamine, this.plasticityRate * learnMult, dt * 3.0);

      // Integrated consciousness metric (Phi)
      const memoryFactor = clamp(this.memories.length * 0.03 + this.bonds.length * 0.045, 0, 0.18);
      const genFactor = clamp((this.generation - 1) * 0.012, 0, 0.08);
      this.consciousnessPhi = clamp(
        this.mind.neuralComplexity * 0.34 +
          (1.0 - this.predictionError * 0.7) * 0.18 +
          this.mind.plasticExperience * 0.22 +
          memoryFactor +
          genFactor,
        0.05,
        0.99
      );
    }

    // Inner thought stream generation
    this.thoughtTimer -= dt;
    if (this.thoughtTimer <= 0) {
      if (this.observerAttentionTimer > 0) {
        this.thoughtTimer = 3.2 + Math.random() * 1.4;
        generateCreatureThought(this, world);
      } else if (this.consciousnessPhi > 0.52) {
        this.thoughtTimer = 8.5 + Math.random() * 6.0;
        generateCreatureThought(this, world);
      } else {
        this.thoughtTimer = 14.0 + Math.random() * 8.0;
        if (this.thoughtLog.length === 0) {
          generateCreatureThought(this, world);
        }
      }
    }

    // Tactical goal resolution & executive steering
    let desiredAngle = this.angle;
    let targetDist = 999;
    let hasTacticalAngle = false;

    if (this.defendTimer > 0) {
      this.tacticalState = 'defend';
      const dx = this.defendX - this.x;
      const dy = this.defendY - this.y;
      targetDist = Math.sqrt(dx * dx + dy * dy);
      desiredAngle = Math.atan2(dy, dx);
      hasTacticalAngle = true;
    } else if (this.fleeTimer > 0) {
      this.tacticalState = this.packCount >= 1 ? 'flee_group' : 'flee';
      desiredAngle = Math.atan2(this.fleeDirY, this.fleeDirX);
      hasTacticalAngle = true;
    } else if (
      ((this.speciesIdx >= 3 && energyFrac < 0.92) || (this.speciesIdx === 2 && energyFrac < 0.76)) &&
      this.preyMemTimer > 0
    ) {
      let tx = this.preyMemX;
      let ty = this.preyMemY;
      const rawDx = tx - this.x;
      const rawDy = ty - this.y;
      targetDist = Math.sqrt(rawDx * rawDx + rawDy * rawDy);
      if (this.packCount >= 1) {
        this.tacticalState = 'pack_hunt';
        if (targetDist > 36) {
          const inv = 1.0 / targetDist;
          const flank = ((this.id & 1) ? 1 : -1) * Math.min(34, targetDist * 0.30);
          tx = clamp(tx - rawDy * inv * flank, 24, world.width - 24);
          ty = clamp(ty + rawDx * inv * flank, 24, world.height - 24);
        }
      } else {
        this.tacticalState = this.seesPreyDirectly ? 'hunt' : 'search_prey';
      }
      desiredAngle = Math.atan2(ty - this.y, tx - this.x);
      hasTacticalAngle = true;
    } else if (
      this.foodMemTimer > 0 &&
      this.foodSalience < 0.12 &&
      energyFrac < 0.72 &&
      this.speciesIdx <= 2
    ) {
      this.tacticalState = 'forage_mem';
      const dx = this.foodMemX - this.x;
      const dy = this.foodMemY - this.y;
      targetDist = Math.sqrt(dx * dx + dy * dy);
      desiredAngle = Math.atan2(dy, dx);
      hasTacticalAngle = true;
    } else if (this.packCount >= 1) {
      this.tacticalState = 'flock';
      if (this.flockHeadingX !== 0 || this.flockHeadingY !== 0) {
        desiredAngle = Math.atan2(this.flockHeadingY, this.flockHeadingX);
        hasTacticalAngle = true;
      }
    } else {
      this.tacticalState = 'roam';
    }

    let angleDiff = 0;
    if (hasTacticalAngle) {
      angleDiff = desiredAngle - this.angle;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    }

    // Refresh top-down inputs just before motor forward
    this.inputs[14] = this.focusDrive;
    this.inputs[15] = this.valence;
    this.inputs[16] = this.arousal;
    this.inputs[17] = hasTacticalAngle ? clamp(Math.sin(angleDiff) * 1.25, -1, 1) : this.socialVec;

    const out = this.brain.forward(this.inputs);
    const smartness = clamp(0.35 + this.consciousnessPhi * 0.50 + this.mind.plasticExperience * 0.22, 0.35, 0.88);
    let execW = 0;
    let execThrust = out[0];
    let execTorque = out[1];
    let execAction = out[2];

    if (this.tacticalState === 'defend') {
      execW = clamp(0.55 + smartness * 0.32, 0.55, 0.88);
      execThrust = 0.96;
      execTorque = clamp(angleDiff * 2.4, -1, 1);
      execAction = targetDist < 92 && energyFrac > 0.20 ? 0.90 : 0.0;
    } else if (this.tacticalState === 'flee_group' || this.tacticalState === 'flee') {
      execW = clamp(0.58 + smartness * 0.30, 0.58, 0.88);
      execThrust = 1.0;
      execTorque = clamp(angleDiff * 2.5, -1, 1);
      execAction = energyFrac > 0.18 && this.fleeTimer > 0.65 ? 0.88 : 0.0;
    } else if (this.tacticalState === 'pack_hunt' || this.tacticalState === 'hunt') {
      execW = clamp(0.48 + smartness * 0.36, 0.48, 0.85);
      execThrust = 0.95;
      execTorque = clamp(angleDiff * 2.35, -1, 1);
      execAction = targetDist < 92 && Math.abs(angleDiff) < 0.58 && energyFrac > 0.20 ? 0.92 : -0.25;
    } else if (this.tacticalState === 'search_prey') {
      execW = clamp(0.46 + smartness * 0.36, 0.46, 0.84);
      if (targetDist > 26) {
        execThrust = 0.88;
        execTorque = clamp(angleDiff * 2.25, -1, 1);
      } else {
        execThrust = 0.58;
        execTorque = Math.sin(this.searchSweepPhase) * 0.85;
      }
      execAction = -0.2;
    } else if (this.tacticalState === 'forage_mem') {
      execW = 0.42 * smartness;
      execThrust = 0.80;
      execTorque = clamp(angleDiff * 1.9, -1, 1);
      execAction = -0.2;
    } else if (this.tacticalState === 'flock' && hasTacticalAngle) {
      execW = 0.24 * smartness;
      execThrust = 0.72;
      execTorque = clamp(angleDiff * 1.6, -1, 1);
    }

    let finalThrust = out[0] * (1.0 - execW) + execThrust * execW;
    let finalTorque = out[1] * (1.0 - execW) + execTorque * execW;
    const finalAction = out[2] * (1.0 - execW) + execAction * execW;

    // Close-range hazard reflex for toxins / oncoming predators on forward rays
    if (this.tacticalState !== 'defend') {
      let avoidBias = 0;
      for (let r = 1; r <= 3; r++) {
        if (this.rayTypes[r] < -0.5 && this.rayDistances[r] > 0.44) {
          avoidBias += (r <= 2 ? 0.85 : -0.85) * (this.rayDistances[r] - 0.3);
        }
      }
      if (avoidBias !== 0) {
        finalTorque = clamp(finalTorque + avoidBias * smartness * 0.75, -1, 1);
        finalThrust = Math.max(0.45, finalThrust);
      }
    }

    this.thrust = clamp(finalThrust, -1, 1);
    this.torque = clamp(finalTorque, -1, 1);
    this.sprintOrBite = clamp(finalAction, -1, 1);

    const actionActive = this.sprintOrBite > 0.5;
    this.isSprinting = actionActive && this.energy > this.maxEnergy * 0.12;
    this.isBiting = actionActive;

    const thermal = world.getThermalEffect(this.x, this.y);
    this.thermalZone = thermal.zone;

    const sizeFactor = 1.0 - (this.size - 5) / 28;
    const sprintMult = this.isSprinting ? 1.65 : 1.0;
    const forwardAccel = this.thrust * (165 * sizeFactor + 70) * sprintMult * thermal.speedMult;
    const turnAccel = this.torque * (7.2 * sizeFactor + 3.2) * (0.5 + 0.5 * thermal.speedMult);

    this.angularVelocity += turnAccel * dt;
    this.angularVelocity *= Math.exp(-5.5 * dt);
    this.angle += this.angularVelocity * dt;

    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);
    this.vx += cosA * forwardAccel * dt;
    this.vy += sinA * forwardAccel * dt;
    if (this.kinForceX !== 0 || this.kinForceY !== 0) {
      const kinAccel = this.tacticalState === 'flock' || this.tacticalState === 'flee_group' ? 34 : 22;
      this.vx += this.kinForceX * kinAccel * dt;
      this.vy += this.kinForceY * kinAccel * dt;
    }

    if (world.features.currents) {
      const currents = world.currents;
      for (let i = 0; i < currents.length; i++) {
        const cur = currents[i];
        const dx = this.x - cur.x;
        const dy = this.y - cur.y;
        const distSq = dx * dx + dy * dy;
        const radSq = cur.radius * cur.radius;
        if (distSq < radSq) {
          const falloff = 1.0 - Math.sqrt(distSq) / cur.radius;
          this.vx += cur.fx * falloff * dt;
          this.vy += cur.fy * falloff * dt;
        }
      }

      const whirlpools = world.whirlpools;
      for (let i = 0; i < whirlpools.length; i++) {
        const wp = whirlpools[i];
        const dx = this.x - wp.x;
        const dy = this.y - wp.y;
        const distSq = dx * dx + dy * dy;
        const radSq = wp.radius * wp.radius;
        if (distSq < radSq && distSq > 4) {
          const dist = Math.sqrt(distSq);
          const falloff = 1.0 - dist / wp.radius;
          const nx = dx / dist;
          const ny = dy / dist;
          const tx = -ny * wp.dir;
          const ty = nx * wp.dir;
          const radial = dist < wp.radius * 0.22 ? 42 : -28;
          this.vx += (tx * wp.strength + nx * radial) * falloff * dt;
          this.vy += (ty * wp.strength + ny * radial) * falloff * dt;
        }
      }
    }

    let extraDrag = 0;
    if (world.features.kelp) {
      const kelps = world.kelpClusters;
      for (let i = 0; i < kelps.length; i++) {
        const k = kelps[i];
        const dx = this.x - k.x;
        const dy = this.y - k.y;
        if (dx * dx + dy * dy < k.radius * k.radius) {
          extraDrag = 1.5;
          break;
        }
      }
    }

    const drag = Math.exp(-(2.6 + extraDrag) * dt);
    this.vx *= drag;
    this.vy *= drag;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (world.features.obstacles) {
      const obstacles = world.obstacles;
      for (let i = 0; i < obstacles.length; i++) {
        const ob = obstacles[i];
        const dx = this.x - ob.x;
        const dy = this.y - ob.y;
        const minDist = ob.radius + this.size;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          this.x = ob.x + nx * minDist;
          this.y = ob.y + ny * minDist;
          const vn = this.vx * nx + this.vy * ny;
          if (vn < 0) {
            this.vx -= 1.45 * vn * nx;
            this.vy -= 1.45 * vn * ny;
          }
        }
      }
    }

    const margin = 95;
    const repelStrength = 420;
    if (this.x < margin) {
      const f = (margin - this.x) / margin;
      this.vx += f * f * repelStrength * dt;
    } else if (this.x > world.width - margin) {
      const f = (this.x - (world.width - margin)) / margin;
      this.vx -= f * f * repelStrength * dt;
    }
    if (this.y < margin) {
      const f = (margin - this.y) / margin;
      this.vy += f * f * repelStrength * dt;
    } else if (this.y > world.height - margin) {
      const f = (this.y - (world.height - margin)) / margin;
      this.vy -= f * f * repelStrength * dt;
    }

    if (this.x < this.size) {
      this.x = this.size;
      if (this.vx < 0) this.vx *= -0.4;
    } else if (this.x > world.width - this.size) {
      this.x = world.width - this.size;
      if (this.vx > 0) this.vx *= -0.4;
    }
    if (this.y < this.size) {
      this.y = this.size;
      if (this.vy < 0) this.vy *= -0.4;
    } else if (this.y > world.height - this.size) {
      this.y = world.height - this.size;
      if (this.vy > 0) this.vy *= -0.4;
    }

    this.tailPhase += dt * (4.5 + Math.abs(this.thrust) * (this.isSprinting ? 18 : 11));
    const instSpeed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
    if (instSpeed > this.maxSpeedReached) this.maxSpeedReached = instSpeed;
    this.distanceTraveled += instSpeed * dt;
    if (this.isSprinting) this.sprintTime += dt;

    const apexBasal = this.speciesIdx === 4 ? 1.48 : 1.0;
    const apexMove = this.speciesIdx === 4 ? 1.28 : 1.0;
    const sleepBasalMult = this.isDreaming ? 0.76 : 1.0;
    const sancBasalMult = this.inSanctuary ? 0.82 : 1.0;
    const basalRate = (0.0175 * this.size * this.size + 0.008 * this.sensorRange) * thermal.basalMult * apexBasal * sleepBasalMult * sancBasalMult;
    const moveRate = (2.7 * this.thrust * this.thrust + 0.42 * this.torque * this.torque) * (this.isSprinting ? 2.5 : 1.0) * apexMove;
    const corticalBurn = (0.07 + this.plasticityRate * 0.20 + Math.abs(this.activeVocalSignal) * 0.06) * (this.isDreaming ? 0.5 : 1.0);
    this.currentBurnRate = basalRate + moveRate + corticalBurn;
    this.energy -= this.currentBurnRate * dt;

    if (this.energy <= 0) {
      this.energy = 0;
      this.alive = false;
    }

    if (this.age >= this.nextSurvivalSampleAge || !this.alive) {
      this.recordSurvivalSample(world.stats);
    }
  }

  getFitnessScore() {
    return Math.round(
      this.age * 1.2 +
        this.childrenCount * 45 +
        this.foodEaten * 6 +
        this.kills * 28 +
        this.defendCount * 22 +
        this.altruismCount * 14 +
        this.sectorsExplored * 1.5 +
        this.energyGained * 0.08 -
        this.toxinsHit * 12
    );
  }

  createOffspring(partner, mutationRate, x, y, energyTransfer) {
    const childBrain = partner ? this.brain.crossover(partner.brain) : this.brain.clone();
    childBrain.mutate(mutationRate, 0.28);

    const childMind = partner ? this.mind.crossover(partner.mind, 0.08) : this.mind.clone(0.08);
    childMind.mutate(mutationRate, 0.26);

    const ownMuts = (childBrain.lastMutationCount || 0) + (childMind.lastMutationCount || 0);

    const mixGene = (a, b, std, min, max) => {
      let val = partner ? (Math.random() < 0.5 ? a : b) : a;
      if (Math.random() < Math.min(0.85, mutationRate * 3.5)) {
        val += gaussianRandom() * std;
      }
      return clamp(val, min, max);
    };

    const diet = mixGene(this.diet, partner ? partner.diet : this.diet, 0.055, 0, 1);
    const size = mixGene(this.size, partner ? partner.size : this.size, 0.75, 5, 16);
    const fovAngle = mixGene(this.fovAngle, partner ? partner.fovAngle : this.fovAngle, 0.14, 0.5, 2.6);
    const sensorRange = mixGene(this.sensorRange, partner ? partner.sensorRange : this.sensorRange, 10, 60, 180);
    const clockFreq = mixGene(this.clockFreq, partner ? partner.clockFreq : this.clockFreq, 0.3, 1.5, 6.0);
    const plasticityRate = mixGene(this.plasticityRate, partner ? partner.plasticityRate : this.plasticityRate, 0.045, 0.02, 0.65);
    const empathyGene = mixGene(this.empathyGene, partner ? partner.empathyGene : this.empathyGene, 0.08, 0, 1);
    const curiosityGene = mixGene(this.curiosityGene, partner ? partner.curiosityGene : this.curiosityGene, 0.08, 0, 1);

    let hue = partner ? (Math.random() < 0.5 ? this.hue : partner.hue) : this.hue;
    hue = (hue + gaussianRandom() * 0.035 + 1) % 1;

    const childTrophic = new Float32Array(TOTAL_TARGETS);
    for (let i = 0; i < TOTAL_TARGETS; i++) {
      let v = partner ? (Math.random() < 0.5 ? this.trophicGenes[i] : partner.trophicGenes[i]) : this.trophicGenes[i];
      if (Math.random() < Math.min(0.6, mutationRate * 2.5)) {
        v += gaussianRandom() * 0.24;
      }
      childTrophic[i] = clamp(v, -1, 1);
    }

    const gen = partner ? Math.max(this.generation, partner.generation) + 1 : this.generation + 1;
    const parentLabel = partner ? `${this.name} + ${partner.name}` : this.name;
    const baseLineageMuts = partner
      ? Math.round((this.lineageMutations + partner.lineageMutations) * 0.5)
      : this.lineageMutations;

    return new Creature(x, y, {
      brain: childBrain,
      mind: childMind,
      popId: this.popId,
      diet,
      trophicGenes: childTrophic,
      size,
      fovAngle,
      sensorRange,
      hue,
      clockFreq,
      plasticityRate,
      empathyGene,
      curiosityGene,
      generation: gen,
      parentName: parentLabel,
      founderName: this.founderName,
      birthType: partner ? 'Krzyżowanie' : 'Klonowanie',
      ownMutations: ownMuts,
      lineageMutations: baseLineageMuts + ownMuts,
      energy: energyTransfer,
      angle: Math.random() * Math.PI * 2
    });
  }

  snapshotGenome() {
    return {
      name: this.name,
      founderName: this.founderName,
      popId: this.popId,
      lineageMutations: this.lineageMutations,
      brain: this.brain.clone(),
      mind: this.mind.clone(0.08),
      diet: this.diet,
      trophicGenes: new Float32Array(this.trophicGenes),
      size: this.size,
      fovAngle: this.fovAngle,
      sensorRange: this.sensorRange,
      hue: this.hue,
      clockFreq: this.clockFreq,
      plasticityRate: this.plasticityRate,
      empathyGene: this.empathyGene,
      curiosityGene: this.curiosityGene,
      generation: this.generation,
      age: this.age,
      consciousnessPhi: this.consciousnessPhi
    };
  }
}
