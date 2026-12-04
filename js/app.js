/**
 * Main Farewell Sheet UI Controller
 */
(function () {
  const { HERO_STICKERS, THEME_MOTIFS } = window.ScrapbookStickers;
  const Storage = window.ScrapbookStorage;

  const state = {
    memories: [],
    cardStyle: 'polaroid',
    nameWarningShown: false
  };

  /**
   * True when the name has at least two words of 2+ letters — enough to tell
   * two classmates with the same first name apart. Deliberately lenient:
   * it is a nudge, not a gate.
   */
  function looksLikeFullName(name) {
    const parts = String(name || '')
      .trim()
      .split(/\s+/)
      .filter(p => p.replace(/[^\p{L}]/gu, '').length >= 2);
    return parts.length >= 2;
  }

  const STYLE_LABELS = {
    polaroid: 'Polaroid',
    'sheet-music': 'Sheet Music',
    'dance-parchment': 'Classical',
    'film-slate': 'Film Slate'
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return 'Just now';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Recent';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function renderHeroStickers() {
    const strip = document.getElementById('heroStickerStrip');
    if (!strip) return;
    strip.innerHTML = HERO_STICKERS.map(
      s => `<span class="hero-sticker" title="${escapeHtml(s.label)}">${s.svg}</span>`
    ).join('');
  }

  function buildCardHTML(memory, options = {}) {
    const styleKey = memory.cardStyle || 'polaroid';
    const styleClass = `style-${styleKey}`;
    const motifSvg = THEME_MOTIFS[styleKey] || THEME_MOTIFS.polaroid;
    const upvotes = Number(memory.upvotes) || 0;
    const isUpvoted = !options.isPreview && Storage.hasUpvoted(memory.id);
    const isMine = !options.isPreview && memory.voterKey && memory.voterKey === Storage.getVoterId();

    const upvoteLabel = upvotes === 1 ? '1 upvote' : `${upvotes} upvotes`;
    const upvoteControl = options.isPreview
      ? `<span class="upvote-btn is-preview" aria-hidden="true">▲ <span>0</span></span>`
      : `<button type="button" class="upvote-btn ${isUpvoted ? 'is-upvoted' : ''}" data-upvote-id="${escapeHtml(memory.id)}" aria-pressed="${isUpvoted}" aria-label="${escapeHtml(upvoteLabel)}. ${isUpvoted ? 'Click to remove your upvote' : 'Click to upvote'}" title="${isUpvoted ? 'Remove upvote' : 'Upvote this memory'}">
          ▲ <span class="upvote-count">${upvotes}</span>
        </button>`;

    // Names are not identity: the server appends "(2)", "(3)" so two
    // classmates with the same name stay tellable apart.
    const shownName = memory.displayName || memory.name || 'Classmate';
    const youTag = isMine ? ` <span class="card-you-tag">you</span>` : '';

    return `
      <article class="memory-card ${styleClass}" data-id="${escapeHtml(memory.id || '')}" ${options.clickable ? 'tabindex="0" role="button"' : ''}>
        <div class="card-tape" aria-hidden="true"></div>
        <div class="card-meta-top">
          <span class="card-theme-badge">
            <span class="card-theme-icon" aria-hidden="true">${motifSvg}</span>
            <span class="card-style-tag">${escapeHtml(STYLE_LABELS[styleKey] || 'Scrapbook')}</span>
          </span>
          <span class="card-date">${escapeHtml(formatDate(memory.timestamp))}</span>
        </div>
        <p class="card-message">${escapeHtml(memory.message)}</p>
        <div class="card-footer">
          <div>
            <div class="card-author">— ${escapeHtml(shownName)}${youTag}</div>
          </div>
          <div class="card-footer-right">
            ${upvoteControl}
          </div>
        </div>
      </article>
    `;
  }

  /** Live feedback on the name field: neutral while empty, ✓ once full. */
  function updateNameHint() {
    const hint = document.getElementById('nameHint');
    const input = document.getElementById('authorName');
    if (!hint || !input) return;

    const value = input.value.trim();
    if (!value) {
      hint.textContent = 'first & last';
      hint.className = 'hint';
      return;
    }
    if (looksLikeFullName(value)) {
      hint.textContent = '✓ full name';
      hint.className = 'hint is-ok';
    } else {
      hint.textContent = 'add last name';
      hint.className = 'hint is-warn';
    }
  }

  function renderLivePreview() {
    const slot = document.getElementById('livePreviewSlot');
    if (!slot) return;

    const nameVal = document.getElementById('authorName').value.trim() || 'Your Name';
    const msgVal =
      document.getElementById('memoryMessage').value.trim() ||
      'Your farewell note for Porishee will look like this on the wall…';

    slot.innerHTML = buildCardHTML(
      {
        id: 'preview',
        timestamp: new Date().toISOString(),
        name: nameVal,
        message: msgVal,
        cardStyle: state.cardStyle,
        upvotes: 0
      },
      { isPreview: true }
    );
  }

  /**
   * Update every on-screen copy of a memory's upvote control (wall card and,
   * if open, the spotlight modal) without re-rendering the whole wall — a
   * full re-render would tear down the modal mid-interaction.
   */
  function paintUpvoteState(id, upvotes, upvoted) {
    const selector = `[data-upvote-id="${CSS.escape(id)}"]`;
    document.querySelectorAll(selector).forEach(el => {
      el.classList.toggle('is-upvoted', upvoted);
      el.setAttribute('aria-pressed', String(upvoted));
      el.title = upvoted ? 'Remove upvote' : 'Upvote this memory';
      const span = el.querySelector('.upvote-count');
      if (span) span.textContent = String(upvotes);
    });
  }

  async function handleUpvoteClick(btn, id) {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.classList.add('is-busy');
    try {
      const res = await Storage.toggleUpvote(id);
      const mem = state.memories.find(m => m.id === id);
      if (mem) mem.upvotes = res.upvotes;
      // Server is authoritative on both count and whether this voter holds a vote.
      paintUpvoteState(id, res.upvotes, res.upvoted);
    } catch (err) {
      showToast(err.message || 'Could not record upvote right now.', true);
    } finally {
      btn.disabled = false;
      btn.classList.remove('is-busy');
    }
  }

  function showToast(message, isError) {
    let el = document.getElementById('appToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'appToast';
      el.className = 'app-toast';
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.toggle('is-error', Boolean(isError));
    el.classList.add('visible');
    window.clearTimeout(showToast._t);
    showToast._t = window.setTimeout(() => el.classList.remove('visible'), 3200);
  }

  function bindUpvoteButtons(scopeEl) {
    scopeEl.querySelectorAll('[data-upvote-id]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        handleUpvoteClick(btn, btn.dataset.upvoteId);
      });
    });
  }

  function renderWall() {
    const wall = document.getElementById('scrapbookWall');
    const countBadge = document.getElementById('wallCountBadge');
    if (!wall) return;

    if (countBadge) countBadge.textContent = String(state.memories.length);

    if (!state.memories.length) {
      wall.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>No memories yet</h3>
          <p>Be the first classmate to sign Porishee's Farewell Sheet above!</p>
        </div>
      `;
      return;
    }

    wall.innerHTML = state.memories.map(m => buildCardHTML(m, { clickable: true })).join('');
    bindUpvoteButtons(wall);

    wall.querySelectorAll('.memory-card').forEach(cardEl => {
      const openModal = () => {
        const mem = state.memories.find(m => m.id === cardEl.dataset.id);
        if (!mem) return;
        const modal = document.getElementById('spotlightModal');
        const body = document.getElementById('spotlightModalContent');
        body.innerHTML =
          buildCardHTML(mem) +
          `<div style="margin-top:12px;text-align:right;">
            <button type="button" class="btn btn-sm" id="closeSpotlightBtn">Close</button>
          </div>`;
        bindUpvoteButtons(body);
        modal.classList.add('open');
        document.getElementById('closeSpotlightBtn').addEventListener('click', () => {
          modal.classList.remove('open');
        });
      };
      cardEl.addEventListener('click', openModal);
      cardEl.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openModal();
        }
      });
    });
  }

  async function loadMemories(options = {}) {
    const pill = document.getElementById('storageModePill');
    try {
      const res = await Storage.fetchMemories();
      state.memories = res.memories || [];
      if (pill) {
        pill.textContent =
          res.mode === 'sheets' ? '📊 Google Sheet Live' : '⚙️ Connect Google Sheet';
        pill.classList.toggle('is-sheets', res.mode === 'sheets');
      }
      renderWall();
    } catch (err) {
      if (pill) pill.textContent = '⚠️ Sheet Connection Error';
      // A failed background poll must not wipe memories already on screen.
      if (options.silent && state.memories.length) return;
      const wall = document.getElementById('scrapbookWall');
      if (wall) {
        wall.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>${escapeHtml(err.message)}</p></div>`;
      }
    }
  }

  /**
   * Refresh in the background so upvotes and new memories from other people
   * show up without a manual reload. Skipped while the spotlight modal is open
   * or the composer has unsaved text, so nothing is yanked out from under you.
   */
  function startAutoRefresh() {
    window.setInterval(() => {
      if (document.hidden) return;
      const modalOpen = document.getElementById('spotlightModal').classList.contains('open');
      if (modalOpen) return;
      const typing =
        document.getElementById('authorName').value.trim() ||
        document.getElementById('memoryMessage').value.trim();
      if (typing) return;
      loadMemories({ silent: true });
    }, 25000);

    // Catch up immediately when the tab regains focus.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) loadMemories({ silent: true });
    });
  }

  function bindEvents() {
    document.querySelectorAll('#cardStylePicker .style-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.cardStyle = btn.dataset.style;
        document.querySelectorAll('#cardStylePicker .style-pill').forEach(b =>
          b.classList.toggle('active', b === btn)
        );
        renderLivePreview();
      });
    });

    const nameInput = document.getElementById('authorName');
    const msgInput = document.getElementById('memoryMessage');
    const counter = document.getElementById('charCounter');

    [nameInput, msgInput].forEach(el => {
      el.addEventListener('input', () => {
        if (el === msgInput) {
          counter.textContent = `${msgInput.value.length} / 1500`;
        } else {
          updateNameHint();
        }
        renderLivePreview();
      });
    });

    const form = document.getElementById('memoryForm');
    const statusEl = document.getElementById('formStatus');
    const submitBtn = document.getElementById('submitMemoryBtn');

    form.addEventListener('submit', async e => {
      e.preventDefault();
      const name = nameInput.value.trim().replace(/\s+/g, ' ');
      const message = msgInput.value.trim();

      if (!name || !message) {
        statusEl.className = 'form-status is-error';
        statusEl.textContent = 'Please add both your name and a message.';
        return;
      }

      // Ask once for a full name so same-named classmates stay distinguishable.
      // Not a hard block — some people genuinely go by a single name.
      if (!looksLikeFullName(name) && !state.nameWarningShown) {
        state.nameWarningShown = true;
        statusEl.className = 'form-status is-error';
        statusEl.textContent =
          'Please add your last name too (e.g., "Ananya Sharma") so Porishee knows who you are. Press again to post as "' +
          name +
          '".';
        nameInput.focus();
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Saving…';
      statusEl.className = 'form-status';
      statusEl.textContent = '';

      try {
        await Storage.submitMemory({
          name,
          crew: '',
          message,
          cardStyle: state.cardStyle
        });

        statusEl.className = 'form-status is-success';
        statusEl.textContent = '✨ Added to Porishee’s Farewell Sheet!';

        form.reset();
        counter.textContent = '0 / 1500';
        // Next classmate on this device should get the full-name nudge too.
        state.nameWarningShown = false;
        updateNameHint();
        renderLivePreview();
        await loadMemories();
      } catch (err) {
        statusEl.className = 'form-status is-error';
        statusEl.textContent = err.message || 'Something went wrong while saving.';
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Pin to Farewell Sheet';
      }
    });

    const modal = document.getElementById('spotlightModal');
    modal.addEventListener('click', e => {
      if (e.target === modal) modal.classList.remove('open');
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') modal.classList.remove('open');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderHeroStickers();
    renderLivePreview();
    bindEvents();
    loadMemories();
    startAutoRefresh();
  });
})();
