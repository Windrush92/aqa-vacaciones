import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// AQA — Calendario Atención al Cliente (Chuli, Agus, Anto, Nela, Pablo, Lourdes y Josefina)

const SUPABASE_URL = 'https://kxczzdgctplwayahdrpz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt4Y3p6ZGdjdHBsd2F5YWhkcnB6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk2Nzc0NjUsImV4cCI6MjEwNTI1MzQ2NX0.iyWDTbXzo6AnYJoatTMU5A9jTb0Z9aS4hWRjT46wOlk';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const TEAM = [
  { id: 'chuli',    name: 'Chuli',    initials: 'CH', ink: '#C84332', bg: '#FDECE9' },
  { id: 'agus',     name: 'Agus',     initials: 'AG', ink: '#2350B3', bg: '#EAF0FB' },
  { id: 'anto',     name: 'Anto',     initials: 'AN', ink: '#B86B0B', bg: '#FDF2DF' },
  { id: 'nela',     name: 'Nela',     initials: 'NE', ink: '#226D52', bg: '#E7F5EF' },
  { id: 'pablo',    name: 'Pablo',    initials: 'PA', ink: '#6D28D9', bg: '#F2EBFE' },
  { id: 'lourdes',  name: 'Lourdes',  initials: 'LO', ink: '#B02A5B', bg: '#FCEAF1' },
  { id: 'josefina', name: 'Josefina', initials: 'JO', ink: '#0F766E', bg: '#E6F7F5' },
];

const MOTIVOS = [
  { id: 'vacaciones',    label: 'Vacaciones' },
  { id: 'franco',        label: 'Franco' },
  { id: 'dia_off',       label: 'Día off' },
  { id: 'cumpleanos',    label: 'Cumpleaños' },
  { id: 'licencia',      label: 'Estudio / Licencia' },
  { id: 'personalizado', label: 'Personalizado' },
];

const STORAGE_KEY = 'aqa_vacaciones_atc_v2';
const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

// Feriados Nacionales Argentina (2026 y 2027)
const FERIADOS = {
  // 2026
  '2026-01-01': 'Año Nuevo',
  '2026-02-16': 'Carnaval',
  '2026-02-17': 'Carnaval',
  '2026-03-23': 'Puente turístico',
  '2026-03-24': 'Día de la Memoria',
  '2026-04-02': 'Malvinas / Jueves Santo',
  '2026-04-03': 'Viernes Santo',
  '2026-05-01': 'Día del Trabajador',
  '2026-05-25': 'Revolución de Mayo',
  '2026-06-17': 'Paso a la Inm. Güemes',
  '2026-06-20': 'Día de la Bandera',
  '2026-07-09': 'Día de la Independencia',
  '2026-07-10': 'Puente turístico',
  '2026-08-17': 'Paso a la Inm. San Martín',
  '2026-10-12': 'Diversidad Cultural',
  '2026-11-20': 'Soberanía Nacional',
  '2026-12-07': 'Puente turístico',
  '2026-12-08': 'Inmaculada Concepción',
  '2026-12-25': 'Navidad',
  // 2027
  '2027-01-01': 'Año Nuevo',
  '2027-02-08': 'Carnaval',
  '2027-02-09': 'Carnaval',
  '2027-03-24': 'Día de la Memoria',
  '2027-03-25': 'Jueves Santo',
  '2027-03-26': 'Viernes Santo',
  '2027-04-02': 'Día de Malvinas',
  '2027-05-01': 'Día del Trabajador',
  '2027-05-25': 'Revolución de Mayo',
  '2027-06-20': 'Día de la Bandera',
  '2027-06-21': 'Paso a la Inm. Güemes',
  '2027-07-09': 'Día de la Independencia',
  '2027-08-16': 'Paso a la Inm. San Martín',
  '2027-10-11': 'Diversidad Cultural',
  '2027-11-20': 'Soberanía Nacional',
  '2027-12-08': 'Inmaculada Concepción',
  '2027-12-25': 'Navidad',
};

