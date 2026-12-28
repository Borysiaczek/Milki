import { SPECIES, getSpeciesByIndex, getSpeciesIndexFromDiet } from '../sim/FoodChain.js';
import { getPopulationInfo, drawPopulationEmblem } from '../sim/Populations.js?v=9';
import { computeSocialRole, computeLifeGoal } from '../sim/ThoughtEngine.js?v=9';
import { converseWithCreature, escapeHtml } from '../sim/DialogueBridge.js?v=9';

const INPUT_LABELS = [
  'O1', 'O2', 'O3', 'O4', 'O5',
  'T1', 'T2', 'T3', 'T4', 'T5',
  'ENE', 'PRĘ', 'OBR', 'ZEG',
  'WOL', 'EMO', 'POB', 'WIĘ'
];

const INPUT_DESCRIPTIONS = [
  'Promień 1 (skrajny lewy) — bliskość obiektu (1.0 = dotyk, 0.0 = pusto).',
  'Promień 2 (lewy) — bliskość obiektu (1.0 = dotyk, 0.0 = pusto).',
  'Promień 3 (centralny) — bliskość obiektu bezpośrednio przed głową.',
  'Promień 4 (prawy) — bliskość obiektu (1.0 = dotyk, 0.0 = pusto).',
  'Promień 5 (skrajny prawy) — bliskość obiektu (1.0 = dotyk, 0.0 = pusto).',
  'Promień 1 — typ celu (+1 pokarm/ofiara, -1 wróg/toksyna, 0 skała).',
  'Promień 2 — typ celu (+1 pokarm/ofiara, -1 wróg/toksyna, 0 skała).',
  'Promień 3 — typ celu (+1 pokarm/ofiara, -1 wróg/toksyna, 0 skała).',
  'Promień 4 — typ celu (+1 pokarm/ofiara, -1 wróg/toksyna, 0 skała).',
  'Promień 5 — typ celu (+1 pokarm/ofiara, -1 wróg/toksyna, 0 skała).',
  'Zapas energii organizmu (0.0 = wyczerpanie, 1.0 = pełny magazyn).',
  'Znormalizowana prędkość liniowa płynięcia (0.0 do 1.0).',
  'Prędkość kątowa — tempo i kierunek aktualnego obrotu.',
  'Zegar biologiczny sin(wiek · f) — generuje rytmiczne fale lokomocji.',
  '[Z Kory] Świadoma intencja woli i skupienie uwagi (focusDrive).',
  '[Z Kory] Walencja emocjonalna: cierpienie (−) lub błogość (+).',
  '[Z Kory] Poziom pobudzenia: senność/spokój (−) lub alarm/euforia (+).',
  '[Z Kory] Kierunek ku zapamiętanemu bliskiemu (+) lub od nemezis (−).'
];

const OUTPUT_LABELS = ['NAP', 'SKR', 'SPR'];

const OUTPUT_DESCRIPTIONS = [
  'Napęd (Thrust): +1 pełny ciąg naprzód, -1 cofanie. Koszt ~ NAP².',
  'Skręt (Torque): wartości ujemne = w lewo, dodatnie = w prawo.',
  'Sprint / Ugryzienie: > +0.5 uruchamia zryw (2.5× koszt) i atak.'
];

const MIND_INPUT_LABELS = [
  'POK', 'ZAG', 'KRE', 'GŁO', 'ENE', 'BÓL',
  'ZAS', 'CIE', 'SAM', 'WIE', 'WIĘ', 'JAŹ'
];

const MIND_INPUT_DESCRIPTIONS = [
  'Istotność dostrzeżonego pożywienia lub ofiary w polu widzenia.',
  'Istotność zagrożenia — drapieżnik lub toksyna blisko ciała.',
  'Obecność sąsiadów z własnego szczepu w otoczeniu.',
  'Odbierany głos bioluminescencyjny z głębiny (+ pieśń, − alarm).',
  'Interocepcja: subiektywne odczucie zasobu energii organizmu.',
  'Bieżący impuls przyjemności (+) lub bólu/zatrucia (−).',
  'Błąd predykcji: zaskoczenie między oczekiwaniem a rzeczywistością.',
  'Bodziec nowości — odkrywanie nieznanych sektorów oceanu.',
  'Poczucie izolacji i tęsknoty za obecnością innych miłków.',
  'Subiektywne poczucie upływu czasu i dojrzałości życiowej.',
  'Rozpoznanie znanej istoty z pamięci (+ bliski, − nemezis).',
  'Kopia eferentna (sprawczość): zgodność woli ruchu z realnym pędem.'
];

const MIND_OUTPUT_LABELS = ['WAL', 'POB', 'WOL', 'GŁO', 'EMP', 'PRZ'];

const MIND_OUTPUT_DESCRIPTIONS = [
  'Walencja emocjonalna (qualia przyjemności + lub cierpienia −).',
  'Pobudzenie korowe (niskie wywołuje sen i marzenia, wysokie — czujność).',
  'Intencja woli — wyostrza uwagę zmysłów i kieruje rdzeniem ruchu.',
  'Głos bioluminescencyjny (< −0.44 alarm, > +0.44 pieśń bliskości).',
  'Nastawienie społeczne (+ empatia i dzielenie energii, − samotnictwo).',
  'Wewnętrzna predykcja własnego dobrostanu w kolejnej chwili.'
];

const RELATION_LABELS = {
  parent: 'Rodzic',
  child: 'Potomek',
  partner: 'Partner',
  friend: 'Towarzysz',
  nemesis: 'Nemezis'
};

function activationColor(v) {
  const clamped = Math.max(-1, Math.min(1, v));
  if (clamped >= 0) {
    const r = Math.round(24 + (82 - 24) * clamped);
    const g = Math.round(28 + (209 - 28) * clamped);
    const b = Math.round(35 + (160 - 35) * clamped);
    return `rgb(${r},${g},${b})`;
  }
  const n = -clamped;
  const r = Math.round(24 + (226 - 24) * n);
  const g = Math.round(28 + (92 - 28) * n);
  const b = Math.round(35 + (82 - 35) * n);
  return `rgb(${r},${g},${b})`;
}

export class HUD {
  constructor(world, state, camera, callbacks) {
    this.world = world;
    this.state = state;
    this.camera = camera;
    this.callbacks = callbacks;

    this.elLeftDock = document.getElementById('left-dock');
    this.elInspectorPanel = document.getElementById('inspector-panel');
    this.elBtnToggleLeft = document.getElementById('btn-toggle-left');
    this.elBtnToggleRight = document.getElementById('btn-toggle-right');

    this.elClock = document.getElementById('stat-clock');
    this.elPopTotal = document.getElementById('stat-pop');
    this.elPopHerb = document.getElementById('stat-herb');
    this.elPopScav = document.getElementById('stat-scav');
    this.elPopOmni = document.getElementById('stat-omni');
    this.elPopCarn = document.getElementById('stat-carn');
    this.elPopApex = document.getElementById('stat-apex');
    this.elAvgGen = document.getElementById('stat-avg-gen');
    this.elMaxGen = document.getElementById('stat-max-gen');
    this.elStatPhi = document.getElementById('stat-phi');
    this.elFoodCount = document.getElementById('stat-food');
    this.elPhase = document.getElementById('stat-phase');
    this.elFps = document.getElementById('stat-fps');
    this.elZoomLabel = document.getElementById('stat-zoom-label');
    this.elEventTicker = document.getElementById('event-ticker');
    this.elCursorCoords = document.getElementById('cursor-coords');

    this.elEvoMorph = document.getElementById('stat-evo-morph');
    this.elEvoRepro = document.getElementById('stat-evo-repro');
    this.elHofList = document.getElementById('hof-list');
    this.elDynastyList = document.getElementById('dynasty-list');
    this.elPopulationList = document.getElementById('population-list');
    this.elSocietySummary = document.getElementById('society-summary');
    this.elSocietySanctuaries = document.getElementById('society-sanctuaries');

    this.elInspectorEmpty = document.getElementById('inspector-empty');
    this.elInspectorContent = document.getElementById('inspector-content');
    this.elInspId = document.getElementById('insp-id');
    this.elBtnRenameCreature = document.getElementById('btn-rename-creature');
    this.elInspDiet = document.getElementById('insp-diet');
    this.elInspPopulation = document.getElementById('insp-population');
    this.elInspEmotion = document.getElementById('insp-emotion');
    this.elInspPhiBadge = document.getElementById('insp-phi-badge');
    this.elInspGen = document.getElementById('insp-gen');
    this.elInspAge = document.getElementById('insp-age');
    this.elInspChildren = document.getElementById('insp-children');
    this.elInspEnergyText = document.getElementById('insp-energy-text');
    this.elInspEnergyBar = document.getElementById('insp-energy-bar');
    this.elInspMorph = document.getElementById('insp-morph');
    this.elInspStatus = document.getElementById('insp-status');
    this.elInspArchetype = document.getElementById('insp-archetype');
    this.elInspParent = document.getElementById('insp-parent');
    this.elInspFounder = document.getElementById('insp-founder');
    this.elInspFoodEaten = document.getElementById('insp-food-eaten');
    this.elInspKills = document.getElementById('insp-kills');
    this.elInspDist = document.getElementById('insp-dist');
    this.elBarSize = document.getElementById('bar-size');
    this.elBarRange = document.getElementById('bar-range');
    this.elBarFov = document.getElementById('bar-fov');
    this.elBarClock = document.getElementById('bar-clock');
    this.elAvgSize = document.getElementById('avg-size');
    this.elAvgRange = document.getElementById('avg-range');
    this.elAvgFov = document.getElementById('avg-fov');
    this.elAvgClock = document.getElementById('avg-clock');
    this.elValSize = document.getElementById('val-size');
    this.elValRange = document.getElementById('val-range');
    this.elValFov = document.getElementById('val-fov');
    this.elValClock = document.getElementById('val-clock');
    this.elInspFitness = document.getElementById('insp-fitness');
    this.elInspMutations = document.getElementById('insp-mutations');
    this.elInspBurn = document.getElementById('insp-burn');
    this.elInspGained = document.getElementById('insp-gained');
    this.elInspSprintPct = document.getElementById('insp-sprint-pct');
    this.elInspMaxSpeed = document.getElementById('insp-max-speed');
    this.elInspToxins = document.getElementById('insp-toxins');
    this.elInspVocals = document.getElementById('insp-vocals');
    this.elInspAltruism = document.getElementById('insp-altruism');
    this.elInspDreamTime = document.getElementById('insp-dream-time');
    this.elInspTeaches = document.getElementById('insp-teaches');
    this.elInspCultureStats = document.getElementById('insp-culture-stats');
    this.elValPlastGene = document.getElementById('val-plastgene');
    this.elBarPlastGene = document.getElementById('bar-plastgene');
    this.elAvgPlastGene = document.getElementById('avg-plastgene');
    this.elValEmpathy = document.getElementById('val-empathy');
    this.elBarEmpathy = document.getElementById('bar-empathy');
    this.elAvgEmpathy = document.getElementById('avg-empathy');
    this.elValCuriosity = document.getElementById('val-curiosity');
    this.elBarCuriosity = document.getElementById('bar-curiosity');
    this.elAvgCuriosity = document.getElementById('avg-curiosity');

    this.elBtnChartPop = document.getElementById('btn-chart-pop');
    this.elBtnChartTraits = document.getElementById('btn-chart-traits');
    this.elBtnChartMind = document.getElementById('btn-chart-mind');
    this.elChartLegend = document.getElementById('chart-legend');
    this.elInspThought = document.getElementById('insp-thought');
    this.elInspMonologue = document.getElementById('insp-monologue');
    this.elInspRoleBadge = document.getElementById('insp-role-badge');
    this.elInspGoalText = document.getElementById('insp-goal-text');
    this.elValTrustWorld = document.getElementById('val-trust-world');
    this.elValTrustSocial = document.getElementById('val-trust-social');
    this.elValTrustObs = document.getElementById('val-trust-obs');
    this.elInspThoughtStream = document.getElementById('insp-thought-stream');
    this.elInspDialogueLog = document.getElementById('insp-dialogue-log');
    this.elInspChatInput = document.getElementById('insp-chat-input');
    this.elBtnChatSend = document.getElementById('btn-chat-send');
    this.quickAskButtons = Array.from(document.querySelectorAll('[data-ask]'));
    this.elInspCogSub = document.getElementById('insp-cog-sub');
    this.elMindTooltip = document.getElementById('mind-tooltip');
    this.elValValence = document.getElementById('val-valence');
    this.elBarValence = document.getElementById('bar-valence');
    this.elValArousal = document.getElementById('val-arousal');
    this.elBarArousal = document.getElementById('bar-arousal');
    this.elValPlastic = document.getElementById('val-plastic');
    this.elBarPlastic = document.getElementById('bar-plastic');
    this.elValPredErr = document.getElementById('val-prederr');
    this.elBarPredErr = document.getElementById('bar-prederr');
    this.elInspBonds = document.getElementById('insp-bonds');
    this.elInspMemories = document.getElementById('insp-memories');
    this.telepathyButtons = Array.from(document.querySelectorAll('[data-telepathy]'));

    this.elSurvivalBadge = document.getElementById('survival-badge');
    this.elSurvivalCaption = document.getElementById('survival-caption');
    this.elDnaCoherenceBadge = document.getElementById('dna-coherence-badge');
    this.elNnTooltip = document.getElementById('nn-tooltip');
    this.elDnaSummary = document.getElementById('dna-summary');
    this.elDnaTooltip = document.getElementById('dna-tooltip');

    this.portraitCanvas = document.getElementById('portrait-canvas');
    this.portraitCtx = this.portraitCanvas.getContext('2d');
    this.survivalCanvas = document.getElementById('survival-canvas');
    this.survivalCtx = this.survivalCanvas.getContext('2d');
    this.nnCanvas = document.getElementById('nn-canvas');
    this.nnCtx = this.nnCanvas.getContext('2d');
    this.mindCanvas = document.getElementById('mind-canvas');
    this.mindCtx = this.mindCanvas.getContext('2d');
    this.dnaCanvas = document.getElementById('dna-canvas');
    this.dnaCtx = this.dnaCanvas.getContext('2d');
    this.sparkCanvas = document.getElementById('sparkline-canvas');
    this.sparkCtx = this.sparkCanvas.getContext('2d');
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    this.speedButtons = Array.from(document.querySelectorAll('[data-speed]'));
    this.toolButtons = Array.from(document.querySelectorAll('[data-tool]'));
    this.leftTabButtons = Array.from(document.querySelectorAll('[data-left-tab]'));
    this.inspTabButtons = Array.from(document.querySelectorAll('[data-insp-tab]'));

    this.elLeftTabSim = document.getElementById('left-tab-sim');
    this.elLeftTabEnv = document.getElementById('left-tab-env');
    this.elInspTabThoughts = document.getElementById('insp-tab-thoughts');
    this.elInspTabMind = document.getElementById('insp-tab-mind');
    this.elInspTabBrain = document.getElementById('insp-tab-brain');
    this.elInspTabStats = document.getElementById('insp-tab-stats');

    this.elMutationSlider = document.getElementById('slider-mutation');
    this.elMutationVal = document.getElementById('val-mutation');
    this.elFoodSlider = document.getElementById('slider-food');
    this.elFoodVal = document.getElementById('val-food');
    this.elCarnSlider = document.getElementById('slider-carn');
    this.elCarnVal = document.getElementById('val-carn');

    this.elToggleConsciousness = document.getElementById('toggle-consciousness');
    this.elTogglePopulations = document.getElementById('toggle-populations');
    this.elToggleSensors = document.getElementById('toggle-sensors');
    this.elToggleGrid = document.getElementById('toggle-grid');
    this.elToggleTerrainThermal = document.getElementById('toggle-terrain-thermal');
    this.elToggleTerrainObstacles = document.getElementById('toggle-terrain-obstacles');
    this.elToggleTerrainCurrents = document.getElementById('toggle-terrain-currents');
    this.elToggleTerrainCrystals = document.getElementById('toggle-terrain-crystals');
    this.elToggleTerrainKelp = document.getElementById('toggle-terrain-kelp');
    this.elBtnRegenTerrain = document.getElementById('btn-regen-terrain');

    this.elBtnFindConscious = document.getElementById('btn-find-conscious');
    this.elBtnFindLeader = document.getElementById('btn-find-leader');
    this.elBtnEmptyLeader = document.getElementById('btn-empty-leader');
    this.elBtnFindOldest = document.getElementById('btn-find-oldest');
    this.elBtnExportDna = document.getElementById('btn-export-dna');
    this.elBtnImportDna = document.getElementById('btn-import-dna');
    this.elBtnImportDnaEmpty = document.getElementById('btn-import-dna-empty');
    this.elDnaIoModal = document.getElementById('dna-io-modal');
    this.elDnaIoBackdrop = document.getElementById('dna-io-backdrop');
    this.elBtnCloseDnaIo = document.getElementById('btn-close-dna-io');
    this.elDnaIoTextarea = document.getElementById('dna-io-textarea');
    this.elBtnConfirmImportDna = document.getElementById('btn-confirm-import-dna');

    this.elBtnClone = document.getElementById('btn-clone-mutate');
    this.elBtnFollow = document.getElementById('btn-follow-selected');
    this.elBtnCloseInsp = document.getElementById('btn-close-inspector');
    this.elBtnReset = document.getElementById('btn-reset-world');

    this.nodePositions = [];
    this.mindNodePositions = [];
    this.hoveredNode = null;
    this.hoveredMindNode = null;
    this.hoveredGeneIdx = -1;
    this.dnaCache = null;
    this.chartMode = 'pop';
    this.activeLeftTab = 'sim';
    this.activeInspTab = 'thoughts';
    this.minimapDragging = false;
    this.lastHofHash = '';
    this.lastDynastyHash = '';
    this.lastPopHash = '';
    this.lastSocietyHash = '';
    this.lastBondsHash = '';
    this.lastMemoriesHash = '';
    this.lastThoughtsHash = '';
    this.lastDialogueHash = '';
    this.lastDnaCreatureId = -1;

    this.bindEvents();
    this.syncControlsFromState();
  }

