// YouTube's player loads only when somebody presses play. Without this script
// the picture is a plain link to the video on YouTube.
document.addEventListener("click", event => {
  const link = event.target.closest("[data-watch]");
  if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const video = new URL(link.href).searchParams;
  const player = document.createElement("iframe");
  player.className = link.className;
  player.title = link.getAttribute("aria-label").replace("Play: ", "");
  player.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture; web-share";
  player.allowFullscreen = true;
  // YouTube refuses to play in a page that sends no referrer.
  player.referrerPolicy = "strict-origin-when-cross-origin";
  player.src = "https://www.youtube-nocookie.com/embed/" + video.get("v")
    + "?" + new URLSearchParams({list: video.get("list"), autoplay: "1"});
  event.preventDefault();
  link.replaceWith(player);
  player.focus();
});