const state = {
  view: 'month', // 'month' | 'team'
  memberFilter: 'all',
  today: null,
  activeMonth: null,
  selectedDate: null,
  events: [],
  editingId: null,
  formMotivo: 'vacaciones',
  formMembers: new Set(['chuli']),
};

(async () => {
  if (typeof Temporal === 'undefined') {
    const mod = await import('https://esm.sh/temporal-polyfill');
    globalThis.Temporal = mod.Temporal;
  }
  initApp();
})();

async function initApp() {
  state.today = Temporal.Now.plainDateISO();
  state.selectedDate = state.today;
  state.activeMonth = state.today.toPlainYearMonth();

  setupDialogs();
  bindControls();
  renderMemberPills();
  await loadInitialEvents();
  subscribeRealtime();
  renderAll();
}

function getMotivoLabel(ev) {
  if (ev.motivo === 'personalizado' && ev.customLabel) return ev.customLabel;
  return (MOTIVOS.find((m) => m.id === ev.motivo) || MOTIVOS[0]).label;
}

function mapRowToEvent(row) {
  return {
    id: row.id,
    members: row.members || [],
    motivo: row.motivo,
    customLabel: row.custom_label || '',
    startDate: row.start_date,
    endDate: row.end_date,
    notes: row.notes || '',
  };
}

async function fetchEventsFromSupabase() {
  const { data, error } = await supabase
    .from('aqa_vacaciones')
    .select('*')
    .order('start_date', { ascending: true });
  if (error) throw error;
  state.events = (data || []).map(mapRowToEvent);
  saveEvents();
}

function subscribeRealtime() {
  supabase
    .channel('aqa_vacaciones_live')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'aqa_vacaciones' },
      async () => {
        try {
          await fetchEventsFromSupabase();
          renderAll();
        } catch {
          // ignore transient realtime refresh errors
        }
      }
    )
    .subscribe();
}

async function loadInitialEvents() {
  try {
    await fetchEventsFromSupabase();
    return;
  } catch {
    showToast('Sin conexión a Supabase, usando caché local');
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        state.events = parsed;
        return;
      }
    }
  } catch {
    // ignore storage errors
  }

  state.events = [];
}

function saveEvents() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.events));
  } catch {
    // ignore
  }
}

function withViewTransition(fn, focusEl) {
  if (!document.startViewTransition) {
    fn();
    focusEl?.focus({ preventScroll: true });
    return;
  }
  const transition = document.startViewTransition(() => fn());
  if (focusEl) {
    transition.finished.finally(() => focusEl.focus({ preventScroll: true }));
  }
}

function bindControls() {
  document.getElementById('btnToday').addEventListener('click', () => {
    withViewTransition(() => {
      state.selectedDate = state.today;
      state.activeMonth = state.today.toPlainYearMonth();
      renderAll();
    });
  });

  document.getElementById('btnPrev').addEventListener('click', () => shiftPeriod(-1));
  document.getElementById('btnNext').addEventListener('click', () => shiftPeriod(1));

  document.querySelectorAll('.view-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      const nextView = tab.dataset.view;
      if (nextView === state.view) return;
      withViewTransition(() => {
        state.view = nextView;
        document.querySelectorAll('.view-tab').forEach((t) => {
          const active = t.dataset.view === nextView;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        renderAll();
      }, document.getElementById('currentPeriodLabel'));
    });
  });

  document.querySelector('[data-member="all"]').addEventListener('click', () => {
    setMemberFilter('all');
  });

  document.getElementById('btnNewEvent').addEventListener('click', () => {
    openEventModal({ startDate: state.selectedDate.toString() });
  });

  document.getElementById('btnShare').addEventListener('click', openShareModal);
}

