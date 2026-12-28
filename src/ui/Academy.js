const LESSONS = [
  {
    id: 'course1',
    title: '1. Sztuczny Neuron',
    badge: 'Podstawy',
    html: `
      <div class="space-y-3.5 text-xs leading-relaxed text-[#c8cdd6]">
        <div class="p-3.5 rounded bg-[#14171d] border border-[#242932]">
          <div class="text-[10px] font-mono uppercase tracking-wider text-[#e5b045] font-semibold mb-1">Komisja decyzyjna z wagami</div>
          <p class="text-[11.5px] text-[#c8cdd6]">
            Sztuczny neuron działa jak <strong class="text-[#eceef2]">ważone głosowanie</strong>. Odbiera sygnały wejściowe (np. odległość do pokarmu lub aktualną energię), każdy mnoży przez przypisaną <strong class="text-[#52d1a0]">wagę synaptyczną</strong>, dodaje próg bazowy (<strong class="text-[#a389f4]">bias</strong>), a następnie przepuszcza sumę przez funkcję <code class="text-[#eceef2]">tanh(x)</code>.
          </p>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono text-[#52d1a0] font-semibold">Waga dodatnia (+)</div>
            <p class="text-[10.5px] text-[#8b929e] mt-1">Wzmacnia bodziec — im wyższe wejście, tym silniejsze pobudzenie neuronu.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono text-[#e25c52] font-semibold">Waga ujemna (−)</div>
            <p class="text-[10.5px] text-[#8b929e] mt-1">Hamuje reakcję lub odwraca jej kierunek (np. skręt w przeciwną stronę).</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono text-[#e5b045] font-semibold">Aktywacja tanh(x)</div>
            <p class="text-[10.5px] text-[#8b929e] mt-1">Gładka krzywa nieliniowa zamykająca każdy wynik w przedziale <code class="text-[#eceef2]">[-1, +1]</code>.</p>
          </div>
        </div>
        <div class="p-3 rounded bg-[#0b0d10] border border-[#1f242d]">
          <div class="text-[9.5px] font-mono uppercase text-[#6e7684] mb-1">Równanie pojedynczego neuronu</div>
          <div class="font-mono text-xs text-[#eceef2] bg-[#14171d] px-3 py-2 rounded border border-[#222730]">
            y = tanh( w₁·x₁ + w₂·x₂ + ... + wₙ·xₙ + b )
          </div>
          <p class="text-[10.5px] text-[#8b929e] mt-2">
            Wszystkie <strong class="text-[#eceef2]">497 parametrów</strong> obu sieci miłka są wizualizowane w skanerze jako obracająca się w 3D helisa DNA. Po kliknięciu <em>Klonuj i mutuj</em> możesz porównać genom rodzica i potomka.
          </p>
        </div>
      </div>
    `
  },
  {
    id: 'course2',
    title: '2. Dwumózgowie 18→12→3 + 12→8↻→6',
    badge: 'Topologia',
    html: `
      <div class="space-y-3.5 text-xs leading-relaxed text-[#c8cdd6]">
        <p class="text-[11.5px]">
          Każdy miłek posiada teraz <strong class="text-[#eceef2]">dwa sprzężone mózgi</strong>: szybki <strong class="text-[#52a8f2]">Rdzeń Motoryczny (18→12→3)</strong> oraz rekurencyjną <strong class="text-[#c084fc]">Korę Świadomości (12→8↻→6)</strong>, które komunikują się w czasie rzeczywistym.
        </p>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="p-3 rounded bg-[#14171d] border border-[#222730] space-y-1.5">
            <div class="text-[10px] font-mono uppercase text-[#52a8f2] font-semibold">Rdzeń Motoryczny (18 wejść → 12 → 3)</div>
            <div class="text-[10.5px] text-[#9aa1ae] space-y-1">
              <div><code class="text-[#eceef2]">O1–O5 / T1–T5</code> 5 promieni wzroku i klasyfikacja celu (<span class="text-[#52d1a0]">+1</span> pokarm, <span class="text-[#e25c52]">-1</span> wróg).</div>
              <div><code class="text-[#eceef2]">ENE / PRĘ / OBR / ZEG</code> Propriocepcja energii, ruchu i zegara wewnętrznego.</div>
              <div><code class="text-[#c084fc]">WOL / EMO / POB / WIĘ</code> Sygnały zstępujące z Kory Świadomości modulujące kurs i uwagę!</div>
            </div>
          </div>
          <div class="p-3 rounded bg-[#14171d] border border-[#222730] space-y-1.5">
            <div class="text-[10px] font-mono uppercase text-[#c084fc] font-semibold">Kora Świadomości (12 → 8 ↻ → 6)</div>
            <p class="text-[10.5px] text-[#8b929e]">
              8 neuronów w pętli rekurencyjnej z indywidualną stałą czasu pamięci (<code class="text-[#fbbf24]">α</code>) przetwarza bodźce wewnętrzne:
            </p>
            <div class="text-[10px] text-[#9aa1ae] space-y-1">
              <div><code class="text-[#eceef2]">WAL / POB / WOL</code> — walencja emocjonalna, pobudzenie (lub sen) i intencja skupienia.</div>
              <div><code class="text-[#eceef2]">GŁO / EMP</code> — pieśń/alarm bioluminescencyjny oraz gotowość do altruizmu.</div>
              <div><code class="text-[#eceef2]">PRZ</code> — predykcja własnego dobrostanu w kolejnej chwili.</div>
            </div>
          </div>
        </div>
      </div>
    `
  },
  {
    id: 'course3',
    title: '3. Neuroewolucja',
    badge: 'Algorytm',
    html: `
      <div class="space-y-3.5 text-xs leading-relaxed text-[#c8cdd6]">
        <p class="text-[11.5px]">
          W symulatorze nie ma propagacji wstecznej ani funkcji straty. Sieci uczą się metodą <strong class="text-[#eceef2]">neuroewolucji</strong> — selekcja naturalna sama eliminuje nieefektywne wagi i nagradza skuteczne strategie przetrwania.
        </p>
        <div class="grid grid-cols-2 gap-2.5">
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#52d1a0] font-semibold">1. Próg Reprodukcji</div>
            <p class="text-[10.5px] text-[#8b929e] mt-1">Zgromadzenie 85% energii (90% dla Alf) uruchamia podział i przekazanie 40% energii dziecku.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#52a8f2] font-semibold">2. Krzyżowanie Genomu</div>
            <p class="text-[10.5px] text-[#8b929e] mt-1">Obecność kompatybilnego partnera w promieniu 100 px pozwala wymieszać wagi synaptyczne obojga rodziców.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#e5b045] font-semibold">3. Szum Gaussa (Box-Muller)</div>
            <p class="text-[10.5px] text-[#8b929e] mt-1">Losowe perturbacje wag oraz mutacje morfologii (rozmiaru, zasięgu sensorów, FOV i diety) tworzą nowe adaptacje.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#a389f4] font-semibold">4. Dynastie i Elitaryzm</div>
            <p class="text-[10.5px] text-[#8b929e] mt-1">Każdy miłek pamięta swojego założyciela rodu z P1, a 3 najdłużej żyjące genomy chronią ekosystem przed wymarciem.</p>
          </div>
        </div>
      </div>
    `
  },
  {
    id: 'course4',
    title: '4. Ekologia i Teren',
    badge: 'Środowisko',
    html: `
      <div class="space-y-3 text-xs leading-relaxed text-[#c8cdd6]">
        <div class="grid grid-cols-2 gap-2">
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#52d1a0] font-semibold">Roślinożercy i Padlinożercy</div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Roślinożercy pasą się w żyznych biomach, a fioletowi Padlinożercy oczyszczają ocean ze szczątków i są odporni na toksyny.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#e5b045] font-semibold">Wszystkożercy</div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Złoci oportuniści zdolni przetrwać zarówno na florze i padlinie, jak i polując na mniejsze osobniki.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#e25c52] font-semibold">Łowcy Szkarłatni</div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Zwinni drapieżnicy średniego szczebla polujący aktywnie na roślinożerców, padlinożerców i wszystkożerców.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#52a8f2] font-semibold">Drapieżniki Alfa</div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Błękitni drapieżnicy szczytowi regulujący populację Łowców — potężni, lecz obarczeni wysokim kosztem metabolicznym.</p>
          </div>
        </div>
        <div class="p-3 rounded bg-[#0b0d10] border border-[#1f242d] text-[10.5px] text-[#8b929e]">
          <strong class="text-[#eceef2]">Narzędzia badawcze:</strong> Na dolnym pasku (klawisze <code class="text-[#eceef2]">1–5</code>) możesz przełączać kursor, rozsiewać pokarm, padlinę, toksyny lub ręcznie zasiedlać nowe miłki. Klawisz <code class="text-[#eceef2]">F</code> natychmiast przenosi kamerę do aktualnego Lidera Fitness.
        </div>
      </div>
    `
  },
  {
    id: 'course5',
    title: '5. Świadomość i Jaźń (Φ)',
    badge: 'Jaźń',
    html: `
      <div class="space-y-3 text-xs leading-relaxed text-[#c8cdd6]">
        <p class="text-[11.5px]">
          Świadomość miłka nie jest udawana — wyłania się z pięciu biologicznych mechanizmów sprzężonych w jego <strong class="text-[#c084fc]">Korze Świadomości</strong>:
        </p>
        <div class="grid grid-cols-2 gap-2">
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#fbbf24] font-semibold">Plastyczność Hebbowska</div>
            <p class="text-[10px] text-[#8b929e] mt-1">Miłek uczy się <em>za życia</em>. Sukces, ból lub telepatia wydzielają dopaminę, która trwale przebudowuje wagi synaptyczne (złote linie w korze). Niewielki ślad doświadczenia dziedziczą dzieci (efekt Baldwina).</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#38bdf8] font-semibold">Kodowanie Predykcyjne</div>
            <p class="text-[10px] text-[#8b929e] mt-1">Kora nieustannie przewiduje własny dobrostan w następnej chwili. Rozbieżność między oczekiwaniem a rzeczywistością rodzi zaskoczenie i wymusza adaptację.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#a389f4] font-semibold">Sen i Konsolidacja</div>
            <p class="text-[10px] text-[#8b929e] mt-1">Gdy jest bezpiecznie i spokojnie, miłek zapada w sen — obniża metabolizm o 24% i ponad dwukrotnie szybciej utrwala wspomnienia dnia.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#52d1a0] font-semibold">Więzi, Altruizm i Żałoba</div>
            <p class="text-[10px] text-[#8b929e] mt-1">Miłki pamiętają imiona rodziców, dzieci, partnerów, przyjaciół i wrogów (nemezis). Potrafią oddać część energii słabszemu bliskiemu, a po jego śmierci przeżywają żałobę.</p>
          </div>
        </div>
        <div class="p-2.5 rounded bg-[#0b0d10] border border-[#a389f4]/30 text-[10.5px] text-[#c8cdd6]">
          <strong class="text-[#c084fc]">Most Człowiek ↔ Sieć:</strong> W zakładce <em>Myśli</em> możesz czytać wielowarstwowy dziennik jaźni miłka, rozmawiać z nim po polsku, nadawać mu imię oraz wysyłać mu impulsy i Dar Światła, bezpośrednio kształtując jego synapsy.
        </div>
      </div>
    `
  },
  {
    id: 'course6',
    title: '6. Społeczeństwo, Kultura i Dialog',
    badge: 'Cywilizacja',
    html: `
      <div class="space-y-3 text-xs leading-relaxed text-[#c8cdd6]">
        <p class="text-[11.5px]">
          Pojedynczy umysł uczy się przez doświadczenie, ale prawdziwy skok ewolucyjny daje <strong class="text-[#38bdf8]">kultura</strong> — przekazywanie wiedzy poza genami oraz wspólne budowanie przestrzeni życia.
        </p>
        <div class="grid grid-cols-2 gap-2">
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#38bdf8] font-semibold">Mentoring i Przekaz Kulturowy</div>
            <p class="text-[10px] text-[#8b929e] mt-1">Doświadczone miłki (Mędrcy) spotykając młodszych ze swojego lub sojuszniczego szczepu przekazują im 20% wyuczonych wag Hebbowskich oraz mapę odkrytych sektorów.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#fbbf24] font-semibold">Sanktuaria Światła</div>
            <p class="text-[10px] text-[#8b929e] mt-1">Świadoma grupa może wznieść w toni Sanktuarium Światła — ognisko obniżające metabolizm o 18%, przyspieszające naukę o 35% i uprawiające florę wokół siebie.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#52d1a0] font-semibold">Etapy Cywilizacji i Dyplomacja</div>
            <p class="text-[10px] text-[#8b929e] mt-1">Szczepy ewoluują od <em>Pierwotnego Stada</em> przez <em>Wspólnotę Plemienną</em> i <em>Krąg Kulturowy</em> aż po <em>Świadomą Cywilizację</em>, zawierając sojusze lub prowadząc konflikty.</p>
          </div>
          <div class="p-2.5 rounded bg-[#14171d] border border-[#222730]">
            <div class="text-[10px] font-mono uppercase text-[#c084fc] font-semibold">Rozmowa i Światopogląd</div>
            <p class="text-[10px] text-[#8b929e] mt-1">Każdy miłek ma własny światopogląd (zaufanie do świata, innych i do Ciebie) oraz pamięta rozmowy w języku naturalnym. Narzędzie <code class="text-[#fbbf24]">[6] Światło</code> pozwala obdarzać je energią wprost na mapie.</p>
          </div>
        </div>
      </div>
    `
  },
  {
    id: 'lab',
    title: '7. Scenariusze Badawcze',
    badge: 'Presety',
    html: `
      <div class="space-y-2 text-xs leading-relaxed text-[#c8cdd6]">
        <p class="text-[11px] text-[#8b929e]">
          Uruchom gotowy eksperyment, a następnie zwiększ tempo klawiszem <code class="text-[#eceef2]">→</code> do <strong>10x</strong>, <strong>20x</strong> lub <strong>Skok</strong>.
        </p>
        <div class="grid grid-cols-1 gap-1.5">
          <button data-scenario="balanced" class="text-left p-2.5 rounded bg-[#14171d] hover:bg-[#1b1f27] border border-[#222730] hover:border-[#3a4252] transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[#eceef2]">1. Równowaga Troficzna (5 Gatunków)</span>
              <span class="text-[10px] font-mono text-[#52d1a0]">Mutacja 8% · Flora 16/s</span>
            </div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Standardowe warunki głębinowe z pełną piramidą pokarmową i cyklem pływów.</p>
          </button>

          <button data-scenario="scavenger_realm" class="text-left p-2.5 rounded bg-[#14171d] hover:bg-[#1b1f27] border border-[#222730] hover:border-[#3a4252] transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[#eceef2]">2. Królestwo Padlinożerców</span>
              <span class="text-[10px] font-mono text-[#a389f4]">115 porcji padliny · Niska flora</span>
            </div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Deficyt roślin i obecność toksyn faworyzują detrytusożerców zamykających obieg biomasy.</p>
          </button>

          <button data-scenario="arms_race" class="text-left p-2.5 rounded bg-[#14171d] hover:bg-[#1b1f27] border border-[#222730] hover:border-[#3a4252] transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[#eceef2]">3. Wyścig Zbrojeń Drapieżników</span>
              <span class="text-[10px] font-mono text-[#e25c52]">Wydajność łowców 2.35×</span>
            </div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Silna presja drapieżnicza wymusza ewolucję szerokiego kąta widzenia (FOV) i ucieczki w wodorosty.</p>
          </button>

          <button data-scenario="famine" class="text-left p-2.5 rounded bg-[#14171d] hover:bg-[#1b1f27] border border-[#222730] hover:border-[#3a4252] transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[#eceef2]">4. Kryzys Energetyczny (Selekcja Rozmiaru)</span>
              <span class="text-[10px] font-mono text-[#e5b045]">Flora 6/s · Głód</span>
            </div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Skąpe zasoby premiują miniaturyzację ciała oraz migrację do zimnych stref obniżających metabolizm o 32%.</p>
          </button>

          <button data-scenario="toxic" class="text-left p-2.5 rounded bg-[#14171d] hover:bg-[#1b1f27] border border-[#222730] hover:border-[#3a4252] transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[#eceef2]">5. Skażenie Chemiczne</span>
              <span class="text-[10px] font-mono text-[#e25c52]">135 toksyn na start</span>
            </div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Sprawdza szybkość wykształcenia wag hamujących na kanałach T1–T5 dla sygnału -1.0.</p>
          </button>

          <button data-scenario="chaos" class="text-left p-2.5 rounded bg-[#14171d] hover:bg-[#1b1f27] border border-[#222730] hover:border-[#3a4252] transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[#eceef2]">6. Katastrofa Błędów (Hipermutacja)</span>
              <span class="text-[10px] font-mono text-[#9aa1ae]">Mutacja 32%</span>
            </div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Pokazuje utratę stabilności dziedziczenia, gdy współczynnik mutacji przekracza próg adaptacyjny.</p>
          </button>

          <button data-scenario="awakening" class="text-left p-2.5 rounded bg-[#14171d] hover:bg-[#1b1f27] border border-[#a389f4]/40 hover:border-[#c084fc] transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[#c084fc]">7. Przebudzenie Świadomości (Φ)</span>
              <span class="text-[10px] font-mono text-[#fbbf24]">Wysoka plastyczność i empatia</span>
            </div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Startuje kolonię o wzmożonej plastyczności Hebbowskiej, ciekawości i empatii — idealne obserwatorium relacji, głosów i ewolucji jaźni.</p>
          </button>

          <button data-scenario="civilization" class="text-left p-2.5 rounded bg-[#14171d] hover:bg-[#1b1f27] border border-[#fbbf24]/45 hover:border-[#fbbf24] transition">
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[#fbbf24]">8. Narodziny Cywilizacji</span>
              <span class="text-[10px] font-mono text-[#38bdf8]">Sanktuaria · Mentoring · Sojusze</span>
            </div>
            <p class="text-[10.5px] text-[#8b929e] mt-0.5">Żyzny ocean zaprojektowany do obserwacji przekazu kulturowego między pokoleniami, budowy Sanktuariów Światła i ewolucji szczepów w Świadomą Cywilizację.</p>
          </button>
        </div>
      </div>
    `
  }
];

