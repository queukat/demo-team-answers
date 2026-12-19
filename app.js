"use strict";

const documents = [
  { id: "KB-01", source: "notion", title: "Standard support guide", topic: "coverage",
    roles: ["sales", "success"], state: "current", updated: "2026-12-01",
    fact: "standardCoverage", text: "Standard support runs Monday to Friday, 09:00–18:00 UTC. Customer-specific commitments must be checked against the signed agreement." },
  { id: "AG-01", source: "drive", title: "Northstar signed support agreement", topic: "coverage",
    roles: ["success"], state: "current", updated: "2026-12-03", fact: "northstarCoverage",
    text: "Northstar has 24/7 support for critical incidents through 31 December 2026. Other requests follow standard business hours." },
  { id: "KB-02", source: "notion", title: "Returns policy · December", topic: "returns",
    roles: ["sales", "success"], state: "current", updated: "2026-12-01", fact: "returnWindow",
    text: "Orders placed on or after 1 December 2026 have a 14-day return window. Use the order date to select the policy." },
  { id: "SL-01", source: "slack", title: "Old returns announcement", topic: "returns",
    roles: ["sales", "success"], state: "superseded", updated: "2026-09-10", fact: "returnWindow",
    text: "The return window is 30 days. This announcement was superseded by KB-02 on 1 December 2026." },
  { id: "KB-03", source: "notion", title: "Northstar rollout checklist", topic: "hosting",
    roles: ["sales", "success"], state: "current", updated: "2026-12-10", fact: null,
    text: "Northstar onboarding is in progress. The hosting-region review is pending. Security owns the final confirmation." },
  { id: "SL-02", source: "slack", title: "Rollout discussion", topic: "hosting",
    roles: ["sales", "success"], state: "unverified", updated: "2026-12-09", fact: null,
    text: "The team expects the region review to finish this week. No hosting region has been confirmed in this discussion." },
];

const scenarios = {
  coverage: { question: "Can I promise Northstar 24/7 support?", fact: "northstarCoverage" },
  returns: { question: "Is a 6 December order covered by a 30-day return window?", fact: "returnWindow" },
  hosting: { question: "Can we confirm Northstar’s hosting region?", fact: "hostingRegion" },
};
const roleNames = { sales: "Sales", success: "Customer Success" };
const sourceNames = { notion: "Notion", drive: "Google Drive", slack: "Slack" };
const sourceIcons = { notion: "notion", drive: "googledrive", slack: "slack" };
const storageKey = "yar-team-answers-v1";

function retrieve(topic, role) {
  // Apply the role filter before inspecting the contents of any matching source.
  const allowed = documents.filter((doc) => doc.roles.includes(role));
  const matching = allowed.filter((doc) => doc.topic === topic);
  const current = matching.filter((doc) => doc.state === "current");
  const fact = current.find((doc) => doc.fact === scenarios[topic].fact);
  return {
    kind: fact ? "answer" : "review",
    text: fact?.text ?? "The available documents do not confirm this fact. Ask the responsible team before making a commitment.",
    citations: fact ? [fact] : current,
    excluded: matching.filter((doc) => doc.state !== "current"),
    restrictedCount: documents.filter((doc) => doc.topic === topic && !doc.roles.includes(role)).length,
  };
}

function emptyTrial() {
  return { result: null, decision: null };
}

function emptyCase() {
  return { role: "sales", trials: { sales: emptyTrial(), success: emptyTrial() } };
}

function initialState() {
  return { connected: false, cases: Object.fromEntries(Object.keys(scenarios).map((key) => [key, emptyCase()])), events: [] };
}

function pilotMetrics(state) {
  const trials = Object.values(state.cases).flatMap((record) => Object.values(record.trials));
  return {
    approved: trials.filter((trial) => trial.decision === "approved").length,
    review: trials.filter((trial) => trial.decision === "review").length,
    remaining: Object.values(state.cases).filter((record) => !Object.values(record.trials).some((trial) => trial.decision)).length,
  };
}

function decide(state, topic, role) {
  const trial = state.cases[topic].trials[role];
  if (!trial.result || trial.decision) return;
  const result = retrieve(topic, role);
  trial.decision = result.kind === "answer" ? "approved" : "review";
  state.events.push({
    topic, role, decision: trial.decision,
    message: result.kind === "answer" ? "Answer approved for use" : "Review request logged for Security",
    sources: result.citations.map((doc) => doc.id),
    question: scenarios[topic].question,
  });
}

function resetCase(state, topic) {
  state.cases[topic] = emptyCase();
  state.events = state.events.filter((event) => event.topic !== topic);
}

