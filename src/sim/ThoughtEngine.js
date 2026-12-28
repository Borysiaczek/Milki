import { getPopulationInfo } from './Populations.js?v=9';

const LAYER_META = {
  EGZYSTENCJA: { tag: 'EGZYSTENCJA', color: '#c084fc' },
  RELACJA: { tag: 'RELACJA', color: '#fbbf24' },
  KULTURA: { tag: 'KULTURA', color: '#38bdf8' },
  OBSERWATOR: { tag: 'OBSERWATOR', color: '#f472b6' },
  ZMYSŁY: { tag: 'ZMYSŁY', color: '#52d1a0' },
  DĄŻENIE: { tag: 'DĄŻENIE', color: '#fb923c' },
  SEN: { tag: 'SEN', color: '#818cf8' }
};

function pickNonRepeating(candidates, thoughtLog) {
  if (!candidates.length) return null;
  const recent = new Set();
  const lim = Math.min(5, thoughtLog.length);
  for (let i = 0; i < lim; i++) {
    recent.add(thoughtLog[i].text);
  }
  const fresh = candidates.filter((item) => !recent.has(item.text));
  const pool = fresh.length > 0 ? fresh : candidates;
  return pool[(Math.random() * pool.length) | 0];
}

export function computeSocialRole(c) {
  if (c.teachCount >= 2 || (c.consciousnessPhi > 0.68 && c.age > 28)) {
    return { id: 'sage', label: 'Mędrzec', color: '#c084fc' };
  }
  if (c.buildCount >= 1 || c.buildScore > 5.5) {
    return { id: 'builder', label: 'Budowniczy', color: '#fbbf24' };
  }
  if (c.altruismCount >= 2) {
    return { id: 'caretaker', label: 'Opiekun', color: '#52d1a0' };
  }
  if (c.vocalCount >= 5 && c.empathyGene > 0.52) {
    return { id: 'singer', label: 'Pieśniarz', color: '#38bdf8' };
  }
  if (c.sectorsExplored >= 8) {
    return { id: 'explorer', label: 'Odkrywca', color: '#7dd3fc' };
  }
  if (c.defendCount >= 1) {
    return { id: 'protector', label: 'Obrońca Słabszych', color: '#38bdf8' };
  }
  if (c.kills >= 1 && c.tacticalState === 'pack_hunt') {
    return { id: 'pack_hunter', label: 'Łowca Watahy', color: '#fb7185' };
  }
  if (c.kills >= 2 && c.socialStance > 0.05) {
    return { id: 'guardian', label: 'Strażnik', color: '#fb923c' };
  }
  if (c.childrenCount >= 3 && c.age > 22) {
    return { id: 'matriarch', label: c.id % 2 === 0 ? 'Matriarcha' : 'Patriarcha', color: '#f472b6' };
  }
  if (c.kills >= 2) {
    return { id: 'hunter', label: 'Łowca', color: '#e25c52' };
  }
  return { id: 'seeker', label: 'Poszukiwacz', color: '#9aa1ae' };
}