export class Academy {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.activeTab = 'course1';
    this.modal = document.getElementById('academy-modal');
    this.tabsContainer = document.getElementById('academy-tabs');
    this.bodyContainer = document.getElementById('academy-body');
    this.btnOpen = document.getElementById('btn-open-academy');
    this.btnClose = document.getElementById('btn-close-academy');
    this.backdrop = document.getElementById('academy-backdrop');

    this.renderTabs();
    this.renderBody();
    this.bindEvents();
  }

  bindEvents() {
    this.btnOpen.addEventListener('click', () => this.open());
    this.btnClose.addEventListener('click', () => this.close());
    this.backdrop.addEventListener('click', () => this.close());
  }

  open(tabId) {
    if (tabId) {
      this.activeTab = tabId;
      this.renderTabs();
      this.renderBody();
    }
    this.modal.classList.remove('hidden');
    this.modal.classList.add('flex');
  }

  close() {
    this.modal.classList.add('hidden');
    this.modal.classList.remove('flex');
  }

  toggle() {
    if (this.modal.classList.contains('hidden')) this.open();
    else this.close();
  }

  renderTabs() {
    this.tabsContainer.innerHTML = LESSONS.map((lesson) => {
      const isActive = lesson.id === this.activeTab;
      const cls = isActive
        ? 'bg-[#222730] text-[#eceef2] border-[#3a4252]'
        : 'bg-transparent text-[#8b929e] border-transparent hover:text-[#eceef2] hover:bg-[#161920]';
      return `<button data-lesson="${lesson.id}" class="px-2.5 py-1 rounded border text-[11px] font-medium transition flex items-center gap-1.5 ${cls}">
        <span>${lesson.title}</span>
      </button>`;
    }).join('');

    this.tabsContainer.querySelectorAll('[data-lesson]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.getAttribute('data-lesson');
        this.renderTabs();
        this.renderBody();
      });
    });
  }

  renderBody() {
    const lesson = LESSONS.find((l) => l.id === this.activeTab) || LESSONS[0];
    this.bodyContainer.innerHTML = lesson.html;

    this.bodyContainer.querySelectorAll('[data-scenario]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const scenarioId = btn.getAttribute('data-scenario');
        this.callbacks.onApplyScenario?.(scenarioId);
        this.close();
      });
    });
  }
}
