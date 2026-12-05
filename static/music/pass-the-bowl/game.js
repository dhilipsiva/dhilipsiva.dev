(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const roomCanvas = get("table");
  const flatCanvas = get("flat-table");
  const playfield = get("playfield");
  const notice = get("notice");
  const action = get("action");
  const music = get("music");
  const songButtons = Array.from(document.querySelectorAll("[data-track]"));
  const words = {rice: window.SongCaptions, standing: window.StandingCaptions, floor: window.FloorCaptions};
  const songs = Object.fromEntries(songButtons.map(button => [
    button.dataset.track, {
      file: button.dataset.audio, film: button.dataset.film,
      captions: words[button.dataset.track], label: button.textContent, position: 0
    }
  ]));
  let song;
  const film = get("film");
  const media = get("media");
  const exploreButton = get("explore");
  const buttons = Array.from(document.querySelectorAll("[data-dir]"));
  const camera = new window.SupperCamera();
  const keys = new Set();
  const pointers = new Map();
  const keyDirections = {
    ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
    a: "left", d: "right", w: "up", s: "down"
  };
  const {Table, layouts} = window.SupperTable;
  let surface = roomCanvas;
  let room, rendering, game;
  let phase = "loading", stage = 0, exploring = false;
  let wantsMusic = true, songStarted = false, drag = null;
  let previousTime = 0, accumulation = 0, toastUntil = 0;
  const tilt = {x: 0, y: 0};

  function clearInput() {
    keys.clear();
    pointers.clear();
    drag = null;
    buttons.forEach(button => button.classList.remove("active"));
    accumulation = 0;
  }

  function input() {
    const active = new Set([...keys].map(key => keyDirections[key]));
    for (const value of pointers.values()) active.add(value);
    for (const button of buttons) button.classList.toggle("active", active.has(button.dataset.dir));
    const x = Number(active.has("right")) - Number(active.has("left")) + (drag?.dx || 0);
    const y = Number(active.has("down")) - Number(active.has("up")) + (drag?.dy || 0);
    const length = Math.max(1, Math.hypot(x,y));
    return [x / length, y / length];
  }

  function message(text, label) {
    get("notice-text").textContent = text;
    action.textContent = label;
    action.disabled = false;
    notice.hidden = false;
  }

  function tell(text, duration = 2200) {
    get("toast").textContent = text;
    get("toast").hidden = false;
    toastUntil = performance.now() + duration;
  }

  function updateUI() {
    clearInput();
    get("toast").hidden = true;
    get("table-name").textContent = layouts[stage].name;
    get("stage").textContent = phase === "served" ? "Delivered" : "Table " + (stage + 1) + " of " + layouts.length;
    get("reset").disabled = exploring || !["playing","paused"].includes(phase);
    get("pause").disabled = exploring || phase !== "playing";
    exploreButton.disabled = !room || phase === "loading";
    exploreButton.setAttribute("aria-pressed", String(exploring));
    exploreButton.textContent = exploring ? "Back to table" : "Look around";
    get("hint").textContent = exploring ? "Drag or use arrows to look around. Scroll to zoom." : "Tilt with arrows, WASD, or drag.";
    notice.hidden = true;
    if (exploring) {
      tell("Drag or use the arrows to look around Lucy’s Room.", 3300);
    } else if (phase === "ready") {
      message(room ? "Guide the rice to Marisol’s green saucer." : "3D is unavailable. Guide the rice on this overhead table.", "Serve the bowl");
    } else if (phase === "paused") {
      message("The table can wait.", "Resume");
    } else if (phase === "served") {
      message(stage + 1 < layouts.length ? "Marisol has the bowl." : "The last bowl is in her hands.",
        stage + 1 < layouts.length ? "Next table" : "Play again");
    }
  }

  function loadStage(index) {
    if (game) game.dispose();
    stage = index;
    game = new Table(window.TablePhysics, layouts[stage]);
    tilt.x = tilt.y = 0;
  }

  function updateLyrics() {
    const current = song.captions?.find(([start, end]) => music.currentTime >= start && music.currentTime <= end);
    const length = Math.floor(music.duration);
    const duration = Number.isFinite(length) ? Math.floor(length / 60) + ":" + String(length % 60).padStart(2, "0") : "";
    get("lyric").textContent = wantsMusic && songStarted && current ? current[2] : song.label + (duration ? " · " + duration : "");
  }

  function chooseSong(button) {
    const next = songs[button.dataset.track];
    if (song === next) return;
    if (song && music.readyState >= HTMLMediaElement.HAVE_METADATA) song.position = music.currentTime;
    music.pause();
    song = next;
    music.src = song.file;
    music.load();
    // Seeking before metadata loads sets the starting position for this resource.
    if (song.position > 0) music.currentTime = song.position;
    for (const item of songButtons) item.setAttribute("aria-pressed", String(item === button));
    room?.setSongTitle(button.textContent);
    get("save-song").href = song.file;
    get("save-song").setAttribute("aria-label", "Save " + button.textContent);
    get("watch").setAttribute("aria-label", "Watch " + button.textContent + " lyric video");
    updateLyrics();
    startMusic();
  }

  function updateSound() {
    get("sound-text").textContent = wantsMusic ? "Sound on" : "Sound off";
    get("sound").setAttribute("aria-pressed", String(wantsMusic));
    updateLyrics();
  }

  function startMusic() {
    if (!wantsMusic || !songStarted || media.open || document.hidden || (phase === "paused" && !exploring)) return;
    if (!music.paused) return;
    music.volume = .72;
    const playingSong = song;
    music.play().catch(error => {
      if (song !== playingSong || error.name === "AbortError") return;
      wantsMusic = false;
      updateSound();
    });
  }

  function play() {
    if (!game) return;
    if (phase === "served") loadStage((stage + 1) % layouts.length);
    phase = "playing";
    songStarted = true;
    updateUI();
    startMusic();
    surface.focus({preventScroll: true});
  }

  function pause() {
    if (phase !== "playing" || exploring) return;
    phase = "paused";
    music.pause();
    updateUI();
    action.focus({preventScroll: true});
  }

  function reset() {
    if (exploring || !["playing","paused"].includes(phase)) return;
    game.reset();
    tilt.x = tilt.y = 0;
    play();
  }

  function changeView() {
    if (!room || phase === "loading") return;
    exploring = !exploring;
    if (!exploring) {
      camera.returnToTable();
      if (phase === "paused") music.pause();
    }
    songStarted = true;
    updateUI();
    startMusic();
    surface.focus({preventScroll: true});
  }

  action.addEventListener("click", play);
  get("pause").addEventListener("click", pause);
  get("reset").addEventListener("click", reset);
  exploreButton.addEventListener("click", changeView);
  get("sound").addEventListener("click", () => {
    wantsMusic = !wantsMusic;
    if (wantsMusic) { songStarted = true; startMusic(); } else music.pause();
    updateSound();
  });
  for (const button of songButtons) button.addEventListener("click", () => chooseSong(button));
  music.addEventListener("loadedmetadata", updateLyrics);
  music.addEventListener("timeupdate", updateLyrics);

  window.addEventListener("keydown", event => {
    if (media.open || event.ctrlKey || event.altKey || event.metaKey) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === "Escape" && !event.repeat) {
      if (exploring) changeView(); else if (phase === "paused") play(); else pause();
    } else if (key === "v" && !event.repeat) {
      changeView();
    } else if (key === "r" && !event.repeat) {
      reset();
    } else if (keyDirections[key] && (phase === "playing" || exploring)) {
      event.preventDefault();
      keys.add(key);
    }
  });
  window.addEventListener("keyup", event => keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key));
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { clearInput(); music.pause(); }
    else { previousTime = 0; startMusic(); }
  });

  for (const button of buttons) {
    button.addEventListener("pointerdown", event => {
      if (!exploring && phase !== "playing") return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, button.dataset.dir);
    });
    button.addEventListener("lostpointercapture", event => pointers.delete(event.pointerId));
    button.addEventListener("click", event => {
      if (event.detail !== 0 || (!exploring && phase !== "playing")) return;
      const pulse = Symbol();
      pointers.set(pulse, button.dataset.dir);
      setTimeout(() => pointers.delete(pulse), 200);
    });
  }

  for (const canvas of [roomCanvas,flatCanvas]) {
    canvas.addEventListener("pointerdown", event => {
      if ((!exploring && phase !== "playing") || drag) return;
      canvas.setPointerCapture(event.pointerId);
      drag = {id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0};
    });
    canvas.addEventListener("pointermove", event => {
      if (!drag || drag.id !== event.pointerId) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (exploring) {
        camera.orbit(-dx * .008, dy * .005);
        drag.x = event.clientX; drag.y = event.clientY;
      } else {
        drag.dx = Math.max(-1, Math.min(1, dx / 42));
        drag.dy = Math.max(-1, Math.min(1, dy / 42));
      }
    });
    canvas.addEventListener("lostpointercapture", event => { if (drag?.id === event.pointerId) drag = null; });
  }
  roomCanvas.addEventListener("wheel", event => {
    if (!exploring) return;
    event.preventDefault();
    camera.zoom(Math.sign(event.deltaY) * .09);
  }, {passive: false});

  function watchFilm(file, title) {
    clearInput(); music.pause();
    get("media-title").textContent = title;
    film.src = file;
    media.showModal();
    film.play().catch(() => {});
  }
  get("watch").addEventListener("click", () => watchFilm(song.film, document.querySelector(".song[aria-pressed=true]").textContent));
  get("watch-chorus").addEventListener("click", event => watchFilm(event.currentTarget.dataset.film, "Pass the Bowl · Short chorus"));
  get("close-media").addEventListener("click", () => media.close());
  media.addEventListener("close", () => {
    film.pause(); film.removeAttribute("src"); film.load();
    startMusic();
  });

  function simulate(dt, dx, dy) {
    accumulation += dt;
    while (accumulation >= 1/60) {
      accumulation -= 1/60;
      const result = game.step(dx, dy);
      if (result === "served") {
        phase = "served"; updateUI(); action.focus({preventScroll: true}); break;
      }
      if (result === "spill") {
        clearInput(); tell("Spilled broth. The bowl is back at the serving end."); break;
      }
    }
  }

  function resize() {
    const width = playfield.clientWidth, height = playfield.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5, 1920 / Math.max(1,width));
    const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
    if (roomCanvas.width !== w) roomCanvas.width = w;
    if (roomCanvas.height !== h) roomCanvas.height = h;
  }

  function overhead() {
    exploring = false;
    room = null;
    rendering = null;
    roomCanvas.hidden = true; flatCanvas.hidden = false;
    surface = flatCanvas;
    updateUI();
  }

  function frame(now) {
    const dt = previousTime ? Math.min(.1, (now - previousTime) / 1000) : 0;
    previousTime = now;
    let [dx,dy] = input();
    if (media.open) { dx = dy = 0; }
    else if (exploring) camera.orbit(dx * dt * 1.2, -dy * dt * .67);
    else if (phase === "playing") simulate(dt,dx,dy);
    if (exploring || phase !== "playing" || media.open) dx = dy = 0;
    const blend = 1 - Math.exp(-10 * dt);
    tilt.x += (dx - tilt.x) * blend; tilt.y += (dy - tilt.y) * blend;
    if (room) {
      const {eye,target,fieldOfView} = camera.frame(dt, roomCanvas.width / roomCanvas.height);
      try {
        room.frame(now / 1000, ...eye, ...target, fieldOfView,
          matrix => rendering.draw(matrix, game, now / 1000, tilt));
      } catch (error) {
        console.error("The 3D room stopped drawing.", error);
        overhead(); tell("The 3D view stopped. You can keep playing overhead.", 4000);
      }
    } else {
      window.SupperTable.paint(flatCanvas,game,now);
    }
    if (!get("toast").hidden && now > toastUntil) get("toast").hidden = true;
    requestAnimationFrame(frame);
  }

  async function init() {
    try {
      await window.TablePhysics.init();
      loadStage(0);
      phase = "ready";
    } catch (error) {
      get("notice-text").textContent = "This game needs a browser with WebAssembly enabled.";
      action.hidden = true; console.error(error); return;
    }
    try {
      await window.LucyNativeRoom.init();
      resize();
      const selectedTitle = document.querySelector(".song[aria-pressed=true]").textContent;
      room = new window.LucyNativeRoom.LucyRoom(roomCanvas, selectedTitle);
      rendering = new window.RoomTable3D(roomCanvas.getContext("webgl2"));
      new ResizeObserver(resize).observe(playfield);
      roomCanvas.addEventListener("webglcontextlost", event => {
        event.preventDefault(); overhead(); tell("Graphics were interrupted. Your bowl is here in the overhead view.", 4000);
      });
    } catch (error) {
      console.error("Lucy's 3D room could not start.", error);
      overhead();
    }
    updateUI(); requestAnimationFrame(frame);
  }
  const requestedSong = new URLSearchParams(window.location.search).get("song");
  const selected = songButtons.find(button => button.dataset.track === requestedSong)
    || songButtons.find(button => button.dataset.track === document.body.dataset.defaultTrack);
  chooseSong(selected || songButtons[0]);
  init();
})();