function readState() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && typeof saved.connected === "boolean" && Array.isArray(saved.events) &&
        Object.keys(scenarios).every((key) => roleNames[saved.cases?.[key]?.role] &&
          ["sales", "success"].every((role) => saved.cases[key].trials?.[role] &&
            [null, "approved", "review"].includes(saved.cases[key].trials[role].decision)))) return saved;
  } catch {
    // The local example also works if this browser blocks file-based storage.
  }
  return initialState();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

function icon(name) {
  const paths = {
    check: '<path d="m5 12 4 4L19 6"/>',
    plug: '<path d="M9 3v5m6-5v5M7 8h10v3a5 5 0 0 1-10 0zm5 8v5"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  };
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">${paths[name]}</svg>`;
}

function startDemo() {
  let state = readState();
  let selected = "coverage";
  let action = "connect";
  const get = (id) => document.getElementById(id);
  const caseButtons = [...document.querySelectorAll("[data-case]")];
  const roleButtons = [...document.querySelectorAll("[data-role]")];
  const next = get("next");

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Keep the current session usable. */ }
  }

  function guide(title, copy, label, nextAction) {
    get("guide-title").textContent = title;
    get("guide-copy").textContent = copy;
    get("next-label").textContent = label;
    action = nextAction;
    next.setAttribute("aria-disabled", String(nextAction === "done"));
  }

  function renderSources(role) {
    for (const source of Object.keys(sourceNames)) {
      get("source-" + source).innerHTML = documents.filter((doc) => doc.source === source).map((doc) => {
        const allowed = doc.roles.includes(role);
        return `<article class="doc${allowed ? "" : " locked"}">
          <h3>${escapeHtml(doc.id)} · ${escapeHtml(doc.title)}</h3>
          <small class="doc-state">${icon(allowed ? doc.state === "current" ? "check" : "clock" : "lock")}${allowed ? `${escapeHtml(doc.state)} · updated ${escapeHtml(doc.updated)}` : "Restricted · Customer Success only"}</small>
          <p>${allowed ? escapeHtml(doc.text) : "This employee can see the document label but its content is excluded from retrieval."}</p>
        </article>`;
      }).join("");
    }
  }

  function renderPilot() {
    const metrics = pilotMetrics(state);
    get("used-count").textContent = metrics.approved;
    get("review-count").textContent = metrics.review;
    get("remaining-count").textContent = metrics.remaining;
    get("history").innerHTML = state.events.map((event) => `<li>
      <strong>${escapeHtml(event.message)} · ${escapeHtml(roleNames[event.role])}</strong>
      <span>${escapeHtml(event.question)}</span>
      <span>Evidence ${escapeHtml(event.sources.join(", ") || "none")} · ${escapeHtml(event.topic)}</span>
    </li>`).join("");
    get("pilot-conclusion").textContent = metrics.review ?
      "Hosting region is awaiting Security confirmation." :
      metrics.approved ? "Approvals below record the employee role and source." :
      "Approve an answer or request a review to update these results.";
  }

  function render() {
    const record = state.cases[selected];
    const role = record.role;
    const trial = record.trials[role];
    const status = get("status");
    get("question").textContent = scenarios[selected].question;
    for (const button of caseButtons) {
      const key = button.dataset.case;
      button.setAttribute("aria-pressed", String(key === selected));
      const trials = Object.values(state.cases[key].trials);
      get("stage-" + key).textContent = trials.some((item) => item.decision === "approved") ? "Approved" :
        trials.some((item) => item.decision === "review") ? "Review requested" :
        trials.some((item) => item.result) ? "Answer checked" : "Not started";
    }
    for (const button of roleButtons) button.setAttribute("aria-pressed", String(button.dataset.role === role));
    status.className = "status";
    renderSources(role);
    renderPilot();

    if (!state.connected || !trial.result) {
      status.innerHTML = `${icon(state.connected ? "check" : "plug")}${state.connected ? "Connected" : "Not connected"}`;
      get("answer").innerHTML = `<div class="empty"><h3>Your sources</h3>
        <p>${state.connected ? "Connected. Answers will use this employee’s access." : "Connect these sample sources to answer the question."}</p>
        <ul class="connections">${Object.entries(sourceNames).map(([key, name]) =>
          `<li><img class="brand-logo" src="assets/${sourceIcons[key]}.svg" alt="" width="28" height="28">
            <div class="connection-name"><strong>${name}</strong><small>${{ notion: "3 guides", drive: "1 agreement", slack: "2 messages" }[key]}</small></div>
            <span class="connection-state ${state.connected ? "connected" : ""}">${icon(state.connected ? "check" : "plug")}${state.connected ? "Connected" : "Ready"}</span></li>`).join("")}</ul></div>`;
      guide(state.connected ? "Check the answer" : "Connect your sources",
        state.connected ? "The question is ready. Check the answer and its source." : "Connect all three sample sources in one click.",
        state.connected ? "Find answer" : "Connect sources", state.connected ? "run" : "connect");
      return;
    }

    const result = retrieve(selected, role);
    const complete = trial.decision;
    status.textContent = complete === "approved" ? "Approved for use" : complete === "review" ? "Waiting for Security" : result.kind === "answer" ? "Source found" : "Needs a fact check";
    status.insertAdjacentHTML("afterbegin", icon(result.kind === "answer" ? "check" : "search"));
    status.classList.add(result.kind === "answer" ? "good" : "review");
    const note = result.restrictedCount ? "Agreement restricted · Customer Success access required." :
      result.excluded.length ? `${result.excluded.length} old or unverified source excluded.` : "";
    get("answer").innerHTML = `<div class="answer-text"><p>${escapeHtml(result.text)}</p>
        <small>${escapeHtml(roleNames[role])} · ${result.kind === "answer" ? "Confirmed source fact" : "Human confirmation required"}</small></div>
      ${note ? `<p class="notice">${icon(result.restrictedCount ? "lock" : "clock")}<span>${escapeHtml(note)}</span></p>` : ""}
      <p class="evidence-title">Sources · click to read</p>
      ${result.citations.map((doc) => `<details class="evidence"><summary><img class="evidence-logo" src="assets/${sourceIcons[doc.source]}.svg" alt="" width="18" height="18">${escapeHtml(doc.id)} · ${escapeHtml(doc.title)}</summary>
        <em>${escapeHtml(sourceNames[doc.source])} · updated ${escapeHtml(doc.updated)}</em><p>${escapeHtml(doc.text)}</p></details>`).join("")}
      ${result.excluded.map((doc) => `<details class="evidence"><summary><img class="evidence-logo" src="assets/${sourceIcons[doc.source]}.svg" alt="" width="18" height="18">Excluded · ${escapeHtml(doc.title)}</summary>
        <em>${escapeHtml(doc.state)} · ${escapeHtml(doc.id)}</em><p>${escapeHtml(doc.text)}</p></details>`).join("")}`;

    if (complete) {
      guide(complete === "approved" ? "Answer approved" : "Sent to Security",
        complete === "approved" ? "Source and role saved. Try another example." :
          "Review request saved. The hosting region is still unconfirmed.",
        complete === "approved" ? "Answer recorded" : "Review request recorded", "done");
    } else if (selected === "coverage" && role === "sales") {
      guide("Check as Customer Success", "Sales cannot read the signed agreement. Switch roles to check Northstar’s exact coverage.",
        "Try as Customer Success", "switch");
    } else if (result.kind === "answer") {
      guide("Check it, then use it", result.text,
        "Approve this answer", "decide");
    } else {
      guide("Ask the team that owns this fact", "Security has not confirmed the region. Log the question for them so it is visible in the pilot results.",
        "Request Security review", "decide");
    }
  }

  next.addEventListener("click", () => {
    const record = state.cases[selected];
    if (action === "done") return;
    if (action === "connect") state.connected = true;
    else if (action === "switch") {
      record.role = "success";
      record.trials.success.result = true;
    } else if (action === "run") record.trials[record.role].result = true;
    else if (action === "decide") decide(state, selected, record.role);
    save();
    render();
  });
  for (const button of caseButtons) button.addEventListener("click", () => {
    selected = button.dataset.case;
    render();
  });
  for (const button of roleButtons) button.addEventListener("click", () => {
    const record = state.cases[selected];
    const alreadyAsked = record.trials[record.role].result;
    record.role = button.dataset.role;
    if (state.connected && alreadyAsked) record.trials[record.role].result = true;
    save();
    render();
  });
  get("reset-case").addEventListener("click", () => {
    resetCase(state, selected);
    save();
    render();
  });
  get("reset-all").addEventListener("click", () => {
    state = initialState();
    selected = "coverage";
    save();
    render();
  });
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  function activateTab(active) {
    for (const tab of tabs) {
      const selected = tab === active;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      get(tab.getAttribute("aria-controls")).hidden = !selected;
    }
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateTab(tab));
    tab.addEventListener("keydown", (event) => {
      const offset = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      const targetIndex = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 :
        offset ? (index + offset + tabs.length) % tabs.length : null;
      if (targetIndex === null) return;
      event.preventDefault();
      activateTab(tabs[targetIndex]);
      tabs[targetIndex].focus({ preventScroll: true });
    });
  });
  render();
}

if (typeof document !== "undefined") startDemo();
if (typeof module !== "undefined") module.exports = { retrieve, initialState, decide, resetCase, pilotMetrics };
