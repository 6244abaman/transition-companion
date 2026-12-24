import {
  sourceKinds,
  feedbackThemes,
  maxSources,
} from "../shared/evidence.mjs";
const COPY = {
  he: {
    newGuidance: "טיוטת הכוונה",
    guidance: "הכוונה מקצועית · ללא קביעת זכאות",
    facilitator_manual: "מדריך מנחים",
    professional_observation: "תצפית מקצועית",
    faq: "שאלות נפוצות",
    academic_research: "מחקר אקדמי",
    soldier_feedback: "משוב חיילים מצרפי ואנונימי",
    pickTheme: "בחרו נושא",
    theme: "נושא המשוב הקבוצתי",
    unclear_language: "ניסוח לא ברור",
    too_many_choices: "עומס אפשרויות",
    needs_example: "דרושה דוגמה",
    actionable_step: "צעד מעשי",
    pace_too_fast: "קצב מהיר מדי",
    prefer_conversation: "העדפה לשיחה",
    type: "סוג המקור",
    year: "שנת המקור",
    reference: "שם המקור והפניה לפרק, לעמוד או למחקר",
    summary: "סיכום מקצועי ללא פרטים מזהים או ציטוטים אישיים",
    weight: "משקל לעריכה (60–90)",
    stance: "יחס להמלצה",
    supports: "תומך",
    challenges: "סותר או מסייג",
    resolution: "אם יש סתירה, כיצד היא השפיעה על ההכוונה בשתי השפות?",
    unresolved: "סתירה ללא הסבר חוסמת אישור. יש להחזיר לתיקון.",
    authorized:
      "יש הרשאה לשימוש במקורות. המשוב מצרפי ואנונימי ואין פרטים אישיים.",
    evidenceChecked: "בדקתי הרשאות, אנונימיות, משקלים ויישוב סתירות בשתי השפות",
    readAll: "קראתי את כל המקורות ובדקתי את תוקפם",
    addSource: "הוספת מקור",
    remove: "הסרת מקור",
    eyebrow: "מידע ציבורי · בדיקה מקצועית",
    heading: "מרכז הידע של מומנטום",
    intro: "עריכה, בדיקה ואישור של מידע מאומת בעברית ובאנגלית.",
    loginTitle: "כניסת צוות",
    username: "שם משתמש",
    password: "סיסמה",
    login: "כניסה",
    logout: "יציאה",
    setup:
      "בהפעלה ראשונה, הפעילו את Setup-Knowledge-Staff.cmd בתיקיית האפליקציה ליצירת חשבונות עורך ובודק נפרדים.",
    preview: "ערכת המקורות הראשונה",
    pending:
      "נבדקה מול מקורות רשמיים וממתינה לאישור מקצועי. הטיוטות אינן זמינות לתשובות לחיילים.",
    footer: "סביבת פיתוח מקומית · ללא פרטי חיילים · פרסום דורש בודק עצמאי",
    new: "טיוטה חדשה",
    refresh: "רענון",
    filter: "סינון תור",
    all: "כל הפריטים",
    draft: "טיוטה",
    in_review: "ממתין לבדיקה",
    approved: "מאושר",
    expired: "פג תוקף",
    rejected: "נדחה",
    withdrawn: "הוסר",
    superseded: "גרסה קודמת",
    editor: "עורך",
    reviewer: "בודק",
    choose: "בחרו פריט מהתור כדי לבדוק את שתי השפות ואת המקור.",
    empty: "אין פריטים במסנן הזה.",
    source: "מקור רשמי",
    checked: "תאריך בדיקת המקור",
    evidence: "מה נבדק במקור",
    scope: "גבולות המידע",
    title: "כותרת",
    body: "תוכן",
    topic: "מזהה נושא (באנגלית)",
    domain: "תחום",
    benefits: "זכויות",
    education: "לימודים",
    employment: "עבודה",
    general: "כללי",
    publisher: "הגוף המפרסם",
    save: "שמירת טיוטה",
    submit: "שליחה לבדיקה",
    revise: "יצירת גרסה חדשה",
    approve: "אישור שתי השפות לפרסום",
    reject: "החזרה לתיקון",
    withdraw: "הסרה מתשובות לחיילים",
    note: "הערת בדיקה מקצועית (לפחות 10 תווים)",
    expires: "תוקף הפרסום (עד 90 ימים)",
    sourceRead: "פתחתי וקראתי את המקור הרשמי הנוכחי",
    hebrewChecked: "בדקתי את הדיוק והניסוח בעברית",
    englishChecked: "בדקתי את הדיוק והתאימות של התרגום לאנגלית",
    scopeChecked: "בדקתי זכאות, הסתייגויות וגבולות המידע",
    audit: "היסטוריית פעולות",
    success: "הפעולה נשמרה. התור עודכן.",
    error: "הפעולה לא הושלמה. רעננו ובדקו את הפריט לפני ניסיון נוסף.",
    conflict: "הפריט השתנה. רעננו ובדקו את הגרסה העדכנית.",
    session: "נדרשת כניסה מחדש לצוות.",
    reading: "טוען…",
    imported: "טיוטה מיובאת · ללא חתימה מקצועית",
    reviewed: "בדיקה מקצועית",
    version: "גרסה",
    reviewWarn:
      "באישור אתם מעידים שבדקתם את שתי השפות מול המקור. האישור אינו ניתן לביצוע על ידי עורך של הגרסה.",
    publicOnly: "מידע ציבורי בלבד. אין להזין פרטי חיילים, מסמכים או סודות.",
    draftFirst: "יש לשמור את כל השינויים לפני שליחה לבדיקה.",
    savedBy: "נוצר על ידי",
    expiry: "תוקף",
  },
  en: {
    newGuidance: "New guidance",
    guidance: "Coaching guidance · no eligibility decisions",
    facilitator_manual: "Facilitator manual",
    professional_observation: "Professional observation",
    faq: "FAQ",
    academic_research: "Academic research",
    soldier_feedback: "Anonymized aggregate soldier feedback",
    pickTheme: "Select a theme",
    theme: "Group feedback theme",
    unclear_language: "Unclear language",
    too_many_choices: "Too many choices",
    needs_example: "Needs an example",
    actionable_step: "Actionable step",
    pace_too_fast: "Pace too fast",
    prefer_conversation: "Prefers conversation",
    type: "Source type",
    year: "Source year",
    reference: "Source title and section, page or study reference",
    summary: "Professional summary without personal details or quotes",
    weight: "Editorial weight (60–90)",
    stance: "Relation to recommendation",
    supports: "Supports",
    challenges: "Challenges or limits",
    resolution:
      "If sources disagree, how did that change the guidance in both languages?",
    unresolved: "Unexplained conflict blocks approval. Request changes.",
    authorized:
      "Use is authorized. Feedback is anonymous and aggregated. No personal data is included.",
    evidenceChecked:
      "I checked permissions, anonymity, weights and how both texts reflect conflicting evidence",
    readAll: "I read all sources and checked their currency",
    addSource: "Add source",
    remove: "Remove source",
    eyebrow: "Public information · Professional review",
    heading: "Momentum knowledge desk",
    intro:
      "Edit, review and approve verified information in Hebrew and English.",
    loginTitle: "Staff sign-in",
    username: "Username",
    password: "Passphrase",
    login: "Sign in",
    logout: "Sign out",
    setup:
      "For first setup, run Setup-Knowledge-Staff.cmd in the app folder to create separate editor and reviewer accounts.",
    preview: "The first source set",
    pending:
      "Checked against official sources and awaiting professional approval. Drafts are unavailable to soldier answers.",
    footer:
      "Local development · No soldier records · Independent reviewer required",
    new: "New draft",
    refresh: "Refresh",
    filter: "Filter queue",
    all: "All items",
    draft: "Draft",
    in_review: "Awaiting review",
    approved: "Approved",
    expired: "Expired",
    rejected: "Changes requested",
    withdrawn: "Withdrawn",
    superseded: "Previous revision",
    editor: "Editor",
    reviewer: "Reviewer",
    choose: "Choose an item to inspect both languages and its source.",
    empty: "No items in this filter.",
    source: "Official source",
    checked: "Source check date",
    evidence: "What was checked",
    scope: "Scope and limitations",
    title: "Title",
    body: "Content",
    topic: "Topic ID (English)",
    domain: "Domain",
    benefits: "Benefits",
    education: "Education",
    employment: "Employment",
    general: "General",
    publisher: "Publisher",
    save: "Save draft",
    submit: "Submit for review",
    revise: "Create a new revision",
    approve: "Approve both languages for publication",
    reject: "Request changes",
    withdraw: "Withdraw from soldier answers",
    note: "Professional review note (at least 10 characters)",
    expires: "Publication expiry (within 90 days)",
    sourceRead: "I opened and read the current official source",
    hebrewChecked: "I checked the Hebrew accuracy and wording",
    englishChecked: "I checked the English accuracy and translation",
    scopeChecked: "I checked eligibility, caveats and scope",
    audit: "Action history",
    success: "Saved. The queue has been updated.",
    error:
      "This action could not be completed. Refresh and review the item before retrying.",
    conflict: "The item changed. Refresh and review the latest revision.",
    session: "Please sign in to the staff desk again.",
    reading: "Loading…",
    imported: "Imported draft · No professional sign-off",
    reviewed: "Professional review",
    version: "Revision",
    reviewWarn:
      "Approval attests that you checked both languages against the source. A contributor cannot approve the revision.",
    publicOnly:
      "Public information only. Do not enter soldier details, documents or secrets.",
    draftFirst: "Save all changes before submitting for review.",
    savedBy: "Created by",
    expiry: "Expires",
  },
};
export function mountDesk({ document: doc = document, fetcher = fetch } = {}) {
  const $ = (id) => doc.getElementById(id);
  let language = "he",
    session,
    items = [],
    selected,
    busy = false,
    detailGeneration = 0;
  const t = (key) => COPY[language][key] || key;
  const el = (tag, text, cls) => {
    const n = doc.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const button = (text, action, cls) => {
    const b = el("button", text, cls);
    b.type = "button";
    b.onclick = action;
    return b;
  };
  function status(text, error = false) {
    $("status").textContent = text;
    $("status").className = error ? "error" : "";
  }
  async function api(path, method = "GET", data) {
    const r = await fetcher("/staff/api/" + path, {
      method,
      credentials: "same-origin",
      headers:
        method === "POST"
          ? {
              "Content-Type": "application/json",
              "X-CSRF-Token": session?.csrf || "",
            }
          : {},
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
    if (!r.ok) {
      if (r.status === 401) {
        session = undefined;
        showSession();
      }
      const message = (await r.json().catch(() => ({}))).error;
      throw { status: r.status, message };
    }
    return r.json();
  }
  function error(e) {
    status(
      t(
        e.status === 409 ? "conflict" : e.status === 401 ? "session" : "error",
      ) + (e.status === 400 && e.message ? " " + e.message : ""),
      true,
    );
  }
  function state(item) {
    return item.status === "approved" && new Date(item.expires_at) <= new Date()
      ? "expired"
      : item.status;
  }
  function badge(item) {
    return el("span", t(state(item)), "badge " + state(item));
  }
  function link(url, label) {
    const a = el("a", label);
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  }
  function renderCopy() {
    doc.documentElement.lang = language;
    doc.documentElement.dir = language === "he" ? "rtl" : "ltr";
    $("language").textContent = language === "he" ? "English" : "עברית";
    for (const [id, key] of Object.entries({
      eyebrow: "eyebrow",
      heading: "heading",
      intro: "intro",
      "login-title": "loginTitle",
      "username-label": "username",
      "password-label": "password",
      "login-button": "login",
      logout: "logout",
      "setup-help": "setup",
      "preview-heading": "preview",
      "preview-note": "pending",
      footer: "footer",
      new: "new",
      "new-guidance": "newGuidance",
      refresh: "refresh",
      "filter-label": "filter",
    }))
      $(id).textContent = t(key);
    for (const option of $("filter").options)
      option.textContent = t(option.value);
    showSession();
    renderQueue();
  }
  function showSession() {
    $("workspace").hidden = !session;
    $("login-area").hidden = !!session;
    $("logout").hidden = !session;
    if (session) {
      $("identity").textContent =
        `${session.staff.display_name} · ${t(session.staff.role)} · ${session.staff.professional_role}`;
      $("new").hidden = $("new-guidance").hidden =
        session.staff.role !== "editor";
    }
  }
  function renderQueue() {
    const queue = $("queue");
    queue.replaceChildren();
    const filter = $("filter").value,
      shown = items.filter((x) => filter === "all" || state(x) === filter);
    if (!shown.length) {
      queue.append(el("p", t("empty")));
      return;
    }
    for (const item of shown) {
      const b = button(
        item.content.title[language],
        () => void select(item.id).catch(error),
        item.id === selected ? "active" : "",
      );
      b.append(
        el("small", `${t("version")} ${item.version} · ${item.topic_id}`),
        badge(item),
      );
      queue.append(b);
    }
  }
  async function refresh() {
    items = (await api("revisions")).items;
    renderQueue();
    if (selected) await select(selected);
  }
  async function select(id) {
    selected = id;
    const request = ++detailGeneration;
    const item = await api("revisions/" + id);
    if (request !== detailGeneration || !session) return;
    renderQueue();
    renderDetail(item);
  }
  function input(
    parent,
    label,
    value = "",
    { type = "text", max = 1000, dir } = {},
  ) {
    const wrap = el("label", label),
      n = el(type === "textarea" ? "textarea" : "input");
    if (type !== "textarea") n.type = type;
    n.value = value;
    n.maxLength = max;
    if (dir) n.dir = dir;
    wrap.append(n);
    parent.append(wrap);
    return n;
  }
  function choice(parent, key, values, current) {
    const label = el("label", t(key)),
      menu = el("select");
    for (const value of values) {
      const option = el("option", t(value));
      option.value = value;
      menu.append(option);
    }
    if (current) menu.value = current;
    label.append(menu);
    parent.append(label);
    return menu;
  }
  function editEvidence(parent, g) {
    const list = el("div"),
      rows = new Map();
    const add = button(t("addSource"), () => {
      if (rows.size < maxSources) appendSource({});
    });
    parent.append(el("h3", t("guidance")), list, add);
    function appendSource(s) {
      const card = el("section", undefined, "source-box");
      const kind = choice(card, "type", sourceKinds, s.kind);
      const year = input(card, t("year"), s.year, { type: "number" });
      const checked = input(card, t("checked"), s.checkedAt, { type: "date" });
      const stance = choice(
        card,
        "stance",
        ["supports", "challenges"],
        s.stance,
      );
      const weight = input(card, t("weight"), s.weight, { type: "number" });
      weight.min = 60;
      weight.max = 90;
      const details = el("div"),
        aggregate = el("div");
      const reference = input(details, t("reference"), s.reference, {
        max: 200,
        dir: "auto",
      });
      const summary = input(details, t("summary"), s.summary, {
        type: "textarea",
        max: 500,
        dir: "auto",
      });
      const theme = choice(
        aggregate,
        "theme",
        ["pickTheme", ...feedbackThemes],
        s.theme,
      );
      theme.options[0].disabled = true;
      const feedback = () => kind.value === "soldier_feedback";
      kind.onchange = () => {
        details.hidden = weight.disabled = feedback();
        aggregate.hidden = !feedback();
        if (feedback()) weight.value = 60;
      };
      kind.onchange();
      card.append(
        details,
        aggregate,
        button(t("remove"), () => {
          card.remove();
          rows.delete(card);
          add.disabled = false;
        }),
      );
      rows.set(card, () => ({
        kind: kind.value,
        year: Number(year.value),
        checkedAt: checked.value,
        stance: stance.value,
        weight: Number(weight.value),
        ...(feedback()
          ? { theme: theme.value }
          : { reference: reference.value, summary: summary.value }),
      }));
      list.append(card);
      add.disabled = rows.size >= maxSources;
    }
    g.sources.forEach(appendSource);
    const resolution = input(parent, t("resolution"), g.resolution, {
      type: "textarea",
      max: 800,
      dir: "auto",
    });
    const checks = el("div", undefined, "checks"),
      label = el("label"),
      authorized = el("input");
    authorized.type = "checkbox";
    authorized.checked = g.authorized;
    label.append(authorized, doc.createTextNode(t("authorized")));
    checks.append(label);
    parent.append(checks);
    return () => ({
      sources: Array.from(rows.values(), (read) => read()),
      resolution: resolution.value,
      authorized: authorized.checked,
    });
  }
  function showEvidence(area, g) {
    area.append(el("h3", t("guidance")), el("p", t("authorized")));
    for (const s of g.sources) {
      const card = el("section", undefined, "source-box");
      card.append(
        el("h3", [t(s.kind), s.year, t(s.stance)].join(" · ")),
        el(
          "p",
          t("weight") +
            " · " +
            s.weight +
            " · " +
            t("checked") +
            " " +
            s.checkedAt,
        ),
      );
      if (s.kind === "soldier_feedback") card.append(el("p", t(s.theme)));
      else card.append(el("p", s.reference), el("p", s.summary));
      area.append(card);
    }
    if (g.resolution)
      area.append(el("h3", t("resolution")), el("p", g.resolution));
    if (
      g.sources.some((s) => s.stance === "challenges") &&
      g.resolution.trim().length < 15
    )
      area.append(el("p", t("unresolved"), "note"));
  }
  function editFields(parent, c, create = false) {
    const topic = input(parent, t("topic"), c.topicId, { max: 80, dir: "ltr" });
    topic.disabled = !create;
    const domains = ["education", "employment", "general"];
    if (!c.guidance) domains.unshift("benefits");
    const domain = choice(parent, "domain", domains, c.domain);
    const groups = {},
      bilingual = el("div", undefined, "bilingual");
    for (const lang of ["he", "en"]) {
      const section = el("section");
      section.lang = lang;
      section.dir = lang === "he" ? "rtl" : "ltr";
      section.append(el("h3", lang === "he" ? "עברית" : "English"));
      groups[lang] = {
        title: input(section, t("title"), c.title[lang], { max: 200 }),
        body: input(section, t("body"), c.body[lang], {
          type: "textarea",
          max: 3000,
        }),
        scope: input(section, t("scope"), c.scope[lang], {
          type: "textarea",
          max: 1000,
        }),
      };
      bilingual.append(section);
    }
    parent.append(bilingual);
    const base = () => ({
      topicId: topic.value,
      domain: domain.value,
      title: { he: groups.he.title.value, en: groups.en.title.value },
      body: { he: groups.he.body.value, en: groups.en.body.value },
      scope: { he: groups.he.scope.value, en: groups.en.scope.value },
    });
    if (c.guidance) {
      const read = editEvidence(parent, c.guidance);
      return () => ({ ...base(), guidance: read() });
    }
    const source = el("div", undefined, "source-box");
    if (c.source.url) source.append(link(c.source.url, t("source")));
    const url = input(source, t("source"), c.source.url, {
        type: "url",
        max: 1000,
        dir: "ltr",
      }),
      publisher = input(source, t("publisher"), c.source.publisher, {
        max: 200,
      }),
      checked = input(source, t("checked"), c.source.checkedAt, {
        type: "date",
      }),
      evidence = input(source, t("evidence"), c.source.evidence, {
        type: "textarea",
        max: 1200,
      });
    parent.append(source);
    return () => ({
      ...base(),
      source: {
        url: url.value,
        publisher: publisher.value,
        checkedAt: checked.value,
        evidence: evidence.value,
      },
    });
  }
  async function action(item, verb, data = {}) {
    if (busy) return;
    busy = true;
    const buttons = [...$("detail").querySelectorAll("button")];
    for (const b of buttons) b.disabled = true;
    try {
      const result = await api(`revisions/${item.id}/${verb}`, "POST", {
        expectedVersion: item.lock_version,
        ...data,
      });
      selected = result.id;
      await refresh();
      status(t("success"));
    } catch (e) {
      error(e);
    } finally {
      busy = false;
      for (const b of buttons) b.disabled = false;
    }
  }
  function renderDetail(item) {
    const area = $("detail");
    area.replaceChildren(
      el("h2", item.content.title[language]),
      badge(item),
      el("p", `${t("version")} ${item.version} · ${item.topic_id}`),
      el("p", t("publicOnly"), "small"),
    );
    const editor = session.staff.role === "editor",
      reviewer = session.staff.role === "reviewer",
      c = item.content;
    let read;
    if (editor && item.status === "draft") read = editFields(area, c);
    else {
      const bilingual = el("div", undefined, "bilingual");
      for (const lang of ["he", "en"]) {
        const section = el("section");
        section.lang = lang;
        section.dir = lang === "he" ? "rtl" : "ltr";
        section.append(
          el("h3", c.title[lang]),
          el("p", c.body[lang]),
          el("p", c.scope[lang], "note"),
        );
        bilingual.append(section);
      }
      area.append(bilingual);
      if (c.guidance) showEvidence(area, c.guidance);
      else {
        const source = el("div", undefined, "source-box");
        source.append(
          link(c.source.url, t("source")),
          el("p", c.source.publisher),
          el("p", t("checked") + ": " + c.source.checkedAt),
          el("p", c.source.evidence),
        );
        area.append(source);
      }
    }
    if (item.reviewed_at)
      area.append(
        el(
          "p",
          `${t("reviewed")}: ${new Date(item.reviewed_at).toLocaleString(language)} · ${t("expiry")}: ${new Date(item.expires_at).toLocaleDateString(language)}`,
        ),
      );
    const actions = el("div", undefined, "actions");
    if (editor && item.status === "draft") {
      const initialDraft = JSON.stringify(read());
      area.append(el("p", t("draftFirst"), "note"));
      actions.append(
        button(
          t("save"),
          () => void action(item, "save", { content: read() }),
          "primary",
        ),
        button(t("submit"), () => {
          if (JSON.stringify(read()) !== initialDraft) {
            status(t("draftFirst"), true);
            return;
          }
          void action(item, "submit");
        }),
      );
    }
    if (
      editor &&
      ["approved", "rejected", "withdrawn", "superseded"].includes(item.status)
    )
      actions.append(
        button(t("revise"), () => void action(item, "revise"), "primary"),
      );
    if (reviewer && ["in_review", "approved"].includes(item.status)) {
      const note = input(area, t("note"), "", { type: "textarea", max: 1200 });
      if (item.status === "in_review") {
        area.append(el("p", t("reviewWarn"), "note"));
        const checks = el("div", undefined, "checks"),
          flags = {};
        for (const key of [
          "sourceRead",
          "hebrewChecked",
          "englishChecked",
          "scopeChecked",
          ...(c.guidance ? ["evidenceChecked"] : []),
        ]) {
          const l = el("label"),
            i = el("input");
          i.type = "checkbox";
          l.append(
            i,
            doc.createTextNode(
              t(c.guidance && key === "sourceRead" ? "readAll" : key),
            ),
          );
          flags[key] = i;
          checks.append(l);
        }
        area.append(checks);
        const expires = input(
          area,
          t("expires"),
          new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
          { type: "date" },
        );
        actions.append(
          button(
            t("approve"),
            () =>
              void action(item, "approve", {
                note: note.value,
                expiresAt: expires.value + "T23:59:59Z",
                checks: Object.fromEntries(
                  Object.entries(flags).map(([k, n]) => [k, n.checked]),
                ),
              }),
            "primary",
          ),
          button(
            t("reject"),
            () => void action(item, "reject", { note: note.value }),
            "danger",
          ),
        );
      } else
        actions.append(
          button(
            t("withdraw"),
            () => void action(item, "withdraw", { note: note.value }),
            "danger",
          ),
        );
    }
    area.append(actions, el("h3", t("audit")));
    for (const event of item.events || []) {
      const row = el("div", undefined, "audit");
      row.append(
        el(
          "p",
          `${event.display_name || t("imported")} · ${event.professional_role || ""}`,
        ),
        el(
          "p",
          `${event.action} · ${new Date(event.occurred_at).toLocaleString(language)}`,
          "small",
        ),
      );
      if (event.note) row.append(el("p", event.note));
      area.append(row);
    }
  }
  function newDraft(guidance = false) {
    detailGeneration++;
    selected = undefined;
    const area = $("detail");
    area.replaceChildren(
      el("h2", t(guidance ? "newGuidance" : "new")),
      el("p", t("publicOnly"), "note"),
    );
    const read = editFields(
      area,
      {
        topicId: "",
        domain: "general",
        title: { he: "", en: "" },
        body: { he: "", en: "" },
        scope: { he: "", en: "" },
        ...(guidance
          ? { guidance: { sources: [{}], resolution: "", authorized: false } }
          : {
              source: {
                url: "",
                publisher: "",
                checkedAt: new Date().toISOString().slice(0, 10),
                evidence: "",
              },
            }),
      },
      true,
    );
    area.append(
      button(
        t("save"),
        async () => {
          if (busy) return;
          busy = true;
          try {
            const value = await api("revisions", "POST", read());
            selected = value.id;
            await refresh();
            status(t("success"));
          } catch (e) {
            error(e);
          } finally {
            busy = false;
          }
        },
        "primary",
      ),
    );
    renderQueue();
  }
  async function preview() {
    try {
      const r = await fetcher("/staff/preview");
      if (!r.ok) return;
      const data = await r.json();
      $("preview").replaceChildren();
      for (const item of data.items) {
        const card = el("article", undefined, "card");
        card.append(
          el("span", t("draft"), "badge"),
          el("h3", item.title[language]),
          el("p", item.body[language]),
          link(item.source.url, t("source")),
          el("p", t("checked") + ": " + item.source.checkedAt, "small"),
        );
        $("preview").append(card);
      }
    } catch {
      status(t("error"), true);
    }
  }
  $("login").onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    $("login-button").disabled = true;
    try {
      session = await api("login", "POST", {
        username: $("username").value,
        password: $("password").value,
      });
      $("password").value = "";
      showSession();
      $("detail").replaceChildren(el("p", t("choose")));
      await refresh();
      status("");
    } catch (e) {
      $("password").value = "";
      error(e);
    } finally {
      busy = false;
      $("login-button").disabled = false;
    }
  };
  $("logout").onclick = async () => {
    try {
      await api("logout", "POST", {});
      session = undefined;
      items = [];
      selected = undefined;
      detailGeneration++;
      $("detail").replaceChildren();
      $("queue").replaceChildren();
      showSession();
      status("");
    } catch (e) {
      error(e);
    }
  };
  $("language").onclick = () => {
    language = language === "he" ? "en" : "he";
    renderCopy();
    void preview();
    if (selected && session) void select(selected).catch(error);
  };
  $("filter").onchange = renderQueue;
  $("refresh").onclick = () => void refresh().catch(error);
  $("new").onclick = () => newDraft();
  $("new-guidance").onclick = () => newDraft(true);
  renderCopy();
  void preview();
  void api("me")
    .then(async (s) => {
      session = s;
      showSession();
      $("detail").replaceChildren(el("p", t("choose")));
      await refresh();
    })
    .catch(() => {});
  return { getSession: () => session, refresh, select };
}
if (typeof document !== "undefined") mountDesk();
