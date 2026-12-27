"use strict";

// When the public address changes, run this script and update the destination in vercel.json.
// node tools/set-site-url.cjs <HTTPS site root, including any subdirectory>
// Uses the current static routes: /, services.html and about.html. No upload.
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

const input = process.argv[2] || "";
if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(?:\/[a-z0-9_.~-]+)*\/?$/i.test(input) || /\.html?\/?$/i.test(input)) {
  throw new Error("Supply the public HTTPS site root without a page name, query or fragment.");
}
const base = new URL(input.endsWith("/") ? input : input + "/");
const absolute = file => new URL(file, base).href;
const pages = ["index.html", "services.html", "about.html"];
const urls = pages.map(file => absolute(file === "index.html" ? "" : file));
const files = new Map();

pages.forEach((file, i) => {
  const html = read(file).replace(/<!-- site-url -->[\s\S]*?<!-- \/site-url -->\s*/, "");
  const schema = /<script type="application\/ld\+json">([\s\S]+?)<\/script>/.exec(html);
  const icon = '<link rel="icon"';
  if (!schema || !html.includes(icon)) throw new Error("Unexpected page structure in " + file);
  const shop = JSON.parse(schema[1]);
  shop["@id"] = absolute("#business");
  shop.url = base.href;
  shop.logo = absolute("assets/hs-mark.svg");
  shop.image = absolute("assets/motor-winding.jpg");
  const json = JSON.stringify(shop, null, 2).replaceAll("\n", "\n  ");

  const tags = [
    '<!-- site-url -->',
    '<link rel="canonical" href="' + urls[i] + '">',
    '<meta property="og:url" content="' + urls[i] + '">',
    '<meta property="og:image" content="' + absolute("assets/hs-logo.jpg") + '">',
    '<meta property="og:image:alt" content="HariSuresh Motor Rewinding Works logo">',
  ];
  if (file === "index.html" && base.pathname === "/") {
    const website = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: shop.name,
      alternateName: "HariSuresh",
      url: base.href,
      publisher: { "@id": shop["@id"] }
    };
    tags.push('<script type="application/ld+json">', JSON.stringify(website, null, 2).replaceAll("\n", "\n  "), "</script>");
  }
  tags.push("<!-- /site-url -->");
  if (html.includes('rel="canonical"')) throw new Error("Review existing canonical in " + file);
  files.set(file, html.replace(icon, tags.join("\n  ") + "\n  " + icon)
    .replace(schema[1], () => "\n  " + json + "\n  "));
});

files.set("sitemap.xml", [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(url => "  <url><loc>" + url + "</loc></url>"),
  "</urlset>", ""
].join("\n"));
const rules = read("robots.txt").replace(/^Sitemap: .*$/gmi, "").trimEnd();
files.set("robots.txt", rules + "\n\nSitemap: " + absolute("sitemap.xml") + "\n");
for (const [name, content] of files) fs.writeFileSync(path.join(root, name), content);
console.log("Local SEO files updated for " + base.href);
if (base.pathname !== "/") console.log("For a subdirectory, submit the sitemap directly in Search Console. Only the host root controls robots.txt.");
