// Voluntary daily totals. The only outbound values are enumerated events and a return offset.
(() => {
  const key = "dsiva-counts-v1";
  const choice = document.querySelector("#allow-counts");
  const status = document.querySelector("#count-state");
  const day = () => Math.floor(Date.now() / 86400000);
  const read = () => {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  };
  const write = state => {
    try {
      if (!state) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(state));
      return true;
    } catch { return false; }
  };
  function reflect() {
    if (!choice) return;
    choice.parentElement.hidden = false;
    choice.checked = read()?.enabled === true;
    status.textContent = choice.checked ? "Counts are on. Uncheck to stop and clear this preference." : "Counts are off.";
  }
  function send(event, age = 0) {
    fetch("/_counts", {
      method: "POST", keepalive: true, credentials: "omit", referrerPolicy: "origin",
      headers: {"Content-Type":"application/json"}, body: JSON.stringify({event, age})
    }).catch(() => {});
  }
  let seconds = 0;
  const article = !!document.querySelector(".read-progress");
  function count(action) {
    const state = read();
    if (state?.enabled !== true) return;
    const now = day();
    const events = [];
    if (state.first == null) {
      state.first = now;
      events.push(["first"]);
    }
    if (state.day !== now) {
      state.day = now;
      state.engaged = false;
      state.pages = [];
      events.push(["active"]);
      const age = now - state.first;
      if (!state.returned && age >= 1 && age <= 7) {
        state.returned = true;
        events.push(["return", age]);
      }
    }
    if (article && !state.pages.includes(location.pathname) && state.pages.length < 2) {
      state.pages.push(location.pathname);
    }
    if (!state.engaged && (state.pages.length === 2 || (article && seconds >= 60))) {
      state.engaged = true;
      events.push(["engaged"]);
    }
    if (action) events.push([action]);
    if (events.length && write(state)) events.forEach(args => send(...args));
    else if (article && !events.length && state.pages.length === 1) write(state);
  }
  let timer;
  function start() {
    clearInterval(timer);
    seconds = 0;
    reflect();
    if (read()?.enabled !== true) return;
    timer = setInterval(() => {
      if (document.hidden || !document.hasFocus()) return;
      seconds++;
      if (seconds === 10 || seconds === 60) count();
      if (seconds >= 60 || (seconds >= 10 && !article)) clearInterval(timer);
    }, 1000);
  }
  if (choice) choice.onchange = () => {
    const ok = write(choice.checked ? {enabled:true} : null);
    start();
    if (!ok) status.textContent = "Browser storage is unavailable. Check your browser settings.";
  };
  document.addEventListener("click", e => {
    const a = e.target.closest("a[href]");
    if (!a || !e.isTrusted || read()?.enabled !== true) return;
    if (a.hostname === "www.youtube.com" || a.hostname === "youtu.be") count("youtube");
    else if (a.dataset.action === "email") count("email");
    else if (a.origin === location.origin && a.pathname.endsWith("/rss.xml")) count("rss");
    else if (a.origin === location.origin && ["/nibli/","/nibli-playground/","/lucy/room/","/chat/","/fanva/","/voksa/","/silicon-eras/","/music/pass-the-bowl/","/rights-nobody-has-to-earn/"].includes(a.pathname)) count("demo");
    else if (a.origin === location.origin && a.closest("main") && a.pathname !== location.pathname) count("explore");
  });
  addEventListener("storage", event => {
    if (event.key === key && (!!event.oldValue !== !!event.newValue)) start();
  });
  addEventListener("pageshow", start);
})();
