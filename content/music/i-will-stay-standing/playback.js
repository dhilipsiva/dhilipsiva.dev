const recording = document.querySelector(".song-players audio");
const film = document.querySelector(".song-players video");
const panel = document.getElementById("animated-stage");
const screen = document.getElementById("stage-screen");
const toggle = document.getElementById("stage-toggle");
const status = document.getElementById("stage-status");
const caption = document.getElementById("stage-caption");
const lyricTrack = film.querySelector("track").track;
let canvas = screen.querySelector("canvas");
let stage, loading, opened = false, generation = 0;

recording.addEventListener("play", () => film.pause());
film.addEventListener("play", () => {
  recording.pause();
  if (opened) closeStage();
});

function asset(name, base = import.meta.url, revision = "3d-1") {
  const url = new URL(name, base);
  url.searchParams.set("v", revision);
  return url.href;
}

function updateCaption(seconds) {
  let text = "";
  for (const cue of lyricTrack.cues || []) {
    if (cue.startTime <= seconds && seconds < cue.endTime) { text = cue.text; break; }
  }
  if (caption.textContent !== text) caption.textContent = text;
}

function closeStage() {
  generation++;
  opened = false;
  stage?.hide();
  screen.hidden = true;
  toggle.setAttribute("aria-expanded", "false");
  toggle.textContent = "Play animated 3D scene";
  status.textContent = "";
  caption.textContent = "";
}

function stageFailed(error) {
  console.warn("The animated performance could not play.", error);
  closeStage();
  stage?.dispose();
  stage = loading = undefined;
  const freshCanvas = canvas.cloneNode(false);
  canvas.replaceWith(freshCanvas);
  canvas = freshCanvas;
  status.textContent = "The 3D scene is unavailable. You can listen above or watch the film below.";
}

async function openStage() {
  opened = true;
  const requested = ++generation;
  toggle.textContent = "Close animated scene";
  toggle.setAttribute("aria-expanded", "true");
  status.textContent = "Loading the 3D performance…";
  if (lyricTrack.mode === "disabled") lyricTrack.mode = "hidden";
  // Request native playback during this user gesture, even while the scene downloads.
  const playing = recording.play().then(() => true, () => false);
  try {
    loading ??= import(asset("stage.js"))
      .then(module => module.createStage(canvas, recording, {
        modelURL: asset(panel.dataset.model || "standing.glb", location.href, panel.dataset.revision), wasmURL: asset("pose.wasm"),
        onFrame: updateCaption, onFailure: stageFailed
      }))
      .then(result => (stage = result));
    await loading;
    if (requested !== generation) return;
    screen.hidden = false;
    stage.show();
    const started = await playing;
    if (requested === generation) {
      status.textContent = started ? "Use the song controls above to pause or seek." : "Press play on the recording to start the scene.";
    }
  } catch (error) {
    if (requested === generation) stageFailed(error);
    else if (!stage) loading = undefined;
  }
}

toggle.addEventListener("click", () => { if (opened) closeStage(); else openStage(); });
film.querySelector("track").addEventListener("load", () => { if (opened) updateCaption(recording.currentTime); });
panel.hidden = false;