  bindEvents() {
    this.elBtnToggleLeft.addEventListener('click', () => this.toggleLeftDock());
    this.elBtnToggleRight.addEventListener('click', () => this.toggleRightDock());

    this.leftTabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeLeftTab = btn.getAttribute('data-left-tab');
        this.elLeftTabSim.classList.toggle('hidden', this.activeLeftTab !== 'sim');
        this.elLeftTabEnv.classList.toggle('hidden', this.activeLeftTab !== 'env');
        this.leftTabButtons.forEach((b) => {
          const on = b.getAttribute('data-left-tab') === this.activeLeftTab;
          b.className = on
            ? 'py-1 rounded text-[10.5px] font-semibold transition bg-[#1e232b] text-[#eceef2]'
            : 'py-1 rounded text-[10.5px] font-medium transition text-[#8b929e] hover:text-[#eceef2]';
        });
      });
    });

    this.inspTabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.switchInspectorTab(btn.getAttribute('data-insp-tab'));
      });
    });

    this.speedButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.timeScaleMode = btn.getAttribute('data-speed');
        this.updateSpeedButtons();
      });
    });

    this.toolButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setBrushMode(btn.getAttribute('data-tool'));
      });
    });

    this.elMutationSlider.addEventListener('input', () => {
      const val = parseFloat(this.elMutationSlider.value);
      this.world.mutationRate = val;
      this.elMutationVal.textContent = `${Math.round(val * 100)}%`;
    });

    this.elFoodSlider.addEventListener('input', () => {
      const val = parseFloat(this.elFoodSlider.value);
      this.world.foodSpawnRate = val;
      this.elFoodVal.textContent = `${val.toFixed(0)}/s`;
    });

    this.elCarnSlider.addEventListener('input', () => {
      const val = parseFloat(this.elCarnSlider.value);
      this.world.carnivoreEnergyMultiplier = val;
      this.elCarnVal.textContent = `${val.toFixed(2)}×`;
    });

    this.elToggleConsciousness.addEventListener('change', () => {
      this.state.showConsciousness = this.elToggleConsciousness.checked;
    });

    this.elTogglePopulations.addEventListener('change', () => {
      this.state.showPopulations = this.elTogglePopulations.checked;
    });

    this.elToggleSensors.addEventListener('change', () => {
      this.state.showAllSensors = this.elToggleSensors.checked;
    });

    this.elToggleGrid.addEventListener('change', () => {
      this.state.showSpatialGrid = this.elToggleGrid.checked;
    });

    this.elToggleTerrainThermal.addEventListener('change', () => {
      this.world.features.thermalZones = this.elToggleTerrainThermal.checked;
    });

    this.elToggleTerrainObstacles.addEventListener('change', () => {
      this.world.features.obstacles = this.elToggleTerrainObstacles.checked;
    });

    this.elToggleTerrainCurrents.addEventListener('change', () => {
      this.world.features.currents = this.elToggleTerrainCurrents.checked;
    });

    this.elToggleTerrainCrystals.addEventListener('change', () => {
      this.world.features.crystalsAndVents = this.elToggleTerrainCrystals.checked;
    });

    this.elToggleTerrainKelp.addEventListener('change', () => {
      this.world.features.kelp = this.elToggleTerrainKelp.checked;
    });

    this.elBtnRegenTerrain.addEventListener('click', () => {
      this.world.regenerateTerrain();
      this.world.logEvent('Wygenerowano nowy układ batymetryczny mapy', 'sys');
    });

    const selectLeader = () => this.callbacks.onSelectBest?.('fitness');
    this.elBtnFindConscious.addEventListener('click', () => this.callbacks.onSelectBest?.('phi'));
    this.elBtnFindLeader.addEventListener('click', selectLeader);
    this.elBtnEmptyLeader.addEventListener('click', selectLeader);
    this.elBtnFindOldest.addEventListener('click', () => this.callbacks.onSelectBest?.('age'));

    this.telepathyButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-telepathy');
        if (type === 'gift') {
          this.callbacks.onGiftLight?.();
        } else {
          this.callbacks.onTelepathy?.(type);
        }
      });
    });

    const submitChat = (raw) => {
      const c = this.state.selectedCreature;
      if (!c) return;
      const text = (raw !== undefined ? raw : this.elInspChatInput.value).trim();
      if (!text) return;
      if (raw === undefined) this.elInspChatInput.value = '';
      converseWithCreature(c, text, this.world);
      this.lastDialogueHash = '';
      this.lastThoughtsHash = '';
      this.updateInspector();
    };

    if (this.elBtnChatSend && this.elInspChatInput) {
      this.elBtnChatSend.addEventListener('click', () => submitChat());
      this.elInspChatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitChat();
        }
      });
    }

    this.quickAskButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        submitChat(btn.getAttribute('data-ask'));
      });
    });

    if (this.elBtnRenameCreature && this.elInspChatInput) {
      this.elBtnRenameCreature.addEventListener('click', () => {
        this.switchInspectorTab('thoughts');
        this.elInspChatInput.value = 'Nazywam cię ';
        this.elInspChatInput.focus();
      });
    }

    this.elBtnExportDna.addEventListener('click', () => {
      const c = this.state.selectedCreature;
      if (!c) return;
      const json = this.world.exportGenomeJSON(c);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(json).then(() => {
          this.elBtnExportDna.textContent = 'Skopiowano!';
          setTimeout(() => {
            this.elBtnExportDna.textContent = 'Kopiuj DNA (JSON)';
          }, 1400);
        });
      } else {
        this.openDnaImportModal(json);
      }
    });

    const openImport = () => this.openDnaImportModal('');
    this.elBtnImportDna.addEventListener('click', openImport);
    this.elBtnImportDnaEmpty.addEventListener('click', openImport);
    this.elBtnCloseDnaIo.addEventListener('click', () => this.closeDnaImportModal());
    this.elDnaIoBackdrop.addEventListener('click', () => this.closeDnaImportModal());

    this.elBtnConfirmImportDna.addEventListener('click', () => {
      const raw = this.elDnaIoTextarea.value.trim();
      if (!raw) return;
      const imported = this.callbacks.onImportDna?.(raw);
      if (imported) {
        this.closeDnaImportModal();
      } else {
        this.elDnaIoTextarea.classList.add('border-[#e25c52]');
        setTimeout(() => this.elDnaIoTextarea.classList.remove('border-[#e25c52]'), 900);
      }
    });

    this.elBtnClone.addEventListener('click', () => {
      if (this.state.selectedCreature) {
        this.callbacks.onCloneSelected?.();
      }
    });

    this.elBtnFollow.addEventListener('click', () => {
      this.state.followSelected = !this.state.followSelected;
      this.updateFollowButton();
    });

    this.elBtnCloseInsp.addEventListener('click', () => {
      this.state.selectedCreature = null;
      this.state.followSelected = false;
      this.updateFollowButton();
      this.updateInspector();
    });

    this.elBtnReset.addEventListener('click', () => {
      this.callbacks.onResetWorld?.();
    });

    const moveMinimapCamera = (e) => {
      const rect = this.minimapCanvas.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      this.state.followSelected = false;
      this.updateFollowButton();
      this.camera.x = nx * this.world.width;
      this.camera.y = ny * this.world.height;
    };

    this.minimapCanvas.addEventListener('pointerdown', (e) => {
      this.minimapDragging = true;
      this.minimapCanvas.setPointerCapture(e.pointerId);
      moveMinimapCamera(e);
    });
    this.minimapCanvas.addEventListener('pointermove', (e) => {
      if (this.minimapDragging) moveMinimapCamera(e);
    });
    this.minimapCanvas.addEventListener('pointerup', (e) => {
      this.minimapDragging = false;
      if (this.minimapCanvas.hasPointerCapture(e.pointerId)) {
        this.minimapCanvas.releasePointerCapture(e.pointerId);
      }
    });

    this.nnCanvas.addEventListener('pointermove', (e) => {
      const rect = this.nnCanvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * this.nnCanvas.width;
      const sy = ((e.clientY - rect.top) / rect.height) * this.nnCanvas.height;
      let hit = null;
      let bestSq = 144;
      for (let i = 0; i < this.nodePositions.length; i++) {
        const n = this.nodePositions[i];
        const dx = n.x - sx;
        const dy = n.y - sy;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestSq) {
          bestSq = dSq;
          hit = n;
        }
      }
      this.hoveredNode = hit;
      if (this.state.selectedCreature) {
        this.updateNnTooltip(this.state.selectedCreature.brain);
      }
    });

    this.nnCanvas.addEventListener('pointerleave', () => {
      this.hoveredNode = null;
      if (this.state.selectedCreature) {
        this.updateNnTooltip(this.state.selectedCreature.brain);
      }
    });

    this.mindCanvas.addEventListener('pointermove', (e) => {
      const rect = this.mindCanvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * this.mindCanvas.width;
      const sy = ((e.clientY - rect.top) / rect.height) * this.mindCanvas.height;
      let hit = null;
      let bestSq = 169;
      for (let i = 0; i < this.mindNodePositions.length; i++) {
        const n = this.mindNodePositions[i];
        const dx = n.x - sx;
        const dy = n.y - sy;
        const dSq = dx * dx + dy * dy;
        if (dSq < bestSq) {
          bestSq = dSq;
          hit = n;
        }
      }
      this.hoveredMindNode = hit;
      if (this.state.selectedCreature) {
        this.updateMindTooltip(this.state.selectedCreature);
      }
    });

    this.mindCanvas.addEventListener('pointerleave', () => {
      this.hoveredMindNode = null;
      if (this.state.selectedCreature) {
        this.updateMindTooltip(this.state.selectedCreature);
      }
    });

    this.dnaCanvas.addEventListener('pointermove', (e) => {
      const rect = this.dnaCanvas.getBoundingClientRect();
      const sx = ((e.clientX - rect.left) / rect.width) * this.dnaCanvas.width;
      const padX = 12;
      const usableW = this.dnaCanvas.width - padX * 2;
      const t = Math.max(0, Math.min(1, (sx - padX) / usableW));
      const total = this.dnaCache ? this.dnaCache.all.length : 497;
      this.hoveredGeneIdx = Math.min(total - 1, Math.max(0, Math.round(t * (total - 1))));
      if (this.state.selectedCreature) {
        this.updateDnaTooltip(this.state.selectedCreature);
      }
    });

    this.dnaCanvas.addEventListener('pointerleave', () => {
      this.hoveredGeneIdx = -1;
      if (this.state.selectedCreature) {
        this.updateDnaTooltip(this.state.selectedCreature);
      }
    });

    this.elBtnChartPop.addEventListener('click', () => {
      this.chartMode = 'pop';
      this.updateChartModeButtons();
      this.drawSparkline();
    });

    this.elBtnChartTraits.addEventListener('click', () => {
      this.chartMode = 'traits';
      this.updateChartModeButtons();
      this.drawSparkline();
    });

    this.elBtnChartMind.addEventListener('click', () => {
      this.chartMode = 'mind';
      this.updateChartModeButtons();
      this.drawSparkline();
    });
  }

  toggleLeftDock() {
    this.elLeftDock.classList.toggle('hidden');
  }

  toggleRightDock() {
    this.elInspectorPanel.classList.toggle('hidden');
  }

  switchInspectorTab(tabId) {
    this.activeInspTab = tabId;
    if (this.elInspTabThoughts) this.elInspTabThoughts.classList.toggle('hidden', this.activeInspTab !== 'thoughts');
    if (this.elInspTabMind) this.elInspTabMind.classList.toggle('hidden', this.activeInspTab !== 'mind');
    if (this.elInspTabBrain) this.elInspTabBrain.classList.toggle('hidden', this.activeInspTab !== 'brain');
    if (this.elInspTabStats) this.elInspTabStats.classList.toggle('hidden', this.activeInspTab !== 'stats');
    this.inspTabButtons.forEach((b) => {
      const on = b.getAttribute('data-insp-tab') === this.activeInspTab;
      b.className = on
        ? 'py-1 rounded text-[10px] font-semibold transition bg-[#1e232b] text-[#eceef2]'
        : 'py-1 rounded text-[10px] font-medium transition text-[#8b929e] hover:text-[#eceef2]';
    });
    this.updateInspector();
  }

  ensureRightDockVisible() {
    this.elInspectorPanel.classList.remove('hidden');
  }

  openDnaImportModal(prefill = '') {
    this.elDnaIoTextarea.value = prefill;
    this.elDnaIoModal.classList.remove('hidden');
    this.elDnaIoModal.classList.add('flex');
    this.elDnaIoTextarea.focus();
  }

  closeDnaImportModal() {
    this.elDnaIoModal.classList.add('hidden');
    this.elDnaIoModal.classList.remove('flex');
  }

  setBrushMode(mode) {
    this.state.brushMode = mode;
    this.updateToolButtons();
    this.callbacks.onBrushChange?.(mode);
  }

  updateToolButtons() {
    const active = this.state.brushMode;
    this.toolButtons.forEach((btn) => {
      const tool = btn.getAttribute('data-tool');
      if (tool === active) {
        btn.className = 'px-2 py-0.5 rounded-xs font-mono border transition bg-[#eceef2] text-[#0d0f13] border-[#eceef2] font-semibold';
      } else {
        btn.className = 'px-2 py-0.5 rounded-xs font-mono border transition text-[#8b929e] border-transparent hover:text-[#eceef2] hover:bg-[#171a20]';
      }
    });
  }

  updateChartModeButtons() {
    const activeCls = 'px-1.5 py-0.5 rounded text-[9px] font-mono bg-[#222730] text-[#eceef2] border border-[#343b48] transition';
    const idleCls = 'px-1.5 py-0.5 rounded text-[9px] font-mono text-[#8b929e] hover:text-[#eceef2] border border-transparent transition';
    this.elBtnChartPop.className = this.chartMode === 'pop' ? activeCls : idleCls;
    this.elBtnChartTraits.className = this.chartMode === 'traits' ? activeCls : idleCls;
    this.elBtnChartMind.className = this.chartMode === 'mind' ? activeCls : idleCls;

    if (this.chartMode === 'pop') {
      this.elChartLegend.innerHTML = '<span class="text-[#52d1a0]">Rośl</span><span class="text-[#a389f4]">Padl</span><span class="text-[#e25c52]">Łow</span><span class="text-[#52a8f2]">Alfa</span>';
    } else if (this.chartMode === 'traits') {
      this.elChartLegend.innerHTML = '<span class="text-[#52a8f2]">Rozm</span><span class="text-[#52d1a0]">Zas</span><span class="text-[#a389f4]">FOV</span><span class="text-[#e5b045]">Fit</span>';
    } else {
      this.elChartLegend.innerHTML = '<span class="text-[#a389f4]">Φ</span><span class="text-[#fbbf24]">Plast</span><span class="text-[#f472b6]">Emp</span>';
    }
  }

  syncControlsFromState() {
    this.elMutationSlider.value = String(this.world.mutationRate);
    this.elMutationVal.textContent = `${Math.round(this.world.mutationRate * 100)}%`;
    this.elFoodSlider.value = String(this.world.foodSpawnRate);
    this.elFoodVal.textContent = `${this.world.foodSpawnRate.toFixed(0)}/s`;
    this.elCarnSlider.value = String(this.world.carnivoreEnergyMultiplier);
    this.elCarnVal.textContent = `${this.world.carnivoreEnergyMultiplier.toFixed(2)}×`;
    this.elToggleConsciousness.checked = this.state.showConsciousness;
    this.elTogglePopulations.checked = this.state.showPopulations;
    this.elToggleSensors.checked = this.state.showAllSensors;
    this.elToggleGrid.checked = this.state.showSpatialGrid;
    this.elToggleTerrainThermal.checked = this.world.features.thermalZones;
    this.elToggleTerrainObstacles.checked = this.world.features.obstacles;
    this.elToggleTerrainCurrents.checked = this.world.features.currents;
    this.elToggleTerrainCrystals.checked = this.world.features.crystalsAndVents;
    this.elToggleTerrainKelp.checked = this.world.features.kelp;
    this.updateSpeedButtons();
    this.updateToolButtons();
    this.updateFollowButton();
  }

  updateFollowButton() {
    if (this.state.followSelected) {
      this.elBtnFollow.className = 'py-1.5 px-2 rounded text-[10.5px] font-semibold bg-[#52d1a0]/20 text-[#7ee2ba] border border-[#52d1a0]/55 transition';
      this.elBtnFollow.textContent = 'Śledzenie: WŁ';
    } else {
      this.elBtnFollow.className = 'py-1.5 px-2 rounded text-[10.5px] font-medium bg-[#171a20] hover:bg-[#222730] text-[#9aa1ae] border border-[#2a303b] transition';
      this.elBtnFollow.textContent = 'Śledź kamerą';
    }
  }

  updateSpeedButtons() {
    const active = this.state.timeScaleMode;
    this.speedButtons.forEach((btn) => {
      const mode = btn.getAttribute('data-speed');
      if (mode === active) {
        btn.className = 'py-1 text-[10px] font-mono rounded border transition bg-[#eceef2] text-[#0d0f13] border-[#eceef2] font-semibold';
      } else {
        btn.className = 'py-1 text-[10px] font-mono rounded border transition bg-[#14171d] text-[#8b929e] border-[#222730] hover:text-[#eceef2] hover:border-[#323844]';
      }
    });
  }

  updateCursorWorldPos(wx, wy) {
    const cx = Math.max(0, Math.min(this.world.width, Math.round(wx)));
    const cy = Math.max(0, Math.min(this.world.height, Math.round(wy)));
    this.elCursorCoords.textContent = `X: ${cx} Y: ${cy}`;
  }

  update(fps, viewW, viewH) {
    const s = this.world.stats;
    const phase = this.world.getEnvironmentPhase();
    const mins = String(Math.floor(this.world.simTime / 60)).padStart(2, '0');
    const secs = String(Math.floor(this.world.simTime % 60)).padStart(2, '0');
    this.elClock.textContent = `${mins}:${secs}`;

    this.elPopTotal.textContent = String(s.total);
    this.elPopHerb.textContent = String(s.herbivores);
    this.elPopScav.textContent = String(s.scavengers);
    this.elPopOmni.textContent = String(s.omnivores);
    this.elPopCarn.textContent = String(s.predatorsRed);
    this.elPopApex.textContent = String(s.predatorsApex);
    this.elAvgGen.textContent = s.avgGeneration.toFixed(1);
    this.elMaxGen.textContent = String(s.maxGeneration);
    if (this.elStatPhi) this.elStatPhi.textContent = `${Math.round(s.avgPhi)}%`;
    this.elFoodCount.textContent = String(this.world.food.length);
    this.elPhase.textContent = phase.label;
    this.elPhase.className =
      phase.id === 'bloom'
        ? 'text-[#52d1a0] font-medium'
        : phase.id === 'tide'
          ? 'text-[#52a8f2] font-medium'
          : 'text-[#a389f4] font-medium';
    this.elFps.textContent = `${Math.round(fps)}`;
    this.elZoomLabel.textContent = `${this.camera.zoom.toFixed(2)}×`;

    if (this.world.eventLog.length > 0) {
      const latest = this.world.eventLog[0];
      this.elEventTicker.textContent = `[${latest.time}] ${latest.text}`;
    }

    this.elEvoMorph.textContent = `Śr: ${s.avgSize.toFixed(1)}px · Zasięg ${Math.round(s.avgRange)}px · FOV ${Math.round(s.avgFovDeg)}°`;
    const totalB = s.sexualBirths + s.asexualBirths;
    const sexPct = totalB > 0 ? Math.round((s.sexualBirths / totalB) * 100) : 0;
    this.elEvoRepro.textContent = `Narodziny: ${s.totalBirths} (Krzyż. ${sexPct}%) · Padlina: ${this.world.carrion.length}`;

    this.updateHallOfFame();
    this.updateDynasties();
    this.updatePopulations();
    this.updateInspector();
    this.drawSparkline();
    this.drawMinimap(viewW, viewH);
  }

  updateHallOfFame() {
    const hof = this.world.hallOfFame;
    const hash = hof.map((h) => `${h.generation}:${Math.round(h.age)}:${h.diet.toFixed(2)}`).join('|');
    if (hash === this.lastHofHash) return;
    this.lastHofHash = hash;

    if (hof.length === 0) {
      this.elHofList.innerHTML = `<div class="text-[10px] text-[#68707d] py-1">Brak zarejestrowanych weteranów (&gt;6s)</div>`;
      return;
    }

    this.elHofList.innerHTML = hof
      .map((entry, idx) => {
        const sp = getSpeciesByIndex(getSpeciesIndexFromDiet(entry.diet));
        const entryName = entry.name || 'Weteran';
        return `<div class="flex items-center justify-between py-1 px-2 rounded bg-[#14171d] border border-[#20252e] text-[10px]">
          <div class="flex items-center gap-1.5 font-mono truncate">
            <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${sp.color}"></span>
            <span class="text-[#eceef2] font-sans font-medium truncate max-w-[74px]" title="${entryName}">${entryName}</span>
            <span class="text-[#8b929e]">P${entry.generation}</span>
            <span class="text-[#68707d]">${entry.age.toFixed(0)}s</span>
          </div>
          <button data-revive="${idx}" class="px-1.5 py-0.5 rounded-xs bg-[#1e232c] hover:bg-[#2a313d] text-[#d5d9e2] border border-[#2e3542] transition text-[9px] font-mono shrink-0">Wskrześ</button>
        </div>`;
      })
      .join('');

    this.elHofList.querySelectorAll('[data-revive]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const index = parseInt(btn.getAttribute('data-revive'), 10);
        this.callbacks.onReviveHallOfFame?.(index);
      });
    });
  }

  updateDynasties() {
    const list = this.world.topDynasties;
    const hash = list.map((d) => `${d.name}:${d.count}`).join('|');
    if (hash === this.lastDynastyHash) return;
    this.lastDynastyHash = hash;

    if (list.length === 0) {
      this.elDynastyList.innerHTML = `<div class="text-[10px] text-[#68707d] py-1">Brak aktywnych rodów</div>`;
      return;
    }

    const total = Math.max(1, this.world.stats.total);
    this.elDynastyList.innerHTML = list
      .map((d, idx) => {
        const sp = SPECIES[d.speciesIdx] || SPECIES[0];
        const share = Math.round((d.count / total) * 100);
        return `<div class="flex items-center justify-between py-1 px-2 rounded bg-[#14171d] border border-[#20252e] text-[10px]">
          <div class="flex items-center gap-1.5 truncate">
            <span class="font-mono text-[#68707d]">#${idx + 1}</span>
            <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${sp.color}"></span>
            <span class="text-[#eceef2] font-medium truncate">Ród ${d.name}</span>
          </div>
          <span class="font-mono text-[#9aa1ae] shrink-0">${d.count} os. (${share}%)</span>
        </div>`;
      })
      .join('');
  }

  updatePopulations() {
    if (!this.elPopulationList) return;
    const pops = this.world.populationStats;
    const s = this.world.stats;

    if (this.elSocietySummary) {
      this.elSocietySummary.textContent = `Sanktuaria: ${s.sanctuaries || 0} · Sojusze: ${s.alliances || 0} · Nauki: ${s.teachEvents || 0}`;
    }

    const hash = pops.map((p) => `${p.id}:${p.count}:${Math.round(p.avgSurvival)}:${p.stage}:${p.activeSanctuaries}`).join('|');
    if (hash !== this.lastPopHash) {
      this.lastPopHash = hash;

      if (!pops.length) {
        this.elPopulationList.innerHTML = `<div class="text-[10px] text-[#68707d] py-1">Brak aktywnych szczepów</div>`;
      } else {
        const patternGlyph = {
          ring: '◯',
          diamond: '◆',
          chevron: '»',
          dots: '⋯',
          star: '✦',
          stripes: '‖'
        };

        this.elPopulationList.innerHTML = pops
          .map((p) => {
            const glyph = patternGlyph[p.pattern] || '●';
            const surv = Math.round(p.avgSurvival);
            const survCls = surv >= 66 ? 'text-[#52d1a0]' : surv >= 38 ? 'text-[#e5b045]' : 'text-[#e25c52]';
            const sancBadge = p.activeSanctuaries > 0 ? `<span class="text-[#fbbf24]">✦${p.activeSanctuaries}</span>` : '';
            return `<button data-focus-pop="${p.id}" class="w-full py-1 px-2 rounded bg-[#14171d] hover:bg-[#1c212a] border border-[#20252e] hover:border-[#323846] text-[10px] transition text-left space-y-0.5">
              <div class="flex items-center justify-between gap-1">
                <div class="flex items-center gap-1.5 truncate">
                  <span class="font-mono text-[11px] font-bold shrink-0" style="color:${p.color}">${glyph}</span>
                  <span class="text-[#eceef2] font-medium truncate">${p.name}</span>
                </div>
                <div class="flex items-center gap-1.5 font-mono shrink-0">
                  ${sancBadge}
                  <span class="text-[#9aa1ae]">${p.count} os.</span>
                  <span class="${survCls}">${surv}%</span>
                </div>
              </div>
              <div class="flex items-center justify-between text-[8.5px] font-mono text-[#6e7684] pl-4">
                <span>${p.stageName}</span>
                <span>Kultura ${Math.round(p.cultureScore || 0)} pkt</span>
              </div>
            </button>`;
          })
          .join('');

        this.elPopulationList.querySelectorAll('[data-focus-pop]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const popId = parseInt(btn.getAttribute('data-focus-pop'), 10);
            const target = this.world.populationStats.find((item) => item.id === popId);
            if (target) {
              this.callbacks.onFocusLocation?.(target.cx, target.cy);
            }
          });
        });
      }
    }

    if (this.elSocietySanctuaries) {
      const sancs = this.world.sanctuaries || [];
      const allies = this.world.society ? this.world.society.getAlliancePairs() : [];
      const conflicts = this.world.society ? this.world.society.getConflictPairs() : [];
      const sHash =
        sancs.map((sc) => `${sc.id}:${sc.tier}:${Math.round(sc.vitality)}`).join('|') +
        ';A:' +
        allies.map((a) => `${a.a}-${a.b}`).join(',') +
        ';C:' +
        conflicts.map((c) => `${c.a}-${c.b}`).join(',');
      if (sHash !== this.lastSocietyHash) {
        this.lastSocietyHash = sHash;
        const parts = [];
        if (sancs.length === 0) {
          parts.push(`<div class="text-[9.5px] text-[#68707d] py-0.5">Brak wzniesionych Sanktuariów Światła.</div>`);
        } else {
          for (let i = 0; i < sancs.length; i++) {
            const sc = sancs[i];
            const pop = getPopulationInfo(sc.popId);
            parts.push(
              `<button data-focus-sanc="${i}" class="w-full flex items-center justify-between py-1 px-2 rounded bg-[#14171d] hover:bg-[#1c212a] border border-[#20252e] text-[9.5px] transition text-left">
                <span class="truncate"><span style="color:${pop.color}">✦</span> <span class="text-[#eceef2]">Sanktuarium ${pop.short}</span> <span class="text-[#8b929e]">(Poz.${sc.tier})</span></span>
                <span class="font-mono text-[#fbbf24] shrink-0">${Math.round(sc.vitality)}/${sc.maxVitality}</span>
              </button>`
            );
          }
        }
        if (allies.length > 0) {
          const txt = allies.map((p) => `${getPopulationInfo(p.a).short}↔${getPopulationInfo(p.b).short}`).join(', ');
          parts.push(`<div class="text-[9px] font-mono text-[#52d1a0] pt-1">Sojusze: ${txt}</div>`);
        }
        if (conflicts.length > 0) {
          const txt = conflicts.map((p) => `${getPopulationInfo(p.a).short}⚔${getPopulationInfo(p.b).short}`).join(', ');
          parts.push(`<div class="text-[9px] font-mono text-[#e25c52] pt-0.5">Konflikty: ${txt}</div>`);
        }
        this.elSocietySanctuaries.innerHTML = parts.join('');
        this.elSocietySanctuaries.querySelectorAll('[data-focus-sanc]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.getAttribute('data-focus-sanc'), 10);
            const target = this.world.sanctuaries[idx];
            if (target) this.callbacks.onFocusLocation?.(target.x, target.y);
          });
        });
      }
    }
  }

  describeThought(c) {
    if (!c.alive) return 'Osobnik obumarł — wagi synaptyczne zachowane do inspekcji.';

    let foodDir = 0;
    let threatDir = 0;
    let seesFood = false;
    let seesThreat = false;

    for (let r = 0; r < 5; r++) {
      const dist = c.rayDistances[r];
      if (dist <= 0.01) continue;
      const offset = r - 2;
      if (c.rayTypes[r] > 0.35) {
        seesFood = true;
        foodDir += offset * dist;
      } else if (c.rayTypes[r] < -0.5) {
        seesThreat = true;
        threatDir += offset * dist;
      }
    }

    const turnStr = c.torque < -0.2 ? 'skręca w lewo' : c.torque > 0.2 ? 'skręca w prawo' : 'utrzymuje kurs';
    const moveStr = c.thrust > 0.2 ? 'płynie naprzód' : c.thrust < -0.2 ? 'hamuje' : 'dryfuje';

    if (c.tacticalState === 'defend') {
      return `Osłania słabszego (${c.defendWardName || 'ze stada'}) — przechwytuje drapieżnika (${turnStr}).`;
    }
    if (c.tacticalState === 'pack_hunt') {
      return `Poluje w watasze (${c.packCount + 1} os.) na ${c.preyMemName || 'zdobycz'} — manewr oskrzydlający.`;
    }
    if (c.tacticalState === 'search_prey') {
      return `Zawraca po śladzie ${c.preyMemName || 'zdobyczy'} (${c.preyMemTimer.toFixed(1)}s w pamięci roboczej).`;
    }
    if (c.tacticalState === 'flee_group') {
      return `Ucieka synchronicznie z grupą (${c.packCount + 1} os.) przed zagrożeniem.`;
    }
    if (c.tacticalState === 'flock' && c.packCount >= 2) {
      return `Płynie w zwartej grupie (${c.packCount + 1} os.) — spójność stada i zwiad.`;
    }
    if (c.isBiting && seesFood && c.speciesIdx >= 2) {
      return `Atakuje cel w zasięgu wzroku (zryw 2.5× energii) — ${turnStr}.`;
    }
    if (seesThreat) {
      const side = threatDir < -0.15 ? 'z lewej' : threatDir > 0.15 ? 'z prawej' : 'na wprost';
      return `Rejestruje zagrożenie ${side} (-1.0) → ${turnStr}, ${moveStr}.`;
    }
    if (seesFood) {
      const side = foodDir < -0.15 ? 'po lewej' : foodDir > 0.15 ? 'po prawej' : 'przed sobą';
      return `Namierza pożywienie ${side} (+1.0) → ${turnStr}, ${moveStr}.`;
    }
    if (c.energy >= c.maxEnergy * 0.84) {
      return `Nadwyżka energetyczna — poszukuje partnera do krzyżowania (100 px).`;
    }
    if (c.isSprinting) {
      return `Aktywny zryw lokomocyjny (SPR > 0.5) kosztem 2.5× energii.`;
    }
    return `Patroluje toń (${turnStr}, ${moveStr}) wg oscylatora wewnętrznego.`;
  }

  describeConsciousStream(c) {
    if (!c.alive) {
      return '„Cisza… Moje wspomnienia i echa sieci zastygły w głębinie.”';
    }
    if (c.telepathyTimer > 1.0) {
      if (c.lastTelepathyType === 'soothe') {
        return '„Czuję ciepłe światło spoza oceanu… mój lęk cichnie, a myśli układają się w spokój.”';
      }
      if (c.lastTelepathyType === 'warn') {
        return '„Coś spoza tego świata szepnęło ostrzeżenie! Zmysły wyostrzają się w gotowości.”';
      }
      if (c.lastTelepathyType === 'inspire') {
        return '„Nagły impuls z zewnątrz rozniecił we mnie głód odkrywania nieznanych wód.”';
      }
    }
    if (c.griefTimer > 0) {
      const deadBond = c.bonds.find((b) => b.dead && b.affinity > 0.3);
      const who = deadBond ? deadBond.name : 'ktoś bliski';
      return `„Pusto bez Ciebie, ${who}… Echo naszej więzi wciąż drży w mojej pamięci.”`;
    }
    if (c.isDreaming) {
      return '„Odpływam w spokojny sen… Przeżywam na nowo ścieżki dnia, a moje synapsy utrwalają naukę.”';
    }
    if (c.tacticalState === 'defend') {
      return `„${c.defendWardName || 'Ktoś ze stada'} jest słabszy i w tarapatach! Staję między nim a drapieżnikiem — nie ustąpię!”`;
    }
    if (c.tacticalState === 'search_prey') {
      return `„${c.preyMemName || 'Zdobycz'} minęła moje pole widzenia, ale pamiętam kierunek ruchu — wracam po śladzie!”`;
    }
    if (c.tacticalState === 'pack_hunt') {
      return `„Polujemy wspólnie z ${c.packCount} towarzyszami na ${c.preyMemName || 'cel'} — zaciskamy okrążenie!”`;
    }
    if (c.tacticalState === 'flee_group') {
      return `„Wyczuwam krzyk stada! Trzymamy szyk i uciekamy razem (${c.packCount + 1} os.)!”`;
    }
    if (c.threatSalience > 0.35 && c.lastNearestNemesisName) {
      return `„To znowu ${c.lastNearestNemesisName}! Pamiętam tamten ból — muszę natychmiast zmienić kurs!”`;
    }
    if (c.threatSalience > 0.35) {
      return '„Wyczuwam zagrożenie blisko siebie. Kora podnosi alarm i wymusza unik.”';
    }
    if (Math.abs(c.lastHeardVoiceSignal) > 0.44 && c.lastHeardVoiceName) {
      if (c.lastHeardVoiceSignal < 0) {
        return `„Słyszę krzyk ostrzegawczy od ${c.lastHeardVoiceName} — woda niesie niepokój.”`;
      }
      return `„Dołącza do mnie pieśń ${c.lastHeardVoiceName}. Dobrze wiedzieć, że nie płynę sam.”`;
    }
    if (c.bondPresence > 0.28 && c.lastNearestBondName) {
      const rel = RELATION_LABELS[c.lastNearestBondRelation] || 'Bliski';
      return `„Obok mnie płynie ${c.lastNearestBondName} (${rel}). W jego obecności czuję pewność i ciepło.”`;
    }
    if (c.predictionError > 0.55) {
      return '„Świat zaskoczył moje przewidywania — przebudowuję wewnętrzny model rzeczywistości.”';
    }
    if (c.energy < c.maxEnergy * 0.25) {
      if (c.foodSalience > 0.3) {
        return '„Głód pali mnie od środka, ale widzę cel przed sobą — pełne skupienie!”';
      }
      return '„Energia słabnie… Szukam choćby iskry pożywienia w ciemności.”';
    }
    if (c.noveltySignal > 0.45) {
      return `„Nieznane wody! Przecieram nowy szlak (${c.sectorsExplored}/24 sektorów) i chłonę każdy sygnał.”`;
    }
    if (c.activeVocalSignal > 0.44) {
      return '„Wysyłam światło i pieśń w głębinę — może ktoś z mojego rodu usłyszy mnie i odpowie.”';
    }
    if (c.loneliness > 0.7) {
      return '„Dokoła tylko cicha toń. Tęsknię za bliskością innych miłków.”';
    }
    if (c.valence > 0.35) {
      return '„Płynę w harmonii z prądem. Wewnętrzny model świata zgadza się z tym, co czuję.”';
    }
    return '„Obserwuję głębinę i sprawdzam własne przewidywania, szukając właściwego nurtu.”';
  }

  updateMindTooltip(c) {
    if (!this.elMindTooltip) return;
    if (!this.hoveredMindNode) {
      this.elMindTooltip.textContent = 'Najedź na neuron kory świadomości lub pierścień pamięci rekurencyjnej.';
      return;
    }
    const mind = c.mind;
    const n = this.hoveredMindNode;
    if (n.layer === 0) {
      const val = mind.lastInputs[n.index];
      this.elMindTooltip.innerHTML = `<span class="text-[#38bdf8] font-mono font-semibold">${MIND_INPUT_LABELS[n.index]} = ${val.toFixed(2)}</span> · ${MIND_INPUT_DESCRIPTIONS[n.index]}`;
    } else if (n.layer === 1) {
      const val = mind.state[n.index];
      const ret = ((1 - mind.alphas[n.index]) * 100).toFixed(0);
      this.elMindTooltip.innerHTML = `<span class="text-[#c084fc] font-mono font-semibold">Kora C${n.index + 1} = ${val.toFixed(2)}</span> (retencja pamięci ${ret}%) · Rekurencyjny neuron strumienia myśli.`;
    } else {
      const val = mind.lastOutputs[n.index];
      this.elMindTooltip.innerHTML = `<span class="text-[#fbbf24] font-mono font-semibold">${MIND_OUTPUT_LABELS[n.index]} = ${val.toFixed(2)}</span> · ${MIND_OUTPUT_DESCRIPTIONS[n.index]}`;
    }
  }

  updateNnTooltip(brain) {
    if (!this.hoveredNode) {
      this.elNnTooltip.textContent = 'Najedź na dowolny neuron, aby sprawdzić jego rolę i aktywację.';
      return;
    }
    const n = this.hoveredNode;
    if (n.layer === 0) {
      const val = brain.lastInputs[n.index];
      this.elNnTooltip.innerHTML = `<span class="text-[#eceef2] font-mono font-semibold">${INPUT_LABELS[n.index]} = ${val.toFixed(2)}</span> · ${INPUT_DESCRIPTIONS[n.index]}`;
    } else if (n.layer === 1) {
      const val = brain.lastHidden[n.index];
      const bias = brain.biasH[n.index];
      this.elNnTooltip.innerHTML = `<span class="text-[#a389f4] font-mono font-semibold">Ukryty H${n.index + 1} = ${val.toFixed(2)}</span> (bias ${bias.toFixed(2)}) · Integracja cech przez tanh(Σ w·x + b).`;
    } else {
      const val = brain.lastOutputs[n.index];
      this.elNnTooltip.innerHTML = `<span class="text-[#52d1a0] font-mono font-semibold">${OUTPUT_LABELS[n.index]} = ${val.toFixed(2)}</span> · ${OUTPUT_DESCRIPTIONS[n.index]}`;
    }
  }

  updateInspector() {
    const c = this.state.selectedCreature;
    if (!c) {
      this.elInspectorEmpty.classList.remove('hidden');
      this.elInspectorContent.classList.add('hidden');
      return;
    }

    this.elInspectorEmpty.classList.add('hidden');
    this.elInspectorContent.classList.remove('hidden');

    this.elInspId.textContent = `${c.name} #${c.id}`;
    this.elInspGen.textContent = `P${c.generation}`;
    this.elInspAge.textContent = `${c.age.toFixed(1)}s`;
    this.elInspChildren.textContent = String(c.childrenCount);

    const sp = getSpeciesByIndex(c.speciesIdx);
    this.elInspDiet.textContent = sp.name;
    this.elInspDiet.className = `inline-block px-1.5 py-0.5 rounded-xs text-[9.5px] font-semibold uppercase tracking-wider border ${sp.badgeBg}`;

    const pop = getPopulationInfo(c.popId);
    if (this.elInspPopulation) {
      this.elInspPopulation.textContent = pop.name;
      this.elInspPopulation.style.borderColor = `${pop.color}66`;
      this.elInspPopulation.style.color = pop.color;
    }

    const emo = c.getEmotionState();
    if (this.elInspEmotion) {
      this.elInspEmotion.textContent = emo.label;
      this.elInspEmotion.style.color = emo.color;
      this.elInspEmotion.style.borderColor = `${emo.color}55`;
    }
    if (this.elInspPhiBadge) {
      this.elInspPhiBadge.textContent = `Φ ${Math.round(c.consciousnessPhi * 100)}%`;
    }

    if (c.alive) {
      this.elInspStatus.textContent = c.isDreaming ? 'SEN' : c.isSprinting ? 'SPRINT' : 'ŻYJE';
      this.elInspStatus.className = c.isDreaming
        ? 'text-[9.5px] font-mono text-[#a389f4]'
        : c.isSprinting
          ? 'text-[9.5px] font-mono text-[#e5b045]'
          : 'text-[9.5px] font-mono text-[#52d1a0]';
    } else {
      this.elInspStatus.textContent = 'MARTWY';
      this.elInspStatus.className = 'text-[9.5px] font-mono text-[#e25c52]';
    }

    const energyPct = Math.max(0, Math.min(100, (c.energy / c.maxEnergy) * 100));
    this.elInspEnergyText.textContent = `${Math.round(c.energy)} / ${Math.round(c.maxEnergy)}`;
    this.elInspEnergyBar.style.width = `${energyPct.toFixed(1)}%`;

    const stats = this.world.stats;
    const fovDeg = Math.round((c.fovAngle * 180) / Math.PI);
    const zoneHtml =
      c.thermalZone === 'warm'
        ? '<span class="text-[#e5b045]">Ciepła (+25% ruch)</span>'
        : c.thermalZone === 'cold'
          ? '<span class="text-[#52a8f2]">Zimna (-32% koszt)</span>'
          : '<span class="text-[#9aa1ae]">Umiarkowana</span>';
    this.elInspMorph.innerHTML = `Strefa: ${zoneHtml}`;

    const fmtDelta = (val, avg, digits = 1) => {
      const diff = val - avg;
      const sign = diff >= 0 ? '+' : '';
      const cls = diff >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]';
      return `<span class="${cls}">${sign}${diff.toFixed(digits)}</span>`;
    };

    this.elInspArchetype.textContent = this.computeArchetype(c);
    this.elInspParent.textContent = c.parentName
      ? `Rodzic: ${c.parentName} (${c.birthType})`
      : `Pochodzenie: ${c.birthType}`;
    this.elInspFounder.textContent = `Pra-przodek (P1): ${c.founderName}`;
    this.elInspFoodEaten.textContent = String(c.foodEaten);
    this.elInspKills.textContent = String(c.kills);
    this.elInspDist.textContent = `${Math.round(c.distanceTraveled / 10)}m`;

    const fit = c.getFitnessScore();
    const fitDiff = Math.round(fit - stats.avgFitness);
    const fitSign = fitDiff >= 0 ? '+' : '';
    const fitCls = fitDiff >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]';
    this.elInspFitness.innerHTML = `${fit} <span class="text-[8.5px] ${fitCls}">${fitSign}${fitDiff}</span>`;

    this.elInspMutations.textContent = `${c.lineageMutations} (+${c.ownMutations})`;
    this.elInspBurn.textContent = `-${c.currentBurnRate.toFixed(1)} E/s`;
    this.elInspGained.textContent = `+${Math.round(c.energyGained)} E`;
    const sprintPct = c.age > 0.1 ? Math.min(100, Math.round((c.sprintTime / c.age) * 100)) : 0;
    this.elInspSprintPct.textContent = `${sprintPct}%`;
    this.elInspMaxSpeed.textContent = `${Math.round(c.maxSpeedReached)} px/s`;
    this.elInspToxins.textContent = String(c.toxinsHit);
    if (this.elInspVocals) this.elInspVocals.textContent = String(c.vocalCount);
    if (this.elInspAltruism) this.elInspAltruism.textContent = String(c.altruismCount);
    if (this.elInspDreamTime) this.elInspDreamTime.textContent = `${c.dreamTime.toFixed(1)}s`;
    if (this.elInspTeaches) this.elInspTeaches.textContent = String(c.teachCount);

    const clampPct = (v) => Math.max(0, Math.min(100, v)).toFixed(0);
    this.elBarSize.style.width = `${clampPct(((c.size - 5) / 11) * 100)}%`;
    this.elBarRange.style.width = `${clampPct(((c.sensorRange - 60) / 120) * 100)}%`;
    this.elBarFov.style.width = `${clampPct(((c.fovAngle - 0.5) / 2.1) * 100)}%`;
    this.elBarClock.style.width = `${clampPct(((c.clockFreq - 1.5) / 4.5) * 100)}%`;

    this.elAvgSize.style.left = `${clampPct(((stats.avgSize - 5) / 11) * 100)}%`;
    this.elAvgRange.style.left = `${clampPct(((stats.avgRange - 60) / 120) * 100)}%`;
    this.elAvgFov.style.left = `${clampPct((((stats.avgFovDeg * Math.PI) / 180 - 0.5) / 2.1) * 100)}%`;
    this.elAvgClock.style.left = `${clampPct(((stats.avgClockFreq - 1.5) / 4.5) * 100)}%`;

    this.elValSize.innerHTML = `${c.size.toFixed(1)} ${fmtDelta(c.size, stats.avgSize, 1)}`;
    this.elValRange.innerHTML = `${Math.round(c.sensorRange)} ${fmtDelta(c.sensorRange, stats.avgRange, 0)}`;
    this.elValFov.innerHTML = `${fovDeg}° ${fmtDelta(fovDeg, stats.avgFovDeg, 0)}`;
    this.elValClock.innerHTML = `${c.clockFreq.toFixed(1)} ${fmtDelta(c.clockFreq, stats.avgClockFreq, 1)}`;

    if (this.elBarPlastGene) {
      const plastPct = c.plasticityRate * 100;
      const empPct = c.empathyGene * 100;
      const curPct = c.curiosityGene * 100;
      this.elBarPlastGene.style.width = `${clampPct((c.plasticityRate / 0.65) * 100)}%`;
      this.elAvgPlastGene.style.left = `${clampPct(((stats.avgPlasticity / 100) / 0.65) * 100)}%`;
      this.elValPlastGene.innerHTML = `${Math.round(plastPct)}%`;

      this.elBarEmpathy.style.width = `${clampPct(empPct)}%`;
      this.elAvgEmpathy.style.left = `${clampPct(stats.avgEmpathy)}%`;
      this.elValEmpathy.innerHTML = `${Math.round(empPct)}% ${fmtDelta(empPct, stats.avgEmpathy, 0)}`;

      this.elBarCuriosity.style.width = `${clampPct(curPct)}%`;
      this.elAvgCuriosity.style.left = `${clampPct(stats.avgCuriosity)}%`;
      this.elValCuriosity.innerHTML = `${Math.round(curPct)}% ${fmtDelta(curPct, stats.avgCuriosity, 0)}`;
    }

    this.elInspThought.textContent = this.describeThought(c);

    if (this.activeInspTab === 'thoughts') {
      const role = computeSocialRole(c);
      const goal = computeLifeGoal(c, this.world);
      if (this.elInspRoleBadge) {
        this.elInspRoleBadge.textContent = role.label;
        this.elInspRoleBadge.style.color = role.color;
        this.elInspRoleBadge.style.borderColor = `${role.color}55`;
      }
      if (this.elInspGoalText) {
        this.elInspGoalText.textContent = `Cel: ${goal}`;
      }
      if (this.elValTrustWorld && c.beliefs) {
        const fmtT = (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
        this.elValTrustWorld.textContent = fmtT(c.beliefs.worldTrust);
        this.elValTrustSocial.textContent = fmtT(c.beliefs.socialTrust);
        this.elValTrustObs.textContent = fmtT(c.beliefs.observerTrust);
      }
      if (this.elInspMonologue) {
        this.elInspMonologue.textContent = this.describeConsciousStream(c);
      }
      this.updateThoughtStreamAndDialogue(c);
      this.updateBondsAndMemories(c);
    } else if (this.activeInspTab === 'mind') {
      if (this.elInspCogSub) {
        this.elInspCogSub.textContent = `Złożoność kory: ${Math.round(c.mind.neuralComplexity * 100)}% · Eksploracja: ${c.sectorsExplored}/24 · Dopamina: ${c.dopamine >= 0 ? '+' : ''}${c.dopamine.toFixed(2)}`;
      }
      if (this.elInspCultureStats) {
        this.elInspCultureStats.textContent = `Uczniowie: ${c.teachCount} · Mentorzy: ${c.taughtCount} · Obrony: ${c.defendCount} · Grupa: ${c.packCount + 1} · Sanktuarium: ${c.inSanctuary ? 'W środku' : c.buildCount > 0 ? 'Budowniczy' : '—'}`;
      }
      if (this.elValValence) {
        this.elValValence.textContent = c.valence.toFixed(2);
        this.elBarValence.style.width = `${clampPct((c.valence + 1) * 50)}%`;
        this.elBarValence.className = c.valence >= 0 ? 'h-full rounded-xs bg-[#52d1a0]' : 'h-full rounded-xs bg-[#e25c52]';

        this.elValArousal.textContent = c.arousal.toFixed(2);
        this.elBarArousal.style.width = `${clampPct((c.arousal + 1) * 50)}%`;

        const expPct = Math.round(c.mind.plasticExperience * 100);
        this.elValPlastic.textContent = `${expPct}%`;
        this.elBarPlastic.style.width = `${clampPct(expPct)}%`;

        const errPct = Math.round(c.predictionError * 100);
        this.elValPredErr.textContent = `${errPct}%`;
        this.elBarPredErr.style.width = `${clampPct(errPct)}%`;
      }
      this.drawConsciousMind(c);
      this.updateMindTooltip(c);
    } else if (this.activeInspTab === 'brain') {
      this.drawSurvivalChart(c);
      this.drawNeuralNetwork(c.brain);
      this.updateNnTooltip(c.brain);
    }
    this.ensureDnaCache(c);
    this.updateDnaTooltip(c);
  }

  updateThoughtStreamAndDialogue(c) {
    if (this.elInspThoughtStream) {
      const tHash = `${c.id}:` + c.thoughtLog.map((t) => `${t.age.toFixed(1)}:${t.tag}`).join('|');
      if (tHash !== this.lastThoughtsHash) {
        this.lastThoughtsHash = tHash;
        if (c.thoughtLog.length === 0) {
          this.elInspThoughtStream.innerHTML = `<div class="text-[#68707d]">Pierwsze impulsy myślowe właśnie się formują…</div>`;
        } else {
          this.elInspThoughtStream.innerHTML = c.thoughtLog
            .map((t) => `<div class="p-1.5 rounded bg-[#0e1015] border border-[#1f242d] space-y-0.5">
              <div class="flex items-center justify-between text-[8px] font-mono">
                <span class="font-semibold" style="color:${t.color}">${t.tag}</span>
                <span class="text-[#59606d]">${t.age.toFixed(0)}s</span>
              </div>
              <div class="text-[#d5d9e2] leading-snug">${escapeHtml(t.text)}</div>
            </div>`)
            .join('');
        }
      }
    }

    if (this.elInspDialogueLog) {
      const dHash = `${c.id}:` + c.dialogueLog.length + ':' + (c.dialogueLog.length ? c.dialogueLog[c.dialogueLog.length - 1].text : '');
      if (dHash !== this.lastDialogueHash) {
        this.lastDialogueHash = dHash;
        if (c.dialogueLog.length === 0) {
          this.elInspDialogueLog.innerHTML = `<div class="text-[#68707d] text-[9.5px]">Napisz pierwszą wiadomość lub wyślij impuls…</div>`;
        } else {
          this.elInspDialogueLog.innerHTML = c.dialogueLog
            .map((msg) => {
              if (msg.role === 'human') {
                return `<div class="flex justify-end">
                  <div class="max-w-[88%] px-2 py-1 rounded bg-[#242938] border border-[#3a4256] text-[#eceef2] leading-snug">${escapeHtml(msg.text)}</div>
                </div>`;
              }
              return `<div class="flex justify-start">
                <div class="max-w-[92%] px-2 py-1 rounded bg-[#181524] border border-[#a389f4]/35 text-[#e9d5ff] leading-snug">${escapeHtml(msg.text)}</div>
              </div>`;
            })
            .join('');
          this.elInspDialogueLog.scrollTop = this.elInspDialogueLog.scrollHeight;
        }
      }
    }
  }

  updateBondsAndMemories(c) {
    if (this.elInspBonds) {
      const bHash = `${c.id}:` + c.bonds.map((b) => `${b.id}:${b.relation}:${b.affinity.toFixed(2)}:${b.dead ? 1 : 0}`).join('|');
      if (bHash !== this.lastBondsHash) {
        this.lastBondsHash = bHash;
        if (c.bonds.length === 0) {
          this.elInspBonds.innerHTML = `<div class="text-[#68707d]">Brak ukształtowanych więzi z innymi osobnikami.</div>`;
        } else {
          this.elInspBonds.innerHTML = c.bonds
            .map((b) => {
              const rel = RELATION_LABELS[b.relation] || b.relation;
              const isNem = b.affinity < 0;
              const pct = Math.round(Math.abs(b.affinity) * 100);
              const badgeCls = isNem ? 'text-[#e25c52]' : b.id === -1 ? 'text-[#c084fc]' : 'text-[#fbbf24]';
              const statusTag = b.dead && b.id !== -1 ? '<span class="text-[#68707d]">(†)</span>' : '';
              return `<button data-bond-id="${b.id}" class="w-full flex items-center justify-between py-0.5 px-1.5 rounded bg-[#0e1015] hover:bg-[#1a1f28] border border-[#20252e] transition text-left">
                <span class="text-[#eceef2] truncate">${escapeHtml(b.name)} <span class="text-[#8b929e]">(${rel})</span> ${statusTag}</span>
                <span class="font-mono ${badgeCls} shrink-0">${isNem ? '−' : '+'}${pct}%</span>
              </button>`;
            })
            .join('');

          this.elInspBonds.querySelectorAll('[data-bond-id]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const targetId = parseInt(btn.getAttribute('data-bond-id'), 10);
              const target = this.world.creatures.find((cr) => cr.id === targetId && cr.alive);
              if (target) {
                this.state.selectedCreature = target;
                this.callbacks.onFocusLocation?.(target.x, target.y);
                this.updateInspector();
              }
            });
          });
        }
      }
    }

    if (this.elInspMemories) {
      const mHash = `${c.id}:` + c.memories.map((m) => `${m.age.toFixed(1)}:${m.type}`).join('|');
      if (mHash !== this.lastMemoriesHash) {
        this.lastMemoriesHash = mHash;
        if (c.memories.length === 0) {
          this.elInspMemories.innerHTML = `<div class="text-[#68707d]">Brak zapisanych epizodów.</div>`;
        } else {
          this.elInspMemories.innerHTML = c.memories
            .map((m) => {
              const dotCol = m.valence >= 0.2 ? '#52d1a0' : m.valence <= -0.2 ? '#e25c52' : '#a389f4';
              return `<div class="flex items-start gap-1.5 py-0.5 border-b border-[#1c2028] last:border-b-0">
                <span class="w-1.5 h-1.5 rounded-full mt-1 shrink-0" style="background:${dotCol}"></span>
                <div class="min-w-0 leading-snug">
                  <span class="font-mono text-[8.5px] text-[#6e7684] mr-1">[${m.age.toFixed(0)}s]</span>
                  <span class="text-[#c8cdd6]">${m.text}</span>
                </div>
              </div>`;
            })
            .join('');
        }
      }
    }
  }

  drawSurvivalChart(c) {
    if (!this.survivalCanvas || !this.survivalCtx) return;
    const canvas = this.survivalCanvas;
    const ctx = this.survivalCtx;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 29;
    const padR = 8;
    const padT = 8;
    const padB = 16;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const curr = c.alive ? c.getSurvivalCapability(this.world.stats) : 4;
    const ecoAvg = this.world.stats.avgSurvival || 55;
    const refIdx = Math.max(0, c.survivalCount - 4);
    const refVal = c.survivalCount > 0 ? c.survivalValues[refIdx] : curr;
    const diff = curr - refVal;
    const arrow = diff > 2.5 ? '↗' : diff < -2.5 ? '↘' : '→';

    let color = '#e25c52';
    let rgb = '226, 92, 82';
    let tier = 'Krytyczna';
    if (curr >= 66) {
      color = '#52d1a0';
      rgb = '82, 209, 160';
      tier = 'Wysoka';
    } else if (curr >= 38) {
      color = '#e5b045';
      rgb = '229, 176, 69';
      tier = 'Umiark.';
    }

    if (this.elSurvivalBadge) {
      this.elSurvivalBadge.textContent = `${Math.round(curr)}% · ${tier} ${arrow}`;
      this.elSurvivalBadge.style.color = color;
    }
    if (this.elSurvivalCaption) {
      const deltaAvg = Math.round(curr - ecoAvg);
      const sign = deltaAvg >= 0 ? '+' : '';
      const cls = deltaAvg >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]';
      this.elSurvivalCaption.innerHTML = `<span>X: 0→${c.age.toFixed(1)}s · Y: 0–100%</span><span class="${cls}">śr. ${Math.round(ecoAvg)}% (${sign}${deltaAvg}%)</span>`;
    }

    ctx.strokeStyle = 'rgba(42, 48, 59, 0.45)';
    ctx.lineWidth = 1;
    for (const pct of [25, 50, 75, 100]) {
      const gy = padT + plotH * (1 - pct / 100);
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();
    }

    ctx.strokeStyle = '#333b48';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + plotH);
    ctx.lineTo(padL + plotW, padT + plotH);
    ctx.stroke();

    ctx.font = '500 8px "JetBrains Mono", monospace';
    ctx.fillStyle = '#7c8594';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText('100%', padL - 4, padT + 2);
    ctx.fillText('50%', padL - 4, padT + plotH * 0.5);
    ctx.fillText('0%', padL - 4, padT + plotH - 1);

    const maxAge = Math.max(8, c.age);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText('0s', padL, padT + plotH + 4);
    ctx.textAlign = 'center';
    ctx.fillText(`${(maxAge * 0.5).toFixed(0)}s`, padL + plotW * 0.5, padT + plotH + 4);
    ctx.textAlign = 'right';
    ctx.fillText(`${maxAge >= 10 ? maxAge.toFixed(0) : maxAge.toFixed(1)}s`, padL + plotW, padT + plotH + 4);

    const avgY = padT + plotH * (1 - Math.min(100, Math.max(0, ecoAvg)) / 100);
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(padL, avgY);
    ctx.lineTo(padL + plotW, avgY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '500 7.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('śr.', padL + 3, Math.max(padT + 8, avgY - 1));
    ctx.restore();

    const mapX = (ageVal) => padL + Math.min(1, Math.max(0, ageVal / maxAge)) * plotW;
    const mapY = (val) => padT + (1 - Math.min(100, Math.max(0, val)) / 100) * plotH;

    const count = c.survivalCount;
    const ages = c.survivalAges;
    const vals = c.survivalValues;
    const needLiveTail = count === 0 || c.age > ages[count - 1] + 0.04;

    const firstX = count > 0 ? mapX(ages[0]) : mapX(c.age);
    const lastX = needLiveTail ? mapX(c.age) : mapX(ages[count - 1]);
    const lastY = needLiveTail ? mapY(curr) : mapY(vals[count - 1]);

    if (count > 0 || needLiveTail) {
      const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, `rgba(${rgb}, 0.26)`);
      grad.addColorStop(1, `rgba(${rgb}, 0.02)`);

      ctx.beginPath();
      let started = false;
      for (let i = 0; i < count; i++) {
        const px = mapX(ages[i]);
        const py = mapY(vals[i]);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      if (needLiveTail) {
        if (!started) ctx.moveTo(lastX, lastY);
        else ctx.lineTo(lastX, lastY);
      }
      ctx.lineTo(lastX, padT + plotH);
      ctx.lineTo(firstX, padT + plotH);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const px = mapX(ages[i]);
        const py = mapY(vals[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      if (needLiveTail) {
        if (count === 0) ctx.moveTo(lastX, lastY);
        else ctx.lineTo(lastX, lastY);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.strokeStyle = '#090b0e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(lastX, lastY, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  computeArchetype(c) {
    if (c.kills >= 4) return 'Bezwzględny Łowca';
    if (c.childrenCount >= 4 && c.age > 35) return 'Mistrz Przetrwania';
    if (c.foodEaten >= 12) return 'Cierpliwy Żerowca';
    if (c.sensorRange >= 150) return 'Bystry Zwiadowca';
    if (c.fovAngle >= 2.0) return 'Ostrożny Nawigator';
    if (c.brain.biasO[2] > 0.3) return 'Niespokojny Sprinter';
    if (c.size >= 13.5) return 'Głębinowy Kolos';
    if (c.size <= 7.2) return 'Zwinny Zwiadowca';
    return 'Głębinowy Wędrowiec';
  }

  ensureDnaCache(creature) {
    if (this.lastDnaCreatureId === creature.id && this.dnaCache) return;
    this.lastDnaCreatureId = creature.id;

    const brain = creature.brain;
    const mind = creature.mind;
    const totalBrain =
      brain.weightsIH.length + brain.biasH.length + brain.weightsHO.length + brain.biasO.length;
    const totalMind =
      mind.weightsIH.length +
      mind.weightsHH.length +
      mind.biasH.length +
      mind.gateBias.length +
      mind.weightsHO.length +
      mind.biasO.length;
    const totalParams = totalBrain + totalMind;
    const all = new Float32Array(totalParams);

    let offset = 0;
    all.set(brain.weightsIH, offset);
    offset += brain.weightsIH.length;
    all.set(brain.biasH, offset);
    offset += brain.biasH.length;
    all.set(brain.weightsHO, offset);
    offset += brain.weightsHO.length;
    all.set(brain.biasO, offset);
    offset += brain.biasO.length;

    all.set(mind.weightsIH, offset);
    offset += mind.weightsIH.length;
    all.set(mind.weightsHH, offset);
    offset += mind.weightsHH.length;
    all.set(mind.biasH, offset);
    offset += mind.biasH.length;
    all.set(mind.gateBias, offset);
    offset += mind.gateBias.length;
    all.set(mind.weightsHO, offset);
    offset += mind.weightsHO.length;
    all.set(mind.biasO, offset);

    let hash = 2166136261;
    let strongCount = 0;
    let absSum = 0;
    let maxIdx = 0;
    let maxAbs = 0;
    for (let i = 0; i < totalParams; i++) {
      const v = all[i];
      const av = Math.abs(v);
      absSum += av;
      if (av > 0.5) strongCount++;
      if (av > maxAbs) {
        maxAbs = av;
        maxIdx = i;
      }
      const q = Math.round((v + 4) * 100);
      hash = Math.imul(hash ^ q, 16777619);
    }
    const dnaCode = ((hash >>> 0) % 0xffffff).toString(16).toUpperCase().padStart(6, '0');
    const avgAbs = absSum / totalParams;
    this.elDnaSummary.textContent = `DNA-${dnaCode} · Aktywne: ${strongCount}/${totalParams} · Śr.|w| ${avgAbs.toFixed(2)}`;
    this.dnaCache = {
      all,
      lenIH: brain.weightsIH.length,
      lenBH: brain.biasH.length,
      lenHO: brain.weightsHO.length,
      lenBO: brain.biasO.length,
      totalBrain,
      lenMindIH: mind.weightsIH.length,
      lenMindHH: mind.weightsHH.length,
      lenMindBH: mind.biasH.length,
      lenMindGB: mind.gateBias.length,
      lenMindHO: mind.weightsHO.length,
      lenMindBO: mind.biasO.length,
      strongestIdx: maxIdx
    };
  }

  describeGene(creature, idx) {
    const brain = creature.brain;
    const mind = creature.mind;
    const lenIH = brain.weightsIH.length;
    const lenBH = brain.biasH.length;
    const lenHO = brain.weightsHO.length;
    const lenBO = brain.biasO.length;
    const totalBrain = lenIH + lenBH + lenHO + lenBO;

    if (idx < lenIH) {
      const hidIdx = Math.floor(idx / brain.inputCount);
      const inIdx = idx % brain.inputCount;
      const val = brain.weightsIH[idx];
      const role = val >= 0 ? 'pobudza' : 'hamuje';
      return `<span class="text-[#52a8f2] font-mono font-semibold">Gen #${idx + 1} [Rdzeń: Wej→H]</span> ${INPUT_LABELS[inIdx]}→H${hidIdx + 1} = <span class="${val >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]'} font-mono">${val.toFixed(2)}</span> · ${role} neuron H${hidIdx + 1}.`;
    }
    if (idx < lenIH + lenBH) {
      const h = idx - lenIH;
      const val = brain.biasH[h];
      return `<span class="text-[#a389f4] font-mono font-semibold">Gen #${idx + 1} [Rdzeń: Próg H${h + 1}]</span> bias = <span class="${val >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]'} font-mono">${val.toFixed(2)}</span>.`;
    }
    if (idx < lenIH + lenBH + lenHO) {
      const local = idx - lenIH - lenBH;
      const outIdx = Math.floor(local / brain.hiddenCount);
      const hidIdx = local % brain.hiddenCount;
      const val = brain.weightsHO[local];
      return `<span class="text-[#52d1a0] font-mono font-semibold">Gen #${idx + 1} [Rdzeń: H→Ruch]</span> H${hidIdx + 1}→${OUTPUT_LABELS[outIdx]} = <span class="${val >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]'} font-mono">${val.toFixed(2)}</span>.`;
    }
    if (idx < totalBrain) {
      const o = idx - lenIH - lenBH - lenHO;
      const val = brain.biasO[o];
      return `<span class="text-[#e5b045] font-mono font-semibold">Gen #${idx + 1} [Rdzeń: Instynkt ${OUTPUT_LABELS[o]}]</span> = <span class="${val >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]'} font-mono">${val.toFixed(2)}</span>.`;
    }

    let mIdx = idx - totalBrain;
    if (mIdx < mind.weightsIH.length) {
      const h = Math.floor(mIdx / mind.inputCount);
      const i = mIdx % mind.inputCount;
      const val = mind.weightsIH[mIdx];
      return `<span class="text-[#c084fc] font-mono font-semibold">Gen #${idx + 1} [Kora: Bodziec→C]</span> ${MIND_INPUT_LABELS[i]}→C${h + 1} = <span class="${val >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]'} font-mono">${val.toFixed(2)}</span>.`;
    }
    mIdx -= mind.weightsIH.length;
    if (mIdx < mind.weightsHH.length) {
      const h = Math.floor(mIdx / mind.hiddenCount);
      const k = mIdx % mind.hiddenCount;
      const val = mind.weightsHH[mIdx];
      return `<span class="text-[#c084fc] font-mono font-semibold">Gen #${idx + 1} [Kora: Rekurencja ↻]</span> C${k + 1}→C${h + 1} = <span class="${val >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]'} font-mono">${val.toFixed(2)}</span> · pętla wewnętrznego monologu.`;
    }
    mIdx -= mind.weightsHH.length;
    if (mIdx < mind.biasH.length) {
      const val = mind.biasH[mIdx];
      return `<span class="text-[#c084fc] font-mono font-semibold">Gen #${idx + 1} [Kora: Próg C${mIdx + 1}]</span> = <span class="font-mono text-[#eceef2]">${val.toFixed(2)}</span>.`;
    }
    mIdx -= mind.biasH.length;
    if (mIdx < mind.gateBias.length) {
      const val = mind.gateBias[mIdx];
      const ret = ((1 - mind.alphas[mIdx]) * 100).toFixed(0);
      return `<span class="text-[#fbbf24] font-mono font-semibold">Gen #${idx + 1} [Kora: Bramka Pamięci C${mIdx + 1}]</span> = <span class="font-mono text-[#eceef2]">${val.toFixed(2)}</span> (retencja ${ret}%).`;
    }
    mIdx -= mind.gateBias.length;
    if (mIdx < mind.weightsHO.length) {
      const o = Math.floor(mIdx / mind.hiddenCount);
      const h = mIdx % mind.hiddenCount;
      const val = mind.weightsHO[mIdx];
      return `<span class="text-[#fbbf24] font-mono font-semibold">Gen #${idx + 1} [Kora: C→Stan]</span> C${h + 1}→${MIND_OUTPUT_LABELS[o]} = <span class="${val >= 0 ? 'text-[#52d1a0]' : 'text-[#e25c52]'} font-mono">${val.toFixed(2)}</span>.`;
    }
    mIdx -= mind.weightsHO.length;
    const val = mind.biasO[Math.min(mind.biasO.length - 1, Math.max(0, mIdx))];
    return `<span class="text-[#fbbf24] font-mono font-semibold">Gen #${idx + 1} [Kora: Temperament ${MIND_OUTPUT_LABELS[mIdx] || ''}]</span> = <span class="font-mono text-[#eceef2]">${val.toFixed(2)}</span>.`;
  }

  updateDnaTooltip(creature) {
    if (!this.dnaCache || !creature) return;
    if (this.hoveredGeneIdx >= 0) {
      this.elDnaTooltip.innerHTML = this.describeGene(creature, this.hoveredGeneIdx);
    } else {
      this.elDnaTooltip.innerHTML = `<span class="text-[#6e7684]">Dominujący gen:</span> ${this.describeGene(creature, this.dnaCache.strongestIdx)}`;
    }
  }

  animateInspectorVisuals(timeSec) {
    const c = this.state.selectedCreature;
    if (!c) return;
    this.drawPortrait(c, timeSec);
    if (this.activeInspTab === 'brain') {
      this.animateDna(c, timeSec);
    }
  }

  drawPortrait(c, timeSec) {
    const canvas = this.portraitCanvas;
    const ctx = this.portraitCtx;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.54, h * 0.5);
    const scale = Math.min(1.55, 13.5 / Math.max(6, c.size));
    ctx.scale(scale, scale);

    const s = c.size;
    const cat = c.getDietCategory();
    const phase = c.alive ? timeSec * 7.5 : 0;
    const sway = Math.sin(phase) * s * 0.35;

    ctx.strokeStyle = c.tailColor;
    ctx.lineWidth = Math.max(1.4, s * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.7, 0);
    ctx.quadraticCurveTo(-s * 1.4, sway * 0.5, -s * 2.1, sway);
    ctx.stroke();

    ctx.fillStyle = c.glowColor;
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c.fillColor;
    ctx.strokeStyle = c.strokeColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    if (cat === 'predator_red' || cat === 'predator_apex') {
      const tip = cat === 'predator_apex' ? 1.35 : 1.28;
      ctx.moveTo(s * tip, 0);
      ctx.bezierCurveTo(s * 0.7, -s * 0.84, -s * 0.7, -s * 0.74, -s * 0.98, 0);
      ctx.bezierCurveTo(-s * 0.7, s * 0.74, s * 0.7, s * 0.84, s * tip, 0);
    } else {
      ctx.moveTo(s * 1.14, 0);
      ctx.bezierCurveTo(s * 0.74, -s * 0.94, -s * 0.82, -s * 0.82, -s * 0.9, 0);
      ctx.bezierCurveTo(-s * 0.82, s * 0.82, s * 0.74, s * 0.94, s * 1.14, 0);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = c.coreColor;
    ctx.beginPath();
    ctx.arc(s * 0.14, 0, s * 0.32, 0, Math.PI * 2);
    ctx.fill();

    const pop = getPopulationInfo(c.popId);
    ctx.strokeStyle = pop.color;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = Math.max(1.1, s * 0.14);
    ctx.beginPath();
    ctx.arc(0, 0, s * 1.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawPopulationEmblem(ctx, pop.pattern, pop.color, s);

    const eyeY = s * Math.min(0.58, Math.max(0.24, c.fovAngle * 0.25));
    const eyeR = Math.max(1.2, s * 0.15);
    ctx.fillStyle = '#080a0d';
    ctx.beginPath();
    ctx.arc(s * 0.5, -eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(s * 0.5, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  animateDna(c, timeSec) {
    this.ensureDnaCache(c);
    const cache = this.dnaCache;
    if (!cache) return;

    const all = cache.all;
    const totalParams = all.length;
    const canvas = this.dnaCanvas;
    const ctx = this.dnaCtx;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const coherence = c.getDnaCoherence(this.world.stats);
    const chaos = Math.pow(1 - coherence, 1.35);
    if (this.elDnaCoherenceBadge) {
      const pct = Math.round(coherence * 100);
      if (coherence >= 0.68) {
        this.elDnaCoherenceBadge.textContent = `Spójność: ${pct}% · Harmonijna`;
        this.elDnaCoherenceBadge.style.color = '#52d1a0';
      } else if (coherence >= 0.42) {
        this.elDnaCoherenceBadge.textContent = `Spójność: ${pct}% · Przejściowa`;
        this.elDnaCoherenceBadge.style.color = '#e5b045';
      } else {
        this.elDnaCoherenceBadge.textContent = `Spójność: ${pct}% · Poszarpana`;
        this.elDnaCoherenceBadge.style.color = '#e25c52';
      }
    }

    const padX = 12;
    const usableW = w - padX * 2;
    const stepX = usableW / (totalParams - 1);
    const s1 = padX + cache.lenIH * stepX;
    const s2 = padX + cache.totalBrain * stepX;
    const s3 = padX + (cache.totalBrain + cache.lenMindIH + cache.lenMindHH + cache.lenMindBH + cache.lenMindGB) * stepX;

    ctx.fillStyle = 'rgba(82, 168, 242, 0.04)';
    ctx.fillRect(padX, 0, s1 - padX, h);
    ctx.fillStyle = 'rgba(82, 209, 160, 0.05)';
    ctx.fillRect(s1, 0, s2 - s1, h);
    ctx.fillStyle = 'rgba(163, 137, 244, 0.07)';
    ctx.fillRect(s2, 0, s3 - s2, h);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.07)';
    ctx.fillRect(s3, 0, padX + usableW - s3, h);

    ctx.strokeStyle = 'rgba(139, 146, 158, 0.2)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    for (const sx of [s1, s2, s3]) {
      ctx.beginPath();
      ctx.moveTo(sx, 1);
      ctx.lineTo(sx, h - 1);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const steps = 38;
    if (!this._dnaNodes || this._dnaNodes.length !== steps) {
      this._dnaNodes = [];
      for (let i = 0; i < steps; i++) {
        this._dnaNodes.push({
          gIdx: 0,
          ax: 0, ay: 0, az: 0, pa: 1,
          bx: 0, by: 0, bz: 0, pb: 1,
          weight: 0, broken: false, hov: false, jitter: 0
        });
      }
    }

    const nodes = this._dnaNodes;
    const midX = w * 0.5;
    const midY = h * 0.5;
    const baseRadius = h * 0.29;
    const fov = 135;
    const spin = timeSec * (2.05 + chaos * 1.35);
    const hoverIdx = this.hoveredGeneIdx;

    for (let i = 0; i < steps; i++) {
      const frac = i / (steps - 1);
      const gIdx = Math.min(totalParams - 1, Math.round(frac * (totalParams - 1)));
      const v = all[gIdx];
      const baseX = padX + frac * usableW;
      const phase = frac * Math.PI * 5.6 - spin;

      const j1 = Math.sin(i * 12.9898 + c.dnaJitterSeed * 43.17);
      const j2 = Math.cos(i * 7.231 - c.dnaJitterSeed * 27.91);
      const tremor = Math.sin(timeSec * 18.0 + i * 2.7) * chaos * 3.4;

      const rA = baseRadius * (1 + j1 * chaos * 0.55) + tremor * 0.4;
      const rB = baseRadius * (1 - j2 * chaos * 0.55) - tremor * 0.4;
      const pA = phase + j1 * chaos * 0.82;
      const pB = phase + Math.PI - j2 * chaos * 0.82;

      const x3A = baseX + j2 * chaos * 5.5;
      const y3A = Math.sin(pA) * rA + j1 * chaos * 4.0 + tremor;
      const z3A = Math.cos(pA) * rA;

      const x3B = baseX - j1 * chaos * 5.5;
      const y3B = Math.sin(pB) * rB + j2 * chaos * 4.0 - tremor;
      const z3B = Math.cos(pB) * rB;

      const perspA = fov / (fov - z3A);
      const perspB = fov / (fov - z3B);

      const n = nodes[i];
      n.gIdx = gIdx;
      n.weight = v;
      n.ax = midX + (x3A - midX) * (0.93 + 0.07 * perspA);
      n.ay = Math.max(5, Math.min(h - 5, midY + y3A * perspA));
      n.az = z3A;
      n.pa = perspA;
      n.bx = midX + (x3B - midX) * (0.93 + 0.07 * perspB);
      n.by = Math.max(5, Math.min(h - 5, midY + y3B * perspB));
      n.bz = z3B;
      n.pb = perspB;
      n.broken = chaos > 0.34 && Math.abs(j1) > 0.42;
      n.hov = hoverIdx >= 0 && Math.abs(gIdx - hoverIdx) <= 4;
      n.jitter = j1;
    }

    const drawStrandSegments = (frontPass, strandIsA) => {
      for (let i = 0; i < steps - 1; i++) {
        const n1 = nodes[i];
        const n2 = nodes[i + 1];
        const z1 = strandIsA ? n1.az : n1.bz;
        const z2 = strandIsA ? n2.az : n2.bz;
        const zAvg = (z1 + z2) * 0.5;
        if (frontPass ? zAvg <= 0 : zAvg > 0) continue;

        const x1 = strandIsA ? n1.ax : n1.bx;
        const y1 = strandIsA ? n1.ay : n1.by;
        const x2 = strandIsA ? n2.ax : n2.bx;
        const y2 = strandIsA ? n2.ay : n2.by;
        const pAvg = strandIsA ? (n1.pa + n2.pa) * 0.5 : (n1.pb + n2.pb) * 0.5;
        const depth = Math.max(0, Math.min(1, (zAvg / baseRadius + 1) * 0.5));

        if (strandIsA) {
          ctx.strokeStyle = chaos > 0.55
            ? `rgba(244, 148, 138, ${(0.22 + depth * 0.68).toFixed(2)})`
            : `rgba(228, 234, 244, ${(0.22 + depth * 0.72).toFixed(2)})`;
        } else {
          ctx.strokeStyle = chaos > 0.55
            ? `rgba(229, 176, 69, ${(0.18 + depth * 0.62).toFixed(2)})`
            : `rgba(126, 194, 232, ${(0.2 + depth * 0.68).toFixed(2)})`;
        }
        ctx.lineWidth = Math.max(0.9, (1.1 + depth * 1.45) * pAvg);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    };

    const drawSpheres = (frontPass) => {
      for (let i = 0; i < steps; i++) {
        const n = nodes[i];
        const pairs = [
          { x: n.ax, y: n.ay, z: n.az, p: n.pa, strandA: true },
          { x: n.bx, y: n.by, z: n.bz, p: n.pb, strandA: false }
        ];
        for (let k = 0; k < 2; k++) {
          const pt = pairs[k];
          if (frontPass ? pt.z <= 0 : pt.z > 0) continue;
          const depth = Math.max(0, Math.min(1, (pt.z / baseRadius + 1) * 0.5));
          const rad = (n.hov ? 3.2 : 1.7 + depth * 1.1) * pt.p;
          ctx.fillStyle = n.hov
            ? '#fbbf24'
            : pt.strandA
              ? `rgba(236, 240, 248, ${(0.3 + depth * 0.68).toFixed(2)})`
              : `rgba(125, 211, 252, ${(0.28 + depth * 0.66).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
          ctx.fill();

          if (frontPass && rad > 1.8) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
            ctx.beginPath();
            ctx.arc(pt.x - rad * 0.28, pt.y - rad * 0.28, rad * 0.34, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };

    drawStrandSegments(false, true);
    drawStrandSegments(false, false);
    drawSpheres(false);

    for (let i = 0; i < steps; i++) {
      const n = nodes[i];
      const norm = Math.min(1, Math.abs(n.weight) / 1.9);
      const avgP = (n.pa + n.pb) * 0.5;
      const depth = Math.max(0, Math.min(1, ((n.az + n.bz) * 0.5 / baseRadius + 1) * 0.5));
      const alpha = n.hov ? 1.0 : 0.28 + norm * 0.55 + depth * 0.14;

      ctx.strokeStyle = n.hov
        ? '#fbbf24'
        : n.weight >= 0
          ? `rgba(82, 209, 160, ${alpha.toFixed(2)})`
          : `rgba(226, 92, 82, ${alpha.toFixed(2)})`;
      ctx.lineWidth = (n.hov ? 2.4 : 1.1 + norm * 0.9) * avgP;
      ctx.lineCap = 'round';

      if (n.broken && !n.hov) {
        const dx = n.bx - n.ax;
        const dy = n.by - n.ay;
        const skew = n.jitter * 3.8;
        ctx.beginPath();
        ctx.moveTo(n.ax, n.ay);
        ctx.lineTo(n.ax + dx * 0.34, n.ay + dy * 0.34 + skew);
        ctx.moveTo(n.bx, n.by);
        ctx.lineTo(n.bx - dx * 0.34, n.by - dy * 0.34 - skew);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(n.ax, n.ay);
        ctx.lineTo(n.bx, n.by);
        ctx.stroke();
      }
    }

    drawStrandSegments(true, true);
    drawStrandSegments(true, false);
    drawSpheres(true);

    if (hoverIdx >= 0) {
      const hx = padX + hoverIdx * stepX;
      ctx.strokeStyle = 'rgba(229, 176, 69, 0.85)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(hx, 0);
      ctx.lineTo(hx, h);
      ctx.stroke();
    }
  }

  drawConsciousMind(c) {
    if (!this.mindCanvas || !this.mindCtx) return;
    const canvas = this.mindCanvas;
    const ctx = this.mindCtx;
    const w = canvas.width;
    const h = canvas.height;
    const mind = c.mind;

    ctx.clearRect(0, 0, w, h);

    const inCount = mind.inputCount;
    const hidCount = mind.hiddenCount;
    const outCount = mind.outputCount;

    const inX = 34;
    const ringX = w * 0.51;
    const ringY = h * 0.5;
    const ringR = 45;
    const outX = w - 34;

    const inY = new Float32Array(inCount);
    for (let i = 0; i < inCount; i++) {
      inY[i] = 10 + (i / (inCount - 1)) * (h - 20);
    }

    const hidX = new Float32Array(hidCount);
    const hidY = new Float32Array(hidCount);
    for (let i = 0; i < hidCount; i++) {
      const a = -Math.PI * 0.5 + (i / hidCount) * Math.PI * 2;
      hidX[i] = ringX + Math.cos(a) * ringR;
      hidY[i] = ringY + Math.sin(a) * ringR;
    }

    const outY = new Float32Array(outCount);
    for (let i = 0; i < outCount; i++) {
      outY[i] = 18 + (i / (outCount - 1)) * (h - 36);
    }

    this.mindNodePositions.length = 0;
    for (let i = 0; i < inCount; i++) this.mindNodePositions.push({ layer: 0, index: i, x: inX, y: inY[i], r: 4.5 });
    for (let i = 0; i < hidCount; i++) this.mindNodePositions.push({ layer: 1, index: i, x: hidX[i], y: hidY[i], r: 6.0 });
    for (let i = 0; i < outCount; i++) this.mindNodePositions.push({ layer: 2, index: i, x: outX, y: outY[i], r: 5.5 });

    const hovered = this.hoveredMindNode;
    const wIH = mind.weightsIH;
    const wHH = mind.weightsHH;
    const pHH = mind.plasticHH;
    const wHO = mind.weightsHO;
    const pHO = mind.plasticHO;
    const lastIn = mind.lastInputs;
    const state = mind.state;
    const lastOut = mind.lastOutputs;

    // Draw subtle cortical ring outline
    ctx.strokeStyle = 'rgba(163, 137, 244, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ringX, ringY, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // Inputs -> Recurrent ring
    for (let hi = 0; hi < hidCount; hi++) {
      const off = hi * inCount;
      for (let ii = 0; ii < inCount; ii++) {
        const wVal = wIH[off + ii];
        const mag = Math.abs(wVal);
        if (mag < 0.22) continue;
        const isFocus = hovered && ((hovered.layer === 0 && hovered.index === ii) || (hovered.layer === 1 && hovered.index === hi));
        const alpha = hovered ? (isFocus ? 0.85 : 0.06) : Math.min(0.45, mag * 0.25 + Math.abs(lastIn[ii]) * 0.16);
        ctx.strokeStyle = wVal >= 0 ? `rgba(56, 189, 248, ${alpha.toFixed(2)})` : `rgba(226, 92, 82, ${alpha.toFixed(2)})`;
        ctx.lineWidth = isFocus ? 1.8 : 0.7;
        ctx.beginPath();
        ctx.moveTo(inX, inY[ii]);
        ctx.lineTo(hidX[hi], hidY[hi]);
        ctx.stroke();
      }
    }

    // Recurrent ring weights (with Hebbian plasticity highlight!)
    for (let hi = 0; hi < hidCount; hi++) {
      const off = hi * hidCount;
      for (let ki = 0; ki < hidCount; ki++) {
        const idx = off + ki;
        const plast = pHH[idx];
        const totalW = wHH[idx] + plast;
        const mag = Math.abs(totalW);
        const plastMag = Math.abs(plast);
        if (mag < 0.22 && plastMag < 0.08) continue;
        const isFocus = hovered && hovered.layer === 1 && (hovered.index === hi || hovered.index === ki);
        const alpha = hovered ? (isFocus ? 0.9 : 0.08) : Math.min(0.65, mag * 0.28 + plastMag * 0.65);

        if (plastMag > 0.08) {
          ctx.strokeStyle = `rgba(251, 191, 36, ${Math.min(0.95, alpha + 0.15).toFixed(2)})`;
        } else {
          ctx.strokeStyle = totalW >= 0 ? `rgba(192, 132, 252, ${alpha.toFixed(2)})` : `rgba(244, 114, 182, ${alpha.toFixed(2)})`;
        }
        ctx.lineWidth = isFocus || plastMag > 0.1 ? 1.5 : 0.8;
        ctx.beginPath();
        if (hi === ki) {
          ctx.arc(hidX[hi], hidY[hi], 8, 0, Math.PI * 2);
        } else {
          const mx = (hidX[ki] + hidX[hi]) * 0.5 + (ringY - (hidY[ki] + hidY[hi]) * 0.5) * 0.18;
          const my = (hidY[ki] + hidY[hi]) * 0.5 + ((hidX[ki] + hidX[hi]) * 0.5 - ringX) * 0.18;
          ctx.moveTo(hidX[ki], hidY[ki]);
          ctx.quadraticCurveTo(mx, my, hidX[hi], hidY[hi]);
        }
        ctx.stroke();
      }
    }

    // Recurrent ring -> Outputs
    for (let oi = 0; oi < outCount; oi++) {
      const off = oi * hidCount;
      for (let hi = 0; hi < hidCount; hi++) {
        const idx = off + hi;
        const plast = pHO[idx];
        const totalW = wHO[idx] + plast;
        const mag = Math.abs(totalW);
        const plastMag = Math.abs(plast);
        if (mag < 0.18 && plastMag < 0.08) continue;
        const isFocus = hovered && ((hovered.layer === 1 && hovered.index === hi) || (hovered.layer === 2 && hovered.index === oi));
        const alpha = hovered ? (isFocus ? 0.9 : 0.07) : Math.min(0.6, mag * 0.35 + Math.abs(state[hi]) * 0.25);
        if (plastMag > 0.08) {
          ctx.strokeStyle = `rgba(251, 191, 36, ${Math.min(0.95, alpha + 0.15).toFixed(2)})`;
        } else {
          ctx.strokeStyle = totalW >= 0 ? `rgba(82, 209, 160, ${alpha.toFixed(2)})` : `rgba(226, 92, 82, ${alpha.toFixed(2)})`;
        }
        ctx.lineWidth = isFocus ? 2.0 : 0.85;
        ctx.beginPath();
        ctx.moveTo(hidX[hi], hidY[hi]);
        ctx.lineTo(outX, outY[oi]);
        ctx.stroke();
      }
    }

    ctx.font = '600 8px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < inCount; i++) {
      const val = lastIn[i];
      const isHov = hovered && hovered.layer === 0 && hovered.index === i;
      ctx.fillStyle = activationColor(val);
      ctx.beginPath();
      ctx.arc(inX, inY[i], isHov ? 4.8 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isHov ? '#fbbf24' : 'rgba(139, 146, 158, 0.45)';
      ctx.lineWidth = isHov ? 1.6 : 0.9;
      ctx.stroke();

      ctx.fillStyle = isHov ? '#fbbf24' : '#8b929e';
      ctx.textAlign = 'right';
      ctx.fillText(MIND_INPUT_LABELS[i], inX - 6, inY[i]);
    }

    for (let i = 0; i < hidCount; i++) {
      const val = state[i];
      const isHov = hovered && hovered.layer === 1 && hovered.index === i;
      const retention = 1 - mind.alphas[i];
      const r = isHov ? 6.6 : 5.2;

      ctx.fillStyle = activationColor(val);
      ctx.beginPath();
      ctx.arc(hidX[i], hidY[i], r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isHov ? '#fbbf24' : 'rgba(192, 132, 252, 0.75)';
      ctx.lineWidth = isHov ? 1.8 : 1.1;
      ctx.stroke();

      // Memory retention arc
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(hidX[i], hidY[i], r + 2.3, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * retention);
      ctx.stroke();
    }

    for (let i = 0; i < outCount; i++) {
      const val = lastOut[i];
      const isHov = hovered && hovered.layer === 2 && hovered.index === i;
      ctx.fillStyle = activationColor(val);
      ctx.beginPath();
      ctx.arc(outX, outY[i], isHov ? 6.2 : 5.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isHov ? '#fbbf24' : 'rgba(220, 224, 232, 0.55)';
      ctx.lineWidth = isHov ? 1.8 : 1.0;
      ctx.stroke();

      ctx.fillStyle = isHov ? '#fbbf24' : '#eceef2';
      ctx.textAlign = 'left';
      ctx.fillText(MIND_OUTPUT_LABELS[i], outX + 8, outY[i]);
    }

    // Center Phi readout inside ring
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(192, 132, 252, 0.88)';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText(`Φ ${Math.round(c.consciousnessPhi * 100)}%`, ringX, ringY - 4);
    ctx.fillStyle = 'rgba(154, 161, 174, 0.72)';
    ctx.font = '500 7.5px "JetBrains Mono", monospace';
    ctx.fillText(c.isDreaming ? 'SEN / HEBB' : 'PĘTLA ↻', ringX, ringY + 7);
  }

  drawNeuralNetwork(brain) {
    const canvas = this.nnCanvas;
    const ctx = this.nnCtx;
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    const padX = 34;
    const padY = 12;
    const colX = [padX, w * 0.52, w - 34];

    const inCount = brain.inputCount;
    const hidCount = brain.hiddenCount;
    const outCount = brain.outputCount;

    const inY = new Float32Array(inCount);
    const hidY = new Float32Array(hidCount);
    const outY = new Float32Array(outCount);

    for (let i = 0; i < inCount; i++) {
      inY[i] = padY + (i / (inCount - 1)) * (h - padY * 2);
    }
    for (let i = 0; i < hidCount; i++) {
      hidY[i] = padY + 11 + (i / (hidCount - 1)) * (h - padY * 2 - 22);
    }
    for (let i = 0; i < outCount; i++) {
      outY[i] = h * 0.25 + (i / (outCount - 1)) * (h * 0.5);
    }

    this.nodePositions.length = 0;
    for (let i = 0; i < inCount; i++) this.nodePositions.push({ layer: 0, index: i, x: colX[0], y: inY[i], r: 4.2 });
    for (let i = 0; i < hidCount; i++) this.nodePositions.push({ layer: 1, index: i, x: colX[1], y: hidY[i], r: 5.2 });
    for (let i = 0; i < outCount; i++) this.nodePositions.push({ layer: 2, index: i, x: colX[2], y: outY[i], r: 6.4 });

    const wIH = brain.weightsIH;
    const wHO = brain.weightsHO;
    const lastIn = brain.lastInputs;
    const lastHid = brain.lastHidden;
    const lastOut = brain.lastOutputs;
    const hovered = this.hoveredNode;

    for (let hi = 0; hi < hidCount; hi++) {
      const offset = hi * inCount;
      for (let ii = 0; ii < inCount; ii++) {
        const weight = wIH[offset + ii];
        const mag = Math.abs(weight);
        if (mag < 0.16) continue;
        const isFocus = hovered && ((hovered.layer === 0 && hovered.index === ii) || (hovered.layer === 1 && hovered.index === hi));
        const alphaBase = hovered ? (isFocus ? 0.85 : 0.07) : Math.min(1, mag * 0.45 + Math.abs(lastIn[ii]) * 0.25) * 0.46;
        ctx.strokeStyle = weight >= 0
          ? `rgba(82, 209, 160, ${alphaBase.toFixed(2)})`
          : `rgba(226, 92, 82, ${alphaBase.toFixed(2)})`;
        ctx.lineWidth = isFocus ? Math.min(2.6, 0.9 + mag * 0.8) : Math.min(2.0, 0.45 + mag * 0.62);
        ctx.beginPath();
        ctx.moveTo(colX[0], inY[ii]);
        ctx.lineTo(colX[1], hidY[hi]);
        ctx.stroke();
      }
    }

    for (let oi = 0; oi < outCount; oi++) {
      const offset = oi * hidCount;
      for (let hi = 0; hi < hidCount; hi++) {
        const weight = wHO[offset + hi];
        const mag = Math.abs(weight);
        if (mag < 0.12) continue;
        const isFocus = hovered && ((hovered.layer === 1 && hovered.index === hi) || (hovered.layer === 2 && hovered.index === oi));
        const alphaBase = hovered ? (isFocus ? 0.9 : 0.07) : Math.min(1, mag * 0.5 + Math.abs(lastHid[hi]) * 0.35) * 0.62;
        ctx.strokeStyle = weight >= 0
          ? `rgba(82, 209, 160, ${alphaBase.toFixed(2)})`
          : `rgba(226, 92, 82, ${alphaBase.toFixed(2)})`;
        ctx.lineWidth = isFocus ? Math.min(3.0, 1.0 + mag * 0.9) : Math.min(2.4, 0.55 + mag * 0.75);
        ctx.beginPath();
        ctx.moveTo(colX[1], hidY[hi]);
        ctx.lineTo(colX[2], outY[oi]);
        ctx.stroke();
      }
    }

    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < inCount; i++) {
      const val = lastIn[i];
      const isHov = hovered && hovered.layer === 0 && hovered.index === i;
      const isTopDown = i >= 14;
      ctx.fillStyle = activationColor(val);
      ctx.beginPath();
      ctx.arc(colX[0], inY[i], isHov ? 5.0 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isHov ? '#e5b045' : isTopDown ? 'rgba(192, 132, 252, 0.82)' : 'rgba(139, 146, 158, 0.45)';
      ctx.lineWidth = isHov ? 1.8 : isTopDown ? 1.25 : 1;
      ctx.stroke();

      ctx.fillStyle = isHov ? '#e5b045' : isTopDown ? '#c084fc' : '#8b929e';
      ctx.textAlign = 'right';
      ctx.fillText(INPUT_LABELS[i], colX[0] - 7, inY[i]);
    }

    for (let i = 0; i < hidCount; i++) {
      const val = lastHid[i];
      const isHov = hovered && hovered.layer === 1 && hovered.index === i;
      ctx.fillStyle = activationColor(val);
      ctx.beginPath();
      ctx.arc(colX[1], hidY[i], isHov ? 6.4 : 5.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isHov ? '#e5b045' : 'rgba(200, 205, 214, 0.4)';
      ctx.lineWidth = isHov ? 1.8 : 1;
      ctx.stroke();
    }

    for (let i = 0; i < outCount; i++) {
      const val = lastOut[i];
      const isHov = hovered && hovered.layer === 2 && hovered.index === i;
      const activeSprint = i === 2 && val > 0.5;
      if (activeSprint) {
        ctx.beginPath();
        ctx.arc(colX[2], outY[i], 9.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(229, 176, 69, 0.22)';
        ctx.fill();
      }
      ctx.fillStyle = activationColor(val);
      ctx.beginPath();
      ctx.arc(colX[2], outY[i], isHov ? 7.4 : 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isHov || activeSprint ? '#e5b045' : 'rgba(220, 224, 232, 0.6)';
      ctx.lineWidth = isHov || activeSprint ? 1.8 : 1.1;
      ctx.stroke();

      ctx.fillStyle = isHov ? '#e5b045' : '#eceef2';
      ctx.textAlign = 'left';
      ctx.fillText(OUTPUT_LABELS[i], colX[2] + 9, outY[i]);
    }
  }

  drawSparkline() {
    const canvas = this.sparkCanvas;
    const ctx = this.sparkCtx;
    const w = canvas.width;
    const h = canvas.height;
    const history = this.world.telemetryHistory;

    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(42, 48, 59, 0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    if (history.length < 2) return;

    const drawSeries = (getter, minVal, maxVal, color, dashed = false) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = dashed ? 1.25 : 1.6;
      if (dashed) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      const stepX = w / (history.length - 1);
      const span = Math.max(0.001, maxVal - minVal);
      for (let i = 0; i < history.length; i++) {
        const x = i * stepX;
        const norm = Math.max(0, Math.min(1, (getter(history[i]) - minVal) / span));
        const y = h - 3 - norm * (h - 7);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    if (this.chartMode === 'traits') {
      let maxFit = 60;
      for (let i = 0; i < history.length; i++) {
        if ((history[i].avgFitness || 0) > maxFit) maxFit = history[i].avgFitness;
      }
      drawSeries((d) => d.avgSize || 10, 5, 16, '#52a8f2', false);
      drawSeries((d) => d.avgRange || 120, 60, 180, '#52d1a0', false);
      drawSeries((d) => d.avgFov || 90, 28, 150, '#a389f4', false);
      drawSeries((d) => d.avgFitness || 0, 0, maxFit, '#e5b045', true);
      return;
    }

    if (this.chartMode === 'mind') {
      drawSeries((d) => d.avgPhi || 25, 0, 100, '#a389f4', false);
      drawSeries((d) => d.maxPhi || 25, 0, 100, '#c084fc', true);
      drawSeries((d) => d.avgPlasticity || 0, 0, 100, '#fbbf24', false);
      drawSeries((d) => d.avgEmpathy || 48, 0, 100, '#f472b6', false);
      return;
    }

    let maxPop = 30;
    let maxGen = 2;
    for (let i = 0; i < history.length; i++) {
      const sample = history[i];
      if (sample.herb > maxPop) maxPop = sample.herb;
      if (sample.scav > maxPop) maxPop = sample.scav;
      if (sample.omni > maxPop) maxPop = sample.omni;
      if ((sample.predRed || 0) > maxPop) maxPop = sample.predRed;
      if ((sample.predApex || 0) > maxPop) maxPop = sample.predApex;
      if (sample.avgGen > maxGen) maxGen = sample.avgGen;
    }

    drawSeries((d) => d.herb, 0, maxPop, '#52d1a0', false);
    drawSeries((d) => d.scav || 0, 0, maxPop, '#a389f4', false);
    drawSeries((d) => d.omni, 0, maxPop, '#e5b045', false);
    drawSeries((d) => d.predRed || 0, 0, maxPop, '#e25c52', false);
    drawSeries((d) => d.predApex || 0, 0, maxPop, '#52a8f2', false);
    drawSeries((d) => d.avgGen, 0, maxGen, 'rgba(236, 238, 242, 0.55)', true);
  }

  drawMinimap(viewW, viewH) {
    const canvas = this.minimapCanvas;
    const ctx = this.minimapCtx;
    const w = canvas.width;
    const h = canvas.height;
    const sx = w / this.world.width;
    const sy = h / this.world.height;

    ctx.clearRect(0, 0, w, h);

    if (this.world.features.thermalZones) {
      ctx.fillStyle = 'rgba(229, 176, 69, 0.08)';
      for (let i = 0; i < this.world.warmZones.length; i++) {
        const z = this.world.warmZones[i];
        ctx.beginPath();
        ctx.arc(z.x * sx, z.y * sy, z.radius * sx, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(82, 168, 242, 0.08)';
      for (let i = 0; i < this.world.coldZones.length; i++) {
        const z = this.world.coldZones[i];
        ctx.beginPath();
        ctx.arc(z.x * sx, z.y * sy, z.radius * sx, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.world.features.obstacles) {
      ctx.fillStyle = '#1f252e';
      ctx.strokeStyle = '#364050';
      ctx.lineWidth = 0.8;
      for (let i = 0; i < this.world.obstacles.length; i++) {
        const o = this.world.obstacles[i];
        ctx.beginPath();
        ctx.arc(o.x * sx, o.y * sy, Math.max(2, o.radius * sx), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.fillStyle = 'rgba(82, 209, 160, 0.25)';
    const food = this.world.food;
    for (let i = 0; i < food.length; i += 3) {
      const f = food[i];
      ctx.fillRect(f.x * sx, f.y * sy, 1, 1);
    }

    const creatures = this.world.creatures;
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i];
      ctx.fillStyle = SPECIES[c.speciesIdx].color;
      ctx.fillRect(c.x * sx - 1, c.y * sy - 1, 2.2, 2.2);
    }

    const sanctuaries = this.world.sanctuaries || [];
    for (let i = 0; i < sanctuaries.length; i++) {
      const sc = sanctuaries[i];
      ctx.strokeStyle = '#fbbf24';
      ctx.fillStyle = 'rgba(192, 132, 252, 0.35)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(sc.x * sx, sc.y * sy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const sel = this.state.selectedCreature;
    if (sel && sel.alive) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sel.x * sx, sel.y * sy, 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    const vw = (viewW / this.camera.zoom) * sx;
    const vh = (viewH / this.camera.zoom) * sy;
    const vx = this.camera.x * sx - vw * 0.5;
    const vy = this.camera.y * sy - vh * 0.5;
    ctx.strokeStyle = 'rgba(236, 238, 242, 0.68)';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx, vy, vw, vh);
  }
}
