import { getPopulationInfo, getAllPopulations } from './Populations.js?v=9';

export const STAGE_NAMES = [
  'Pierwotne Stado',
  'Wspólnota Plemienna',
  'Krąg Kulturowy',
  'Świadoma Cywilizacja'
];

const MAX_TRIBES = 10;
const MAX_SANCTUARIES = 6;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export class Society {
  constructor() {
    this.tribes = [];
    this.relations = new Float32Array(MAX_TRIBES * MAX_TRIBES);
    this.lastDiploLog = new Float32Array(MAX_TRIBES * MAX_TRIBES);
    this.queryBuf = [];
    this.nextSanctuaryId = 1;
    this.checkTimer = 0.8;
    this.reset();
  }

  reset() {
    this.tribes = [];
    for (let i = 0; i < MAX_TRIBES; i++) {
      this.tribes.push({
        id: i,
        stage: 0,
        highestStage: 0,
        stageName: STAGE_NAMES[0],
        cultureScore: 0,
        empathyMeme: 0.2,
        wisdomMeme: 0.1,
        observerMeme: 0,
        teachings: 0,
        altruismActs: 0,
        sanctuariesBuilt: 0,
        activeSanctuaries: 0,
        memberCount: 0,
        avgPhi: 0
      });
    }
    this.relations.fill(0);
    for (let i = 0; i < MAX_TRIBES; i++) {
      this.relations[i * MAX_TRIBES + i] = 1.0;
    }
    this.lastDiploLog.fill(-30);
    this.nextSanctuaryId = 1;
    this.checkTimer = 0.8;
  }

  getTribe(popId) {
    const idx = Number.isFinite(popId) ? Math.abs(Math.trunc(popId)) % MAX_TRIBES : 0;
    return this.tribes[idx];
  }

  getRelation(a, b) {
    const ia = Math.abs(Math.trunc(a || 0)) % MAX_TRIBES;
    const ib = Math.abs(Math.trunc(b || 0)) % MAX_TRIBES;
    if (ia === ib) return 1.0;
    return this.relations[ia * MAX_TRIBES + ib];
  }

  areAllied(a, b) {
    const ia = Math.abs(Math.trunc(a || 0)) % MAX_TRIBES;
    const ib = Math.abs(Math.trunc(b || 0)) % MAX_TRIBES;
    return ia === ib || this.relations[ia * MAX_TRIBES + ib] > 0.35;
  }

  areHostile(a, b) {
    const ia = Math.abs(Math.trunc(a || 0)) % MAX_TRIBES;
    const ib = Math.abs(Math.trunc(b || 0)) % MAX_TRIBES;
    return ia !== ib && this.relations[ia * MAX_TRIBES + ib] < -0.35;
  }

  modifyRelation(a, b, delta, world) {
    const ia = Math.abs(Math.trunc(a || 0)) % MAX_TRIBES;
    const ib = Math.abs(Math.trunc(b || 0)) % MAX_TRIBES;
    if (ia === ib) return;
    const idx1 = ia * MAX_TRIBES + ib;
    const idx2 = ib * MAX_TRIBES + ia;
    const prev = this.relations[idx1];
    const next = clamp(prev + delta, -1, 1);
    this.relations[idx1] = next;
    this.relations[idx2] = next;

    if (world && world.simTime - this.lastDiploLog[idx1] > 25) {
      const popA = getPopulationInfo(ia);
      const popB = getPopulationInfo(ib);
      if (prev <= 0.36 && next > 0.36) {
        this.lastDiploLog[idx1] = world.simTime;
        this.lastDiploLog[idx2] = world.simTime;
        world.logEvent(`Sojusz plemienny: ${popA.short} ↔ ${popB.short}`, 'gen');
      } else if (prev >= -0.38 && next < -0.38) {
        this.lastDiploLog[idx1] = world.simTime;
        this.lastDiploLog[idx2] = world.simTime;
        world.logEvent(`Konflikt plemion: ${popA.short} ⚔ ${popB.short}`, 'warn');
      }
    }
  }

  recordTeaching(popId) {
    const t = this.getTribe(popId);
    t.teachings++;
    t.wisdomMeme = clamp(t.wisdomMeme + 0.035, 0, 1);
  }

  recordAltruism(popId) {
    const t = this.getTribe(popId);
    t.altruismActs++;
    t.empathyMeme = clamp(t.empathyMeme + 0.03, 0, 1);
  }

  recordObserverContact(popId, trustDelta) {
    const t = this.getTribe(popId);
    t.observerMeme = clamp(t.observerMeme + trustDelta * 0.12, -1, 1);
  }

  getAlliancePairs() {
    const pairs = [];
    const pops = getAllPopulations();
    const n = Math.min(MAX_TRIBES, pops.length);
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const rel = this.relations[a * MAX_TRIBES + b];
        if (rel > 0.35) {
          pairs.push({ a, b, relation: rel });
        }
      }
    }
    return pairs;
  }

  getConflictPairs() {
    const pairs = [];
    const pops = getAllPopulations();
    const n = Math.min(MAX_TRIBES, pops.length);
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const rel = this.relations[a * MAX_TRIBES + b];
        if (rel < -0.35) {
          pairs.push({ a, b, relation: rel });
        }
      }
    }
    return pairs;
  }

  update(dt, world) {
    const sanctuaries = world.sanctuaries;
    const qBuf = this.queryBuf;
    const allCreatures = world.creatures;
    for (let i = 0; i < allCreatures.length; i++) {
      allCreatures[i].inSanctuary = false;
    }

    for (let i = sanctuaries.length - 1; i >= 0; i--) {
      const s = sanctuaries[i];
      s.phase += dt * 1.6;
      s.vitality -= 0.85 * dt;

      if (s.vitality <= 0) {
        const pop = getPopulationInfo(s.popId);
        world.logEvent(`Sanktuarium ${pop.short} wygasło`, 'eco');
        sanctuaries.splice(i, 1);
        continue;
      }

      world.creatureGrid.queryRadius(s.x, s.y, s.radius, qBuf);
      for (let j = 0; j < qBuf.length; j++) {
        const other = qBuf[j];
        if (!other.alive) continue;
        if (this.areAllied(other.popId, s.popId)) {
          other.inSanctuary = true;
          if (other.energy > other.maxEnergy * 0.58) {
            s.vitality = Math.min(s.maxVitality, s.vitality + 2.1 * dt);
            other.buildScore += dt;
          }
        }
      }

      s.tier = s.vitality > 145 ? 3 : s.vitality >= 95 ? 2 : 1;
      s.cultivateTimer -= dt;
      if (s.cultivateTimer <= 0) {
        s.cultivateTimer = Math.max(3.0, 6.0 - s.tier * 1.0);
        world.spawnFood(s.x, s.y, 1, s.radius * 0.72);
      }
    }

    this.checkTimer -= dt;
    if (this.checkTimer > 0) return;
    this.checkTimer = 1.0;

    // 1. Check for building new Sanctuaries of Light
    if (sanctuaries.length < MAX_SANCTUARIES) {
      const creatures = world.creatures;
      for (let i = 0; i < creatures.length; i++) {
        const c = creatures[i];
        if (!c.alive) continue;
        if (c.consciousnessPhi <= 0.54) continue;
        if (c.energy <= c.maxEnergy * 0.74) continue;
        if (c.socialStance + c.empathyGene * 0.5 <= 0.62) continue;
        if (c.x < 140 || c.x > world.width - 140 || c.y < 140 || c.y > world.height - 140) continue;
        if (world.isInsideObstacle(c.x, c.y, 40)) continue;

        let tooClose = false;
        for (let k = 0; k < sanctuaries.length; k++) {
          const sx = sanctuaries[k].x - c.x;
          const sy = sanctuaries[k].y - c.y;
          if (sx * sx + sy * sy < 560 * 560) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        world.creatureGrid.queryRadius(c.x, c.y, 145, qBuf);
        let allyCount = 0;
        let phiSum = 0;
        for (let k = 0; k < qBuf.length; k++) {
          const peer = qBuf[k];
          if (peer.alive && this.areAllied(peer.popId, c.popId)) {
            allyCount++;
            phiSum += peer.consciousnessPhi;
          }
        }

        if (allyCount >= 4 && phiSum / allyCount > 0.48) {
          c.energy -= 8;
          c.buildCount++;
          c.pleasureSignal = Math.min(1, c.pleasureSignal + 0.75);
          const pop = getPopulationInfo(c.popId);
          const newSanc = {
            id: this.nextSanctuaryId++,
            popId: c.popId,
            x: c.x,
            y: c.y,
            radius: 135,
            vitality: 80,
            maxVitality: 190,
            tier: 1,
            phase: Math.random() * Math.PI * 2,
            cultivateTimer: 3.5,
            founderName: c.name
          };
          sanctuaries.push(newSanc);
          const t = this.getTribe(c.popId);
          t.sanctuariesBuilt++;
          c.addMemory('sanctuary', 0.85, `Wspólnie ze szczepem wznieśliśmy Sanktuarium Światła!`);
          world.logEvent(`Cywilizacja: ${pop.short} wzniósł Sanktuarium (${c.name})`, 'gen');
          world.pushFx('sanctuary', c.x, c.y, pop.color, 36);
          break;
        }
      }
    }

    // Sanctuary hospitality: peaceful visitors from other non-hostile tribes build diplomatic trust
    for (let i = 0; i < sanctuaries.length; i++) {
      const s = sanctuaries[i];
      const hostIdx = Math.abs(Math.trunc(s.popId || 0)) % MAX_TRIBES;
      let seenMask = 1 << hostIdx;
      world.creatureGrid.queryRadius(s.x, s.y, s.radius * 1.45, qBuf);
      for (let j = 0; j < qBuf.length; j++) {
        const peer = qBuf[j];
        if (!peer.alive || peer.speciesIdx > 2) continue;
        const guestIdx = Math.abs(Math.trunc(peer.popId || 0)) % MAX_TRIBES;
        const bit = 1 << guestIdx;
        if (seenMask & bit) continue;
        if (!this.areHostile(hostIdx, guestIdx) && peer.socialStance + peer.empathyGene * 0.5 > 0.45) {
          seenMask |= bit;
          this.modifyRelation(hostIdx, guestIdx, 0.045, world);
        }
      }
    }

    // 2. Recompute tribe culture scores and stages
    const counts = new Int32Array(MAX_TRIBES);
    const phiSums = new Float32Array(MAX_TRIBES);
    const sancCounts = new Int32Array(MAX_TRIBES);

    for (let i = 0; i < sanctuaries.length; i++) {
      const pIdx = Math.abs(Math.trunc(sanctuaries[i].popId || 0)) % MAX_TRIBES;
      sancCounts[pIdx]++;
    }

    const creatures = world.creatures;
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      if (!c.alive) continue;
      const pIdx = Math.abs(Math.trunc(c.popId || 0)) % MAX_TRIBES;
      counts[pIdx]++;
      phiSums[pIdx] += c.consciousnessPhi;
    }

    const pops = getAllPopulations();
    for (let i = 0; i < MAX_TRIBES; i++) {
      const t = this.tribes[i];
      t.activeSanctuaries = sancCounts[i];
      t.memberCount = counts[i];
      t.avgPhi = counts[i] > 0 ? phiSums[i] / counts[i] : 0;

      if (counts[i] === 0) continue;

      const score = clamp(
        t.avgPhi * 45 +
          Math.min(25, t.teachings * 2.5) +
          Math.min(20, t.altruismActs * 2.0) +
          t.activeSanctuaries * 12 +
          t.empathyMeme * 10,
        0,
        100
      );
      t.cultureScore = score;
      const newStage = score >= 75 ? 3 : score >= 48 ? 2 : score >= 22 ? 1 : 0;
      t.stage = newStage;
      t.stageName = STAGE_NAMES[newStage];

      if (newStage > t.highestStage && i < pops.length) {
        t.highestStage = newStage;
        const pop = getPopulationInfo(i);
        world.logEvent(`Rozwój kultury: ${pop.name} → ${t.stageName}`, 'gen');
      }
    }
  }
}
