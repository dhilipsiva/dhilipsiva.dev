// Render from the site's own fonts and mark. Chrome never needs a network request.
const {chromium} = require("playwright-core");
const {readFileSync, writeFileSync} = require("node:fs");
const {join} = require("node:path");
const root = process.argv[2];
const cards = JSON.parse(readFileSync(0, "utf8"));
const asset = (name, type) => "data:" + type + ";base64," + readFileSync(join(root, "assets", name)).toString("base64");
const labels = {
  musings:"Musings", books:"Books & ideas", music:"Music & film",
  "things-i-built":"Engineering", "neuro-symbolic":"Neuro-Symbolic Lessons",
  lucy:"AI memory", updates:"What’s new", start:"Start here", subscribe:"Follow", "rights-videos":"Videos"
};

async function render(page) {
  const mark = await page.evaluate(async ({logo, display, mono}) => {
    const font = async (name, url) => document.fonts.add(await new FontFace(name, "url(" + url + ")").load());
    await Promise.all([font("Display", display), font("Mono", mono)]);
    window.logo = new Image();
    window.logo.src = logo;
    await window.logo.decode();
    window.canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = canvas.height = 32;
    ctx.drawImage(window.logo, 0, 0, 32, 32);
    const icon = canvas.toDataURL().split(",")[1];
    canvas.width = 1200;
    canvas.height = 630;
    return icon;
  }, {
    logo:asset("mark.svg","image/svg+xml"),
    display:asset("fonts/space-grotesk-600-latin.woff2","font/woff2"),
    mono:asset("fonts/ibm-plex-mono-400-latin.woff2","font/woff2")
  });
  // ICO directory with one 32-bit PNG entry.
  const png = Buffer.from(mark, "base64");
  const header = Buffer.from([0,0,1,0,1,0,32,32,0,0,1,0,32,0,0,0,0,0,22,0,0,0]);
  header.writeUInt32LE(png.length, 14);
  writeFileSync(join(root, "favicon.ico"), Buffer.concat([header, png]));

  for (const {path, title} of cards) {
    const section = path.split("/")[1];
    const label = title.startsWith("Neuro-Symbolic Lesson ") ? title.split(" · ")[0] : labels[section] || "Software, books & music";
    const color = {music:"#B49AFF", "things-i-built":"#38E3A6", "neuro-symbolic":"#38E3A6"}[section] || "#FF734D";
    const data = await page.evaluate(({title, color, label}) => {
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#0B0B10";
      ctx.fillRect(0,0,1200,630);
      ctx.fillStyle = "#292930";
      for (let x=18; x<1200; x+=28) for (let y=18; y<630; y+=28) ctx.fillRect(x,y,2,2);
      ctx.drawImage(window.logo, 64, 54, 76, 76);
      ctx.font = "34px Display";
      ctx.fillStyle = "#F6F6F8";
      ctx.fillText("dhilipsiva.dev", 154, 103);
      ctx.fillStyle = color;
      ctx.font = "25px Mono";
      ctx.fillText("// " + label.toUpperCase(), 72, 201);
      let lines, size = 88;
      for (; size >= 34; size -= 2) {
        lines = [""];
        ctx.font = size + "px Display";
        for (const word of title.split(/\s+/)) {
          const piece = (lines.at(-1) + " " + word).trim();
          if (ctx.measureText(piece).width <= 1028) lines[lines.length-1] = piece;
          else lines.push(word);
        }
        if (size * lines.length * 1.09 <= 316 && lines.every(l => ctx.measureText(l).width <= 1028)) break;
      }
      if (size < 34) throw Error("Title overflows preview: " + title);
      ctx.fillStyle = "#F6F6F8";
      lines.forEach((line, i) => ctx.fillText(line, 68, 235 + size * (.9 + 1.09 * i)));
      ctx.fillStyle = color;
      ctx.fillRect(72, 568, 108, 6);
      for (let i = 0; i < 12; i++) {
        ctx.strokeStyle = color;
        ctx.beginPath();
        ctx.moveTo(848 + i * 20, 0);
        ctx.lineTo(1000 + i * 20, 152);
        ctx.lineTo(1200, 152 + i * 12);
        ctx.stroke();
      }
      return canvas.toDataURL().split(",")[1];
    }, {title:title.replace(/^Neuro-Symbolic Lesson \d+ · /, ""), label, color});
    writeFileSync(join(root, path, "share.png"), Buffer.from(data,"base64"));
  }
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH || "/usr/bin/google-chrome"});
  try { await render(await browser.newPage()); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
