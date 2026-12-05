// Echo keeps a local notebook and answers by quoting it.
// Ranking is word overlap. Nothing is sent to a server.
(function () {
  "use strict";

  var STORAGE_KEY = "echo-notes";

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
    "where", "inside", "outside",     "ask", "asks", "asked", "asking",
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

  var SEED = [
    {
      id: "seed-2026-03-04-sync",
      title: "March engineering sync",
      project: "Quellovar",
      kind: "Meeting",
      date: "2026-03-04",
      added: false,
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
        added: note.added,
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

  function readStore() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (err) {
      persistOk = false;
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

  function loadNotes() {
    var raw = readStore();
    if (!persistOk) return cloneNotes(SEED);
    if (!raw) {
      var fresh = cloneNotes(SEED);
      writeStore(fresh);
      return fresh;
    }
    try {
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error("not a list");
      var clean = parsed.filter(isNote).map(function (note) {
        return {
          id: note.id,
          title: note.title.trim(),
          project: note.project.trim(),
          kind: note.kind.trim(),
          body: note.body.trim(),
          date: note.date,
          added: note.added,
          seq: seqOf(note)
        };
      }).filter(function (note) {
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

  var questionInput;
  var answerBody;
  var forgottenBody;
  var libraryList;
  var libraryCount;
  var libraryStatus;
  var filterInput;
  var formError;
  var saveStatus;
  var resetButton;
  var resetCancel;
  var resetHelp;
  var storageWarning;
  var projectList;

  function init() {
    notes = loadNotes();
    questionInput = document.getElementById("question");
    answerBody = document.getElementById("answer-body");
    forgottenBody = document.getElementById("forgotten-body");
    libraryList = document.getElementById("library-list");
    libraryCount = document.getElementById("library-count");
    libraryStatus = document.getElementById("library-status");
    filterInput = document.getElementById("filter");
    formError = document.getElementById("form-error");
    saveStatus = document.getElementById("save-status");
    resetButton = document.getElementById("reset-library");
    resetCancel = document.getElementById("reset-cancel");
    resetHelp = document.getElementById("reset-help");
    storageWarning = document.getElementById("storage-warning");
    projectList = document.getElementById("projects");

    document.getElementById("ask-form").addEventListener("submit", function (event) {
      event.preventDefault();
      ask(questionInput.value);
    });
    document.getElementById("add-form").addEventListener("submit", onSave);
    var examples = document.querySelectorAll(".example");
    for (var i = 0; i < examples.length; i += 1) {
      examples[i].addEventListener("click", onExample);
    }
    filterInput.addEventListener("input", function () {
      pendingDeleteId = null;
      renderLibrary();
    });
    libraryList.addEventListener("click", onLibraryClick);
    resetButton.addEventListener("click", onReset);
    resetCancel.addEventListener("click", function () {
      resetArmed = false;
      updateResetUi();
    });

    showStorageWarning();
    fillProjects();
    renderLibrary();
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

  function onExample(event) {
    questionInput.value = event.currentTarget.textContent.trim();
    ask(questionInput.value);
  }

  function ask(text) {
    var question = String(text || "").trim();
    if (!question) {
      questionInput.focus();
      return;
    }
    var ranked = rankNotes(question, notes, null);
    renderComparison(ranked, "ask");
    revealAnswer();
  }

  function onSave(event) {
    event.preventDefault();
    var title = document.getElementById("note-title").value.trim();
    var project = document.getElementById("note-project").value.trim();
    var kind = document.getElementById("note-kind").value.trim();
    var body = document.getElementById("note-body").value.trim();
    if (!title || !project || !kind || !body) {
      formError.textContent = "Add a title, a project, and a note.";
      saveStatus.textContent = "";
      if (!title) document.getElementById("note-title").focus();
      else if (!project) document.getElementById("note-project").focus();
      else document.getElementById("note-body").focus();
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
      seq: Date.now()
    };
    notes.push(note);
    writeStore(notes);
    showStorageWarning();
    document.getElementById("add-form").reset();
    document.getElementById("note-kind").value = "Bug report";
    saveStatus.textContent = "Note saved.";
    libraryStatus.textContent = "";
    fillProjects();
    renderLibrary();
    var ranked = rankNotes(title + " " + project + " " + kind + " " + body, notes, note.id);
    renderComparison(ranked, "add");
    revealAnswer();
  }

  function newId() {
    var time = Date.now().toString(36);
    var rand = Math.random().toString(36).slice(2, 8);
    return "user-" + time + "-" + rand;
  }

  function renderComparison(ranked, mode) {
    answerBody.replaceChildren();
    forgottenBody.replaceChildren();
    if (!ranked.top) {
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

    var lead = document.createElement("p");
    lead.textContent = mode === "add"
      ? "Compared with the note you just saved, this is the closest note already in the library."
      : "Closest match. Echo is quoting the note, not rewriting it.";
    var shared = document.createElement("p");
    shared.className = "shared";
    shared.textContent = "Shared words: " + ranked.top.shared.join(", ") + ".";
    var quote = document.createElement("blockquote");
    fillQuote(quote, excerptSentences(ranked.top.note, ranked.tokens), ranked.tokens);
    var source = document.createElement("p");
    source.className = "source";
    appendSource(source, ranked.top.note);
    answerBody.append(lead, shared, quote, source);

    if (!ranked.forgotten.length) {
      var none = document.createElement("p");
      none.className = "hint";
      none.textContent = "No older note shared enough words beyond the closest match.";
      forgottenBody.appendChild(none);
      return;
    }

    var list = document.createElement("div");
    list.className = "forget-list";
    ranked.forgotten.forEach(function (item) {
      list.appendChild(forgottenCard(item, ranked));
    });
    forgottenBody.appendChild(list);
  }

  function forgottenCard(item, ranked) {
    var card = document.createElement("article");
    card.className = "forget-card";
    var meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = item.note.project + " · " + item.note.kind + " · ";
    meta.appendChild(timeEl(item.note.date));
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
    card.append(meta, title, quote, why, source);
    return card;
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
  }

  function renderLibrary() {
    var query = filterInput.value.trim().toLowerCase();
    var visible = notes.filter(function (note) {
      if (!query) return true;
      var hay = (note.title + " " + note.project + " " + note.kind + " " + note.body + " " + note.date + " " + formatDate(note.date)).toLowerCase();
      return hay.indexOf(query) !== -1;
    });
    visible.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return seqOf(b) - seqOf(a);
    });
    var addedCount = notes.filter(function (note) { return note.added; }).length;
    var countText = (query ? visible.length + " of " + notes.length : String(notes.length)) + " notes";
    if (addedCount) countText += " · " + addedCount + " added by you";
    libraryCount.textContent = countText;
    libraryList.replaceChildren();
    if (!visible.length) {
      var empty = document.createElement("p");
      empty.className = "hint";
      empty.textContent = query ? "No note matches that filter." : "The library is empty.";
      libraryList.appendChild(empty);
      return;
    }
    visible.forEach(function (note) {
      libraryList.appendChild(noteCard(note));
    });
  }

  function noteCard(note) {
    var card = document.createElement("article");
    card.className = "note";
    var meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = note.project + " · " + note.kind + " · ";
    meta.appendChild(timeEl(note.date));
    if (note.added) {
      var badge = document.createElement("span");
      badge.className = "you";
      badge.textContent = "Added by you";
      meta.appendChild(badge);
    }
    var title = document.createElement("h3");
    title.textContent = note.title;
    var body = document.createElement("p");
    body.textContent = note.body;
    card.append(meta, title, body);
    if (note.added) {
      var actions = document.createElement("div");
      actions.className = "note-actions";
      var button = document.createElement("button");
      button.type = "button";
      button.className = "delete";
      button.setAttribute("data-delete", note.id);
      var pending = pendingDeleteId === note.id;
      button.textContent = pending ? "Confirm delete" : "Delete";
      button.setAttribute("aria-label", (pending ? "Confirm delete " : "Delete ") + note.title);
      actions.appendChild(button);
      card.appendChild(actions);
    }
    return card;
  }

  function onLibraryClick(event) {
    var button = event.target.closest("button[data-delete]");
    if (!button) return;
    var id = button.getAttribute("data-delete");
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
    renderLibrary();
    libraryStatus.textContent = "Note deleted.";
    saveStatus.textContent = "";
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
    filterInput.value = "";
    updateResetUi();
    fillProjects();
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
  }

  function updateResetUi() {
    resetButton.textContent = resetArmed ? "Confirm reset" : "Reset library";
    resetCancel.classList.toggle("is-hidden", !resetArmed);
    resetHelp.classList.toggle("is-hidden", !resetArmed);
  }

  init();
})();