function shiftPeriod(delta) {
  withViewTransition(() => {
    if (state.view === 'team') {
      state.selectedDate = state.selectedDate.add({ days: delta * 7 });
      state.activeMonth = state.selectedDate.toPlainYearMonth();
    } else {
      state.activeMonth = state.activeMonth.add({ months: delta });
      state.selectedDate = state.activeMonth.toPlainDate({ day: 1 });
    }
    renderAll();
  });
}

function setMemberFilter(memberId) {
  state.memberFilter = memberId;
  document.querySelectorAll('.member-pill').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.member === memberId);
  });
  renderStage();
}

function renderMemberPills() {
  const container = document.getElementById('memberPills');
  container.innerHTML = '';
  for (const m of TEAM) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'member-pill';
    btn.dataset.member = m.id;
    btn.innerHTML = `
      <span class="pill-avatar" style="background:${m.ink}">${m.initials}</span>
      <span>${m.name}</span>
      <span class="pill-count" id="count-${m.id}">0</span>
    `;
    btn.addEventListener('click', () => setMemberFilter(m.id));
    container.appendChild(btn);
  }
}

function dateInRange(iso, startIso, endIso) {
  return iso >= startIso && iso <= (endIso || startIso);
}

function updateCounts() {
  const monthStart = state.activeMonth.toPlainDate({ day: 1 }).toString();
  const monthEnd = state.activeMonth.toPlainDate({ day: state.activeMonth.daysInMonth }).toString();

  const overlapsMonth = (ev) => ev.startDate <= monthEnd && (ev.endDate || ev.startDate) >= monthStart;
  const monthEvents = state.events.filter(overlapsMonth);

  document.getElementById('count-all').textContent = String(monthEvents.length);
  for (const m of TEAM) {
    const count = monthEvents.filter((ev) => ev.members.includes(m.id)).length;
    const el = document.getElementById(`count-${m.id}`);
    if (el) el.textContent = String(count);
  }
}

function getFilteredEvents() {
  if (state.memberFilter === 'all') return state.events;
  return state.events.filter((ev) => ev.members.includes(state.memberFilter));
}

function renderAll() {
  updatePeriodLabel();
  updateCounts();
  renderStage();
}

function updatePeriodLabel() {
  const label = document.getElementById('currentPeriodLabel');
  if (state.view === 'team') {
    const weekDays = getWeekDates(state.selectedDate);
    const start = weekDays[0];
    const end = weekDays[6];
    label.textContent = `${start.day} ${MONTHS_ES[start.month - 1].slice(0, 3)} – ${end.day} ${MONTHS_ES[end.month - 1].slice(0, 3)} ${end.year}`;
  } else {
    const mName = MONTHS_ES[state.activeMonth.month - 1];
    label.textContent = `${mName} ${state.activeMonth.year}`;
  }
}

function renderStage() {
  const stage = document.getElementById('calendarStage');
  stage.innerHTML = '';
  if (state.view === 'month') renderMonthView(stage);
  else if (state.view === 'team') renderTeamMatrixView(stage);
  else renderSummaryView(stage);
}

function formatShortDate(iso) {
  const d = Temporal.PlainDate.from(iso);
  const wd = WEEKDAYS_SHORT[d.dayOfWeek % 7];
  return `${wd} ${d.day} ${MONTHS_ES[d.month - 1].slice(0, 3)}`;
}

