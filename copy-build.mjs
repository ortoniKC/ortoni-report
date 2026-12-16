import fs from "fs";
import path from "path";

// Read and parse package.json safely
const pkg = JSON.parse(
  fs.readFileSync(new URL("./package.json", import.meta.url), "utf-8")
);
const { version } = pkg;

console.log(`Project Version: ${version}`);
const source = path.resolve(`ortoni-report-${version}.tgz`);
const targetDir =
  process.argv[2] ||
  process.env.ORTONI_PACK_TARGET ||
  "/Users/letcode/Documents/GitHub/pw-test";
const target = path.resolve(targetDir, `ortoni-report-${version}.tgz`);

if (!fs.existsSync(source)) {
  console.error(`❌ Source file not found: ${source}`);
  process.exit(1);
}

if (!fs.existsSync(path.dirname(target))) {
  console.warn(
    `⚠️ Target directory does not exist: ${path.dirname(target)} (set ORTONI_PACK_TARGET or pass a path argument to override)`
  );
  process.exit(0);
}

fs.copyFileSync(source, target);
console.log(`✅ ortoni-report-${version}.tgz copied to ${target}`);