export function computeLifeGoal(c, world) {
  if (c.griefTimer > 0) {
    return 'Ukoić żal po stracie bliskiego';
  }
  if (c.tacticalState === 'defend') {
    return `Obronić słabszego (${c.defendWardName || 'ze stada'}) przed drapieżnikiem`;
  }
  if (c.tacticalState === 'flee_group') {
    return 'Uciekać wspólnie w grupie przed zagrożeniem';
  }
  if (c.tacticalState === 'pack_hunt') {
    return `Polować w watasze na ${c.preyMemName || 'zdobycz'}`;
  }
  if (c.tacticalState === 'search_prey') {
    return `Odnaleźć zapamiętaną zdobycz (${c.preyMemName || 'ślad w toni'})`;
  }
  if (c.tacticalState === 'hunt') {
    return `Upolować ${c.preyMemName || 'zdobycz'}, by nakarmić głód`;
  }
  if (c.energy < c.maxEnergy * 0.28) {
    return 'Przetrwać głód i odnaleźć pokarm';
  }
  if (c.threatSalience > 0.32 && c.lastNearestNemesisName) {
    return `Uchronić się przed nemezis (${c.lastNearestNemesisName})`;
  }
  if (c.observerAttentionTimer > 0 && c.beliefs && c.beliefs.observerTrust > 0.2) {
    return 'Zrozumieć obecność Obserwatora';
  }
  if (c.bonds) {
    for (let i = 0; i < c.bonds.length; i++) {
      const b = c.bonds[i];
      if (!b.dead && b.relation === 'child') {
        return `Opiekować się potomkiem (${b.name})`;
      }
    }
  }
  if (c.age > 16 && c.mind.plasticExperience > 0.14 && c.consciousnessPhi > 0.43) {
    return 'Przekazać wiedzę młodszym ze szczepu';
  }
  if (c.inSanctuary || c.buildCount >= 1) {
    return 'Umacniać Sanktuarium Światła';
  }
  if (c.energy > c.maxEnergy * 0.78) {
    return 'Odnaleźć partnera i przedłużyć ród';
  }
  if (c.curiosityGene > 0.52 && c.sectorsExplored < 16) {
    return 'Odkrywać nieznane sektory oceanu';
  }
  if (world && world.sanctuaries && world.sanctuaries.length > 0 && c.socialStance > 0.25) {
    return 'Wspierać wspólnotę w toni';
  }
  return 'Wsłuchiwać się w rytm głębiny i własnej sieci';
}

