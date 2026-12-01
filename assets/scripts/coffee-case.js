/** Coffee Run: real media and an inspectable view of the delivered REAPER project. */
const MEDIA = new URL('../media/coffee/', import.meta.url);
const asset = (name) => new URL(name, MEDIA).href;
const DURATION = 184.583333;
const sources = [
  ['1318', 'Concrete footsteps', '61.54 s', 'Fast Steps on Concrete', 'fast-steps-on-concrete-s1318'],
  ['1155', 'A pour into a mug', '6.87 s', 'Hot water in mug #1', 'hot-water-in-mug-s1155'],
  ['1713', 'A Paris street', '116.82 s', 'Little Parisian Street', 'little-parisian-street-s1713'],
  ['1517', 'Wooden footsteps', '23.30 s', 'Steps on a wooden floor #3', 'steps-on-a-wooden-floor-3-s1517'],
  ['1104', 'Coat movement', '8.39 s', 'Synthetic Coat Rubbed', 'synthetic-coat-rubbed-s1104'],
  ['1204', 'Glass on a table', '38.22 s', 'Glass, Placed on Table', 'glass-placed-on-table-s1204'],
  ['1703', 'A creaking door', '4.09 s', 'Apartment Door, Opening #2', 'apartment-door-opening-2-s1703'],
  ['2434', 'Ventilation', '9.76 s', 'Ventilation #3', 'ventilation-3-s2434'],
];
const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 11 7-11 7Z" fill="currentColor"/></svg>';
const pauseIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM15 5h4v14h-4z" fill="currentColor"/></svg>';
const esc = (value) => String(value).replace(/[&<>"']/g, (s) => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[s]));
const clock = (time) => `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`;

function sourceCard([id, title, duration]) {
  return `<div class="coffee-source" data-source="${id}">
    <button class="coffee-source__play" type="button" aria-label="Play source: ${title}" aria-pressed="false">
      <span class="coffee-source__icon">${playIcon}</span>
      <span class="coffee-source__title">${title}</span>
      <span class="coffee-source__wave"><img src="${asset(`${id}-wave.svg`)}" alt="" width="400" height="40" loading="lazy"></span>
      <span class="coffee-source__duration">${duration}</span>
    </button>
    <audio preload="none" data-file="${id}.m4a"></audio>
  </div>`;
}

function film(kind, label, title) {
  return `<figure class="coffee-film coffee-film--${kind}">
    <figcaption><span class="coffee-eyebrow">${label}</span><h4>${title}</h4><span class="coffee-film__sound">${kind === 'before' ? 'Silent' : 'Sound on'}</span></figcaption>
    <div class="coffee-film__screen">
      <img class="coffee-film__poster" src="${asset('coffee-run-poster.jpg')}" alt="A frame from Coffee Run: the protagonist at a café counter." width="1280" height="536" loading="lazy">
      <video preload="none" playsinline ${kind === 'before' ? 'muted' : ''} aria-label="${title}" data-film="${kind}" data-file="coffee-run-${kind === 'before' ? 'silent' : 'redesign'}.web.mp4"></video>
      <button class="coffee-film__start" type="button" data-listen="${kind}" aria-label="${kind === 'before' ? 'Play the silent original' : 'Play the sound redesign'}">${playIcon}<span>${kind === 'before' ? 'Watch the original' : 'Hear the redesign'}</span></button>
    </div>
  </figure>`;
}

/** Mount into a dedicated container. Optional packageUrl enables an externally hosted collected ZIP. */
export function mountCoffeeCase(target, { packageUrl = '' } = {}) {
  if (!target) return null;
  if (target.querySelector('.coffee-case')) return target.querySelector('.coffee-case');
  const root = document.createElement('article');
  root.className = 'coffee-case';
  root.setAttribute('aria-labelledby', 'coffee-case-title');
  root.innerHTML = `
    <header class="coffee-heading">
      <div><p class="coffee-eyebrow">Sound design · Agent delivery</p><h3 id="coffee-case-title">Coffee <em>Run.</em></h3></div>
      <p class="coffee-heading__brief">Turn eight field recordings into Foley, effects and ambience for a silent film.</p>
    </header>
    <div class="coffee-comparison">
      ${film('before', 'Input', 'Silent picture')}
      <ol class="coffee-method" aria-label="Sound design process"><li>Cut</li><li>Layer</li><li>Place</li></ol>
      ${film('after', 'Delivered film', 'Sound redesign')}
    </div>
    <div class="coffee-transport" role="group" aria-label="Synchronized film comparison">
      <button class="coffee-transport__play" type="button" aria-label="Play both films" aria-pressed="false">${playIcon}<span>Play</span></button>
      <span class="coffee-transport__time"><output data-coffee-time>0:00</output><span> / 3:04</span></span>
      <input class="coffee-transport__seek" type="range" min="0" max="${DURATION}" step="0.041666667" value="0" aria-label="Film position" aria-valuetext="0:00 of 3:04">
      <div class="coffee-listening" role="group" aria-label="Choose which version to hear"><button type="button" data-listen="before" aria-pressed="false">Original</button><button type="button" data-listen="after" aria-pressed="true">Redesign</button></div>
    </div>
    <p class="coffee-playback-note" data-coffee-status aria-live="polite">Same frame. Switch the sound.</p>
    <section class="coffee-palette" aria-labelledby="coffee-palette-title">
      <div class="coffee-subheading"><h4 id="coffee-palette-title">The raw material</h4><p>8 complete recordings · tap to listen</p></div>
      <div class="coffee-sources">${sources.map(sourceCard).join('')}</div>
    </section>
    <div class="coffee-evidence">
      <details class="coffee-project"><summary><span><strong>Inside the saved project</strong><small>REAPER · tracks, edits &amp; processing</small></span><span class="coffee-summary-icon" aria-hidden="true">+</span></summary>
        <div class="coffee-project__body"><p class="coffee-detail-note">Saved REAPER session: 19 tracks and buses, 632 audio items.</p>
          <div class="coffee-project__transforms"><span><b>Footsteps</b> cut + retime</span><span><b>Ventilation</b> filter + layer</span><span><b>Street</b> perspective + reverb</span></div>
          <div class="coffee-timeline" data-project-timeline><p>Open to load the project timeline.</p></div>
          <p class="coffee-detail-note">Positions and lengths are read from the RPP. Hover an edit for its source, offset and rate. <a href="${asset('project-view.json')}" download>Project data</a></p>
        </div>
      </details>
      <details class="coffee-handoff"><summary><span><strong>Files &amp; credits</strong><small>Review film · editable session · original sources</small></span><span class="coffee-summary-icon" aria-hidden="true">+</span></summary>
        <div class="coffee-handoff__body">
          <div class="coffee-deliverables"><div><span class="coffee-eyebrow">Review film</span><h4>sound_redesign.mp4</h4><a href="${asset('coffee-run-redesign.web.mp4')}" download>Download full web film · MP4</a></div><div><span class="coffee-eyebrow">Editable session</span><h4>CoffeeRun_SoundRedesign.rpp</h4><a href="${asset('CoffeeRun_SoundRedesign.rpp')}" download>Download REAPER project · RPP</a>${packageUrl ? `<a href="${esc(packageUrl)}" download>Download collected project · ZIP</a>` : ''}</div></div>
          <p class="coffee-detail-note">The RPP needs the collected <code>Media/</code> folder. Web films are full-length 1280 × 536 previews; the original delivery is 1920 × 804 at 24 fps.</p>
          <div class="coffee-file-links"><a href="${asset('HANDOVER_NOTES.md')}" download>Handover notes</a><a href="${asset('program-checks.json')}" download>Program checks</a><a href="${asset('provenance.json')}" download>Source &amp; derivative record</a></div>
          <p class="coffee-detail-note">Checks cover dimensions, frame count, video packets and timestamps, audio format, and ZIP integrity. The review film is assessed against the task rubric; the collected session is unscored. The handover flags close-up footstep alignment for revision. A full rubric score and independent listening review are not available.</p>
          <div class="coffee-source-credits"><h4>Original recordings</h4><div>${sources.map(([id, title, , original, page]) => `<a href="https://bigsoundbank.com/${page}.html" target="_blank" rel="noopener noreferrer" aria-label="Source and credit: ${esc(original)}">${title}<span>${id}</span></a>`).join('')}</div></div>
        </div>
      </details>
    </div>
    <footer class="coffee-credit"><p>Picture: <a href="https://studio.blender.org/films/coffee-run/" target="_blank" rel="noopener noreferrer">Blender Studio</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Audio removed; picture resized and re-encoded.<br>Recordings: Joseph SARDIN / BigSoundBank · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener noreferrer">CC0</a>.</p><button type="button" data-coffee-task>Task &amp; rubric</button></footer>`;
  target.append(root);

  const controller = new AbortController();
  const on = (node, name, fn, options = {}) => node.addEventListener(name, fn, { ...options, signal: controller.signal });
  const original = root.querySelector('[data-film="before"]');
  const redesign = root.querySelector('[data-film="after"]');
  const films = [original, redesign];
  const audios = [...root.querySelectorAll('audio')];
  const play = root.querySelector('.coffee-transport__play');
  const seek = root.querySelector('.coffee-transport__seek');
  const time = root.querySelector('[data-coffee-time]');
  const status = root.querySelector('[data-coffee-status]');
  let selected = 'after';
  let position = 0;
  let playing = false;
  let playAttempt = 0;

  function updatePlay(next) {
    playing = next;
    root.classList.toggle('is-playing', next);
    play.innerHTML = `${next ? pauseIcon : playIcon}<span>${next ? 'Pause' : 'Play'}</span>`;
    play.setAttribute('aria-label', `${next ? 'Pause' : 'Play'} both films`);
    play.setAttribute('aria-pressed', String(next));
  }
  function pauseFilms() {
    ++playAttempt;
    films.forEach((film) => film.pause());
    updatePlay(false);
    status.textContent = `Paused at ${clock(position)} · same frame in both films`;
  }
  function stopSources() { audios.forEach((audio) => audio.pause()); }
  function pauseAll() { pauseFilms(); stopSources(); }
  function claimMedia() { window.dispatchEvent(new CustomEvent('see2work:media-start', { detail: { scope: 'coffee' } })); }
  function setPosition(next) {
    position = Math.max(0, Math.min(DURATION, next));
    for (const film of films) if (film.readyState >= 1) film.currentTime = position;
    seek.value = String(position);
    seek.setAttribute('aria-valuetext', `${clock(position)} of 3:04`);
    time.value = clock(position);
  }
  function selectVersion(kind) {
    selected = kind;
    original.muted = true;
    redesign.muted = kind !== 'after';
    root.querySelectorAll('.coffee-listening [data-listen]').forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.listen === kind)));
    root.dataset.listening = kind;
    root.querySelector('.coffee-film--after .coffee-film__sound').textContent = kind === 'after' ? 'Sound on' : 'Muted';
  }
  function startFilms() {
    stopSources();
    claimMedia();
    const attempt = ++playAttempt;
    if (position >= DURATION - 0.1) position = 0;
    for (const film of films) {
      if (!film.src) film.src = asset(film.dataset.file);
      if (film.readyState >= 1) film.currentTime = position;
    }
    selectVersion(selected);
    updatePlay(true);
    status.textContent = selected === 'after' ? 'Sound redesign · playing in sync' : 'Silent original · playing in sync';
    // Both play calls stay inside the user's gesture, including on mobile Safari.
    Promise.all(films.map((film) => film.play())).catch((error) => {
      if (attempt !== playAttempt || error.name === 'AbortError') return;
      pauseFilms();
      status.textContent = 'Playback could not start. Press Play to try again, or download the review below.';
    });
  }
  on(play, 'click', () => playing ? pauseFilms() : startFilms());
  on(seek, 'input', () => setPosition(Number(seek.value)));
  root.querySelectorAll('[data-listen]').forEach((button) => on(button, 'click', () => {
    selectVersion(button.dataset.listen);
    if (button.classList.contains('coffee-film__start')) startFilms();
    else status.textContent = selected === 'after' ? 'Sound redesign selected' : 'Silent original selected';
  }));
  for (const film of films) {
    on(film, 'loadedmetadata', () => { film.currentTime = position; });
    on(film, 'loadeddata', () => film.parentElement.classList.add('is-loaded'));
    on(film, 'error', () => { pauseFilms(); status.textContent = 'The film could not load. Try again or use the review download below.'; });
  }
  on(redesign, 'timeupdate', () => {
    if (!playing) return;
    position = redesign.currentTime;
    seek.value = String(position);
    time.value = clock(position);
    seek.setAttribute('aria-valuetext', `${clock(position)} of 3:04`);
    if (original.readyState >= 2 && Math.abs(original.currentTime - position) > 0.12) original.currentTime = position;
  });
  on(redesign, 'ended', () => { pauseFilms(); setPosition(DURATION); status.textContent = 'End of the film. Press Play to watch again.'; });

  root.querySelectorAll('.coffee-source').forEach((card) => {
    const button = card.querySelector('button');
    const audio = card.querySelector('audio');
    const title = card.querySelector('.coffee-source__title').textContent;
    function sourceState(active) {
      card.classList.toggle('is-playing', active);
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', `${active ? 'Pause' : 'Play'} source: ${title}`);
      card.querySelector('.coffee-source__icon').innerHTML = active ? pauseIcon : playIcon;
    }
    on(button, 'click', () => {
      if (!audio.paused) { audio.pause(); return; }
      pauseAll(); claimMedia();
      if (!audio.src) audio.src = asset(audio.dataset.file);
      audio.play().catch(() => { sourceState(false); status.textContent = 'The source could not play. Its original recording is linked under Files & credits.'; });
    });
    on(audio, 'play', () => { sourceState(true); status.textContent = `Source preview: ${title}. The film comparison is paused.`; });
    on(audio, 'timeupdate', () => {
      const progress = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration * 100 : 0;
      card.style.setProperty('--source-progress', `${progress}%`);
    });
    on(audio, 'pause', () => sourceState(false));
    on(audio, 'ended', () => sourceState(false));
  });
  on(window, 'see2work:media-start', (event) => { if (event.detail?.scope !== 'coffee') pauseAll(); });
  on(document, 'play', (event) => { if (event.target instanceof HTMLMediaElement && !root.contains(event.target)) pauseAll(); }, { capture: true });
  on(document, 'visibilitychange', () => { if (document.hidden) pauseAll(); });
  on(window, 'pagehide', pauseAll);
  on(window, 'popstate', pauseAll);
  // SPA route changes hide an ancestor without unloading the document.
  const visibility = new MutationObserver(() => { if (root.closest('[hidden]')) pauseAll(); });
  for (let ancestor = target; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) visibility.observe(ancestor, { attributes: true, attributeFilter: ['hidden'] });

  on(root.querySelector('[data-coffee-task]'), 'click', () => {
    pauseAll();
    window.dispatchEvent(new CustomEvent('see2work:task-open', { detail: { taskId: 'foley-sound-design' } }));
  });
  let projectLoaded = false;
  on(root.querySelector('.coffee-project'), 'toggle', async (event) => {
    if (!event.currentTarget.open || projectLoaded) return;
    projectLoaded = true;
    const chart = root.querySelector('[data-project-timeline]');
    chart.innerHTML = '<p>Loading the saved project…</p>';
    try {
      const response = await fetch(asset('project-view.json'), { signal: controller.signal });
      if (!response.ok) throw new Error('Project data unavailable');
      const project = await response.json();
      chart.innerHTML = renderProject(project);
    } catch (error) {
      if (error.name === 'AbortError') return;
      projectLoaded = false;
      chart.innerHTML = `<p>Project data could not load. <a href="${asset('CoffeeRun_SoundRedesign.rpp')}" download>Download the original RPP</a> or reopen this panel to retry.</p>`;
    }
  });
  selectVersion('after');
  // Consumers can tear down listeners before replacing this section.
  root.destroy = () => { pauseAll(); controller.abort(); visibility.disconnect(); root.remove(); };
  return root;
}

