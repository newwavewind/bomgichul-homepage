import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

const directory = new URL("../data/pattern-books/", import.meta.url);
const sites = ["history", "public-service", "real-estate", "police", "firefighter", "social-worker", "housing", "nomusa", "haengjeongsa", "sonhae", "gamjeong", "english", "gugeo"];
const editions = readdirSync(directory)
  .filter(name => name.endsWith(".json.gz"))
  .map(name => {
    const { site, id, title, examTitle, source, volumes } = JSON.parse(
      gunzipSync(readFileSync(new URL(name, directory))).toString("utf8"),
    );
    if (name !== `${site}--${id}.json.gz` || !sites.includes(site) || !title || !examTitle) {
      throw new Error(`Invalid book metadata in ${name}`);
    }
    return {
      site, id, title, examTitle, source,
      sectionCount: volumes.flatMap(volume => volume.sections).length,
      sectionIdsByVolume: volumes.map(volume => volume.sections.map(section => section.id)),
    };
  }).sort((a, b) => sites.indexOf(a.site) - sites.indexOf(b.site) ||
    a.title.localeCompare(b.title, "ko") || (a.source ?? "").localeCompare(b.source ?? "", "ko"));

writeFileSync(new URL("catalog.json", directory), JSON.stringify(editions, null, 2) + "\n");
