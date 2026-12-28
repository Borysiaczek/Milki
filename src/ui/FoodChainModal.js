import { SPECIES, TOTAL_TARGETS } from '../sim/FoodChain.js';

const TARGET_HEADERS = [
  { label: 'Flora', color: 'text-[#52d1a0]' },
  { label: 'Padlina', color: 'text-[#a389f4]' },
  { label: 'Rośl', color: 'text-[#52d1a0]' },
  { label: 'Padl', color: 'text-[#a389f4]' },
  { label: 'Wsz', color: 'text-[#e5b045]' },
  { label: 'Łowca', color: 'text-[#e25c52]' },
  { label: 'Alfa', color: 'text-[#52a8f2]' }
];

export class FoodChainModal {
  constructor(world, callbacks) {
    this.world = world;
    this.callbacks = callbacks;
    this.isOpen = false;

    this.modal = document.getElementById('foodchain-modal');
    this.backdrop = document.getElementById('foodchain-backdrop');
    this.btnOpen = document.getElementById('btn-open-chain');
    this.btnClose = document.getElementById('btn-close-chain');
    this.btnModeManual = document.getElementById('btn-chain-manual');
    this.btnModeEvo = document.getElementById('btn-chain-evo');
    this.elModeDesc = document.getElementById('chain-mode-desc');
    this.elPresetsBar = document.getElementById('chain-presets');
    this.elMatrixBody = document.getElementById('chain-matrix-body');
    this.graphCanvas = document.getElementById('chain-graph');
    this.graphCtx = this.graphCanvas.getContext('2d');

    this.bindEvents();
    this.renderAll();
  }