function renderSummaryView(container) {
  const wrap = document.createElement('div');
  wrap.className = 'board-wrap';

  const monthStart = state.activeMonth.toPlainDate({ day: 1 }).toString();
  const monthEnd = state.activeMonth.toPlainDate({ day: state.activeMonth.daysInMonth }).toString();
  const visibleMembers = state.memberFilter === 'all'
    ? TEAM
    : TEAM.filter((m) => m.id === state.memberFilter);

  const monthEvents = state.events
    .filter((ev) => ev.startDate <= monthEnd && (ev.endDate || ev.startDate) >= monthStart)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  for (const member of visibleMembers) {
    const col = document.createElement('div');
    col.className = 'board-column';
    const memberEvents = monthEvents.filter((ev) => ev.members.includes(member.id));

    col.innerHTML = `
      <div class="board-col-head">
        <div class="board-col-title">
          <span class="pill-avatar" style="background:${member.ink}">${member.initials}</span>
          <span>${member.name}</span>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <span class="pill-count">${memberEvents.length}</span>
          <button type="button" class="icon-btn" style="width:26px; height:26px; font-size:14px;" title="Cargar ausencia para ${member.name}" aria-label="Cargar ausencia para ${member.name}">+</button>
        </div>
      </div>
    `;

    col.querySelector('.icon-btn').addEventListener('click', () => {
      openEventModal({ startDate: state.selectedDate.toString(), members: [member.id] });
    });

    if (memberEvents.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'rail-empty';
      empty.textContent = 'Sin ausencias este mes';
      col.appendChild(empty);
    } else {
      for (const ev of memberEvents) {
        const card = document.createElement('div');
        card.className = 'board-card';
        const endIso = ev.endDate || ev.startDate;
        const rangeLabel = endIso === ev.startDate
          ? formatShortDate(ev.startDate)
          : `${formatShortDate(ev.startDate)} → ${formatShortDate(endIso)}`;

        card.innerHTML = `
          <div class="board-card-date">${rangeLabel}</div>
          <div class="board-card-title" style="color:${member.ink}">${escapeHtml(getMotivoLabel(ev))}</div>
          ${ev.notes ? `<div style="font-size:12px; color:var(--ink-muted);">${escapeHtml(ev.notes)}</div>` : ''}
        `;
        card.addEventListener('click', () => openEventModal({ event: ev }));
        col.appendChild(card);
      }
    }

    wrap.appendChild(col);
  }

  container.appendChild(wrap);
}

function renderMonthView(container) {
  const header = document.createElement('div');
  header.className = 'month-weekdays';
  for (const wd of WEEKDAYS_SHORT) {
    const cell = document.createElement('div');
    cell.className = 'weekday-cell';
    cell.textContent = wd;
    header.appendChild(cell);
  }
  container.appendChild(header);

  const grid = document.createElement('div');
  grid.className = 'month-grid';

  const firstOfMonth = state.activeMonth.toPlainDate({ day: 1 });
  // dayOfWeek: 7 = Domingo -> 0, 1 = Lunes -> 1 ... 6 = Sábado -> 6
  const offset = firstOfMonth.dayOfWeek % 7;
  const startGrid = firstOfMonth.subtract({ days: offset });
  const totalCells = offset + state.activeMonth.daysInMonth > 35 ? 42 : 35;

  const filtered = getFilteredEvents();

  for (let i = 0; i < totalCells; i++) {
    const dateObj = startGrid.add({ days: i });
    const iso = dateObj.toString();
    const isOutside = dateObj.month !== state.activeMonth.month;
    const isToday = dateObj.equals(state.today);
    const holidayName = FERIADOS[iso];

    const cell = document.createElement('div');
    cell.className = 'day-cell';
    if (isOutside) cell.classList.add('is-outside');
    if (isToday) cell.classList.add('is-today');
    if (holidayName) cell.classList.add('is-holiday');

    cell.innerHTML = `
      <div class="day-cell-top">
        <span class="day-num">${dateObj.day}</span>
        <span class="day-add-hint" aria-hidden="true">+</span>
      </div>
      ${holidayName ? `<div class="holiday-pill" title="Feriado: ${escapeHtml(holidayName)}">${escapeHtml(holidayName)}</div>` : ''}
      <div class="day-events"></div>
    `;

    const eventsWrap = cell.querySelector('.day-events');
    const dayEvents = filtered.filter((ev) => dateInRange(iso, ev.startDate, ev.endDate));

    dayEvents.slice(0, 4).forEach((ev) => {
      eventsWrap.appendChild(createVacationChip(ev));
    });

    if (dayEvents.length > 4) {
      const more = document.createElement('div');
      more.className = 'more-events-label';
      more.textContent = `+${dayEvents.length - 4} más`;
      eventsWrap.appendChild(more);
    }

    cell.addEventListener('click', (e) => {
      if (e.target.closest('.event-chip')) return;
      state.selectedDate = dateObj;
      openEventModal({ startDate: iso, endDate: iso });
    });

    grid.appendChild(cell);
  }

  container.appendChild(grid);
}

