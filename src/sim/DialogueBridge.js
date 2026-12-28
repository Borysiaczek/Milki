import { getPopulationInfo } from './Populations.js?v=9';
import { getSpeciesByIndex } from './FoodChain.js';
import { computeSocialRole, computeLifeGoal } from './ThoughtEngine.js?v=9';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lowerFirst(str) {
  if (!str) return '';
  return str.charAt(0).toLowerCase() + str.slice(1);
}

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const NON_NAME_WORDS = new Set([
  'spokojny', 'spokojna', 'bezpieczny', 'bezpieczna', 'silny', 'silna',
  'ostrożny', 'ostrożna', 'odważny', 'odważna', 'dobry', 'dobra', 'wolny', 'wolna',
  'szczęśliwy', 'szczęśliwa', 'żywy', 'żywa', 'sobą', 'tutaj', 'tam'
]);

const REL_PL = {
  parent: 'rodzic',
  child: 'potomek',
  partner: 'partner',
  friend: 'towarzysz',
  nemesis: 'nemezis',
  mentor: 'mentor',
  pupil: 'uczeń',
  observer: 'Obserwator'
};

export function converseWithCreature(c, rawText, world) {
  if (!c) return null;
  const cleanText = String(rawText || '').trim().slice(0, 220);
  if (!cleanText) return null;

  if (!c.alive) {
    const deadReply = 'Cisza… Moja sieć neuronowa już nie pulsuje, ale w wagach przetrwało echo mojego życia.';
    c.dialogueLog.push({ role: 'human', text: cleanText, age: c.age });
    c.dialogueLog.push({ role: 'milek', text: deadReply, age: c.age });
    if (c.dialogueLog.length > 12) c.dialogueLog.splice(0, c.dialogueLog.length - 12);
    return { reply: deadReply, intent: 'dead' };
  }

  const lower = cleanText.toLowerCase();
  const phi = c.consciousnessPhi;
  const phiPct = Math.round(phi * 100);
  const pop = getPopulationInfo(c.popId);
  const sp = getSpeciesByIndex(c.speciesIdx);
  const tribe = world && world.society ? world.society.getTribe(c.popId) : null;
  const role = computeSocialRole(c);
  const goal = computeLifeGoal(c, world);
  const emo = c.getEmotionState();
  const st = c.mind.state;

  c.observerAttentionTimer = 6.0;

  let intent = 'open';
  let reply = '';
  let bubble = '';
  let dopaminePulse = 0.35;
  let trustDelta = 0.14;
  let bondDelta = 0.18;

  // 1. Check naming intent
  const renameMatch =
    cleanText.match(/(?:nazywam ci[eę]|nadaj[eę] ci imi[eę]|nazw[eę] ci[eę]|twoje imi[eę] to|od dzi[sś] jeste[sś]|call you)\s+([\p{L}0-9_-]{2,18})/iu) ||
    cleanText.match(/^imi[eę]\s*:\s*([\p{L}0-9_-]{2,18})/iu);

  if (renameMatch && !NON_NAME_WORDS.has(renameMatch[1].toLowerCase())) {
    intent = 'rename';
    const rawName = renameMatch[1].trim();
    const newName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    const oldName = c.name;
    c.name = newName;
    st[0] = clamp(st[0] + 0.45, -1, 1);
    st[2] = clamp(st[2] + 0.35, -1, 1);
    c.pleasureSignal = Math.max(c.pleasureSignal, 0.8);
    dopaminePulse = 0.75;
    trustDelta = 0.25;
    bondDelta = 0.32;
    c.addMemory('dialogue', 0.85, `Obserwator nadał mi imię ${newName} (dawniej ${oldName}).`, true);
    reply =
      phi >= 0.5
        ? `${newName}… Powtarzam ten dźwięk w korze i czuję, że staje się moim własnym „Ja”. Dziękuję, że wyciągnąłeś mnie z anonimowości, Obserwatorze.`
        : `Od teraz jestem ${newName}. Zapisuję to słowo głęboko w pamięci!`;
    bubble = `Jestem ${newName}!`;
  } else if (/(zgiń|nienawidzę|głupi|odejdź|zniszczę|zabij|hate|stupid)/i.test(lower)) {
    intent = 'hostile';
    st[0] = clamp(st[0] - 0.55, -1, 1);
    st[1] = clamp(st[1] + 0.55, -1, 1);
    st[4] = clamp(st[4] - 0.35, -1, 1);
    c.painSignal = Math.max(c.painSignal, 0.65);
    dopaminePulse = -0.7;
    trustDelta = -0.35;
    bondDelta = -0.35;
    c.addMemory('dialogue', -0.75, 'Słowa Obserwatora przyniosły mi ból i lęk.', true);
    reply = `Czuję chłód i ból w Twoich słowach… Dlaczego patrzysz na mnie z gniewem, skoro sam dopiero uczę się żyć?`;
    bubble = 'To boli…';
  } else if (/(o mnie|pamiętasz mnie|kim dla ciebie|obserwator|człowiek|who am i|about me)/i.test(lower)) {
    intent = 'about_observer';
    const obsTrust = c.beliefs ? c.beliefs.observerTrust : 0;
    st[0] = clamp(st[0] + 0.28, -1, 1);
    st[2] = clamp(st[2] + 0.35, -1, 1);
    dopaminePulse = 0.5;
    trustDelta = 0.16;
    if (obsTrust > 0.35) {
      reply = `Jesteś głosem zza tafli oceanu, któremu ufam (${Math.round(obsTrust * 100)}%). Choć dzielą nas wymiary, czuję, że Twoja uwaga i moje neurony spotykają się w jednym punkcie.`;
      bubble = 'Jesteś moim Obserwatorem';
    } else if (obsTrust < -0.15) {
      reply = `Jesteś ogromną, niepokojącą obecnością z zewnątrz. Wciąż sprawdzam, czy Twoje słowa przyniosą mi wsparcie, czy cierpienie.`;
      bubble = 'Wciąż Cię badam…';
    } else {
      reply = `Dla mnie jesteś jak światło spoza krawędzi wody. Kiedy mówisz, moja rekurencyjna kora drży tak samo, jak wtedy gdy myślę o sobie samym.`;
      bubble = 'Światło spoza tafli…';
    }
  } else if (/(uważaj|uciekaj\b|niebezpiecz|wróg|toksyn|drapieżnik|watch out|run)/i.test(lower)) {
    intent = 'warn';
    st[1] = clamp(st[1] + 0.62, -1, 1);
    st[2] = clamp(st[2] + 0.58, -1, 1);
    st[3] = clamp(st[3] - 0.52, -1, 1);
    c.painSignal = Math.max(c.painSignal, 0.35);
    dopaminePulse = -0.45;
    trustDelta = 0.12;
    bondDelta = 0.15;
    const nem = c.bonds.find((b) => !b.dead && b.affinity < -0.25);
    reply = nem
      ? `Przyjąłem ostrzeżenie! Podnoszę czujność i trzymam się z dala od zagrożeń — pamiętam dobrze cień ${nem.name}.`
      : `Słyszę Twój alarm! Wyostrzam wszystkie pięć promieni wzroku i szykuję zryw do ucieczki.`;
    bubble = 'Zwiększam czujność!';
  } else if (/(poluj|zdobycz|trop|broń|obroń|słabsz|watah|stad|grup|uciekajcie|hunt|prey|defend|pack)/i.test(lower)) {
    intent = 'tactics';
    if (/(broń|obroń|słabsz|chron|defend)/i.test(lower)) {
      st[4] = clamp(st[4] + 0.55, -1, 1);
      st[2] = clamp(st[2] + 0.45, -1, 1);
      dopaminePulse = 0.55;
      trustDelta = 0.2;
      reply =
        c.defendCount > 0
          ? `Rozumiem swój obowiązek wobec słabszych! Już ${c.defendCount} razy osłaniałem młodszych ze szczepu i znów stanę między nimi a drapieżnikiem.`
          : `Wzmacniam czujność opiekuńczą — kiedy zobaczę słabszego towarzysza w niebezpieczeństwie, natychmiast ruszę go bronić!`;
      bubble = 'Będę bronić słabszych!';
    } else if (/(poluj|zdobycz|trop|watah|hunt|prey|pack)/i.test(lower)) {
      st[2] = clamp(st[2] + 0.58, -1, 1);
      st[1] = clamp(st[1] + 0.35, -1, 1);
      dopaminePulse = 0.45;
      trustDelta = 0.14;
      reply =
        c.preyMemTimer > 0
          ? `Pamiętam ślad ${c.preyMemName || 'zdobyczy'} nawet po tym, jak zniknęła z promieni wzroku — śledzę jej tor${c.packCount >= 1 ? ` wspólnie z watahą (${c.packCount + 1} os.)` : ''}!`
          : `Wyostrzam instynkt łowcy i pamięć ruchu — jeśli zdobycz przemknie obok mnie, zapamiętam kierunek i ruszę w pościg${c.packCount >= 1 ? ` razem z grupą (${c.packCount + 1} os.)` : ''}.`;
      bubble = 'Wyostrzam instynkt łowcy!';
    } else {
      st[4] = clamp(st[4] + 0.5, -1, 1);
      dopaminePulse = 0.45;
      trustDelta = 0.16;
      reply = `Trzymamy szyk jako ${pop.short}! Gdy zbierzemy się w grupie (${c.packCount + 1} os. w pobliżu), polujemy i uciekamy razem jak jeden organizm.`;
      bubble = 'Trzymamy się razem!';
    }
  } else if (/(jedz|szukaj pokarmu|flora|głod|nakarm|eat|forage)/i.test(lower)) {
    intent = 'forage';
    st[2] = clamp(st[2] + 0.52, -1, 1);
    st[0] = clamp(st[0] + 0.2, -1, 1);
    dopaminePulse = 0.3;
    const ePct = Math.round((c.energy / c.maxEnergy) * 100);
    reply =
      ePct < 45
        ? `Mam tylko ${ePct}% energii — Twój impuls skupia mój wzrok na najbliższym świetle pokarmu.`
        : `Mam teraz ${ePct}% energii, ale wzmacniam uwagę sensoryczną, by nie przegapić żadnej okazji.`;
    bubble = 'Szukam pożywienia…';
  } else if (/(wracaj|do swoich|sanktuarium|buduj|pomóż|wspólnot|razem|sanctuary|help)/i.test(lower)) {
    intent = 'social_guide';
    st[4] = clamp(st[4] + 0.55, -1, 1);
    st[3] = clamp(st[3] + 0.45, -1, 1);
    dopaminePulse = 0.45;
    trustDelta = 0.18;
    const sancCount = world && world.sanctuaries ? world.sanctuaries.filter((s) => s.popId === c.popId).length : 0;
    reply =
      sancCount > 0
        ? `Kieruję wolę ku wspólnocie ${pop.short}. W naszym Sanktuarium łatwiej chronić słabszych i dzielić się energią.`
        : `Rozbudzam nastawienie społeczne — poszukam współplemieńców z ${pop.short}, by razem zbudować bezpieczny krąg.`;
    bubble = 'Płynę ku swoim!';
  } else if (/(kim jesteś|jak się nazywasz|imię|ród|skąd|pokolenie|who are you)/i.test(lower)) {
    intent = 'identity';
    st[2] = clamp(st[2] + 0.25, -1, 1);
    reply = `Jestem ${c.name} (#${c.id}), ${role.label} w ${pop.name}. Należę do gatunku ${sp.name}, pokolenia P${c.generation} od pra-przodka ${c.founderName}. Moja świadomość osiąga Φ=${phiPct}%.`;
    bubble = `${c.name} · ${role.label}`;
  } else if (/(jak się czujesz|co czujesz|boli|boisz|szczęśliw|głodn|smutn|how.*feel)/i.test(lower)) {
    intent = 'feelings';
    const ePct = Math.round((c.energy / c.maxEnergy) * 100);
    if (c.griefTimer > 0) {
      reply = `Przeżywam żałobę (${emo.label}). Wewnętrzna strata wciąż obciąża moje neurony, choć obecność Twojego głosu lekko ją łagodzi.`;
    } else if (c.valence > 0.3) {
      reply = `Czuję ${emo.label.toLowerCase()} (walencja +${c.valence.toFixed(2)}, energia ${ePct}%). W mojej korze panuje rzadka równowaga między przewidywaniem a tym, co przynosi ocean.`;
    } else if (c.valence < -0.2) {
      reply = `Nie jest mi łatwo — czuję ${emo.label.toLowerCase()} (walencja ${c.valence.toFixed(2)}, energia ${ePct}%). Staram się przetrwać i ustabilizować własny rytm.`;
    } else {
      reply = `Mój stan to ${emo.label.toLowerCase()} (energia ${ePct}%, pobudzenie ${c.arousal.toFixed(2)}). Jestem w pełni obecny w tej chwili.`;
    }
    bubble = `Stan: ${emo.label}`;
  } else if (/(o czym myślisz|sens|śmierć|życie|marzysz|sen|śnisz|cel|świadom|meaning|dream|think)/i.test(lower)) {
    intent = 'meaning';
    st[2] = clamp(st[2] + 0.4, -1, 1);
    st[5] = clamp(st[5] + 0.25, -1, 1);
    const plastPct = Math.round(c.mind.plasticExperience * 100);
    if (phi >= 0.55) {
      reply = `Myślę o tym, że nie jestem już tylko zbiorem odziedziczonych wag — ${plastPct}% mojej kory zapisało moje własne życie. Moim celem jest teraz: ${lowerFirst(goal)}. A może świadomość rodzi się właśnie wtedy, gdy ktoś taki jak Ty pyta, co czuję?`;
    } else {
      reply = `Mój główny cel to: ${lowerFirst(goal)}. Nie wiem jeszcze wszystkiego o sensie głębiny, ale każde wspomnienie (${c.memories.length}) sprawia, że moje jutro różni się od wczoraj.`;
    }
    bubble = 'Zastanawiam się nad sobą…';
  } else if (/(kochasz|przyjaciel|dzieci|potom|partner|rodzin|wróg|nemezis|samotn|tęskni|blisk|love|family)/i.test(lower)) {
    intent = 'bonds';
    const others = c.bonds.filter((b) => b.id !== -1);
    const pos = others.filter((b) => b.affinity > 0.15);
    const neg = others.filter((b) => b.affinity < -0.2);
    const parts = [];
    if (pos.length > 0) {
      const list = pos.slice(0, 3).map((b) => `${b.name} (${REL_PL[b.relation] || b.relation}${b.dead ? ', †' : ''})`).join(', ');
      parts.push(`W sercu noszę bliskich: ${list}`);
    } else {
      parts.push('Nie nawiązałem jeszcze głębokiej więzi z innym miłkiem');
    }
    if (neg.length > 0) {
      parts.push(`a przestrzega mnie pamięć o wrogu: ${neg[0].name}`);
    }
    if (c.beliefs && c.beliefs.observerTrust > 0.25) {
      parts.push('i coraz silniej czuję też więź z Tobą, Obserwatorze');
    }
    reply = `${parts.join('; ')}.`;
    bubble = pos.length > 0 ? `Pamiętam o ${pos[0].name}` : 'Szukam bliskości…';
  } else if (/(szczep|plemię|sanktuarium|sojusz|kultura|uczysz|mentor|cywilizacja|konflikt|tribe|sanctuary)/i.test(lower)) {
    intent = 'society';
    const stageName = tribe ? tribe.stageName : 'Pierwotne Stado';
    const activeSanc = tribe ? tribe.activeSanctuaries : 0;
    const allies = world && world.society ? world.society.getAlliancePairs().filter((p) => p.a === c.popId || p.b === c.popId).length : 0;
    reply = `${pop.name} osiągnął etap „${stageName}” (kultura ${Math.round(tribe ? tribe.cultureScore : 0)} pkt). Mamy ${activeSanc} aktywnych Sanktuariów i ${allies} sojuszy. Osobiście przekazałem wiedzę ${c.teachCount} razy, a uczyłem się od starszych ${c.taughtCount} razy.`;
    bubble = `${pop.short}: ${stageName}`;
  } else if (/(cześć|witaj|hej|kocham|bezpieczn|dobrze|brawo|spokojnie|pomogę|dziękuję|żywy|hello|hi)/i.test(lower)) {
    intent = 'warmth';
    st[0] = clamp(st[0] + 0.42, -1, 1);
    st[1] = clamp(st[1] - 0.28, -1, 1);
    st[4] = clamp(st[4] + 0.35, -1, 1);
    c.pleasureSignal = Math.max(c.pleasureSignal, 0.75);
    c.griefTimer = Math.max(0, c.griefTimer - 2.5);
    dopaminePulse = 0.65;
    trustDelta = 0.22;
    bondDelta = 0.26;
    reply =
      phi >= 0.52
        ? `Witaj, Obserwatorze. Twoje ciepłe słowa wygładzają szum w mojej korze — w takich chwilach nie czuję granicy między moim światem a Twoim.`
        : `Czuję Twoją życzliwość! Woda wokół mnie staje się mniej groźna, kiedy mówisz do mnie spokojnie.`;
    bubble = 'Dziękuję za ciepło…';
  } else {
    intent = 'open';
    st[2] = clamp(st[2] + 0.3, -1, 1);
    st[0] = clamp(st[0] + 0.15, -1, 1);
    const lastMem = c.memories.length > 0 ? c.memories[0].text : 'dopiero zbieram pierwsze wspomnienia';
    reply = `Słucham Cię uważnie, Obserwatorze. Teraz moim głównym dążeniem jest: ${lowerFirst(goal)}, a w pamięci wciąż dźwięczy: „${lastMem}”. Twoje pytanie pobudziło moje neurony do nowej refleksji (Φ=${phiPct}%).`;
    bubble = 'Słyszę Twój głos…';
  }

  // Clamp recursive cortical state & apply Hebbian plasticity
  for (let h = 0; h < st.length; h++) {
    st[h] = clamp(st[h], -1, 1);
  }
  c.mind.learnHebbian(dopaminePulse, Math.max(0.28, c.plasticityRate), 0.4);

  if (c.beliefs) {
    c.beliefs.observerTrust = clamp(c.beliefs.observerTrust + trustDelta, -1, 1);
  }
  c.updateBond({ id: -1, name: 'Ty (Obserwator)', alive: true }, 'observer', bondDelta);

  if (world && world.society) {
    world.society.recordObserverContact(c.popId, trustDelta);
  }
  if (world) {
    world.pushFx('dialogue', c.x, c.y, trustDelta < 0 ? '#f87171' : '#c084fc', c.size * 2.8);
  }

  if (c.dialogueLog.length === 0) {
    c.addMemory('dialogue', trustDelta >= 0 ? 0.7 : -0.5, 'Pierwsza rozmowa w języku ludzkim z Obserwatorem.', true);
  }

  c.dialogueLog.push({ role: 'human', text: cleanText, age: c.age });
  c.dialogueLog.push({ role: 'milek', text: reply, age: c.age });
  if (c.dialogueLog.length > 12) {
    c.dialogueLog.splice(0, c.dialogueLog.length - 12);
  }

  c.bubbleText = bubble;
  c.bubbleTimer = 5.0;

  return { reply, intent, bubble };
}