  bindEvents() {
    this.btnOpen.addEventListener('click', () => this.open());
    this.btnClose.addEventListener('click', () => this.close());
    this.backdrop.addEventListener('click', () => this.close());

    this.btnModeManual.addEventListener('click', () => {
      this.world.foodChain.mode = 'manual';
      this.renderAll();
      this.callbacks.onModeChange?.();
    });

    this.btnModeEvo.addEventListener('click', () => {
      this.world.foodChain.mode = 'evolution';
      this.world.foodChain.computeEvolvedRates(this.world.creatures);
      this.renderAll();
      this.callbacks.onModeChange?.();
    });

    this.elPresetsBar.querySelectorAll('[data-chain-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const presetId = btn.getAttribute('data-chain-preset');
        this.world.foodChain.mode = 'manual';
        this.world.foodChain.applyPreset(presetId);
        this.renderAll();
        this.callbacks.onModeChange?.();
      });
    });
  }

  open() {
    this.isOpen = true;
    this.modal.classList.remove('hidden');
    this.modal.classList.add('flex');
    this.world.foodChain.computeEvolvedRates(this.world.creatures);
    this.renderAll();
  }

  close() {
    this.isOpen = false;
    this.modal.classList.add('hidden');
    this.modal.classList.remove('flex');
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  refreshIfOpen() {
    if (!this.isOpen) return;
    if (this.world.foodChain.mode === 'evolution') {
      this.world.foodChain.computeEvolvedRates(this.world.creatures);
      this.renderMatrix();
    }
    this.drawGraph();
  }

  renderAll() {
    const isEvo = this.world.foodChain.mode === 'evolution';
    if (isEvo) {
      this.btnModeEvo.className = 'px-3 py-1.5 rounded text-[11px] font-semibold border bg-[#eceef2] text-[#0d0f13] border-[#eceef2] transition';
      this.btnModeManual.className = 'px-3 py-1.5 rounded text-[11px] font-medium border bg-[#14171d] text-[#8b929e] border-[#242932] hover:text-[#eceef2] transition';
      this.elModeDesc.textContent = 'Tryb Ewolucyjny: każdy miłek dziedziczy i mutuje 7-genowy wektor preferencji pokarmowych. Tabela pokazuje aktualny odsetek żyjących osobników polujących na dany cel.';
      this.elPresetsBar.classList.add('opacity-40');
    } else {
      this.btnModeManual.className = 'px-3 py-1.5 rounded text-[11px] font-semibold border bg-[#eceef2] text-[#0d0f13] border-[#eceef2] transition';
      this.btnModeEvo.className = 'px-3 py-1.5 rounded text-[11px] font-medium border bg-[#14171d] text-[#8b929e] border-[#242932] hover:text-[#eceef2] transition';
      this.elModeDesc.textContent = 'Tryb Ręczny: klikaj komórki macierzy („Wiersz zjada Kolumnę”), aby przebudować sieć troficzną w czasie rzeczywistym, albo wczytaj gotowy układ.';
      this.elPresetsBar.classList.remove('opacity-40');
    }
    this.renderMatrix();
    this.drawGraph();
  }

  renderMatrix() {
    const chain = this.world.foodChain;
    const isEvo = chain.mode === 'evolution';

    let html = `<tr class="border-b border-[#1f242d] text-[9.5px] font-mono">
      <th class="py-1.5 px-2 text-left text-[#6e7684]">GATUNEK ↓ / CEL →</th>`;
    for (let t = 0; t < TARGET_HEADERS.length; t++) {
      html += `<th class="py-1.5 px-1.5 text-center ${TARGET_HEADERS[t].color}">${TARGET_HEADERS[t].label}</th>`;
    }
    html += `</tr>`;

    for (let s = 0; s < SPECIES.length; s++) {
      const sp = SPECIES[s];
      html += `<tr class="border-b border-[#171b22]">
        <td class="py-1.5 px-2 font-medium text-[11px] whitespace-nowrap">
          <span class="inline-block w-2 h-2 rounded-xs mr-1.5" style="background:${sp.color}"></span>
          <span class="text-[#d5d9e2]">${sp.name}</span>
        </td>`;

      for (let t = 0; t < TOTAL_TARGETS; t++) {
        if (isEvo) {
          const pct = Math.round(chain.evolvedRates[s][t] * 100);
          const strong = pct >= 45;
          const cellCls = strong
            ? 'bg-[#52d1a0]/18 text-[#7ee2ba] border-[#52d1a0]/40'
            : pct >= 15
              ? 'bg-[#1a1e26] text-[#c8cdd6] border-[#2a303b]'
              : 'bg-[#0e1014] text-[#565e6b] border-[#1a1e26]';
          html += `<td class="p-1 text-center">
            <div class="py-1 rounded-xs border text-[10px] font-mono ${cellCls}">${pct}%</div>
          </td>`;
        } else {
          const active = chain.matrix[s][t] === 1;
          const btnCls = active
            ? 'bg-[#52d1a0]/20 text-[#7ee2ba] border-[#52d1a0]/55 font-semibold'
            : 'bg-[#111419] text-[#59606d] border-[#1f242d] hover:border-[#343b48] hover:text-[#c8cdd6]';
          html += `<td class="p-1 text-center">
            <button data-cell="${s}:${t}" class="w-full py-1 rounded-xs border text-[10px] font-mono transition ${btnCls}">${active ? 'TAK' : '—'}</button>
          </td>`;
        }
      }
      html += `</tr>`;
    }

    this.elMatrixBody.innerHTML = html;

    if (!isEvo) {
      this.elMatrixBody.querySelectorAll('[data-cell]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [sStr, tStr] = btn.getAttribute('data-cell').split(':');
          chain.toggleRule(parseInt(sStr, 10), parseInt(tStr, 10));
          this.renderMatrix();
          this.drawGraph();
        });
      });
    }
  }

  drawGraph() {
    const canvas = this.graphCanvas;
    const ctx = this.graphCtx;
    const w = canvas.width;
    const h = canvas.height;
    const chain = this.world.foodChain;
    const isEvo = chain.mode === 'evolution';
    const stats = this.world.stats;

    ctx.clearRect(0, 0, w, h);

    const nodes = [
      { x: w * 0.32, y: h - 25, label: 'Flora', color: '#52d1a0', count: this.world.food.length },
      { x: w * 0.68, y: h - 25, label: 'Padlina', color: '#a389f4', count: this.world.carrion.length },
      { x: w * 0.14, y: h * 0.52, label: 'Rośl', color: SPECIES[0].color, count: stats.herbivores },
      { x: w * 0.34, y: h * 0.56, label: 'Padl', color: SPECIES[1].color, count: stats.scavengers },
      { x: w * 0.54, y: h * 0.42, label: 'Wsz', color: SPECIES[2].color, count: stats.omnivores },
      { x: w * 0.74, y: h * 0.30, label: 'Łowca', color: SPECIES[3].color, count: stats.predatorsRed },
      { x: w * 0.88, y: h * 0.16, label: 'Alfa', color: SPECIES[4].color, count: stats.predatorsApex }
    ];

    for (let s = 0; s < SPECIES.length; s++) {
      const fromNode = nodes[2 + s];
      for (let t = 0; t < TOTAL_TARGETS; t++) {
        const strength = isEvo ? chain.evolvedRates[s][t] : chain.matrix[s][t];
        if (strength < 0.22) continue;
        const toNode = nodes[t];
        if (fromNode === toNode) continue;

        const dx = toNode.x - fromNode.x;
        const dy = toNode.y - fromNode.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = -dy / dist;
        const ny = dx / dist;
        const curve = 16;
        const mx = (fromNode.x + toNode.x) * 0.5 + nx * curve;
        const my = (fromNode.y + toNode.y) * 0.5 + ny * curve;

        ctx.save();
        ctx.strokeStyle = fromNode.color;
        ctx.globalAlpha = 0.22 + strength * 0.58;
        ctx.lineWidth = 1.0 + strength * 1.5;
        ctx.beginPath();
        ctx.moveTo(fromNode.x, fromNode.y);
        ctx.quadraticCurveTo(mx, my, toNode.x, toNode.y);
        ctx.stroke();

        const tPos = 0.72;
        const ax = (1 - tPos) * (1 - tPos) * fromNode.x + 2 * (1 - tPos) * tPos * mx + tPos * tPos * toNode.x;
        const ay = (1 - tPos) * (1 - tPos) * fromNode.y + 2 * (1 - tPos) * tPos * my + tPos * tPos * toNode.y;
        const tx = 2 * (1 - tPos) * (mx - fromNode.x) + 2 * tPos * (toNode.x - mx);
        const ty = 2 * (1 - tPos) * (my - fromNode.y) + 2 * tPos * (toNode.y - my);
        const ang = Math.atan2(ty, tx);

        ctx.fillStyle = fromNode.color;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax - Math.cos(ang - 0.45) * 6.5, ay - Math.sin(ang - 0.45) * 6.5);
        ctx.lineTo(ax - Math.cos(ang + 0.45) * 6.5, ay - Math.sin(ang + 0.45) * 6.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.font = '600 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const rad = i < 2 ? 15 : 18;
      ctx.fillStyle = '#101216';
      ctx.beginPath();
      ctx.arc(n.x, n.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = n.color;
      ctx.fillText(n.label, n.x, n.y - 3.5);
      ctx.font = '500 8.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#c8cdd6';
      ctx.fillText(String(n.count), n.x, n.y + 6.5);
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
    }
  }
}