function getWeekDates(plainDate) {
  const sunday = plainDate.subtract({ days: plainDate.dayOfWeek % 7 });
  return Array.from({ length: 7 }, (_, i) => sunday.add({ days: i }));
}

function renderTeamMatrixView(container) {
  const wrap = document.createElement('div');
  wrap.className = 'team-matrix-wrap';

  const weekDates = getWeekDates(state.selectedDate);
  const filtered = getFilteredEvents();
  const visibleMembers = state.memberFilter === 'all'
    ? TEAM
    : TEAM.filter((m) => m.id === state.memberFilter);

  const table = document.createElement('table');
  table.className = 'team-matrix';

  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  const corner = document.createElement('th');
  corner.textContent = 'Asesor';
  headRow.appendChild(corner);

  weekDates.forEach((d, idx) => {
    const th = document.createElement('th');
    if (d.equals(state.today)) th.classList.add('is-today-col');
    const holidayName = FERIADOS[d.toString()];
    th.innerHTML = `${WEEKDAYS_SHORT[idx]} ${d.day}${holidayName ? `<span class="matrix-holiday-tag" title="${escapeHtml(holidayName)}">${escapeHtml(holidayName)}</span>` : ''}`;
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (const member of visibleMembers) {
    const tr = document.createElement('tr');

    const memberTd = document.createElement('td');
    memberTd.className = 'matrix-member-cell';
    memberTd.innerHTML = `
      <div class="matrix-member-badge">
        <span class="pill-avatar" style="background:${member.ink}; width:28px; height:28px; font-size:11px;">${member.initials}</span>
        <div class="matrix-member-name">${member.name}</div>
      </div>
    `;
    tr.appendChild(memberTd);

    for (const d of weekDates) {
      const iso = d.toString();
      const td = document.createElement('td');
      td.className = 'matrix-day-cell';
      const cellWrap = document.createElement('div');
      cellWrap.className = 'matrix-day-events';

      const cellEvents = filtered.filter(
        (ev) => dateInRange(iso, ev.startDate, ev.endDate) && ev.members.includes(member.id)
      );

      for (const ev of cellEvents) {
        cellWrap.appendChild(createVacationChip(ev, member));
      }

      td.appendChild(cellWrap);
      td.addEventListener('click', (e) => {
        if (e.target.closest('.event-chip')) return;
        state.selectedDate = d;
        openEventModal({ startDate: iso, endDate: iso, members: [member.id] });
      });
      tr.appendChild(td);
    }

    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  wrap.appendChild(table);
  container.appendChild(wrap);
}

function createVacationChip(ev, forceMember = null) {
  const primaryMember = forceMember || TEAM.find((t) => t.id === ev.members[0]) || TEAM[0];
  const motivoLabel = getMotivoLabel(ev);
  const names = ev.members
    .map((id) => TEAM.find((t) => t.id === id)?.name)
    .filter(Boolean)
    .join(', ');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'event-chip';
  btn.style.background = primaryMember.bg;
  btn.style.color = primaryMember.ink;
  btn.title = ev.notes ? `${names} — ${motivoLabel} (${ev.notes})` : `${names} — ${motivoLabel}`;

  const label = forceMember ? motivoLabel : `${names} · ${motivoLabel}`;
  btn.innerHTML = `<span class="event-chip-title">${escapeHtml(label)}</span>`;

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    openEventModal({ event: ev });
  });
  return btn;
}

// --- Native Dialogs + Top-Layer Fallbacks ---
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
}

