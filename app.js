(() => {
  "use strict";

  const STORAGE_KEY = "edebiyat_soz_varligi_v1";
  const LEARNED_KEY = "edebiyat_ogrenilenler_v1";
  const THEME_KEY = "edebiyat_tema_v1";

  // Durum
  let vocabulary = loadVocabulary();
  let learnedIds = loadLearned();
  let state = {
    grade: "all",
    theme: "all",
    textTitle: "all",
    exerciseType: "all",
    learnedFilter: "all",
    sort: "book",
    search: "",
    view: "cards",
    revealedIds: new Set()
  };

  // DOM Elemanları
  const els = {
    gradeTabs: document.getElementById("gradeTabs"),
    searchInput: document.getElementById("searchInput"),
    btnClearSearch: document.getElementById("btnClearSearch"),
    themeSelect: document.getElementById("themeSelect"),
    textSelect: document.getElementById("textSelect"),
    typeSelect: document.getElementById("typeSelect"),
    learnedSelect: document.getElementById("learnedSelect"),
    sortSelect: document.getElementById("sortSelect"),
    viewButtons: document.querySelectorAll(".view-btn"),
    studyControls: document.getElementById("studyControls"),
    btnRevealAll: document.getElementById("btnRevealAll"),
    btnHideAll: document.getElementById("btnHideAll"),
    btnResetFilters: document.getElementById("btnResetFilters"),
    container: document.getElementById("vocabularyContainer"),
    emptyState: document.getElementById("emptyState"),
    btnEmptyReset: document.getElementById("btnEmptyReset"),
    btnEmptyAdd: document.getElementById("btnEmptyAdd"),
    statTotal: document.getElementById("statTotal"),
    statShown: document.getElementById("statShown"),
    statLearned: document.getElementById("statLearned"),
    learnedProgress: document.getElementById("learnedProgress"),
    btnAddWord: document.getElementById("btnAddWord"),
    btnStartQuiz: document.getElementById("btnStartQuiz"),
    btnDataMenu: document.getElementById("btnDataMenu"),
    dataMenu: document.getElementById("dataMenu"),
    btnExportJson: document.getElementById("btnExportJson"),
    btnImportJson: document.getElementById("btnImportJson"),
    importFileInput: document.getElementById("importFileInput"),
    btnPrint: document.getElementById("btnPrint"),
    btnResetDefault: document.getElementById("btnResetDefault"),
    btnThemeToggle: document.getElementById("btnThemeToggle"),
    themeIcon: document.getElementById("themeIcon"),
    wordModal: document.getElementById("wordModal"),
    wordModalTitle: document.getElementById("wordModalTitle"),
    wordForm: document.getElementById("wordForm"),
    editWordId: document.getElementById("editWordId"),
    inputGrade: document.getElementById("inputGrade"),
    inputPage: document.getElementById("inputPage"),
    inputWord: document.getElementById("inputWord"),
    inputMeaning: document.getElementById("inputMeaning"),
    inputSuggestions: document.getElementById("inputSuggestions"),
    inputTheme: document.getElementById("inputTheme"),
    inputTextTitle: document.getElementById("inputTextTitle"),
    inputExerciseType: document.getElementById("inputExerciseType"),
    inputContext: document.getElementById("inputContext"),
    btnCloseWordModal: document.getElementById("btnCloseWordModal"),
    btnCancelWordModal: document.getElementById("btnCancelWordModal"),
    quizModal: document.getElementById("quizModal"),
    quizSubtitle: document.getElementById("quizSubtitle"),
    quizBody: document.getElementById("quizBody"),
    btnCloseQuizModal: document.getElementById("btnCloseQuizModal"),
    toast: document.getElementById("toast")
  };

  // Yardımcı Fonksiyonlar
  function loadVocabulary() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn("Yerel veri okunamadı, varsayılan liste yükleniyor.", e);
    }
    return JSON.parse(JSON.stringify(window.DEFAULT_VOCABULARY || []));
  }

  function saveVocabulary() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(vocabulary));
    } catch (e) {
      showToast("Tarayıcı depolama alanı dolu olabilir.");
    }
  }

  function loadLearned() {
    try {
      const saved = localStorage.getItem(LEARNED_KEY);
      if (saved) return new Set(JSON.parse(saved));
    } catch (e) {}
    return new Set();
  }

  function saveLearned() {
    try {
      localStorage.setItem(LEARNED_KEY, JSON.stringify(Array.from(learnedIds)));
    } catch (e) {}
  }

  // Türkçe ve şapkalı harflere duyarlı normalizasyon (â->a, î->i, û->u, İ->i, I->ı)
  function normalizeTr(str) {
    if (!str) return "";
    return str
      .toLocaleLowerCase("tr-TR")
      .replace(/[âà]/g, "a")
      .replace(/[îì]/g, "i")
      .replace(/[ûù]/g, "u")
      .replace(/[’'‘`]/g, "'");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2800);
  }

  // Tema Yönetimi
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const theme = saved || (prefersDark ? "dark" : "light");
    applyTheme(theme);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    els.themeIcon.textContent = theme === "dark" ? "☀" : "☾";
    localStorage.setItem(THEME_KEY, theme);
  }

  // Filtreleme
  function getAvailableGrades() {
    const grades = new Set([9, 10, 11]);
    vocabulary.forEach((item) => grades.add(Number(item.grade)));
    return Array.from(grades).sort((a, b) => a - b);
  }

  function getGradeScopedItems() {
    if (state.grade === "all") return vocabulary;
    return vocabulary.filter((item) => String(item.grade) === String(state.grade));
  }

  function getFilteredItems() {
    const q = normalizeTr(state.search.trim());
    let items = getGradeScopedItems().filter((item) => {
      if (state.theme !== "all" && item.theme !== state.theme) return false;
      if (state.textTitle !== "all" && item.textTitle !== state.textTitle) return false;
      if (state.exerciseType !== "all" && item.exerciseType !== state.exerciseType) return false;

      const isLearned = learnedIds.has(item.id);
      if (state.learnedFilter === "learned" && !isLearned) return false;
      if (state.learnedFilter === "unlearned" && isLearned) return false;

      if (q) {
        const haystack = normalizeTr(
          [
            item.word,
            item.meaning,
            (item.suggestions || []).join(" "),
            item.theme,
            item.textTitle,
            item.context,
            item.page
          ].join(" ")
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === "az") {
      items = [...items].sort((a, b) => a.word.localeCompare(b.word, "tr-TR"));
    } else if (state.sort === "za") {
      items = [...items].sort((a, b) => b.word.localeCompare(a.word, "tr-TR"));
    }

    return items;
  }

  // Render: Sınıf Sekmeleri
  function renderGradeTabs() {
    const grades = getAvailableGrades();
    const counts = { all: vocabulary.length };
    grades.forEach((g) => {
      counts[g] = vocabulary.filter((x) => Number(x.grade) === g).length;
    });

    const tabs = [
      { key: "all", label: "Tümü", count: counts.all },
      ...grades.map((g) => ({ key: String(g), label: `${g}. Sınıf`, count: counts[g] }))
    ];

    els.gradeTabs.innerHTML = tabs
      .map(
        (t) => `
        <button
          type="button"
          role="tab"
          aria-selected="${state.grade === t.key}"
          class="grade-tab ${state.grade === t.key ? "active" : ""}"
          data-grade="${t.key}"
        >
          <span>${t.label}</span>
          <span class="tab-count">${t.count}</span>
        </button>`
      )
      .join("");
  }

  // Render: Dinamik Filtre Seçenekleri
  function renderFilterOptions() {
    const gradeItems = getGradeScopedItems();

    // Temalar
    const themes = Array.from(new Set(gradeItems.map((x) => x.theme).filter(Boolean)));
    if (state.theme !== "all" && !themes.includes(state.theme)) {
      state.theme = "all";
    }
    els.themeSelect.innerHTML =
      `<option value="all">Tüm Temalar (${themes.length})</option>` +
      themes.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
    els.themeSelect.value = state.theme;

    // Metinler (seçili temaya göre daralt)
    const themeScoped =
      state.theme === "all" ? gradeItems : gradeItems.filter((x) => x.theme === state.theme);
    const texts = Array.from(new Set(themeScoped.map((x) => x.textTitle).filter(Boolean)));
    if (state.textTitle !== "all" && !texts.includes(state.textTitle)) {
      state.textTitle = "all";
    }
    els.textSelect.innerHTML =
      `<option value="all">Tüm Metinler (${texts.length})</option>` +
      texts.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
    els.textSelect.value = state.textTitle;

    // Etkinlik Türleri
    const types = Array.from(new Set(gradeItems.map((x) => x.exerciseType).filter(Boolean)));
    if (state.exerciseType !== "all" && !types.includes(state.exerciseType)) {
      state.exerciseType = "all";
    }
    els.typeSelect.innerHTML =
      `<option value="all">Tüm Etkinlik Türleri</option>` +
      types.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
    els.typeSelect.value = state.exerciseType;
  }

  function hasActiveFilters() {
    return (
      state.theme !== "all" ||
      state.textTitle !== "all" ||
      state.exerciseType !== "all" ||
      state.learnedFilter !== "all" ||
      state.search.trim() !== ""
    );
  }

  // Render: İstatistikler
  function renderStats(filteredItems) {
    const scopeItems = getGradeScopedItems();
    const learnedInScope = scopeItems.filter((x) => learnedIds.has(x.id)).length;
    const pct = scopeItems.length > 0 ? Math.round((learnedInScope / scopeItems.length) * 100) : 0;

    els.statTotal.textContent = scopeItems.length;
    els.statShown.textContent = filteredItems.length;
    els.statLearned.textContent = `${learnedInScope} / ${scopeItems.length}`;
    els.learnedProgress.style.width = `${pct}%`;
  }

  // Render: Ana Liste
  function renderVocabulary() {
    renderGradeTabs();
    renderFilterOptions();
    const items = getFilteredItems();
    renderStats(items);

    els.btnClearSearch.hidden = state.search.length === 0;
    els.btnResetFilters.hidden = !hasActiveFilters();
    els.studyControls.hidden = state.view !== "study";

    if (items.length === 0) {
      els.container.innerHTML = "";
      els.container.hidden = true;
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.container.hidden = false;

    if (state.view === "table") {
      els.container.className = "";
      renderTable(items);
    } else {
      els.container.className = "vocab-grid";
      renderCards(items, state.view === "study");
    }
  }

  function renderCards(items, isStudyMode) {
    els.container.innerHTML = items
      .map((item) => {
        const isLearned = learnedIds.has(item.id);
        const isRevealed = !isStudyMode || state.revealedIds.has(item.id);
        const suggestions = (item.suggestions || []).filter(Boolean);

        return `
        <article class="vocab-card ${isLearned ? "is-learned" : ""}" data-id="${escapeHtml(item.id)}">
          <div class="card-top">
            <div class="card-badges">
              <span class="badge badge-grade-${escapeHtml(item.grade)}">${escapeHtml(item.grade)}. Sınıf</span>
              ${item.page ? `<span class="badge badge-page">${escapeHtml(item.page)}</span>` : ""}
              ${item.exerciseType ? `<span class="badge badge-type">${escapeHtml(item.exerciseType)}</span>` : ""}
            </div>
            <div class="card-actions">
              <button
                type="button"
                class="icon-btn ${isLearned ? "learned-active" : ""}"
                data-action="toggle-learned"
                title="${isLearned ? "Öğrenildi olarak işaretli" : "Öğrendim olarak işaretle"}"
                aria-label="Öğrenildi durumunu değiştir"
              >${isLearned ? "✓" : "○"}</button>
              <button type="button" class="icon-btn" data-action="edit" title="Düzenle" aria-label="Kelimeyi düzenle">✎</button>
              <button type="button" class="icon-btn delete-btn" data-action="delete" title="Sil" aria-label="Kelimeyi sil">🗑</button>
            </div>
          </div>

          <div>
            <h3 class="word-title">${escapeHtml(item.word)}</h3>
            <p class="word-source">${escapeHtml([item.theme, item.textTitle].filter(Boolean).join(" • "))}</p>
          </div>

          ${
            isRevealed
              ? `
                <div>
                  <span class="card-section-label">Anlamı</span>
                  <p class="word-meaning">${escapeHtml(item.meaning)}</p>
                </div>
                ${
                  suggestions.length > 0
                    ? `
                    <div>
                      <span class="card-section-label">Bağlama Uygun Öneriler</span>
                      <div class="suggestions-list">
                        ${suggestions.map((s) => `<span class="suggestion-chip">${escapeHtml(s)}</span>`).join("")}
                      </div>
                    </div>`
                    : ""
                }
                ${
                  item.context
                    ? `<blockquote class="word-context">“${escapeHtml(item.context)}”</blockquote>`
                    : ""
                }
              `
              : `
                ${
                  item.context
                    ? `<blockquote class="word-context">“${escapeHtml(item.context)}”</blockquote>`
                    : ""
                }
                <div class="study-hidden-box" data-action="reveal" role="button" tabindex="0">
                  <span>Anlamı ve önerileri görmek için tıklayın</span>
                </div>
              `
          }
        </article>`;
      })
      .join("");
  }

  function renderTable(items) {
    els.container.innerHTML = `
      <div class="vocab-table-wrap">
        <table class="vocab-table">
          <thead>
            <tr>
              <th>Sınıf</th>
              <th>Kelime / Kelime Grubu</th>
              <th>Anlamı</th>
              <th>Bağlama Uygun Öneriler</th>
              <th>İşlem</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map((item) => {
                const isLearned = learnedIds.has(item.id);
                const suggestions = (item.suggestions || []).filter(Boolean);
                return `
                <tr data-id="${escapeHtml(item.id)}">
                  <td>
                    <span class="badge badge-grade-${escapeHtml(item.grade)}">${escapeHtml(item.grade)}. Sınıf</span>
                    ${item.page ? `<div class="table-meta">${escapeHtml(item.page)}</div>` : ""}
                  </td>
                  <td>
                    <div class="table-word">${escapeHtml(item.word)}</div>
                    <div class="table-meta">${escapeHtml(item.textTitle || item.theme || "")}</div>
                  </td>
                  <td>
                    <div>${escapeHtml(item.meaning)}</div>
                    ${item.context ? `<div class="table-meta"><em>“${escapeHtml(item.context)}”</em></div>` : ""}
                  </td>
                  <td>
                    <div class="suggestions-list">
                      ${suggestions.map((s) => `<span class="suggestion-chip">${escapeHtml(s)}</span>`).join("")}
                    </div>
                  </td>
                  <td>
                    <div class="card-actions">
                      <button type="button" class="icon-btn ${isLearned ? "learned-active" : ""}" data-action="toggle-learned" title="Öğrendim">${isLearned ? "✓" : "○"}</button>
                      <button type="button" class="icon-btn" data-action="edit" title="Düzenle">✎</button>
                      <button type="button" class="icon-btn delete-btn" data-action="delete" title="Sil">🗑</button>
                    </div>
                  </td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
  }

  // Kelime Ekle / Düzenle Modalı
  function openWordModal(item = null) {
    if (item) {
      els.wordModalTitle.textContent = "Kelimeyi Düzenle";
      els.editWordId.value = item.id;
      els.inputGrade.value = String(item.grade);
      els.inputPage.value = item.page || "";
      els.inputWord.value = item.word || "";
      els.inputMeaning.value = item.meaning || "";
      els.inputSuggestions.value = (item.suggestions || []).join(", ");
      els.inputTheme.value = item.theme || "";
      els.inputTextTitle.value = item.textTitle || "";
      els.inputExerciseType.value = item.exerciseType || "Bağlama Uygun Öneri";
      els.inputContext.value = item.context || "";
    } else {
      els.wordModalTitle.textContent = "Yeni Kelime Ekle";
      els.wordForm.reset();
      els.editWordId.value = "";
      els.inputGrade.value = state.grade !== "all" ? state.grade : "9";
      if (state.theme !== "all") els.inputTheme.value = state.theme;
      if (state.textTitle !== "all") els.inputTextTitle.value = state.textTitle;
    }
    els.wordModal.hidden = false;
    setTimeout(() => els.inputWord.focus(), 20);
  }

  function closeWordModal() {
    els.wordModal.hidden = true;
  }

  function handleWordFormSubmit(e) {
    e.preventDefault();
    const id = els.editWordId.value;
    const suggestions = els.inputSuggestions.value
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      id: id || `custom-${Date.now()}`,
      grade: Number(els.inputGrade.value),
      theme: els.inputTheme.value.trim() || "Kişisel Liste",
      textTitle: els.inputTextTitle.value.trim() || "Kullanıcı Eklemesi",
      page: els.inputPage.value.trim(),
      exerciseType: els.inputExerciseType.value,
      word: els.inputWord.value.trim(),
      meaning: els.inputMeaning.value.trim(),
      suggestions,
      context: els.inputContext.value.trim()
    };

    if (!payload.word || !payload.meaning) return;

    if (id) {
      const idx = vocabulary.findIndex((x) => x.id === id);
      if (idx !== -1) {
        vocabulary[idx] = payload;
        showToast(`“${payload.word}” güncellendi.`);
      }
    } else {
      vocabulary.unshift(payload);
      showToast(`“${payload.word}” ${payload.grade}. sınıfa eklendi.`);
    }

    saveVocabulary();
    closeWordModal();
    renderVocabulary();
  }

  // Hızlı Test (Quiz)
  let quizState = null;

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startQuiz() {
    const pool = getFilteredItems();
    if (pool.length < 4) {
      showToast("Test başlatmak için mevcut filtrede en az 4 kelime bulunmalıdır.");
      return;
    }
    const questions = shuffle(pool).slice(0, Math.min(10, pool.length));
    const scopeLabel =
      state.grade === "all" ? "Tüm Sınıflar" : `${state.grade}. Sınıf`;
    els.quizSubtitle.textContent = `${scopeLabel} • ${questions.length} Soru`;

    quizState = {
      pool,
      questions,
      index: 0,
      score: 0,
      answered: false
    };

    els.quizModal.hidden = false;
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    if (!quizState) return;
    if (quizState.index >= quizState.questions.length) {
      const total = quizState.questions.length;
      const pct = Math.round((quizState.score / total) * 100);
      els.quizBody.innerHTML = `
        <div class="quiz-summary">
          <span class="badge badge-type">Test Tamamlandı</span>
          <div class="quiz-score">${quizState.score} / ${total}</div>
          <p>Başarı oranınız: <strong>%${pct}</strong></p>
          <div class="empty-actions" style="margin-top: 20px;">
            <button type="button" class="btn btn-primary" id="btnRetryQuiz">Yeni Test Başlat</button>
            <button type="button" class="btn btn-secondary" id="btnFinishQuiz">Kapat</button>
          </div>
        </div>`;
      document.getElementById("btnRetryQuiz").addEventListener("click", startQuiz);
      document.getElementById("btnFinishQuiz").addEventListener("click", closeQuizModal);
      return;
    }

    const current = quizState.questions[quizState.index];
    const distractors = shuffle(
      quizState.pool.filter((x) => x.id !== current.id && x.meaning !== current.meaning)
    ).slice(0, 3);
    const options = shuffle([current, ...distractors]);
    quizState.answered = false;

    els.quizBody.innerHTML = `
      <div class="quiz-progress">
        <span>Soru ${quizState.index + 1} / ${quizState.questions.length}</span>
        <span>Doğru: ${quizState.score}</span>
      </div>
      <div class="card-badges" style="margin-bottom: 6px;">
        <span class="badge badge-grade-${escapeHtml(current.grade)}">${escapeHtml(current.grade)}. Sınıf</span>
        ${current.textTitle ? `<span class="badge badge-type">${escapeHtml(current.textTitle)}</span>` : ""}
      </div>
      <h3 class="quiz-word">${escapeHtml(current.word)}</h3>
      ${current.context ? `<p class="quiz-context">“${escapeHtml(current.context)}”</p>` : ""}
      <div class="quiz-options">
        ${options
          .map(
            (opt) => `
          <button type="button" class="quiz-option" data-opt-id="${escapeHtml(opt.id)}">
            ${escapeHtml(opt.meaning)}
          </button>`
          )
          .join("")}
      </div>
      <div class="quiz-feedback" id="quizFeedback" hidden></div>
      <div class="quiz-actions">
        <button type="button" class="btn btn-primary" id="btnNextQuiz" hidden>
          ${quizState.index === quizState.questions.length - 1 ? "Sonucu Gör" : "Sonraki Soru →"}
        </button>
      </div>`;

    const optionButtons = els.quizBody.querySelectorAll(".quiz-option");
    const feedback = document.getElementById("quizFeedback");
    const nextBtn = document.getElementById("btnNextQuiz");

    optionButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (quizState.answered) return;
        quizState.answered = true;
        const chosenId = btn.getAttribute("data-opt-id");
        const isCorrect = chosenId === current.id;

        if (isCorrect) {
          quizState.score += 1;
          btn.classList.add("correct");
        } else {
          btn.classList.add("wrong");
          optionButtons.forEach((b) => {
            if (b.getAttribute("data-opt-id") === current.id) b.classList.add("correct");
          });
        }

        optionButtons.forEach((b) => (b.disabled = true));
        const sugText =
          current.suggestions && current.suggestions.length > 0
            ? ` <strong>Bağlama uygun öneriler:</strong> ${escapeHtml(current.suggestions.join(", "))}`
            : "";
        feedback.innerHTML = `${isCorrect ? "✓ Doğru cevap!" : "✕ Yanlış cevap."}${sugText}`;
        feedback.hidden = false;
        nextBtn.hidden = false;
      });
    });

    nextBtn.addEventListener("click", () => {
      quizState.index += 1;
      renderQuizQuestion();
    });
  }

  function closeQuizModal() {
    els.quizModal.hidden = true;
    quizState = null;
  }

  // JSON Dışa / İçe Aktarma
  function exportJson() {
    const blob = new Blob([JSON.stringify(vocabulary, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "edebiyat-soz-varligi.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Kelime arşivi JSON olarak indirildi.");
  }

  function handleImportFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error("Geçersiz biçim");
        const valid = parsed
          .filter((x) => x && x.word && x.meaning)
          .map((x, idx) => ({
            id: x.id || `imp-${Date.now()}-${idx}`,
            grade: Number(x.grade) || 9,
            theme: x.theme || "İçe Aktarılan",
            textTitle: x.textTitle || "",
            page: x.page || "",
            exerciseType: x.exerciseType || "Kişisel Not",
            word: String(x.word),
            meaning: String(x.meaning),
            suggestions: Array.isArray(x.suggestions) ? x.suggestions : [],
            context: x.context || ""
          }));

        if (valid.length === 0) {
          showToast("Dosyada geçerli kelime kaydı bulunamadı.");
          return;
        }

        const replace = confirm(
          `${valid.length} kelime bulundu. Mevcut listeyi tamamen değiştirmek için Tamam'a, mevcut listenin üzerine eklemek için İptal'e basın.`
        );
        if (replace) {
          vocabulary = valid;
        } else {
          const existingIds = new Set(vocabulary.map((x) => x.id));
          valid.forEach((item) => {
            if (existingIds.has(item.id)) item.id = `${item.id}-${Math.random().toString(36).slice(2, 6)}`;
            vocabulary.unshift(item);
          });
        }
        saveVocabulary();
        renderVocabulary();
        showToast(`${valid.length} kelime başarıyla içe aktarıldı.`);
      } catch (err) {
        showToast("JSON dosyası okunamadı. Lütfen geçerli bir dosya seçin.");
      }
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  }

  function resetToDefault() {
    if (!confirm("Tüm düzenlemeleriniz sıfırlanıp ders kitaplarındaki varsayılan kelime listesi geri yüklensin mi?")) {
      return;
    }
    vocabulary = JSON.parse(JSON.stringify(window.DEFAULT_VOCABULARY || []));
    localStorage.removeItem(STORAGE_KEY);
    renderVocabulary();
    showToast("Varsayılan ders kitabı listesi geri yüklendi.");
  }

  function resetFilters() {
    state.theme = "all";
    state.textTitle = "all";
    state.exerciseType = "all";
    state.learnedFilter = "all";
    state.search = "";
    els.searchInput.value = "";
    els.learnedSelect.value = "all";
    renderVocabulary();
  }

  // Olay Dinleyicileri
  function bindEvents() {
    els.gradeTabs.addEventListener("click", (e) => {
      const btn = e.target.closest(".grade-tab");
      if (!btn) return;
      state.grade = btn.getAttribute("data-grade");
      state.theme = "all";
      state.textTitle = "all";
      renderVocabulary();
    });

    els.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderVocabulary();
    });

    els.btnClearSearch.addEventListener("click", () => {
      state.search = "";
      els.searchInput.value = "";
      els.searchInput.focus();
      renderVocabulary();
    });

    els.themeSelect.addEventListener("change", (e) => {
      state.theme = e.target.value;
      state.textTitle = "all";
      renderVocabulary();
    });

    els.textSelect.addEventListener("change", (e) => {
      state.textTitle = e.target.value;
      renderVocabulary();
    });

    els.typeSelect.addEventListener("change", (e) => {
      state.exerciseType = e.target.value;
      renderVocabulary();
    });

    els.learnedSelect.addEventListener("change", (e) => {
      state.learnedFilter = e.target.value;
      renderVocabulary();
    });

    els.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderVocabulary();
    });

    els.viewButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        els.viewButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.view = btn.getAttribute("data-view");
        if (state.view === "study") state.revealedIds.clear();
        renderVocabulary();
      });
    });

    els.btnRevealAll.addEventListener("click", () => {
      getFilteredItems().forEach((item) => state.revealedIds.add(item.id));
      renderVocabulary();
    });

    els.btnHideAll.addEventListener("click", () => {
      state.revealedIds.clear();
      renderVocabulary();
    });

    els.btnResetFilters.addEventListener("click", resetFilters);
    els.btnEmptyReset.addEventListener("click", resetFilters);
    els.btnEmptyAdd.addEventListener("click", () => openWordModal());

    // Kart ve Tablo içi aksiyonlar (event delegation)
    els.container.addEventListener("click", (e) => {
      const actionEl = e.target.closest("[data-action]");
      if (!actionEl) return;
      const host = e.target.closest("[data-id]");
      if (!host) return;
      const id = host.getAttribute("data-id");
      const action = actionEl.getAttribute("data-action");
      const item = vocabulary.find((x) => x.id === id);
      if (!item) return;

      if (action === "toggle-learned") {
        if (learnedIds.has(id)) {
          learnedIds.delete(id);
        } else {
          learnedIds.add(id);
        }
        saveLearned();
        renderVocabulary();
      } else if (action === "edit") {
        openWordModal(item);
      } else if (action === "delete") {
        if (confirm(`“${item.word}” kelimesini listeden silmek istediğinize emin misiniz?`)) {
          vocabulary = vocabulary.filter((x) => x.id !== id);
          learnedIds.delete(id);
          saveVocabulary();
          saveLearned();
          renderVocabulary();
          showToast(`“${item.word}” silindi.`);
        }
      } else if (action === "reveal") {
        state.revealedIds.add(id);
        renderVocabulary();
      }
    });

    // Çalışma modunda klavye ile açma
    els.container.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        const revealEl = e.target.closest('[data-action="reveal"]');
        if (!revealEl) return;
        e.preventDefault();
        const host = revealEl.closest("[data-id]");
        if (host) {
          state.revealedIds.add(host.getAttribute("data-id"));
          renderVocabulary();
        }
      }
    });

    // Header aksiyonları
    els.btnAddWord.addEventListener("click", () => openWordModal());
    els.btnStartQuiz.addEventListener("click", startQuiz);

    els.btnDataMenu.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = els.dataMenu.hidden;
      els.dataMenu.hidden = !willOpen;
      els.btnDataMenu.setAttribute("aria-expanded", String(willOpen));
    });

    document.addEventListener("click", () => {
      if (!els.dataMenu.hidden) {
        els.dataMenu.hidden = true;
        els.btnDataMenu.setAttribute("aria-expanded", "false");
      }
    });

    els.btnExportJson.addEventListener("click", exportJson);
    els.btnImportJson.addEventListener("click", () => els.importFileInput.click());
    els.importFileInput.addEventListener("change", handleImportFile);
    els.btnPrint.addEventListener("click", () => window.print());
    els.btnResetDefault.addEventListener("click", resetToDefault);

    els.btnThemeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(current === "dark" ? "light" : "dark");
    });

    // Modal kapama
    els.wordForm.addEventListener("submit", handleWordFormSubmit);
    els.btnCloseWordModal.addEventListener("click", closeWordModal);
    els.btnCancelWordModal.addEventListener("click", closeWordModal);
    els.wordModal.addEventListener("click", (e) => {
      if (e.target === els.wordModal) closeWordModal();
    });

    els.btnCloseQuizModal.addEventListener("click", closeQuizModal);
    els.quizModal.addEventListener("click", (e) => {
      if (e.target === els.quizModal) closeQuizModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (!els.wordModal.hidden) closeWordModal();
        if (!els.quizModal.hidden) closeQuizModal();
      }
    });
  }

  // Başlat
  initTheme();
  bindEvents();
  renderVocabulary();
})();
