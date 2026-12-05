// Echo keeps a local notebook and answers by quoting it.
// Ranking is word overlap. Nothing is sent to a server.
(function () {
  "use strict";

  var STORAGE_KEY = "echo-notes";
  var THEME_KEY = "echo-theme";
  var HISTORY_KEY = "echo-history";

  var STOP = new Set([
    "a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "with",
    "from", "by", "at", "is", "are", "was", "were", "be", "been", "being",
    "it", "its", "this", "that", "these", "those", "as", "if", "do", "does",
    "did", "not", "no", "nor", "we", "they", "them", "their", "our", "you",
    "your", "i", "me", "my", "he", "she", "his", "her", "after", "before",
    "when", "what", "why", "how", "who", "which", "whom", "can", "could",
    "should", "would", "about", "into", "over", "under", "than", "then",
    "so", "but", "has", "have", "had", "will", "just", "only", "also",
    "more", "most", "other", "another", "any", "all", "there", "here",
    "out", "up", "down", "off", "again", "once", "very", "too", "each",
    "per", "via", "within", "without", "because", "while", "during",
    "where", "inside", "outside", "ask", "asks", "asked", "asking",
    "said", "say", "made", "make", "new", "such", "some", "own", "same",
    "reported", "reporting",
    "into", "onto", "across", "every", "instead", "rather", "whether",
    "between", "through", "until", "note", "notes", "wrote", "write"
  ]);

  var IRREGULAR = {
    woke: "wake",
    waking: "wake",
    lost: "lose",
    loses: "lose",
    kept: "keep",
    keeps: "keep"
  };

  var MONTHS = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  var TEMPLATES = {
    "Bug report": {
      title: "Issue: ",
      body: "Symptom: \nConditions / trigger: \nObserved behavior: "
    },
    "Decision": {
      title: "Decision: ",
      body: "Decision made: \nParticipants: \nReason / trade-off: "
    },
    "Meeting": {
      title: "Sync notes: ",
      body: "Attendees: \nTopics discussed: \nFollow-up actions: "
    }
  };

  var SEED = [
    {
      id: "seed-2026-03-04-sync",
      title: "March engineering sync",
      project: "Quellovar",
      kind: "Meeting",
      date: "2026-03-04",
      added: false,
      pinned: false,
      seq: 1,
      body: "Mira Quell asked every project to write decisions into the notebook instead of leaving them in chat. Joss Harven reported that Silt field kits lose the first reading after the radio wakes. A hallway suggestion was to lengthen the sleep timer. The group asked for a written decision rather than a longer timer by default."
    },
    {
      id: "seed-2026-03-11-silt-bug",
      title: "Silt drops the first reading after the radio sleeps",
      project: "Silt",
      kind: "Bug report",
      date: "2026-03-11",
      added: false,
      pinned: false,
      seq: 2,
      body: "On Silt field kits the radio sleeps after five idle minutes. When the radio wakes, the first packets arrive out of order. The gateway treats the session token as stale and drops the soil sample. Asha Dorran reproduced it on kit 14 in the yard."
    },
    {
      id: "seed-2026-03-18-silt-decision",
      title: "Decision: do not lengthen the Silt sleep timer",
      project: "Silt",
      kind: "Decision",
      date: "2026-03-18",
      added: false,
      pinned: false,
      seq: 3,
      body: "Ren Vaskell and Mira Quell made the decision not to lengthen the radio sleep timer, because a longer wake drains the Silt battery by about eighteen percent on a field day. Refresh the session token before the radio sleeps, and keep packets whose sequence numbers fall inside a window of three when the radio wakes, so packets that arrive out of order are not dropped."
    },
    {
      id: "seed-2026-03-18-silt-fix",
      title: "Silt wake-up fix recorded",
      project: "Silt",
      kind: "Project update",
      date: "2026-03-18",
      added: false,
      pinned: false,
      seq: 4,
      body: "The Silt fix is in the gateway build labeled D-19. The failure is that the radio wakes, packets arrive out of order, the session token is stale, and the gateway drops the sample. The fix refreshes the session token before sleep, keeps a sequence window of three, and waits 800 milliseconds. The yard test no longer drops the first reading. Lila Ostel wrote this into the Silt project report."
    },
    {
      id: "seed-2026-04-08-text-log",
      title: "Decision: survey logs stay plain text",
      project: "Quellovar",
      kind: "Decision",
      date: "2026-04-08",
      added: false,
      pinned: false,
      seq: 5,
      body: "Field techs could not read the binary trial format. Quellovar will keep the survey log as a plain text file named survey-log."
    },
    {
      id: "seed-2026-06-02-platform",
      title: "June platform review",
      project: "Quellovar",
      kind: "Meeting",
      date: "2026-06-02",
      added: false,
      pinned: false,
      seq: 6,
      body: "Nico Brast asked whether Gleam, the new handheld spectrometer, should copy the Silt radio sleep behavior. The room agreed Gleam would ship with a four-minute sleep to save battery. Nobody reopened the earlier Silt sleep decision in this meeting."
    },
    {
      id: "seed-2026-08-12-dock",
      title: "Loading dock closure",
      project: "Quellovar",
      kind: "Meeting",
      date: "2026-08-12",
      added: false,
      pinned: false,
      seq: 7,
      body: "Nico Brast said the loading dock will close on Tuesdays in September for a floor repair. Ship field kits on Monday that week. This note is about the building."
    },
    {
      id: "seed-2026-09-15-gleam-sleep",
      title: "Decision: Gleam sleeps the probe after four idle minutes",
      project: "Gleam",
      kind: "Decision",
      date: "2026-09-15",
      added: false,
      pinned: false,
      seq: 8,
      body: "The Gleam probe sleeps after four idle minutes. The recorded reason is battery life on a full survey day."
    },
    {
      id: "seed-2026-11-20-gleam-bug",
      title: "Gleam session drops when the probe wakes",
      project: "Gleam",
      kind: "Bug report",
      date: "2026-11-20",
      added: false,
      pinned: false,
      seq: 9,
      body: "Current issue on Gleam. After the probe sleeps, it wakes and the first packets arrive out of order. The gateway marks the session token as stale and drops the survey samples. Joss Harven filed this from the November field trial. The note stops at the failure."
    },
    {
      id: "seed-2026-11-21-debrief",
      title: "Gleam field-trial debrief",
      project: "Gleam",
      kind: "Meeting",
      date: "2026-11-21",
      added: false,
      pinned: false,
      seq: 10,
      body: "Mira Quell, Asha Dorran, and Nico Brast reviewed the November trial. They repeated that Gleam loses samples when the probe wakes. They set a follow-up for the next week and did not name any other project."
    }
  ];

  function stem(word) {
    if (IRREGULAR[word]) return IRREGULAR[word];
    var w = word;
    if (w.length > 5 && w.endsWith("ing")) {
      w = undouble(w.slice(0, -3));
    } else if (w.length > 4 && w.endsWith("ed")) {
      w = undouble(w.slice(0, -2));
    } else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) {
      w = w.slice(0, -1);
    }
    return w;
  }

  function undouble(word) {
    if (word.length > 3 && word[word.length - 1] === word[word.length - 2] && "aeiou".indexOf(word[word.length - 1]) === -1) {
      return word.slice(0, -1);
    }
    return word;
  }

  function wordKey(raw) {
    var lower = String(raw).toLowerCase();
    if (STOP.has(lower)) return null;
    var word = stem(lower);
    if (STOP.has(word)) return null;
    if (word.length < 3 && !/^\d{2,}$/.test(word)) return null;
    return word;
  }

  function contentTokens(text) {
    var found = [];
    var seen = new Set();
    var matches = String(text).toLowerCase().match(/[a-z0-9]+/g) || [];
    for (var i = 0; i < matches.length; i += 1) {
      var key = wordKey(matches[i]);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      found.push(key);
    }
    return found;
  }

  function noteBlob(note) {
    return note.title + " " + note.project + " " + note.kind + " " + note.body;
  }

  function recordsFix(note) {
    return /\bfix\b/i.test(note.title + " " + note.body);
  }

  function rankNotes(text, noteList, excludeId) {
    var tokens = contentTokens(text);
    var min = tokens.length <= 1 ? 1 : 2;
    var scored = [];
    for (var i = 0; i < noteList.length; i += 1) {
      var note = noteList[i];
      if (excludeId && note.id === excludeId) continue;
      var have = new Set(contentTokens(noteBlob(note)));
      var shared = [];
      for (var t = 0; t < tokens.length; t += 1) {
        if (have.has(tokens[t])) shared.push(tokens[t]);
      }
      if (shared.length >= min) scored.push({ note: note, shared: shared });
    }
    scored.sort(function (a, b) {
      if (b.shared.length !== a.shared.length) return b.shared.length - a.shared.length;
      var titleGap = titleHits(b, tokens) - titleHits(a, tokens);
      if (titleGap) return titleGap;
      if (a.note.date !== b.note.date) return a.note.date < b.note.date ? 1 : -1;
      return seqOf(b.note) - seqOf(a.note);
    });
    if (!scored.length) return { tokens: tokens, top: null, forgotten: [] };
    var top = scored[0];
    var forgotten = scored.slice(1).filter(function (item) {
      return item.note.date < top.note.date;
    });
    forgotten.sort(function (a, b) {
      if (b.shared.length !== a.shared.length) return b.shared.length - a.shared.length;
      var fixGap = (recordsFix(b.note) ? 1 : 0) - (recordsFix(a.note) ? 1 : 0);
      if (fixGap) return fixGap;
      if (a.note.date !== b.note.date) return a.note.date < b.note.date ? -1 : 1;
      return seqOf(a.note) - seqOf(b.note);
    });
    return { tokens: tokens, top: top, forgotten: forgotten };
  }

  function titleHits(item, tokens) {
    var have = new Set(contentTokens(item.note.title));
    var count = 0;
    for (var i = 0; i < tokens.length; i += 1) {
      if (have.has(tokens[i])) count += 1;
    }
    return count;
  }

  function seqOf(note) {
    return typeof note.seq === "number" && isFinite(note.seq) ? note.seq : 0;
  }

  function excerptSentences(note, queryTokens) {
    var wanted = new Set(queryTokens);
    var sentences = note.body.split(/(?<=[.!?])\s+/).map(function (part) {
      return part.trim();
    }).filter(Boolean);
    var ranked = sentences.map(function (text, index) {
      var score = contentTokens(text).filter(function (token) {
        return wanted.has(token);
      }).length;
      return { text: text, index: index, score: score };
    }).filter(function (item) {
      return item.score > 0;
    });
    if (!ranked.length) return [note.title];
    ranked.sort(function (a, b) {
      return b.score - a.score || a.index - b.index;
    });
    return ranked.slice(0, 2).sort(function (a, b) {
      return a.index - b.index;
    }).map(function (item) {
      return item.text;
    });
  }

  function wordList(words) {
    if (words.length === 1) return words[0];
    if (words.length === 2) return words[0] + " and " + words[1];
    return words.slice(0, -1).join(", ") + ", and " + words[words.length - 1];
  }

  function whyItMatters(item, top) {
    var shown = item.shared.slice(0, 4);
    var listed = wordList(shown);
    var shares = item.shared.length === 1
      ? "It shares the word " + listed
      : (item.shared.length > shown.length
        ? "It shares words including " + listed
        : "It shares the words " + listed);
    var where = item.note.project === top.note.project
      ? "it is an older " + item.note.project + " note"
      : "it is an older " + item.note.project + " note while the closest match is " + top.note.project;
    var tail = "so it may hold context the closest note does not";
    if (item.note.kind === "Decision") {
      tail = "so the decision stored there may matter again";
    } else if (recordsFix(item.note)) {
      tail = "so a fix recorded there may matter to the current topic";
    } else if (item.note.kind === "Bug report") {
      tail = "so an earlier report of a similar problem may matter";
    }
    return shares + "; " + where + ", " + tail + ".";
  }

  function formatDate(iso) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
    if (!match) return String(iso || "");
    var month = MONTHS[Number(match[2]) - 1];
    if (!month) return String(iso);
    return Number(match[3]) + " " + month + " " + match[1];
  }

  function todayISO() {
    var now = new Date();
    var month = String(now.getMonth() + 1).padStart(2, "0");
    var day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
  }

  function cloneNotes(list) {
    return list.map(function (note) {
      return {
        id: note.id,
        title: note.title,
        project: note.project,
        kind: note.kind,
        body: note.body,
        date: note.date,
        added: !!note.added,
        pinned: !!note.pinned,
        seq: note.seq
      };
    });
  }

  function isNote(note) {
    return !!note
      && typeof note.id === "string"
      && note.id.length > 0
      && typeof note.title === "string"
      && typeof note.project === "string"
      && typeof note.kind === "string"
      && typeof note.body === "string"
      && typeof note.date === "string"
      && /^\d{4}-\d{2}-\d{2}$/.test(note.date)
      && typeof note.added === "boolean";
  }

  var persistOk = true;

  function readStore(key) {
    try {
      return localStorage.getItem(key || STORAGE_KEY);
    } catch (err) {
      if (!key || key === STORAGE_KEY) persistOk = false;
      return null;
    }
  }

  function writeStore(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      persistOk = true;
      return true;
    } catch (err) {
      persistOk = false;
      return false;
    }
  }

  function writeKey(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  function sanitizeNote(note) {
    return {
      id: note.id,
      title: note.title.trim(),
      project: note.project.trim(),
      kind: note.kind.trim(),
      body: note.body.trim(),
      date: note.date,
      added: !!note.added,
      pinned: !!note.pinned,
      seq: seqOf(note)
    };
  }

  function loadNotes() {
    var raw = readStore(STORAGE_KEY);
    if (!persistOk) return cloneNotes(SEED);
    if (!raw) {
      var fresh = cloneNotes(SEED);
      writeStore(fresh);
      return fresh;
    }
    try {
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error("not a list");
      var clean = parsed.filter(isNote).map(sanitizeNote).filter(function (note) {
        return note.title && note.project && note.kind && note.body;
      });
      if (!clean.length) throw new Error("empty");
      return clean;
    } catch (err) {
      var seed = cloneNotes(SEED);
      writeStore(seed);
      return seed;
    }
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    SEED: SEED,
    stem: stem,
    contentTokens: contentTokens,
    rankNotes: rankNotes,
    whyItMatters: whyItMatters,
    excerptSentences: excerptSentences,
    formatDate: formatDate
  };

  try {
    if (typeof module !== "undefined" && module.exports) {
      module.exports = api;
    }
  } catch (err) {
    // A host may expose a module object this page should ignore.
  }

  if (typeof window === "undefined" || !window.document) return;

  var notes = [];
  var pendingDeleteId = null;
  var resetArmed = false;
  var viewMode = "grid";
  var filterPinnedOnly = false;
  var filterAddedOnly = false;
  var currentTopAnswer = null;
  var currentModalNoteId = null;
  var recentHistory = [];

  var questionInput;
  var clearQuestionBtn;
  var answerBody;
  var answerActions;
  var copyAnswerBtn;
  var openAnswerBtn;
  var forgottenBody;
  var forgottenCount;
  var libraryList;
  var libraryCount;
  var libraryStatus;
  var filterInput;
  var filterProject;
  var filterKind;
  var sortOrder;
  var filterPinnedBtn;
  var filterAddedBtn;
  var clearFiltersBtn;
  var formError;
  var saveStatus;
  var resetButton;
  var resetCancel;
  var resetHelp;
  var storageWarning;
  var projectList;
  var themeToggle;
  var themeLabel;
  var bodyInput;
  var titleInput;
  var bodyCounter;
  var liveOverlapHint;
  var recentWrap;
  var recentQueries;
  var viewGridBtn;
  var viewTimelineBtn;
  var modalEl;
  var modalMeta;
  var modalTitle;
  var modalBodyText;
  var modalRelatedList;
  var modalPinBtn;
  var modalEditToggle;
  var modalView;
  var modalEditForm;
  var editTitle;
  var editProject;
  var editKind;
  var editBody;
  var editError;
  var toastRegion;

  function init() {
    notes = loadNotes();
    recentHistory = loadHistory();
    applySavedTheme();

    questionInput = document.getElementById("question");
    clearQuestionBtn = document.getElementById("clear-question");
    answerBody = document.getElementById("answer-body");
    answerActions = document.getElementById("answer-actions");
    copyAnswerBtn = document.getElementById("copy-answer");
    openAnswerBtn = document.getElementById("open-answer-note");
    forgottenBody = document.getElementById("forgotten-body");
    forgottenCount = document.getElementById("forgotten-count");
    libraryList = document.getElementById("library-list");
    libraryCount = document.getElementById("library-count");
    libraryStatus = document.getElementById("library-status");
    filterInput = document.getElementById("filter");
    filterProject = document.getElementById("filter-project");
    filterKind = document.getElementById("filter-kind");
    sortOrder = document.getElementById("sort-order");
    filterPinnedBtn = document.getElementById("filter-pinned");
    filterAddedBtn = document.getElementById("filter-added");
    clearFiltersBtn = document.getElementById("clear-filters");
    formError = document.getElementById("form-error");
    saveStatus = document.getElementById("save-status");
    resetButton = document.getElementById("reset-library");
    resetCancel = document.getElementById("reset-cancel");
    resetHelp = document.getElementById("reset-help");
    storageWarning = document.getElementById("storage-warning");
    projectList = document.getElementById("projects");
    themeToggle = document.getElementById("theme-toggle");
    themeLabel = document.getElementById("theme-label");
    titleInput = document.getElementById("note-title");
    bodyInput = document.getElementById("note-body");
    bodyCounter = document.getElementById("body-counter");
    liveOverlapHint = document.getElementById("live-overlap-hint");
    recentWrap = document.getElementById("recent-wrap");
    recentQueries = document.getElementById("recent-queries");
    viewGridBtn = document.getElementById("view-grid");
    viewTimelineBtn = document.getElementById("view-timeline");
    modalEl = document.getElementById("note-modal");
    modalMeta = document.getElementById("modal-meta");
    modalTitle = document.getElementById("modal-title");
    modalBodyText = document.getElementById("modal-body-text");
    modalRelatedList = document.getElementById("modal-related-list");
    modalPinBtn = document.getElementById("modal-pin");
    modalEditToggle = document.getElementById("modal-edit-toggle");
    modalView = document.getElementById("modal-view");
    modalEditForm = document.getElementById("modal-edit-form");
    editTitle = document.getElementById("edit-title");
    editProject = document.getElementById("edit-project");
    editKind = document.getElementById("edit-kind");
    editBody = document.getElementById("edit-body");
    editError = document.getElementById("edit-error");
    toastRegion = document.getElementById("toast-region");

    document.getElementById("ask-form").addEventListener("submit", function (event) {
      event.preventDefault();
      ask(questionInput.value);
    });
    questionInput.addEventListener("input", updateClearQuestion);
    clearQuestionBtn.addEventListener("click", function () {
      questionInput.value = "";
      updateClearQuestion();
      questionInput.focus();
    });

    document.getElementById("add-form").addEventListener("submit", onSave);
    titleInput.addEventListener("input", updateDraftSignals);
    bodyInput.addEventListener("input", updateDraftSignals);

    var templates = document.querySelectorAll("[data-template]");
    for (var t = 0; t < templates.length; t += 1) {
      templates[t].addEventListener("click", onTemplateClick);
    }

    var examples = document.querySelectorAll(".example");
    for (var i = 0; i < examples.length; i += 1) {
      examples[i].addEventListener("click", onExample);
    }

    document.getElementById("clear-history").addEventListener("click", function () {
      recentHistory = [];
      writeKey(HISTORY_KEY, JSON.stringify(recentHistory));
      renderHistory();
      showToast("Question history cleared.");
    });

    copyAnswerBtn.addEventListener("click", onCopyAnswer);
    openAnswerBtn.addEventListener("click", function () {
      if (currentTopAnswer) openNoteModal(currentTopAnswer.note.id);
    });

    themeToggle.addEventListener("click", toggleTheme);

    filterInput.addEventListener("input", onFilterChange);
    filterProject.addEventListener("change", onFilterChange);
    filterKind.addEventListener("change", onFilterChange);
    sortOrder.addEventListener("change", renderLibrary);
    filterPinnedBtn.addEventListener("click", function () {
      filterPinnedOnly = !filterPinnedOnly;
      filterPinnedBtn.setAttribute("aria-pressed", String(filterPinnedOnly));
      onFilterChange();
    });
    filterAddedBtn.addEventListener("click", function () {
      filterAddedOnly = !filterAddedOnly;
      filterAddedBtn.setAttribute("aria-pressed", String(filterAddedOnly));
      onFilterChange();
    });
    clearFiltersBtn.addEventListener("click", clearAllFilters);

    viewGridBtn.addEventListener("click", function () { setViewMode("grid"); });
    viewTimelineBtn.addEventListener("click", function () { setViewMode("timeline"); });

    document.getElementById("export-json").addEventListener("click", exportJSON);
    document.getElementById("export-md").addEventListener("click", exportMarkdown);
    document.getElementById("import-file").addEventListener("change", onImportJSON);

    libraryList.addEventListener("click", onLibraryClick);
    resetButton.addEventListener("click", onReset);
    resetCancel.addEventListener("click", function () {
      resetArmed = false;
      updateResetUi();
    });

    modalEl.addEventListener("click", function (event) {
      if (event.target.hasAttribute("data-close-modal")) closeNoteModal();
    });
    document.getElementById("modal-close").addEventListener("click", closeNoteModal);
    modalPinBtn.addEventListener("click", function () {
      if (currentModalNoteId) togglePin(currentModalNoteId);
    });
    modalEditToggle.addEventListener("click", enterModalEdit);
    document.getElementById("edit-cancel").addEventListener("click", exitModalEdit);
    modalEditForm.addEventListener("submit", onSaveModalEdit);

    document.addEventListener("keydown", onGlobalKeyDown);

    showStorageWarning();
    updateClearQuestion();
    updateDraftSignals();
    fillProjects();
    renderStats();
    renderHistory();
    renderLibrary();
  }

  function applySavedTheme() {
    var saved = readStore(THEME_KEY);
    var isDark = saved === "dark";
    document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
    var btn = document.getElementById("theme-toggle");
    var label = document.getElementById("theme-label");
    if (btn && label) {
      btn.setAttribute("aria-pressed", String(isDark));
      label.textContent = isDark ? "Light mode" : "Dark mode";
    }
  }

  function toggleTheme() {
    var current = document.documentElement.getAttribute("data-theme") === "dark";
    var next = current ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    writeKey(THEME_KEY, next);
    themeToggle.setAttribute("aria-pressed", String(next === "dark"));
    themeLabel.textContent = next === "dark" ? "Light mode" : "Dark mode";
  }

  function onGlobalKeyDown(event) {
    if (event.key === "Escape" && !modalEl.classList.contains("is-hidden")) {
      closeNoteModal();
      return;
    }
    var tag = document.activeElement ? document.activeElement.tagName : "";
    if (event.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
      event.preventDefault();
      questionInput.focus();
    }
  }

  function showToast(message) {
    var toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    toastRegion.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 2600);
  }

  function showStorageWarning() {
    if (persistOk) {
      storageWarning.classList.add("is-hidden");
      storageWarning.textContent = "";
      return;
    }
    storageWarning.classList.remove("is-hidden");
    storageWarning.textContent = "This browser did not store the notebook. Notes will last only until you reload the page.";
  }

  function updateClearQuestion() {
    clearQuestionBtn.classList.toggle("is-hidden", !questionInput.value.trim());
  }

  function updateDraftSignals() {
    var len = bodyInput.value.length;
    bodyCounter.textContent = len + " / 2000";
    var combined = (titleInput.value + " " + bodyInput.value).trim();
    if (combined.length < 12) {
      liveOverlapHint.classList.add("is-hidden");
      liveOverlapHint.textContent = "";
      return;
    }
    var ranked = rankNotes(combined, notes, null);
    if (!ranked.top) {
      liveOverlapHint.classList.add("is-hidden");
      liveOverlapHint.textContent = "";
      return;
    }
    var count = 1 + ranked.forgotten.length;
    liveOverlapHint.classList.remove("is-hidden");
    liveOverlapHint.textContent = "Live preview: overlaps with " + count + (count === 1 ? " stored note" : " stored notes") + " (closest: \"" + ranked.top.note.title + "\").";
  }

  function onTemplateClick(event) {
    var kind = event.currentTarget.getAttribute("data-template");
    var tpl = TEMPLATES[kind];
    if (!tpl) return;
    document.getElementById("note-kind").value = kind;
    if (!titleInput.value.trim()) titleInput.value = tpl.title;
    if (!bodyInput.value.trim()) bodyInput.value = tpl.body;
    updateDraftSignals();
    titleInput.focus();
  }

  function loadHistory() {
    var raw = readStore(HISTORY_KEY);
    if (!raw) return [];
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(function (q) { return typeof q === "string" && q.trim(); }).slice(0, 6) : [];
    } catch (err) {
      return [];
    }
  }

  function pushHistory(question) {
    var q = question.trim();
    if (!q) return;
    recentHistory = [q].concat(recentHistory.filter(function (item) {
      return item.toLowerCase() !== q.toLowerCase();
    })).slice(0, 6);
    writeKey(HISTORY_KEY, JSON.stringify(recentHistory));
    renderHistory();
  }

  function renderHistory() {
    recentQueries.replaceChildren();
    if (!recentHistory.length) {
      recentWrap.classList.add("is-hidden");
      return;
    }
    recentWrap.classList.remove("is-hidden");
    recentHistory.forEach(function (q) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-chip";
      btn.textContent = q;
      btn.addEventListener("click", function () {
        questionInput.value = q;
        updateClearQuestion();
        ask(q);
      });
      recentQueries.appendChild(btn);
    });
  }

  function onExample(event) {
    questionInput.value = event.currentTarget.textContent.trim();
    updateClearQuestion();
    ask(questionInput.value);
  }

  function ask(text) {
    var question = String(text || "").trim();
    if (!question) {
      questionInput.focus();
      return;
    }
    pushHistory(question);
    var ranked = rankNotes(question, notes, null);
    renderComparison(ranked, "ask");
    revealAnswer();
  }

  function onSave(event) {
    event.preventDefault();
    var title = titleInput.value.trim();
    var project = document.getElementById("note-project").value.trim();
    var kind = document.getElementById("note-kind").value.trim();
    var body = bodyInput.value.trim();
    if (!title || !project || !kind || !body) {
      formError.textContent = "Add a title, a project, and a note.";
      saveStatus.textContent = "";
      if (!title) titleInput.focus();
      else if (!project) document.getElementById("note-project").focus();
      else bodyInput.focus();
      return;
    }
    formError.textContent = "";
    var note = {
      id: newId(),
      title: title,
      project: project,
      kind: kind,
      body: body,
      date: todayISO(),
      added: true,
      pinned: false,
      seq: Date.now()
    };
    notes.push(note);
    writeStore(notes);
    showStorageWarning();
    document.getElementById("add-form").reset();
    document.getElementById("note-kind").value = "Bug report";
    updateDraftSignals();
    saveStatus.textContent = "Note saved.";
    libraryStatus.textContent = "";
    fillProjects();
    renderStats();
    renderLibrary();
    var ranked = rankNotes(title + " " + project + " " + kind + " " + body, notes, note.id);
    renderComparison(ranked, "add");
    revealAnswer();
    showToast("Note saved to library.");
  }

  function newId() {
    var time = Date.now().toString(36);
    var rand = Math.random().toString(36).slice(2, 8);
    return "user-" + time + "-" + rand;
  }

  function renderStats() {
    var projectSet = new Set();
    var fixesCount = 0;
    var pinnedCount = 0;
    var addedCount = 0;
    notes.forEach(function (note) {
      projectSet.add(note.project);
      if (note.kind === "Decision" || recordsFix(note)) fixesCount += 1;
      if (note.pinned) pinnedCount += 1;
      if (note.added) addedCount += 1;
    });
    document.getElementById("stat-total").textContent = String(notes.length);
    document.getElementById("stat-projects").textContent = String(projectSet.size);
    document.getElementById("stat-fixes").textContent = String(fixesCount);
    document.getElementById("stat-pinned").textContent = String(pinnedCount);
    document.getElementById("stat-added").textContent = String(addedCount);
  }

  function renderComparison(ranked, mode) {
    answerBody.replaceChildren();
    forgottenBody.replaceChildren();
    currentTopAnswer = ranked.top ? { note: ranked.top.note, sentences: excerptSentences(ranked.top.note, ranked.tokens), shared: ranked.top.shared } : null;

    if (!ranked.top) {
      answerActions.classList.add("is-hidden");
      forgottenCount.classList.add("is-hidden");
      var empty = document.createElement("p");
      empty.textContent = mode === "add"
        ? "Nothing already stored shares enough words with this note. Echo will not invent a connection."
        : "Nothing in the library shares enough words with that. Echo will not fill in a fact.";
      answerBody.appendChild(empty);
      var noForgotten = document.createElement("p");
      noForgotten.className = "hint";
      noForgotten.textContent = "No forgotten note, because nothing matched.";
      forgottenBody.appendChild(noForgotten);
      return;
    }

    answerActions.classList.remove("is-hidden");

    var lead = document.createElement("p");
    lead.textContent = mode === "add"
      ? "Compared with the note you just saved, this is the closest note already in the library."
      : "Closest match. Echo is quoting the note verbatim, not rewriting it.";

    var matchBar = document.createElement("div");
    matchBar.className = "match-bar";
    var strength = document.createElement("span");
    strength.className = "match-strength";
    var n = ranked.top.shared.length;
    strength.textContent = n + (n === 1 ? " shared word" : " shared words");
    matchBar.appendChild(strength);
    ranked.top.shared.forEach(function (tok) {
      var pill = document.createElement("span");
      pill.className = "token-pill";
      pill.textContent = tok;
      matchBar.appendChild(pill);
    });

    var quote = document.createElement("blockquote");
    fillQuote(quote, currentTopAnswer.sentences, ranked.tokens);
    var source = document.createElement("p");
    source.className = "source";
    appendSource(source, ranked.top.note);
    answerBody.append(lead, matchBar, quote, source);

    if (!ranked.forgotten.length) {
      forgottenCount.classList.add("is-hidden");
      var none = document.createElement("p");
      none.className = "hint";
      none.textContent = "No older note shared enough words beyond the closest match.";
      forgottenBody.appendChild(none);
      return;
    }

    forgottenCount.classList.remove("is-hidden");
    forgottenCount.textContent = String(ranked.forgotten.length);

    var list = document.createElement("div");
    list.className = "forget-list";
    ranked.forgotten.forEach(function (item) {
      list.appendChild(forgottenCard(item, ranked));
    });
    forgottenBody.appendChild(list);
  }

  function onCopyAnswer() {
    if (!currentTopAnswer) return;
    var note = currentTopAnswer.note;
    var text = "\"" + currentTopAnswer.sentences.join(" ") + "\"\n— " + note.title + " (" + note.project + " · " + note.kind + " · " + formatDate(note.date) + ")";
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast("Quote & source copied.");
      }).catch(function () {
        showToast("Copy unavailable in this browser.");
      });
    } else {
      showToast("Clipboard API unavailable.");
    }
  }

  function forgottenCard(item, ranked) {
    var card = document.createElement("article");
    card.className = "forget-card";

    var head = document.createElement("div");
    head.className = "forget-head";
    head.appendChild(buildMetaRow(item.note));

    var openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "btn-ghost btn-sm";
    openBtn.textContent = "Open";
    openBtn.addEventListener("click", function () {
      openNoteModal(item.note.id);
    });
    head.appendChild(openBtn);

    var title = document.createElement("h3");
    title.textContent = item.note.title;
    var quote = document.createElement("blockquote");
    fillQuote(quote, excerptSentences(item.note, ranked.tokens), ranked.tokens);
    var why = document.createElement("p");
    why.className = "why";
    why.textContent = whyItMatters(item, ranked.top);
    var source = document.createElement("p");
    source.className = "source";
    appendSource(source, item.note);
    card.append(head, title, quote, why, source);
    return card;
  }

  function kindClass(kind) {
    var k = String(kind).toLowerCase();
    if (k === "decision") return "kind-decision";
    if (k === "bug report") return "kind-bug";
    if (k === "project update") return "kind-update";
    if (k === "lesson") return "kind-lesson";
    return "kind-meeting";
  }

  function buildMetaRow(note) {
    var meta = document.createElement("div");
    meta.className = "meta-row";

    var proj = document.createElement("span");
    proj.className = "project-tag";
    proj.textContent = note.project;
    meta.appendChild(proj);

    var kind = document.createElement("span");
    kind.className = "kind-badge " + kindClass(note.kind);
    kind.textContent = note.kind;
    meta.appendChild(kind);

    meta.appendChild(timeEl(note.date));

    if (note.pinned) {
      var pin = document.createElement("span");
      pin.className = "pin-badge";
      pin.textContent = "★ Pinned";
      meta.appendChild(pin);
    }
    if (note.added) {
      var badge = document.createElement("span");
      badge.className = "you";
      badge.textContent = "Added by you";
      meta.appendChild(badge);
    }
    return meta;
  }

  function fillQuote(blockquote, sentences, tokens) {
    sentences.forEach(function (sentence) {
      var p = document.createElement("p");
      fillHighlighted(p, sentence, tokens);
      blockquote.appendChild(p);
    });
  }

  function fillHighlighted(node, text, tokens) {
    var wanted = new Set(tokens);
    var parts = String(text).match(/[A-Za-z0-9]+|[^A-Za-z0-9]+/g) || [String(text)];
    parts.forEach(function (part) {
      var key = /^[A-Za-z0-9]+$/.test(part) ? wordKey(part) : null;
      if (key && wanted.has(key)) {
        var mark = document.createElement("mark");
        mark.textContent = part;
        node.appendChild(mark);
      } else {
        node.appendChild(document.createTextNode(part));
      }
    });
  }

  function appendSource(parent, note) {
    parent.appendChild(document.createTextNode("Source: "));
    var cite = document.createElement("cite");
    cite.textContent = note.title;
    parent.appendChild(cite);
    parent.appendChild(document.createTextNode(" · " + note.project + " · " + note.kind + " · "));
    parent.appendChild(timeEl(note.date));
  }

  function timeEl(iso) {
    var time = document.createElement("time");
    time.dateTime = iso;
    time.textContent = formatDate(iso);
    return time;
  }

  function revealAnswer() {
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("answer-heading").scrollIntoView({
      behavior: reduce ? "auto" : "smooth",
      block: "nearest"
    });
  }

  function fillProjects() {
    var names = [];
    notes.forEach(function (note) {
      if (names.indexOf(note.project) === -1) names.push(note.project);
    });
    names.sort(function (a, b) {
      return a.localeCompare(b);
    });
    projectList.replaceChildren.apply(projectList, names.map(function (name) {
      var option = document.createElement("option");
      option.value = name;
      return option;
    }));

    var previous = filterProject.value;
    var projectOpts = [new Option("All projects", "")].concat(names.map(function (name) {
      return new Option(name, name);
    }));
    filterProject.replaceChildren.apply(filterProject, projectOpts);
    filterProject.value = names.indexOf(previous) !== -1 ? previous : "";
  }

  function setViewMode(mode) {
    viewMode = mode;
    viewGridBtn.classList.toggle("is-active", mode === "grid");
    viewGridBtn.setAttribute("aria-pressed", String(mode === "grid"));
    viewTimelineBtn.classList.toggle("is-active", mode === "timeline");
    viewTimelineBtn.setAttribute("aria-pressed", String(mode === "timeline"));
    libraryList.classList.toggle("is-timeline", mode === "timeline");
  }

  function onFilterChange() {
    pendingDeleteId = null;
    updateClearFiltersBtn();
    renderLibrary();
  }

  function updateClearFiltersBtn() {
    var active = !!(filterInput.value.trim() || filterProject.value || filterKind.value || filterPinnedOnly || filterAddedOnly);
    clearFiltersBtn.classList.toggle("is-hidden", !active);
  }

  function clearAllFilters() {
    filterInput.value = "";
    filterProject.value = "";
    filterKind.value = "";
    filterPinnedOnly = false;
    filterAddedOnly = false;
    filterPinnedBtn.setAttribute("aria-pressed", "false");
    filterAddedBtn.setAttribute("aria-pressed", "false");
    onFilterChange();
  }

  function renderLibrary() {
    var query = filterInput.value.trim().toLowerCase();
    var proj = filterProject.value;
    var kind = filterKind.value;
    var sort = sortOrder.value;

    var visible = notes.filter(function (note) {
      if (proj && note.project !== proj) return false;
      if (kind && note.kind !== kind) return false;
      if (filterPinnedOnly && !note.pinned) return false;
      if (filterAddedOnly && !note.added) return false;
      if (!query) return true;
      var hay = (note.title + " " + note.project + " " + note.kind + " " + note.body + " " + note.date + " " + formatDate(note.date)).toLowerCase();
      return hay.indexOf(query) !== -1;
    });

    visible.sort(function (a, b) {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sort === "oldest") {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        return seqOf(a) - seqOf(b);
      }
      if (sort === "title") {
        return a.title.localeCompare(b.title);
      }
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return seqOf(b) - seqOf(a);
    });

    libraryCount.textContent = (visible.length !== notes.length ? visible.length + " of " + notes.length : String(notes.length)) + " notes";
    libraryList.replaceChildren();
    if (!visible.length) {
      var empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = notes.length ? "No note matches those filters." : "The library is empty.";
      libraryList.appendChild(empty);
      return;
    }
    visible.forEach(function (note) {
      libraryList.appendChild(noteCard(note));
    });
  }

  function noteCard(note) {
    var card = document.createElement("article");
    card.className = "note" + (note.pinned ? " is-pinned" : "");

    var meta = buildMetaRow(note);
    var title = document.createElement("h3");
    title.textContent = note.title;
    var body = document.createElement("p");
    body.className = "note-body-preview";
    body.textContent = note.body;

    var actions = document.createElement("div");
    actions.className = "note-actions";

    var openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "btn-ghost btn-sm";
    openBtn.setAttribute("data-open", note.id);
    openBtn.textContent = "Read & connections";
    actions.appendChild(openBtn);

    var pinBtn = document.createElement("button");
    pinBtn.type = "button";
    pinBtn.className = "btn-ghost btn-sm";
    pinBtn.setAttribute("data-pin", note.id);
    pinBtn.textContent = note.pinned ? "Unpin" : "Pin";
    actions.appendChild(pinBtn);

    if (note.added) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "delete";
      button.setAttribute("data-delete", note.id);
      var pending = pendingDeleteId === note.id;
      button.textContent = pending ? "Confirm delete" : "Delete";
      button.setAttribute("aria-label", (pending ? "Confirm delete " : "Delete ") + note.title);
      actions.appendChild(button);
    }

    card.append(meta, title, body, actions);
    return card;
  }

  function togglePin(id) {
    var note = notes.filter(function (item) { return item.id === id; })[0];
    if (!note) return;
    note.pinned = !note.pinned;
    writeStore(notes);
    showStorageWarning();
    renderStats();
    renderLibrary();
    if (currentModalNoteId === id) renderModalContents(note);
    showToast(note.pinned ? "Note pinned." : "Note unpinned.");
  }

  function onLibraryClick(event) {
    var openBtn = event.target.closest("button[data-open]");
    if (openBtn) {
      openNoteModal(openBtn.getAttribute("data-open"));
      return;
    }

    var pinBtn = event.target.closest("button[data-pin]");
    if (pinBtn) {
      togglePin(pinBtn.getAttribute("data-pin"));
      return;
    }

    var delBtn = event.target.closest("button[data-delete]");
    if (!delBtn) return;
    var id = delBtn.getAttribute("data-delete");
    var note = notes.filter(function (item) { return item.id === id; })[0];
    if (!note || !note.added) return;
    if (pendingDeleteId !== id) {
      pendingDeleteId = id;
      renderLibrary();
      return;
    }
    notes = notes.filter(function (item) { return item.id !== id; });
    pendingDeleteId = null;
    writeStore(notes);
    showStorageWarning();
    fillProjects();
    renderStats();
    renderLibrary();
    libraryStatus.textContent = "Note deleted.";
    saveStatus.textContent = "";
    showToast("Note deleted.");
  }

  function openNoteModal(id) {
    var note = notes.filter(function (item) { return item.id === id; })[0];
    if (!note) return;
    currentModalNoteId = id;
    exitModalEdit();
    renderModalContents(note);
    modalEl.classList.remove("is-hidden");
    document.getElementById("modal-close").focus();
  }

  function closeNoteModal() {
    modalEl.classList.add("is-hidden");
    currentModalNoteId = null;
  }

  function renderModalContents(note) {
    modalMeta.replaceChildren(buildMetaRow(note));
    modalTitle.textContent = note.title;
    modalBodyText.textContent = note.body;
    modalPinBtn.textContent = note.pinned ? "Unpin" : "Pin";
    modalPinBtn.setAttribute("aria-pressed", String(!!note.pinned));
    modalEditToggle.textContent = note.added ? "Edit" : "Copy & edit";

    modalRelatedList.replaceChildren();
    var ranked = rankNotes(noteBlob(note), notes, note.id);
    var related = [];
    if (ranked.top) related.push(ranked.top);
    ranked.forgotten.forEach(function (item) {
      if (related.length < 4) related.push(item);
    });

    if (!related.length) {
      var none = document.createElement("p");
      none.className = "hint";
      none.textContent = "No other notes in the library share enough keywords with this note.";
      modalRelatedList.appendChild(none);
      return;
    }

    related.forEach(function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "related-item";
      var topLine = document.createElement("strong");
      topLine.textContent = item.note.title;
      var subLine = document.createElement("span");
      subLine.className = "meta";
      subLine.textContent = item.note.project + " · " + item.note.kind + " · " + formatDate(item.note.date) + " · Shared: " + item.shared.slice(0, 4).join(", ");
      btn.append(topLine, subLine);
      btn.addEventListener("click", function () {
        openNoteModal(item.note.id);
      });
      modalRelatedList.appendChild(btn);
    });
  }

  function enterModalEdit() {
    var note = notes.filter(function (item) { return item.id === currentModalNoteId; })[0];
    if (!note) return;
    editTitle.value = note.added ? note.title : note.title + " (Copy)";
    editProject.value = note.project;
    editKind.value = note.kind;
    editBody.value = note.body;
    editError.textContent = "";
    modalView.classList.add("is-hidden");
    modalEditForm.classList.remove("is-hidden");
    editTitle.focus();
  }

  function exitModalEdit() {
    modalEditForm.classList.add("is-hidden");
    modalView.classList.remove("is-hidden");
    editError.textContent = "";
  }

  function onSaveModalEdit(event) {
    event.preventDefault();
    var note = notes.filter(function (item) { return item.id === currentModalNoteId; })[0];
    if (!note) return;
    var title = editTitle.value.trim();
    var project = editProject.value.trim();
    var kind = editKind.value.trim();
    var body = editBody.value.trim();
    if (!title || !project || !kind || !body) {
      editError.textContent = "All fields are required.";
      return;
    }

    if (note.added) {
      note.title = title;
      note.project = project;
      note.kind = kind;
      note.body = body;
      showToast("Note updated.");
    } else {
      var copy = {
        id: newId(),
        title: title,
        project: project,
        kind: kind,
        body: body,
        date: todayISO(),
        added: true,
        pinned: false,
        seq: Date.now()
      };
      notes.push(copy);
      currentModalNoteId = copy.id;
      note = copy;
      showToast("Saved as a new editable note.");
    }

    writeStore(notes);
    showStorageWarning();
    fillProjects();
    renderStats();
    renderLibrary();
    exitModalEdit();
    renderModalContents(note);
  }

  function triggerDownload(filename, content, mimeType) {
    var blob = new Blob([content], { type: mimeType });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportJSON() {
    var filename = "echo-notes-" + todayISO() + ".json";
    triggerDownload(filename, JSON.stringify(notes, null, 2), "application/json");
    showToast("Exported " + filename);
  }

  function exportMarkdown() {
    var lines = ["# Echo Notebook", "", "Exported: " + formatDate(todayISO()), ""];
    var ordered = notes.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return seqOf(b) - seqOf(a);
    });
    ordered.forEach(function (note) {
      lines.push("## " + note.title);
      lines.push("- **Project:** " + note.project);
      lines.push("- **Kind:** " + note.kind);
      lines.push("- **Date:** " + formatDate(note.date));
      if (note.pinned) lines.push("- **Pinned:** Yes");
      lines.push("");
      lines.push(note.body);
      lines.push("");
    });
    var filename = "echo-notes-" + todayISO() + ".md";
    triggerDownload(filename, lines.join("\n"), "text/markdown;charset=utf-8");
    showToast("Exported " + filename);
  }

  function onImportJSON(event) {
    var file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ""));
        if (!Array.isArray(parsed)) throw new Error("Expected a JSON array of notes.");
        var existingIds = new Set(notes.map(function (n) { return n.id; }));
        var imported = 0;
        parsed.filter(isNote).map(sanitizeNote).forEach(function (item) {
          if (!item.title || !item.project || !item.kind || !item.body) return;
          if (existingIds.has(item.id)) return;
          existingIds.add(item.id);
          notes.push(item);
          imported += 1;
        });
        if (!imported) {
          showToast("No new valid notes found in file.");
          return;
        }
        writeStore(notes);
        showStorageWarning();
        fillProjects();
        renderStats();
        renderLibrary();
        libraryStatus.textContent = "Imported " + imported + (imported === 1 ? " note." : " notes.");
        showToast("Imported " + imported + (imported === 1 ? " note." : " notes."));
      } catch (err) {
        showToast("Could not import JSON file.");
      }
    };
    reader.readAsText(file);
  }

  function onReset() {
    if (!resetArmed) {
      resetArmed = true;
      updateResetUi();
      return;
    }
    notes = cloneNotes(SEED);
    writeStore(notes);
    showStorageWarning();
    resetArmed = false;
    pendingDeleteId = null;
    currentTopAnswer = null;
    answerActions.classList.add("is-hidden");
    forgottenCount.classList.add("is-hidden");
    clearAllFilters();
    updateResetUi();
    fillProjects();
    renderStats();
    renderLibrary();
    answerBody.replaceChildren();
    forgottenBody.replaceChildren();
    var answerHint = document.createElement("p");
    answerHint.className = "hint";
    answerHint.textContent = "Ask a question, or save a note, and the closest matching excerpt will appear here.";
    var forgottenHint = document.createElement("p");
    forgottenHint.className = "hint";
    forgottenHint.textContent = "Older notes that overlap a question or a new note, but were not the closest match, will show up here.";
    answerBody.appendChild(answerHint);
    forgottenBody.appendChild(forgottenHint);
    libraryStatus.textContent = "Sample library restored.";
    saveStatus.textContent = "";
    formError.textContent = "";
    showToast("Sample library restored.");
  }

  function updateResetUi() {
    resetButton.textContent = resetArmed ? "Confirm reset" : "Reset library";
    resetCancel.classList.toggle("is-hidden", !resetArmed);
    resetHelp.classList.toggle("is-hidden", !resetArmed);
  }

  init();
})();