async function closeTopLayer(dialog) {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 1000)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

function setupDialogs() {
  const eventDialog = document.getElementById('eventDialog');
  const shareDialog = document.getElementById('shareDialog');

  for (const dialog of [eventDialog, shareDialog]) {
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeTopLayer(dialog);
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e)) closeTopLayer(dialog);
      });
    }
  }

  document.getElementById('btnCloseEventDialog').addEventListener('click', () => closeTopLayer(eventDialog));
  document.getElementById('btnCancelEvent').addEventListener('click', () => closeTopLayer(eventDialog));
  document.getElementById('btnCloseShareDialog').addEventListener('click', () => closeTopLayer(shareDialog));

  const startInput = document.getElementById('evStartDate');
  const endInput = document.getElementById('evEndDate');
  startInput.addEventListener('change', () => {
    if (endInput.value < startInput.value) endInput.value = startInput.value;
  });

  document.getElementById('eventForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await saveEventFromForm();
    closeTopLayer(eventDialog);
  });

  document.getElementById('btnDeleteEvent').addEventListener('click', async () => {
    if (!state.editingId) return;
    const targetId = state.editingId;
    const { error } = await supabase.from('aqa_vacaciones').delete().eq('id', targetId);
    if (error) {
      showToast('Error al eliminar en Supabase');
      return;
    }
    state.events = state.events.filter((ev) => ev.id !== targetId);
    saveEvents();
    renderAll();
    closeTopLayer(eventDialog);
    showToast('Ausencia eliminada');
  });

  document.getElementById('btnCopyShareUrl').addEventListener('click', async () => {
    const input = document.getElementById('shareUrlInput');
    try {
      await navigator.clipboard.writeText(input.value);
      showToast('Link copiado para el equipo');
    } catch {
      input.select();
      document.execCommand('copy');
      showToast('Link copiado');
    }
  });

  document.getElementById('btnExportJson').addEventListener('click', exportJson);
  document.getElementById('inputImportJson').addEventListener('change', importJson);

  document.getElementById('btnClearAll').addEventListener('click', async () => {
    const { error } = await supabase
      .from('aqa_vacaciones')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');
    if (error) {
      showToast('Error al vaciar en Supabase');
      return;
    }
    state.events = [];
    saveEvents();
    renderAll();
    closeTopLayer(shareDialog);
    showToast('Calendario vaciado');
  });
}

function openEventModal({ event = null, startDate = null, endDate = null, members = null } = {}) {
  const dialog = document.getElementById('eventDialog');
  state.editingId = event ? event.id : null;

  document.getElementById('eventDialogTitle').textContent = event ? 'Editar ausencia' : 'Cargar ausencia';
  const defaultDate = startDate || state.selectedDate.toString();
  document.getElementById('evStartDate').value = event ? event.startDate : defaultDate;
  document.getElementById('evEndDate').value = event ? (event.endDate || event.startDate) : (endDate || defaultDate);
  document.getElementById('evNotes').value = event ? (event.notes || '') : '';
  document.getElementById('evCustomMotivo').value = event ? (event.customLabel || '') : '';
  document.getElementById('btnDeleteEvent').hidden = !event;

  state.formMotivo = event ? event.motivo : 'vacaciones';
  state.formMembers = new Set(
    event
      ? event.members
      : (members || (state.memberFilter !== 'all' ? [state.memberFilter] : ['chuli']))
  );

  renderFormChips();
  dialog.showModal();
}