function renderProject(project) {
  const tracks = project.tracks.filter((track) => track.items.length && track.name !== 'PICTURE');
  const rows = tracks.map((track) => {
    const filenames = [...new Set(track.items.map((item) => item.source?.split('/').pop()).filter(Boolean))];
    const family = track.name.startsWith('AMB') ? 'ambience' : /Whoosh|Impacts/.test(track.name) ? 'effects' : 'foley';
    const bars = track.items.map((item) => {
      const x = item.start / project.duration * 1000;
      const width = Math.max(1, item.duration / project.duration * 1000);
      const label = `${item.name} · ${item.start.toFixed(3)}–${(item.start + item.duration).toFixed(3)} s · ${item.source} · offset ${item.source_offset?.toFixed(3) ?? 0} s · ${item.rate ?? 1}×`;
      return `<rect x="${x.toFixed(2)}" y="4" width="${width.toFixed(2)}" height="20" rx="1"><title>${esc(label)}</title></rect>`;
    }).join('');
    return `<div class="coffee-track coffee-track--${family}"><div class="coffee-track__label"><strong>${esc(track.name)}</strong><span>${track.items.length} edits · ${filenames.map(esc).join(', ')}</span></div><svg viewBox="0 0 1000 28" preserveAspectRatio="none" role="img" aria-label="${esc(track.name)}: ${track.items.length} audio items across the full film"><path d="M0 0v28M271 0v28M542 0v28M813 0v28"/>${bars}</svg><div class="coffee-track__fx">${track.plugins.map(esc).join(' · ') || 'No track insert'}${track.automation.length ? ` / ${track.automation.map(esc).join(', ')} automation` : ''}</div></div>`;
  }).join('');
  return `<div class="coffee-timeline__key"><span>Foley</span><span>Effects</span><span>Ambience</span></div><div class="coffee-timeline__scroll"><div class="coffee-timeline__grid"><div class="coffee-timeline__ruler"><span>Source tracks</span><div><span>0:00</span><span>0:50</span><span>1:40</span><span>2:30</span><span>3:04</span></div></div>${rows}</div></div><p class="coffee-routing">Foley + FX + ambience → MIX BUS (ReaComp) → master (ReaLimit). ROOM / HALL sends use ReaVerbate.</p>`;
}
