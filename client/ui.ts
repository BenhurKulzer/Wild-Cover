import type { PersonalState, PublicSnapshot, Species } from '../shared/protocol';
import { SPECIES_NAMES, COLOR_NAMES, ACCESSORY_NAMES } from '../shared/protocol';
import { CACHES, EXTRACTIONS, TRANSMITTERS, SUPPLIES } from '../shared/world';
const icons: Record<string, string> = {
  leaf: '<path d="M20 3C11 2 4 6 4 12a7 7 0 0 0 7 7c6 0 10-7 9-16Z"/><path d="m4 21 11-12"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  cross: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  signal: '<path d="M6 6a9 9 0 0 0 0 12m12-12a9 9 0 0 1 0 12M9 9a4 4 0 0 0 0 6m6-6a4 4 0 0 1 0 6"/><circle cx="12" cy="12" r="1"/>',
  folder: '<path d="M3 7V5h6l2 2h10v12H3Z"/><path d="M7 12h10m-10 3h7"/>',
  pin: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  sound: '<path d="m11 4-6 5H2v6h3l6 5Zm4 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4m0 3h.01"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a6 6 0 0 1 3 6"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/><path d="m8 12 3 3 5-6"/>',
  exit: '<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  bullet: '<path d="M9 20V8l3-5 3 5v12Zm0-5h6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M15 8V4H4v11h4"/>',
};
export const icon = (name: string, cls = '') => `<svg class="icon ${cls}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.cross}</svg>`;
function animalIcon(species: Species = 'rabbit', scarf = 0) {
  const ears = species === 'rabbit' ? '<ellipse cx="24" cy="14" rx="5" ry="14" transform="rotate(-12 24 14)"/><ellipse cx="40" cy="14" rx="5" ry="14" transform="rotate(12 40 14)"/>' : '<path d="m15 26-1-21 17 16m18 5 1-21-17 16"/>';
  return `<svg viewBox="0 0 64 64" class="animal-icon" aria-hidden="true"><g fill="currentColor">${ears}<ellipse cx="32" cy="36" rx="23" ry="20"/></g><circle cx="24" cy="35" r="3" fill="#23372b"/><circle cx="40" cy="35" r="3" fill="#23372b"/><path d="m29 42 3 3 3-3" fill="#23372b"/><path d="m16 51 16 6 16-6v7l-16 6-16-6Z" fill="${['#a1de8b', '#e77659', '#f5ce72'][scarf]}"/></svg>`;
}
const html = String.raw;
export class UI {
  private lastMission = '';
  private lastTarget = '';
  private map: SVGSVGElement;
  private hitTimer: ReturnType<typeof setTimeout> | undefined;
  private healthTimer: ReturnType<typeof setTimeout> | undefined;
  private healthActor = '';
  private lastHP = 100;
  constructor(container: HTMLElement) {
    container.innerHTML = html`
      <header class="site-header">
        <a class="brand" href="/" aria-label="Wild Cover início"><span class="brand-symbol">${animalIcon()}</span><span>WILD<span class="brand-light">COVER</span></span><span class="alpha-badge">ALPHA 01</span></a>
        <div class="header-tools"><span id="connection-badge" class="connection-badge"><i></i> MULTIPLAYER ONLINE</span><button id="audio-button" class="icon-button" aria-label="Desativar áudio" title="Desativar áudio">${icon('sound')}</button><button id="help-button" class="icon-button" aria-label="Abrir instruções" title="Como jogar">${icon('help')}</button></div>
      </header>
      <main id="lobby" class="lobby">
        <section class="lobby-copy">
          <div class="eyebrow"><span class="little-line"></span> OPERAÇÃO: BICHO SOLTO</div>
          <h1 aria-label="WILD COVER">WILD<br><span>COVER<span class="title-dot">.</span></span></h1>
          <p class="tagline">Ninguém parece suspeito.<br>Até sacar uma arma.</p>
          <p class="intro-copy">Uma floresta. Oito agentes disfarçados.<br>Seja só mais um animal.</p>
          <form id="join-form" autocomplete="off">
            <fieldset class="animal-select"><legend>ESCOLHA SEU DISFARCE</legend><div class="animal-options">
              <label class="animal-option"><input type="radio" name="animal" value="rabbit" checked><span class="animal-face">${animalIcon('rabbit')}</span><span>Coelho</span></label>
              <label class="animal-option"><input type="radio" name="animal" value="fox"><span class="animal-face fox-face">${animalIcon('fox')}</span><span>Raposa</span></label>
              <label class="animal-option"><input type="radio" name="animal" value="raccoon"><span class="animal-face raccoon-face">${animalIcon('raccoon')}</span><span>Guaxinim</span></label>
            </div></fieldset>
            <label for="codename">SEU CODINOME <span>01 — IDENTIFICAÇÃO</span></label>
            <div class="input-wrap">${icon('shield')}<input id="codename" name="codename" maxlength="18" placeholder="Agente sem nome" aria-label="Seu codinome" required value="Agente Carvalho"><span class="input-corner">↵</span></div>
            <button class="join-button" id="join-button" type="submit"><span>Iniciar operação</span>${icon('arrow')}</button>
            <p id="join-error" role="alert" class="error-message"></p>
            <div class="join-meta"><span><i class="status-dot"></i> Bots completam sua equipe de rivais.</span><span>SEM DOWNLOAD</span></div>
          </form>
          <div class="lobby-details"><div><strong>08</strong><span>AGENTES<br>INFILTRADOS</span></div><div><strong>06<span>min</span></strong><span>PARA AGIR<br>E DESAPARECER</span></div><div><strong>01</strong><span>CHANCE<br>DE ESCAPAR</span></div></div>
        </section>
        <div class="landmark-label"><span class="locator-dot"></span><div><span>ÁREA DE OPERAÇÃO</span><strong>Reserva do Cedro</strong><small>23° 33′ S &nbsp; 46° 38′ W</small></div></div>
        <aside class="field-note"><span class="field-note-index">NOTA DE CAMPO &nbsp; / &nbsp; 001</span><p>Confie no seu instinto.<br>Desconfie de todo o resto.</p><span class="field-note-line"></span></aside>
        <footer class="lobby-footer"><span>${icon('leaf')} PAREÇA INOFENSIVO. JOGUE DIFERENTE.</span><button id="how-button">Entenda sua missão ${icon('arrow')}</button><span class="footer-version">PROTÓTIPO MULTIPLAYER · V0.1</span></footer>
      </main>
      <section id="hud" class="hud" hidden aria-label="Painel da operação">
        <div class="top-match"><div class="phase-label" id="phase-label">RECONHECIMENTO</div><div class="match-clock" id="match-clock">00:30</div><div class="match-count">${icon('users')} <b id="human-count">1</b> online <span>·</span> <b id="alive-count">8</b> agentes</div></div>
        <aside class="objectives panel"><div class="panel-heading"><span>SEU DOSSIÊ</span><span class="tiny-number" id="round-label">RODADA 01</span></div><h2>Entre. Investigue. Desapareça.</h2><div class="intel-status"><span>${icon('folder')} INFORMAÇÕES</span><div id="intel-dots"><i></i><i></i><i></i></div><b id="intel-count">0/3</b></div><div id="mission-list"></div><div class="extraction-note" id="extraction-note">${icon('exit')} Três informações liberam sua extração.</div></aside>
        <aside class="target-card panel"><div class="panel-heading"><span>SEU ALVO SECRETO</span><span class="target-dot"></span></div><div class="target-main"><div class="target-portrait" id="target-portrait"></div><div><strong id="target-name">Investigando…</strong><span id="target-description"></span></div></div><p>Eliminar é opcional. Sua vantagem, não.</p><span class="target-reward">${icon('folder')} +1 informação por alvo eliminado</span></aside>
        <div class="crosshair" id="crosshair"><i></i><i></i><i></i><i></i><span class="hit-marker"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2"><path d="m4 4 7 7m17-7-7 7M4 28l7-7m17 7-7-7"/></svg></span><span id="hit-feedback" class="hit-feedback" role="status" aria-live="polite"></span></div>
        <div id="center-notice" class="center-notice">MISTURE-SE AOS ANIMAIS</div>
        <div id="interaction-prompt" class="interaction-prompt" hidden><kbd>E</kbd><div><span id="interaction-title">Interagir</span><div class="progress-track"><i id="interaction-fill"></i></div></div></div>
        <div id="damage-flash" aria-hidden="true"></div><div id="damage-number" aria-hidden="true"></div><div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
        <aside class="minimap panel"><div class="panel-heading"><span>RESERVA DO CEDRO</span><span>N ↑</span></div><svg id="map" viewBox="0 0 116 116" aria-label="Mapa da reserva"><defs><pattern id="grid" width="11.6" height="11.6" patternUnits="userSpaceOnUse"><path d="M11.6 0H0v11.6" fill="none" stroke="#acc7a0" stroke-opacity=".1" stroke-width=".5"/></pattern></defs><rect width="116" height="116" fill="url(#grid)"/><circle cx="78" cy="72" r="10.4" fill="#699e91" opacity=".6"/><path d="M3 98 40 72 50 50 45 20 64 9M8 40 40 42 75 39 103 20" fill="none" stroke="#b3b58b" stroke-opacity=".35" stroke-width="4"/><g id="map-landmarks"></g><g id="map-missions"></g><g id="map-alerts"></g><circle id="map-self" cx="58" cy="58" r="2.2" fill="#d4ffa6" stroke="#254334" stroke-width="1"/><path id="map-camera" d="M0 -7 -2 -3 0 -4 2 -3Z" fill="#d4ffa6" transform="translate(58 58)"/></svg><div class="map-legend"><span><i></i> Missão</span><span><i></i> Extração</span></div></aside>
        <div class="agent-status panel"><div class="agent-avatar" id="agent-avatar">${animalIcon()}</div><div class="agent-health"><span id="agent-name">AGENTE CARVALHO</span><div class="health-track" role="progressbar" aria-label="Vida" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i id="health-lag"></i><i id="health-fill"></i></div><div class="vitals"><span>VIDA <b id="health-value">100</b></span><span>DISFARCE ATIVO</span></div><div class="stamina-track"><i id="stamina-fill"></i></div></div></div>
        <div class="ammo-status panel"><div class="ammo-symbol">${icon('bullet')}</div><strong id="ammo-count">06</strong><span>/ <b id="reserve-count">12</b><small id="reload-label">MUNIÇÃO</small></span><kbd>R</kbd></div>
        <div class="controls-strip"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> Mover</span><span><kbd>SHIFT</kbd> Correr</span><span><kbd>E</kbd> Interagir</span><span><kbd>CLIQUE / ESPAÇO</kbd> Atirar</span><span><kbd>MOUSE</kbd> Câmera / mira</span><span><kbd>ESC</kbd> Menu</span></div>
        <div class="room-info"><span>SALA <b id="room-code"></b></span><button id="share-button" class="icon-button" aria-label="Copiar convite" title="Copiar convite">${icon('copy')}</button></div>
        <div id="spectating" class="spectating panel" hidden><span>OPERAÇÃO EM ANDAMENTO</span><h2>Observe. Sua vez chegará.</h2><p>Você entra na próxima rodada.</p></div>
      </section>
      <section id="results" class="results-overlay" hidden><div class="result-card panel"><span class="eyebrow">RELATÓRIO DA OPERAÇÃO</span><div class="result-icon">${icon('shield')}</div><h2 id="result-title">Operação encerrada.</h2><strong id="winner-name"></strong><p id="result-reason"></p><span class="result-next" id="result-next"></span><button class="join-button" id="result-leave">Voltar ao início ${icon('arrow')}</button></div></section>
      <dialog id="help-dialog"><div class="dialog-heading"><span class="eyebrow">MANUAL DO AGENTE</span><span>CONFIDENCIAL</span></div><h2>Você é só um animal.<br><em>Até provar o contrário.</em></h2><div class="help-steps"><div><b>01</b><section><h3>Mantenha seu disfarce</h3><p>Observe animais. Caminhe sem levantar suspeitas.</p></section></div><div><b>02</b><section><h3>Recupere três informações</h3><p>Siga mensageiros, investigue tocas, hackeie transmissores.</p></section></div><div><b>03</b><section><h3>Encontre sua saída</h3><p>Solicite extração. Sobreviva por vinte segundos.</p></section></div></div><p class="help-footnote">Caçar seu alvo rende informação extra.<br>Disparos denunciam sua região aos adversários.</p><div class="help-controls"><span><kbd>WASD</kbd> Mover</span><span><kbd>MOUSE</kbd> Câmera / mira</span><span><kbd>ESPAÇO / CLIQUE</kbd> Atirar</span><span><kbd>E</kbd> Interagir</span><span><kbd>R</kbd> Recarregar</span></div><button class="join-button" id="help-close">Entendi ${icon('check')}</button><button id="leave-button" class="leave-button" hidden>Abandonar operação atual</button></dialog>
      <div id="connection-status" role="status" class="connection-status" hidden></div>
    `;
    this.map = document.querySelector('#map')!;
    document.querySelector('#map-landmarks')!.innerHTML = [
      ...EXTRACTIONS.map(p => `<rect x="${p.x * 2 + 55.5}" y="${p.z * 2 + 55.5}" width="5" height="5" fill="none" stroke="#a9df99" stroke-width="1" transform="rotate(45 ${p.x * 2 + 58} ${p.z * 2 + 58})"/>`),
      ...SUPPLIES.map(p => `<path d="M${p.x * 2 + 56} ${p.z * 2 + 58}h4m-2-2v4" stroke="#b3bcaa" stroke-width="1"/>`),
    ].join('');
    const savedAnimal = localStorage.getItem('wild-cover-animal');
    document.querySelectorAll<HTMLInputElement>('input[name="animal"]').forEach(input => { if (input.value === savedAnimal) input.checked = true; });
    const help = document.querySelector<HTMLDialogElement>('#help-dialog')!;
    for (const id of ['help-button', 'how-button']) document.getElementById(id)!.onclick = () => { document.exitPointerLock?.(); help.showModal(); };
    document.querySelector('#help-close')!.addEventListener('click', () => help.close());
    help.addEventListener('click', e => { if (e.target === help) help.close(); });
    document.querySelector<HTMLInputElement>('#codename')!.value = localStorage.getItem('wild-cover-name') || `Agente ${['Carvalho', 'Cedro', 'Musgo', 'Névoa'][Math.floor(Math.random() * 4)]}`;
  }
  setAim(x: number, y: number) {
    const reticle = document.querySelector<HTMLElement>('#crosshair')!;
    reticle.style.left = `${x}px`; reticle.style.top = `${y}px`;
  }
  hitFeedback(damage: number, eliminated: boolean) {
    const reticle = document.querySelector<HTMLElement>('#crosshair')!;
    clearTimeout(this.hitTimer); reticle.classList.add('confirmed-hit'); reticle.classList.toggle('confirmed-kill', eliminated);
    document.querySelector('#hit-feedback')!.textContent = eliminated ? 'ELIMINADO' : String(damage);
    this.hitTimer = setTimeout(() => { reticle.classList.remove('confirmed-hit', 'confirmed-kill'); }, eliminated ? 650 : 280);
  }
  setPlaying(value: boolean, code = '') {
    clearTimeout(this.healthTimer); this.healthActor = ''; this.lastHP = 100;
    document.querySelector<HTMLElement>('#lobby')!.hidden = value;
    document.querySelector<HTMLElement>('#hud')!.hidden = !value;
    document.querySelector<HTMLElement>('#leave-button')!.hidden = !value;
    document.body.classList.toggle('playing', value);
    if (value) document.querySelector('#room-code')!.textContent = code;
    else document.querySelector<HTMLElement>('#results')!.hidden = true;
    this.lastMission = ''; this.lastTarget = '';
  }
  setLoading(loading: boolean) { const b = document.querySelector<HTMLButtonElement>('#join-button')!; b.disabled = loading; b.querySelector('span')!.textContent = loading ? 'Entrando na floresta…' : 'Iniciar operação'; }
  error(message: string) { document.querySelector('#join-error')!.textContent = message; }
  status(message: string) { const el = document.querySelector<HTMLElement>('#connection-status')!; el.textContent = message; el.hidden = !message; }
  toast(message: string) { const el = document.querySelector<HTMLElement>('#toast')!; el.textContent = message; el.hidden = false; clearTimeout(Number(el.dataset.timeout)); el.dataset.timeout = String(setTimeout(() => el.hidden = true, 3200)); }
  render(snapshot: PublicSnapshot, personal: PersonalState, position: { x: number; z: number }, cameraHeading = 0) {
    const text = (id: string, value: string | number) => { const el = document.getElementById(id)!; const v = String(value); if (el.textContent !== v) el.textContent = v; };
    const remaining = Math.max(0, Math.ceil(snapshot.remaining));
    text('match-clock', `${Math.floor(remaining / 60).toString().padStart(2, '0')}:${(remaining % 60).toString().padStart(2, '0')}`);
    text('phase-label', snapshot.phase === 'preparing' ? 'RECONHECIMENTO' : snapshot.phase === 'active' ? 'OPERAÇÃO EM ANDAMENTO' : 'OPERAÇÃO ENCERRADA');
    text('human-count', snapshot.humans); text('alive-count', snapshot.alive); text('round-label', `RODADA ${snapshot.round.toString().padStart(2, '0')}`);
    text('intel-count', `${personal.intel}/3`); text('agent-name', personal.name.toUpperCase()); text('health-value', personal.hp);
    text('ammo-count', personal.ammo.toString().padStart(2, '0')); text('reserve-count', personal.reserve.toString().padStart(2, '0'));
    text('reload-label', personal.reload > 0 ? 'RECARREGANDO' : personal.interactionLabel.startsWith('supply') ? 'REABASTECENDO' : 'MUNIÇÃO');
    const health = Math.max(0, Math.min(100, personal.hp));
    const bar = document.querySelector<HTMLElement>('.health-track')!, trail = document.querySelector<HTMLElement>('#health-lag')!;
    if (this.healthActor && health < this.lastHP && (personal.actorId === this.healthActor || personal.spectating)) {
      clearTimeout(this.healthTimer); trail.style.width = `${this.lastHP}%`;
      const overlay = document.querySelector<HTMLElement>('#damage-flash')!, number = document.querySelector<HTMLElement>('#damage-number')!;
      overlay.classList.remove('active'); number.classList.remove('active'); void overlay.offsetWidth;
      number.textContent = `−${this.lastHP - health}`; overlay.classList.add('active'); number.classList.add('active');
      this.healthTimer = setTimeout(() => { trail.style.width = `${health}%`; }, 220);
    } else if (this.healthActor !== personal.actorId || health >= this.lastHP) {
      if (this.healthActor !== personal.actorId || health > this.lastHP) { clearTimeout(this.healthTimer); trail.style.width = `${health}%`; }
    }
    this.healthActor = personal.actorId; this.lastHP = health;
    bar.setAttribute('aria-valuenow', String(health));
    document.querySelector('.agent-status')!.classList.toggle('low-health', health > 0 && health <= 40);
    document.querySelector('.agent-status')!.classList.toggle('eliminated', personal.spectating);
    document.querySelector<HTMLElement>('#health-fill')!.style.width = `${health}%`;
    document.querySelector<HTMLElement>('#stamina-fill')!.style.width = `${personal.stamina}%`;
    document.querySelectorAll('#intel-dots i').forEach((el, i) => el.classList.toggle('filled', i < personal.intel));
    document.querySelector<HTMLElement>('#spectating')!.hidden = !personal.spectating;
    document.querySelector<HTMLElement>('#crosshair')!.hidden = personal.spectating;
    const notice = document.querySelector<HTMLElement>('#center-notice')!;
    notice.hidden = snapshot.phase !== 'preparing' || personal.spectating;
    const own = snapshot.actors.find(a => a.id === personal.actorId);
    if (own && document.querySelector('#agent-avatar')!.getAttribute('data-species') !== own.species) {
      document.querySelector('#agent-avatar')!.innerHTML = animalIcon(own.species, own.accessory); document.querySelector('#agent-avatar')!.setAttribute('data-species', own.species);
    }
    const missionKey = personal.missions.map(m => `${m.kind}${m.done}`).join('');
    if (missionKey !== this.lastMission) {
      document.querySelector('#mission-list')!.innerHTML = personal.missions.map((m, i) => `<div class="mission ${m.done ? 'done' : ''}"><div class="mission-icon">${icon(m.done ? 'check' : m.kind === 'transmitter' ? 'signal' : m.kind === 'cache' ? 'folder' : 'pin')}</div><div><span>OBJETIVO 0${i + 1}</span><strong>${m.title}</strong><small>${m.done ? 'Informação recuperada' : m.kind === 'cache' ? 'Investigue três tocas possíveis' : m.kind === 'delivery' ? 'Siga animal transportando sinalizador' : 'Permaneça próximo por oito segundos'}</small></div><span class="mission-distance" data-distance="${m.kind}"></span></div>`).join(''); this.lastMission = missionKey;
    }
    for (const m of personal.missions) {
      const el = document.querySelector(`[data-distance="${m.kind}"]`); if (el) el.textContent = m.done ? '✓' : `${Math.round(Math.hypot(position.x - m.x, position.z - m.z))}m`;
    }
    const key = JSON.stringify(personal.target);
    if (key !== this.lastTarget) {
      const target = personal.target;
      document.querySelector('#target-portrait')!.innerHTML = animalIcon(target?.species, target?.accessory);
      text('target-name', target ? `${SPECIES_NAMES[target.species]} ${COLOR_NAMES[target.color]}` : 'Nenhum alvo ativo');
      text('target-description', target ? ACCESSORY_NAMES[target.accessory] : 'Concentre-se na sua extração'); this.lastTarget = key;
    }
    const ex = document.querySelector<HTMLElement>('#extraction-note')!;
    ex.classList.toggle('ready', personal.intel >= 3);
    ex.innerHTML = `${icon('exit')} ${personal.intel >= 3 ? 'Extração liberada. Encontre uma saída.' : 'Três informações liberam sua extração.'}`;
    this.map.querySelector('#map-self')!.setAttribute('cx', String(position.x * 2 + 58)); this.map.querySelector('#map-self')!.setAttribute('cy', String(position.z * 2 + 58));
    this.map.querySelector('#map-camera')!.setAttribute('transform', `translate(${position.x * 2 + 58} ${position.z * 2 + 58}) rotate(${-cameraHeading * 180 / Math.PI})`);
    const missionDots = personal.missions.filter(m => !m.done).flatMap(m => m.kind === 'cache' ? CACHES : [m]);
    this.map.querySelector('#map-missions')!.innerHTML = missionDots.map(m => `<circle cx="${m.x * 2 + 58}" cy="${m.z * 2 + 58}" r="1.5" fill="#edc97e"/>`).join('');
    this.map.querySelector('#map-alerts')!.innerHTML = snapshot.alerts.slice(-6).map(a => `<circle cx="${a.x * 2 + 58}" cy="${a.z * 2 + 58}" r="7" fill="none" stroke="${a.kind === 'shot' ? '#ee9276' : '#cef5a5'}" stroke-width="1" opacity=".8"/>`).join('');
    const nearby = personal.missions.find(m => !m.done && Math.hypot(m.x - position.x, m.z - position.z) < 2.3);
    const cache = personal.missions.find(m => m.kind === 'cache' && !m.done) && CACHES.some(p => Math.hypot(p.x - position.x, p.z - position.z) < 2.3);
    const zone = EXTRACTIONS.some(p => Math.hypot(p.x - position.x, p.z - position.z) < 2.5);
    const supply = SUPPLIES.some(p => Math.hypot(p.x - position.x, p.z - position.z) < 2);
    const prompt = document.querySelector<HTMLElement>('#interaction-prompt')!;
    prompt.hidden = personal.spectating || snapshot.phase !== 'active' || !(nearby || cache || zone || supply || personal.extracting);
    const interactionTitle = personal.extracting > 0 ? `Resgate chegando: ${Math.ceil(20 - personal.extracting)}s` : zone ? personal.intel >= 3 ? 'Solicitar extração' : 'Você precisa de três informações' : supply ? 'Reabastecer munição' : nearby?.title || 'Investigar toca';
    text('interaction-title', interactionTitle);
    const progress = personal.extracting > 0 ? personal.extracting / 20 : personal.interaction / (nearby?.duration || 3);
    document.querySelector<HTMLElement>('#interaction-fill')!.style.width = `${Math.min(100, progress * 100)}%`;
    const results = document.querySelector<HTMLElement>('#results')!; results.hidden = snapshot.phase !== 'results';
    if (snapshot.phase === 'results') {
      text('result-title', snapshot.winner === personal.name ? 'Você desapareceu sem deixar rastros.' : snapshot.winner ? 'Alguém foi mais discreto.' : 'Todos perderam seus rastros.');
      text('winner-name', snapshot.winner || 'RODADA EMPATADA'); text('result-reason', snapshot.reason); text('result-next', `Próxima operação começa em ${remaining}s`);
    }
  }
}
