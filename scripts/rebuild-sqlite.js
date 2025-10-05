#!/usr/bin/env node

const { execSync } = require("child_process");
const path = require("path");

console.log("🔧 Rebuilding better-sqlite3 for Electron...");

try {
  // Get the current Electron version
  const electronVersion = execSync("npm list electron --depth=0", {
    encoding: "utf8",
  });
  const versionMatch = electronVersion.match(/electron@(\d+\.\d+\.\d+)/);

  if (versionMatch) {
    const version = versionMatch[1];
    console.log(`📦 Found Electron version: ${version}`);

    // Set environment variables for rebuilding
    process.env.npm_config_target = version;
    process.env.npm_config_arch = process.arch;
    process.env.npm_config_target_arch = process.arch;
    process.env.npm_config_disturl = "https://electronjs.org/headers";
    process.env.npm_config_runtime = "electron";
    process.env.npm_config_cache = path.join(
      __dirname,
      "../node_modules/.cache"
    );
    process.env.npm_config_build_from_source = "true";

    // Rebuild better-sqlite3
    console.log("🔄 Rebuilding better-sqlite3...");
    execSync("npm rebuild better-sqlite3 --build-from-source", {
      stdio: "inherit",
      cwd: path.join(__dirname, ".."),
    });

    console.log("✅ better-sqlite3 rebuilt successfully!");
  } else {
    console.log("❌ Could not determine Electron version");
    process.exit(1);
  }
} catch (error) {
  console.error("❌ Error rebuilding better-sqlite3:", error.message);
  console.log("\n💡 Try running manually:");
  console.log("   npm rebuild better-sqlite3 --build-from-source");
  process.exit(1);
}
