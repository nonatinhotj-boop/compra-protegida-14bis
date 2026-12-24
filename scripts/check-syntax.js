const fs = require("node:fs");
const vm = require("node:vm");

function check(source, filename) {
  new vm.Script(source, { filename });
  process.stdout.write("OK " + filename + "\n");
}
const html = fs.readFileSync("index.html", "utf8");
const scriptTags = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)];
let inlineCount = 0;
for (const match of scriptTags) {
  const attrs = match[1] || "";
  if (/\\bsrc\\s*=/.test(attrs) || /application\\/json/i.test(attrs)) continue;
  const code = match[2] || "";
  if (!code.trim()) continue;
  check(code, "index.html:inline-" + (++inlineCount));
}
check(fs.readFileSync("neon-client.js", "utf8"), "neon-client.js");
for (const dir of ["api", "lib"]) {
  for (const file of fs.readdirSync(dir)) {
    if (file.endsWith(".js")) check(fs.readFileSync(dir + "/" + file, "utf8"), dir + "/" + file);
  }
}
process.stdout.write("Verificação de sintaxe concluída.\n");