function renderFormChips() {
  const catGrid = document.getElementById('evCategoryGrid');
  catGrid.innerHTML = '';
  for (const m of MOTIVOS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const selected = state.formMotivo === m.id;
    btn.className = `select-chip${selected ? ' is-selected' : ''}`;
    btn.setAttribute('aria-checked', String(selected));
    btn.setAttribute('role', 'radio');
    btn.textContent = m.label;
    btn.addEventListener('click', () => {
      state.formMotivo = m.id;
      renderFormChips();
    });
    catGrid.appendChild(btn);
  }

  const customField = document.getElementById('customMotivoField');
  const customInput = document.getElementById('evCustomMotivo');
  const isCustom = state.formMotivo === 'personalizado';
  customField.hidden = !isCustom;
  customInput.required = isCustom;

  const memGrid = document.getElementById('evMembersGrid');
  memGrid.innerHTML = '';
  for (const m of TEAM) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const selected = state.formMembers.has(m.id);
    btn.className = `select-chip${selected ? ' is-selected' : ''}`;
    btn.setAttribute('aria-pressed', String(selected));
    btn.innerHTML = `<span class="mini-dot" style="background:${m.ink}; border:none; margin:0;"></span>${m.name}`;
    btn.addEventListener('click', () => {
      if (state.formMembers.has(m.id)) {
        if (state.formMembers.size > 1) state.formMembers.delete(m.id);
      } else {
        state.formMembers.add(m.id);
      }
      renderFormChips();
    });
    memGrid.appendChild(btn);
  }
}

async function saveEventFromForm() {
  const startDate = document.getElementById('evStartDate').value;
  let endDate = document.getElementById('evEndDate').value || startDate;
  if (endDate < startDate) endDate = startDate;
  const notes = document.getElementById('evNotes').value.trim();
  const customLabel = state.formMotivo === 'personalizado'
    ? document.getElementById('evCustomMotivo').value.trim()
    : '';
  if (!startDate) return;

  const dbRow = {
    members: Array.from(state.formMembers),
    motivo: state.formMotivo,
    custom_label: customLabel,
    start_date: startDate,
    end_date: endDate,
    notes,
  };

  if (state.editingId) {
    const { data, error } = await supabase
      .from('aqa_vacaciones')
      .update(dbRow)
      .eq('id', state.editingId)
      .select()
      .single();
    if (error) {
      showToast('Error al actualizar en Supabase');
      return;
    }
    const idx = state.events.findIndex((e) => e.id === state.editingId);
    if (idx >= 0) state.events[idx] = mapRowToEvent(data);
    showToast('Ausencia actualizada');
  } else {
    const { data, error } = await supabase
      .from('aqa_vacaciones')
      .insert(dbRow)
      .select()
      .single();
    if (error) {
      showToast('Error al guardar en Supabase');
      return;
    }
    state.events.push(mapRowToEvent(data));
    showToast('Ausencia guardada');
  }

  state.selectedDate = Temporal.PlainDate.from(startDate);
  state.activeMonth = state.selectedDate.toPlainYearMonth();
  saveEvents();
  renderAll();
}

// --- Sharing & Export ---
function openShareModal() {
  const baseUrl = window.location.href.split('#')[0];
  document.getElementById('shareUrlInput').value = baseUrl;
  document.getElementById('shareDialog').showModal();
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state.events, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `aqa-vacaciones-${state.activeMonth.toString()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importJson(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!Array.isArray(parsed)) throw new Error('Invalid');
      const rows = parsed.map((ev) => ({
        members: ev.members || [],
        motivo: ev.motivo || 'vacaciones',
        start_date: ev.startDate || ev.start_date,
        end_date: ev.endDate || ev.end_date || ev.startDate || ev.start_date,
        notes: ev.notes || '',
      }));
      const { error } = await supabase.from('aqa_vacaciones').insert(rows);
      if (error) throw error;
      await fetchEventsFromSupabase();
      renderAll();
      closeTopLayer(document.getElementById('shareDialog'));
      showToast('Calendario importado');
    } catch {
      showToast('No se pudo importar el archivo JSON');
    }
    e.target.value = '';
  };
  reader.readAsText(file);
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 2600);
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