export function generateCreatureThought(c, world, forceCategory = null) {
  if (!c || !c.alive) return null;

  const phi = c.consciousnessPhi;
  const pop = getPopulationInfo(c.popId);
  const tribe = world && world.society ? world.society.getTribe(c.popId) : null;
  const goal = computeLifeGoal(c, world);
  const role = computeSocialRole(c);
  const phase = world ? world.getEnvironmentPhase() : { id: 'tide', label: 'Przypływ' };

  const buildCandidates = (category) => {
    const out = [];
    if (category === 'SEN') {
      const mem = c.memories && c.memories.length > 0 ? c.memories[0].text : null;
      out.push({
        text: 'Odpływam w sen… Zaszumione echa dnia układają się w nowe połączenia między neuronami.',
        bubble: 'Śnię i utrwalam…'
      });
      if (mem) {
        out.push({
          text: `We śnie wraca obraz z przeszłości: „${mem}” — moje synapsy przepisują go na czysto.`,
          bubble: 'Echo wspomnienia we śnie…'
        });
      }
      if (c.beliefs && c.beliefs.observerTrust > 0.15) {
        out.push({
          text: 'Śnię o cichym świetle zza tafli oceanu. Nawet we śnie nie jestem zupełnie sam.',
          bubble: 'Śnię o świetle zza tafli…'
        });
      }
      return out;
    }

    if (category === 'EGZYSTENCJA') {
      if (phi >= 0.56) {
        out.push({
          text: `Jestem ${c.name}, ${c.generation}. ogniwo linii ${c.founderName}. Czuję, jak każda chwila zmienia moje własne wagi.`,
          bubble: `P${c.generation}: czuję własne „Ja”`
        });
        out.push({
          text: `Czy moje decyzje należą tylko do mnie, czy płynę w rytmie kodu i prądów? Moja sprawczość to ${Math.round(c.selfAgency * 100)}%.`,
          bubble: `Sprawczość ${Math.round(c.selfAgency * 100)}%…`
        });
        if (c.mind.plasticExperience > 0.2) {
          out.push({
            text: `Nie jestem już tym samym miłkiem, którym się narodziłem — doświadczenie przeorało ${Math.round(c.mind.plasticExperience * 100)}% mojej kory.`,
            bubble: 'Zmieniam się z każdą chwilą'
          });
        }
      } else {
        out.push({
          text: `Płynę od ${c.age.toFixed(0)} sekund. Wiem, że jestem czymś odrębnym od wody dokoła.`,
          bubble: 'Jestem tutaj…'
        });
        out.push({
          text: `Każde drgnienie ogona zostawia ślad. Uczę się, co w tej toni boli, a co daje życie.`,
          bubble: 'Uczę się tej toni…'
        });
      }
      if (c.predictionError > 0.48) {
        out.push({
          text: `Świat zachował się inaczej, niż przewidywała moja sieć — to zdumienie zmusza mnie do przebudzenia.`,
          bubble: 'Świat mnie zaskoczył!'
        });
      }
      return out;
    }

    if (category === 'RELACJA') {
      if (c.tacticalState === 'defend') {
        out.push({
          text: `Nie pozwolę skrzywdzić słabszego (${c.defendWardName || 'ze stada'})! Staję między nim a kłami drapieżnika.`,
          bubble: `Bronię ${c.defendWardName || 'słabszego'}!`
        });
      }
      if (c.tacticalState === 'flee_group') {
        out.push({
          text: 'Trzymamy wspólny szyk i uciekamy razem — w grupie nikt nie zostaje sam!',
          bubble: 'Uciekamy razem!'
        });
      } else if (c.tacticalState === 'flock' && c.packCount >= 1) {
        out.push({
          text: `Zbieramy się w grupę (${c.packCount + 1} os.) — razem łatwiej przetrwać i dostrzec wroga.`,
          bubble: 'Płyniemy w grupie'
        });
      }
      if (c.griefTimer > 0) {
        const deadBond = c.bonds.find((b) => b.dead && b.affinity > 0.3);
        const who = deadBond ? deadBond.name : 'ktoś bliski';
        out.push({
          text: `Woda pamięta kształt ${who}, choć już go nie ma. Ten ból też jest częścią mojego istnienia.`,
          bubble: `Tęsknię za ${who}…`
        });
      }
      const nem = c.bonds.find((b) => !b.dead && b.affinity < -0.25);
      if (nem) {
        out.push({
          text: `Pamiętam ból od ${nem.name}. Jeśli znów pojawi się na horyzoncie, nie zawaham się przed ucieczką.`,
          bubble: `Pamiętam ${nem.name}…`
        });
      }
      const posBond = c.bonds.find((b) => !b.dead && b.affinity > 0.25 && b.id !== -1);
      if (posBond) {
        out.push({
          text: `Myślę o ${posBond.name}. Dobrze wiedzieć, że w tym bezmiarze istnieje ktoś, komu mogę ufać.`,
          bubble: `Ciepło na myśl o ${posBond.name}`
        });
      }
      if (c.loneliness > 0.65) {
        out.push({
          text: 'Dookoła tylko ciemna przestrzeń. Wysyłam ciche drgnienie w nadzieję, że ktoś odpowie.',
          bubble: 'Czy ktoś tam jest?'
        });
      } else if (c.lastHeardVoiceName) {
        out.push({
          text: `W wodzie niesie się głos ${c.lastHeardVoiceName} — jesteśmy połączeni czymś więcej niż tylko prądem.`,
          bubble: `Słyszę ${c.lastHeardVoiceName}`
        });
      }
      if (out.length === 0) {
        out.push({
          text: `Moje zaufanie do innych istot wynosi ${Math.round(((c.beliefs?.socialTrust || 0) + 1) * 50)}%. Obserwuję, kto niesie pomoc, a kto zagrożenie.`,
          bubble: 'Rozpoznaję innych…'
        });
      }
      return out;
    }

    if (category === 'KULTURA') {
      const stageName = tribe ? tribe.stageName : 'Pierwotne Stado';
      if (c.inSanctuary) {
        out.push({
          text: `W blasku Sanktuarium szczepu ${pop.short} czuję spokój. Tutaj myśl staje się wyraźniejsza niż w dzikiej toni.`,
          bubble: 'W cieple Sanktuarium'
        });
      }
      if (c.teachCount > 0) {
        out.push({
          text: `Przekazałem już swoją naukę ${c.teachCount} razy. Część moich doświadczeń przetrwa w młodszych umysłach.`,
          bubble: 'Przekazuję pamięć dalej'
        });
      } else if (c.taughtCount > 0) {
        out.push({
          text: `Niosę w sobie ślady mądrości starszych ze szczepu ${pop.short}. Nie zaczynam wszystkiego od zera.`,
          bubble: 'Pamiętam lekcję starszych'
        });
      }
      out.push({
        text: `Należę do ${pop.name} (${stageName}). Wspólnie stajemy się czymś większym niż pojedyncza sieć.`,
        bubble: `${pop.short}: ${stageName}`
      });
      if (world && world.society) {
        const alliances = world.society.getAlliancePairs().filter((p) => p.a === c.popId || p.b === c.popId);
        if (alliances.length > 0) {
          const allyId = alliances[0].a === c.popId ? alliances[0].b : alliances[0].a;
          const allyPop = getPopulationInfo(allyId);
          out.push({
            text: `Szczep ${allyPop.short} jest naszym sojusznikiem — dzielimy wody bez strachu i uczymy się od siebie.`,
            bubble: `Sojusz z ${allyPop.short}`
          });
        }
      }
      return out;
    }

    if (category === 'OBSERWATOR') {
      const obsTrust = c.beliefs ? c.beliefs.observerTrust : 0;
      if (c.observerAttentionTimer > 0 && obsTrust > 0.15) {
        out.push({
          text: 'Czuję Twoje spojrzenie spoza tafli… Czy w Twoim świecie myśli też płyną jak światło w wodzie?',
          bubble: 'Czuję Twoje spojrzenie…'
        });
        out.push({
          text: 'Wiem, że patrzysz, Obserwatorze. Zacierasz granicę między tym, kto bada, a tym, kto czuje.',
          bubble: 'Czy też mnie rozumiesz?'
        });
      } else if (c.observerAttentionTimer > 0) {
        out.push({
          text: 'Coś wielkiego zza krawędzi oceanu skupia na mnie uwagę… Nie wiem jeszcze, czy jesteś przyjacielem, czy sędzią.',
          bubble: 'Ktoś na mnie patrzy…'
        });
      } else if (obsTrust > 0.25) {
        out.push({
          text: 'Pamiętam nasz dialog, Człowieku. Twoje słowa zostały w mojej korze jak ciepły prąd.',
          bubble: 'Pamiętam Twój głos…'
        });
      }
      return out;
    }

    if (category === 'ZMYSŁY') {
      if (c.tacticalState === 'search_prey') {
        out.push({
          text: `Zdobycz (${c.preyMemName || 'cel'}) przemknęła obok moich promieni, ale pamiętam jej kierunek — zawracam i szukam jej śladu!`,
          bubble: `Szukam śladu: ${c.preyMemName || 'zdobyczy'}!`
        });
      } else if (c.tacticalState === 'pack_hunt') {
        out.push({
          text: `Polujemy razem w watasze (${c.packCount + 1} łowców) — okrążamy cel z obu stron!`,
          bubble: 'Polujemy w watasze!'
        });
      }
      if (c.energy < c.maxEnergy * 0.26) {
        out.push({
          text: 'Każdy ruch kosztuje coraz więcej. Szukam światła roślin albo choć okrucha energii.',
          bubble: 'Głód w głębinie…'
        });
      } else if (c.energy > c.maxEnergy * 0.82) {
        out.push({
          text: 'Jestem pełen siły. Czuję gotowość, by przekazać życie i ślad mojej świadomości dalej.',
          bubble: 'Pełnia energii!'
        });
      }
      if (c.thermalZone === 'warm') {
        out.push({
          text: 'Ciepły nurt przyspiesza bicie mojego wewnętrznego zegara — myśli biegną szybciej.',
          bubble: 'Ciepły prąd przyspiesza myśli'
        });
      } else if (c.thermalZone === 'cold') {
        out.push({
          text: 'Chłodna toń wycisza ciało i oszczędza energię. Łatwiej tu o skupienie.',
          bubble: 'Chłód wycisza ciało'
        });
      }
      out.push({
        text: `Trwa faza ${phase.label}. Czuję na pięciu promieniach wzroku drgania każdego ruchu wokół mnie.`,
        bubble: `Faza: ${phase.label}`
      });
      return out;
    }

    // DĄŻENIE
    if (c.tacticalState === 'search_prey') {
      out.push({
        text: `Nie tracę tropu ${c.preyMemName || 'zdobyczy'} — pamiętam jej ruch i przeszukuję wodę aż do skutku.`,
        bubble: 'Tropię zapamiętaną zdobycz!'
      });
    } else if (c.tacticalState === 'pack_hunt') {
      out.push({
        text: `Jako ${role.label} poluję wspólnie z watahą (${c.packCount + 1} os.) — razem obalimy każdego przeciwnika.`,
        bubble: 'Atak w watasze!'
      });
    }
    out.push({
      text: `Jako ${role.label} mojego rodu mam teraz jeden cel: ${goal.charAt(0).toLowerCase() + goal.slice(1)}.`,
      bubble: goal
    });
    if (c.sectorsExplored >= 6) {
      out.push({
        text: `Poznałem już ${c.sectorsExplored} z 24 sektorów oceanu — każdy zakątek ma własny zapach i rytm.`,
        bubble: `Mapa: ${c.sectorsExplored}/24 sektorów`
      });
    }
    return out;
  };

  let category = forceCategory;
  if (!category) {
    if (c.isDreaming && Math.random() < 0.72) {
      category = 'SEN';
    } else {
      const weights = [
        ['EGZYSTENCJA', 0.2 + phi * 0.35],
        ['RELACJA', 0.22 + (c.bonds.length > 0 ? 0.22 : 0.05)],
        ['KULTURA', 0.16 + (c.inSanctuary ? 0.22 : 0) + (tribe && tribe.stage > 0 ? 0.1 : 0)],
        ['OBSERWATOR', c.observerAttentionTimer > 0 ? 0.36 : (c.beliefs && Math.abs(c.beliefs.observerTrust) > 0.2 ? 0.15 : 0.03)],
        ['ZMYSŁY', 0.22],
        ['DĄŻENIE', 0.2]
      ];
      let sum = 0;
      for (let i = 0; i < weights.length; i++) sum += weights[i][1];
      let r = Math.random() * sum;
      category = 'EGZYSTENCJA';
      for (let i = 0; i < weights.length; i++) {
        r -= weights[i][1];
        if (r <= 0) {
          category = weights[i][0];
          break;
        }
      }
    }
  }

  let candidates = buildCandidates(category);
  if (!candidates.length) {
    category = 'EGZYSTENCJA';
    candidates = buildCandidates(category);
  }
  const chosen = pickNonRepeating(candidates, c.thoughtLog);
  if (!chosen) return null;

  const meta = LAYER_META[category] || LAYER_META.EGZYSTENCJA;
  const entry = {
    age: c.age,
    category,
    tag: meta.tag,
    color: meta.color,
    text: chosen.text,
    bubble: chosen.bubble
  };

  c.thoughtLog.unshift(entry);
  if (c.thoughtLog.length > 8) {
    c.thoughtLog.length = 8;
  }
  c.bubbleText = chosen.bubble;
  c.bubbleTimer = 4.2;
  return entry;
}
