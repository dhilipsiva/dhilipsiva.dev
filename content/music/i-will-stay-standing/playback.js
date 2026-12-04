const recording = document.querySelector(".song-players audio");
const film = document.querySelector(".song-players video");

recording.addEventListener("play", () => film.pause());
film.addEventListener("play", () => recording.pause());
