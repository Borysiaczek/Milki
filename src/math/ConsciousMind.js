import { gaussianRandom } from './NeuralNetwork.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export class ConsciousMind {
  constructor(inputCount = 12, hiddenCount = 8, outputCount = 6, randomize = true) {
    this.inputCount = inputCount;
    this.hiddenCount = hiddenCount;
    this.outputCount = outputCount;

    this.weightsIH = new Float32Array(hiddenCount * inputCount);
    this.weightsHH = new Float32Array(hiddenCount * hiddenCount);
    this.biasH = new Float32Array(hiddenCount);
    this.gateBias = new Float32Array(hiddenCount);
    this.weightsHO = new Float32Array(outputCount * hiddenCount);
    this.biasO = new Float32Array(outputCount);

    this.state = new Float32Array(hiddenCount);
    this.prevState = new Float32Array(hiddenCount);
    this.alphas = new Float32Array(hiddenCount);
    this.lastInputs = new Float32Array(inputCount);
    this.lastOutputs = new Float32Array(outputCount);

    this.plasticHH = new Float32Array(hiddenCount * hiddenCount);
    this.plasticHO = new Float32Array(outputCount * hiddenCount);

    this.neuralComplexity = 0.25;
    this.plasticExperience = 0;
    this.lastMutationCount = 0;

    if (randomize) {
      this.randomizeWeights();
    } else {
      this.updateAlphas();
    }
  }

  updateAlphas() {
    for (let h = 0; h < this.hiddenCount; h++) {
      this.alphas[h] = 0.04 + 0.46 / (1.0 + Math.exp(-this.gateBias[h]));
    }
  }

  randomizeWeights(recurrentScale = 0.58) {
    const scaleIH = Math.sqrt(2.0 / (this.inputCount + this.hiddenCount));
    const scaleHH = recurrentScale / Math.sqrt(this.hiddenCount);
    const scaleHO = Math.sqrt(2.0 / (this.hiddenCount + this.outputCount));

    for (let i = 0; i < this.weightsIH.length; i++) {
      this.weightsIH[i] = gaussianRandom() * scaleIH;
    }
    for (let i = 0; i < this.weightsHH.length; i++) {
      this.weightsHH[i] = gaussianRandom() * scaleHH;
    }
    for (let i = 0; i < this.biasH.length; i++) {
      this.biasH[i] = gaussianRandom() * 0.22;
    }
    for (let h = 0; h < this.hiddenCount; h++) {
      const spread = -1.6 + (h / Math.max(1, this.hiddenCount - 1)) * 3.2;
      this.gateBias[h] = clamp(spread + gaussianRandom() * 0.35, -3.5, 3.5);
    }
    for (let i = 0; i < this.weightsHO.length; i++) {
      this.weightsHO[i] = gaussianRandom() * scaleHO;
    }
    for (let i = 0; i < this.biasO.length; i++) {
      this.biasO[i] = gaussianRandom() * 0.2;
    }
    this.updateAlphas();
  }

  forward(inputs) {
    const inCount = this.inputCount;
    const hidCount = this.hiddenCount;
    const outCount = this.outputCount;

    const wIH = this.weightsIH;
    const wHH = this.weightsHH;
    const pHH = this.plasticHH;
    const bH = this.biasH;
    const wHO = this.weightsHO;
    const pHO = this.plasticHO;
    const bO = this.biasO;

    const state = this.state;
    const prevState = this.prevState;
    const alphas = this.alphas;
    const lastIn = this.lastInputs;
    const lastOut = this.lastOutputs;

    for (let i = 0; i < inCount; i++) {
      lastIn[i] = inputs[i];
    }
    for (let h = 0; h < hidCount; h++) {
      prevState[h] = state[h];
    }

    let stateSum = 0;
    let stateSqSum = 0;
    let deltaSum = 0;
    let unsatSum = 0;

    for (let h = 0; h < hidCount; h++) {
      let sum = bH[h];
      const inOff = h * inCount;
      for (let i = 0; i < inCount; i++) {
        sum += lastIn[i] * wIH[inOff + i];
      }
      const hhOff = h * hidCount;
      for (let k = 0; k < hidCount; k++) {
        sum += prevState[k] * (wHH[hhOff + k] + pHH[hhOff + k]);
      }
      const cand = Math.tanh(sum);
      const alpha = alphas[h];
      const nextVal = (1.0 - alpha) * prevState[h] + alpha * cand;
      state[h] = nextVal;

      stateSum += nextVal;
      stateSqSum += nextVal * nextVal;
      deltaSum += Math.abs(nextVal - prevState[h]);
      unsatSum += 1.0 - nextVal * nextVal;
    }

    for (let o = 0; o < outCount; o++) {
      let sum = bO[o];
      const hoOff = o * hidCount;
      for (let h = 0; h < hidCount; h++) {
        sum += state[h] * (wHO[hoOff + h] + pHO[hoOff + h]);
      }
      lastOut[o] = Math.tanh(sum);
    }

    const mean = stateSum / hidCount;
    const variance = Math.max(0, stateSqSum / hidCount - mean * mean);
    const diversity = Math.min(1, Math.sqrt(variance) * 1.9);
    const dynamics = Math.min(1, (deltaSum / hidCount) * 7.5);
    const vitality = unsatSum / hidCount;

    this.neuralComplexity = clamp(diversity * 0.44 + dynamics * 0.28 + vitality * 0.28, 0.05, 1.0);
    return lastOut;
  }

  learnHebbian(dopamine, plasticityRate, dt) {
    if (Math.abs(dopamine) < 0.015) return;

    const rate = plasticityRate * dt * 1.4;
    const decay = 0.14 * Math.abs(dopamine);
    const hidCount = this.hiddenCount;
    const outCount = this.outputCount;
    const prev = this.prevState;
    const state = this.state;
    const out = this.lastOutputs;
    const pHH = this.plasticHH;
    const pHO = this.plasticHO;

    let absSum = 0;

    for (let h = 0; h < hidCount; h++) {
      const post = state[h];
      const off = h * hidCount;
      for (let k = 0; k < hidCount; k++) {
        const idx = off + k;
        const w = pHH[idx];
        const next = clamp(w + rate * (dopamine * prev[k] * post - decay * w), -1.5, 1.5);
        pHH[idx] = next;
        absSum += Math.abs(next);
      }
    }

    for (let o = 0; o < outCount; o++) {
      const post = out[o];
      const off = o * hidCount;
      for (let h = 0; h < hidCount; h++) {
        const idx = off + h;
        const w = pHO[idx];
        const next = clamp(w + rate * (dopamine * state[h] * post - decay * w), -1.5, 1.5);
        pHO[idx] = next;
        absSum += Math.abs(next);
      }
    }

    const totalPlastic = pHH.length + pHO.length;
    this.plasticExperience = clamp((absSum / totalPlastic) / 0.38, 0, 1);
  }

  clone(epigeneticFactor = 0) {
    const copy = new ConsciousMind(this.inputCount, this.hiddenCount, this.outputCount, false);
    copy.weightsIH.set(this.weightsIH);
    copy.weightsHH.set(this.weightsHH);
    copy.biasH.set(this.biasH);
    copy.gateBias.set(this.gateBias);
    copy.weightsHO.set(this.weightsHO);
    copy.biasO.set(this.biasO);

    if (epigeneticFactor > 0) {
      for (let i = 0; i < copy.weightsHH.length; i++) {
        copy.weightsHH[i] = clamp(copy.weightsHH[i] + this.plasticHH[i] * epigeneticFactor, -4.0, 4.0);
      }
      for (let i = 0; i < copy.weightsHO.length; i++) {
        copy.weightsHO[i] = clamp(copy.weightsHO[i] + this.plasticHO[i] * epigeneticFactor, -4.0, 4.0);
      }
    }

    copy.updateAlphas();
    return copy;
  }

  mutate(mutationRate = 0.08, mutationStrength = 0.28) {
    let changed = 0;
    const mutateArray = (arr, limit = 4.0) => {
      for (let i = 0; i < arr.length; i++) {
        if (Math.random() < mutationRate) {
          changed++;
          if (Math.random() < 0.08) {
            arr[i] = -arr[i];
          } else {
            arr[i] += gaussianRandom() * mutationStrength;
          }
          if (arr[i] > limit) arr[i] = limit;
          else if (arr[i] < -limit) arr[i] = -limit;
        }
      }
    };

    mutateArray(this.weightsIH, 4.0);
    mutateArray(this.weightsHH, 3.5);
    mutateArray(this.biasH, 4.0);
    mutateArray(this.gateBias, 3.5);
    mutateArray(this.weightsHO, 4.0);
    mutateArray(this.biasO, 4.0);

    this.updateAlphas();
    this.lastMutationCount = changed;
    return this;
  }

  crossover(partnerMind, epigeneticFactor = 0.08) {
    const child = new ConsciousMind(this.inputCount, this.hiddenCount, this.outputCount, false);

    const mix = (a, b, out) => {
      const useSinglePoint = Math.random() < 0.35;
      if (useSinglePoint) {
        const split = Math.floor(Math.random() * out.length);
        for (let i = 0; i < out.length; i++) {
          out[i] = i < split ? a[i] : b[i];
        }
      } else {
        for (let i = 0; i < out.length; i++) {
          out[i] = Math.random() < 0.5 ? a[i] : b[i];
        }
      }
    };

    mix(this.weightsIH, partnerMind.weightsIH, child.weightsIH);
    mix(this.weightsHH, partnerMind.weightsHH, child.weightsHH);
    mix(this.biasH, partnerMind.biasH, child.biasH);
    mix(this.gateBias, partnerMind.gateBias, child.gateBias);
    mix(this.weightsHO, partnerMind.weightsHO, child.weightsHO);
    mix(this.biasO, partnerMind.biasO, child.biasO);

    if (epigeneticFactor > 0) {
      const halfEpi = epigeneticFactor * 0.5;
      for (let i = 0; i < child.weightsHH.length; i++) {
        const delta = (this.plasticHH[i] + partnerMind.plasticHH[i]) * halfEpi;
        child.weightsHH[i] = clamp(child.weightsHH[i] + delta, -4.0, 4.0);
      }
      for (let i = 0; i < child.weightsHO.length; i++) {
        const delta = (this.plasticHO[i] + partnerMind.plasticHO[i]) * halfEpi;
        child.weightsHO[i] = clamp(child.weightsHO[i] + delta, -4.0, 4.0);
      }
    }

    child.updateAlphas();
    return child;
  }
}
