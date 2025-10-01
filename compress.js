const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { promisify } = require("util");
const { spawn, exec } = require("child_process");
const readline = require("readline");

// Promisify compression functions
const gzip = promisify(zlib.gzip);
const deflate = promisify(zlib.deflate);
const brotliCompress = promisify(zlib.brotliCompress);
const execPromise = promisify(exec);

class AdvancedCompressor {
  constructor(options = {}) {
    this.configPath = options.configPath || "./compression-config.json";
    this.config = this.loadConfiguration();

    // Apply configuration
    this.inputDir = options.inputDir || this.config.inputDir || "./src";
    this.outputDir =
      options.outputDir || this.config.outputDir || "./compressed";
    this.supportedExtensions =
      this.config.extensions?.all || this.getDefaultExtensions();

    // Initialize compression methods from config
    this.compressionMethods = this.initializeCompressionMethods();

    this.stats = {
      processed: 0,
      originalSize: 0,
      compressedSizes: {},
      errors: [],
      compressionRatios: {},
    };

    // Initialize compression size tracking
    Object.keys(this.compressionMethods).forEach((method) => {
      this.stats.compressedSizes[method] = 0;
      this.stats.compressionRatios[method] = 0;
    });
  }

  // Default configuration schema
  getDefaultConfig() {
    return {
      version: "1.0.0",
      inputDir: "./src",
      outputDir: "./compressed",
      extensions: {
        text: [
          ".js",
          ".css",
          ".html",
          ".htm",
          ".json",
          ".xml",
          ".svg",
          ".txt",
          ".md",
        ],
        fonts: [".woff", ".woff2", ".ttf", ".otf"],
        images: [".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".tiff"],
        videos: [".mp4", ".webm", ".avi", ".mov"],
        audio: [".mp3", ".wav", ".ogg"],
        archives: [".zip", ".rar", ".7z", ".tar", ".gz"],
        all: [], // Will be populated from other categories
        skip: [], // Extensions to skip
      },
      methods: {
        enabled: ["gzip", "brotli", "deflate"],
        disabled: ["lzma", "lz4", "zstd", "sevenzip"],
      },
      profiles: {
        fast: {
          description: "Fast compression with good ratios",
          methods: ["gzip", "lz4"],
          settings: {
            gzip: { level: 6 },
            lz4: { level: 1 },
          },
        },
        balanced: {
          description: "Balanced speed and compression",
          methods: ["gzip", "brotli"],
          settings: {
            gzip: { level: 9 },
            brotli: { quality: 8 },
          },
        },
        ultra: {
          description: "Maximum compression (slow)",
          methods: ["brotli", "lzma", "zstd"],
          settings: {
            brotli: { quality: 11 },
            lzma: { level: 9 },
            zstd: { level: 19 },
          },
        },
        web: {
          description: "Optimized for web assets",
          methods: ["gzip", "brotli"],
          extensions: {
            include: [".js", ".css", ".html", ".json", ".svg"],
            exclude: [".mp4", ".jpg", ".png"],
          },
          settings: {
            gzip: { level: 9 },
            brotli: { quality: 11 },
          },
        },
      },
      imageOptimization: {
        enabled: true,
        png: {
          tools: ["optipng", "pngcrush"],
          settings: {
            optipng: ["-o7", "-strip", "all"],
            pngcrush: ["-reduce", "-brute"],
          },
        },
        jpeg: {
          tools: ["jpegoptim"],
          settings: {
            jpegoptim: ["--strip-all", "-m85"],
          },
        },
      },
      reporting: {
        verbose: true,
        showProgress: true,
        saveReport: true,
        reportPath: "./compression-report.json",
      },
    };
  }

  // Load configuration from file or create default
  loadConfiguration() {
    try {
      if (fs.existsSync(this.configPath)) {
        const configData = JSON.parse(fs.readFileSync(this.configPath, "utf8"));
        const defaultConfig = this.getDefaultConfig();

        // Merge with defaults to ensure all properties exist
        const mergedConfig = this.deepMerge(defaultConfig, configData);

        // Populate 'all' extensions from categories
        if (!mergedConfig.extensions.all.length) {
          mergedConfig.extensions.all = [
            ...mergedConfig.extensions.text,
            ...mergedConfig.extensions.fonts,
            ...mergedConfig.extensions.images,
            ...mergedConfig.extensions.videos,
            ...mergedConfig.extensions.audio,
          ].filter((ext) => !mergedConfig.extensions.skip.includes(ext));
        }

        return mergedConfig;
      }
    } catch (error) {
      console.warn(
        `Warning: Could not load config from ${this.configPath}: ${error.message}`
      );
    }

    // Return default config
    const defaultConfig = this.getDefaultConfig();
    defaultConfig.extensions.all = [
      ...defaultConfig.extensions.text,
      ...defaultConfig.extensions.fonts,
      ...defaultConfig.extensions.images,
      ...defaultConfig.extensions.videos,
      ...defaultConfig.extensions.audio,
    ];

    return defaultConfig;
  }

  // Save configuration to file
  saveConfiguration(config = this.config) {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(config, null, 2));
      console.log(`✅ Configuration saved to ${this.configPath}`);
    } catch (error) {
      console.error(`❌ Failed to save configuration: ${error.message}`);
    }
  }

  // Deep merge objects
  deepMerge(target, source) {
    const result = { ...target };

    for (const key in source) {
      if (
        source[key] &&
        typeof source[key] === "object" &&
        !Array.isArray(source[key])
      ) {
        result[key] = this.deepMerge(target[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }

    return result;
  }

  // Get default extensions
  getDefaultExtensions() {
    return [
      ".js",
      ".css",
      ".html",
      ".htm",
      ".json",
      ".xml",
      ".svg",
      ".txt",
      ".md",
      ".woff",
      ".woff2",
      ".ttf",
      ".otf",
      ".jpg",
      ".jpeg",
      ".png",
      ".gif",
      ".webp",
      ".bmp",
      ".tiff",
      ".mp4",
      ".webm",
      ".avi",
      ".mov",
      ".mp3",
      ".wav",
      ".ogg",
    ];
  }

  // Initialize compression methods based on configuration
  initializeCompressionMethods() {
    const methods = {
      gzip: {
        enabled: this.config.methods.enabled.includes("gzip"),
        extension: ".gz",
        options: {
          level:
            this.config.profiles?.balanced?.settings?.gzip?.level ||
            zlib.constants.Z_BEST_COMPRESSION,
          windowBits: 15,
          memLevel: 9,
          strategy: zlib.constants.Z_DEFAULT_STRATEGY,
          chunkSize: 16 * 1024,
        },
      },
      brotli: {
        enabled: this.config.methods.enabled.includes("brotli"),
        extension: ".br",
        options: {
          params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]:
              this.config.profiles?.balanced?.settings?.brotli?.quality || 11,
            [zlib.constants.BROTLI_PARAM_LGWIN]: 24,
            [zlib.constants.BROTLI_PARAM_LGBLOCK]: 24,
            [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
          },
        },
      },
      deflate: {
        enabled: this.config.methods.enabled.includes("deflate"),
        extension: ".deflate",
        options: {
          level: zlib.constants.Z_BEST_COMPRESSION,
          windowBits: 15,
          memLevel: 9,
          strategy: zlib.constants.Z_DEFAULT_STRATEGY,
        },
      },
      lzma: {
        enabled: this.config.methods.enabled.includes("lzma"),
        extension: ".xz",
        command: "xz",
      },
      lz4: {
        enabled: this.config.methods.enabled.includes("lz4"),
        extension: ".lz4",
        command: "lz4",
      },
      zstd: {
        enabled: this.config.methods.enabled.includes("zstd"),
        extension: ".zst",
        command: "zstd",
      },
      sevenzip: {
        enabled: this.config.methods.enabled.includes("sevenzip"),
        extension: ".7z",
        command: "7z",
      },
    };

    return methods;
  }

  // Apply profile settings
  applyProfile(profileName) {
    const profile = this.config.profiles[profileName];
    if (!profile) {
      throw new Error(`Profile '${profileName}' not found`);
    }

    console.log(`🎛️ Applying profile: ${profileName} - ${profile.description}`);

    // Update enabled methods
    this.config.methods.enabled = profile.methods;

    // Apply profile-specific extensions if defined
    if (profile.extensions) {
      if (profile.extensions.include) {
        this.supportedExtensions = profile.extensions.include;
      }
      if (profile.extensions.exclude) {
        this.supportedExtensions = this.supportedExtensions.filter(
          (ext) => !profile.extensions.exclude.includes(ext)
        );
      }
    }

    // Reinitialize compression methods with new settings
    this.compressionMethods = this.initializeCompressionMethods();

    // Apply profile-specific settings
    if (profile.settings) {
      for (const [method, settings] of Object.entries(profile.settings)) {
        if (this.compressionMethods[method]) {
          if (method === "gzip") {
            this.compressionMethods[method].options.level = settings.level;
          } else if (method === "brotli") {
            this.compressionMethods[method].options.params[
              zlib.constants.BROTLI_PARAM_QUALITY
            ] = settings.quality;
          }
        }
      }
    }
  }

  // Interactive CLI setup wizard
  async setupWizard() {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    const question = (query) =>
      new Promise((resolve) => rl.question(query, resolve));

    console.log("🎛️  Compression Setup Wizard");
    console.log("===============================\n");

    try {
      // Input/Output directories
      console.log("📁 Directory Configuration:");
      const inputDir =
        (await question(
          `Input directory (current: ${this.config.inputDir}): `
        )) || this.config.inputDir;
      const outputDir =
        (await question(
          `Output directory (current: ${this.config.outputDir}): `
        )) || this.config.outputDir;

      this.config.inputDir = inputDir;
      this.config.outputDir = outputDir;

      // File types selection
      console.log("\n📋 Select file types to compress:");
      const fileTypes = {
        "Text files (.js, .css, .html, .json, etc.)": "text",
        "Font files (.woff, .woff2, .ttf, etc.)": "fonts",
        "Image files (.jpg, .png, .gif, etc.)": "images",
        "Video files (.mp4, .webm, .avi, etc.)": "videos",
        "Audio files (.mp3, .wav, .ogg, etc.)": "audio",
      };

      const selectedTypes = [];
      for (const [description, type] of Object.entries(fileTypes)) {
        const answer = await question(`Include ${description}? (y/n): `);
        if (answer.toLowerCase() === "y" || answer.toLowerCase() === "yes") {
          selectedTypes.push(type);
        }
      }

      // Update extensions based on selection
      this.config.extensions.all = [];
      selectedTypes.forEach((type) => {
        this.config.extensions.all.push(...this.config.extensions[type]);
      });

      // Compression methods selection
      console.log("\n🗜️  Select compression methods:");
      const methods = {
        "Brotli (best compression, modern browsers)": "brotli",
        "GZip (good compression, universal support)": "gzip",
        "Deflate (basic compression, legacy support)": "deflate",
        "LZMA/XZ (ultra compression, requires xz-utils)": "lzma",
        "LZ4 (fast compression, requires lz4)": "lz4",
        "Zstandard (modern algorithm, requires zstd)": "zstd",
        "7-Zip (maximum ratio, requires p7zip)": "sevenzip",
      };

      this.config.methods.enabled = [];
      for (const [description, method] of Object.entries(methods)) {
        const answer = await question(`Enable ${description}? (y/n): `);
        if (answer.toLowerCase() === "y" || answer.toLowerCase() === "yes") {
          this.config.methods.enabled.push(method);
        }
      }

      // Profile selection
      console.log("\n🎚️  Choose a compression profile:");
      const profiles = Object.keys(this.config.profiles);
      profiles.forEach((profile, index) => {
        const desc = this.config.profiles[profile].description;
        console.log(`${index + 1}. ${profile} - ${desc}`);
      });

      const profileChoice = await question(
        `Select profile (1-${profiles.length}, or press enter for custom): `
      );
      if (profileChoice && profileChoice.trim()) {
        const profileIndex = parseInt(profileChoice) - 1;
        if (profileIndex >= 0 && profileIndex < profiles.length) {
          const selectedProfile = profiles[profileIndex];
          console.log(`✅ Selected profile: ${selectedProfile}`);
        }
      }

      // Image optimization
      console.log("\n🖼️  Image Optimization:");
      const enableImageOpt = await question(
        "Enable image optimization? (y/n): "
      );
      this.config.imageOptimization.enabled =
        enableImageOpt.toLowerCase() === "y" ||
        enableImageOpt.toLowerCase() === "yes";

      // Reporting options
      console.log("\n📊 Reporting Options:");
      const verbose = await question("Enable verbose output? (y/n): ");
      this.config.reporting.verbose =
        verbose.toLowerCase() === "y" || verbose.toLowerCase() === "yes";

      const saveReport = await question(
        "Save compression report to file? (y/n): "
      );
      this.config.reporting.saveReport =
        saveReport.toLowerCase() === "y" || saveReport.toLowerCase() === "yes";

      // Save configuration
      console.log("\n💾 Saving configuration...");
      this.saveConfiguration();

      console.log(
        "\n✅ Setup complete! You can now run compression with your saved settings."
      );
      console.log(
        `To modify settings later, edit ${this.configPath} or run with --setup again.\n`
      );
    } catch (error) {
      console.error(`❌ Setup wizard failed: ${error.message}`);
    } finally {
      rl.close();
    }
  }

  // Remove old compressed folder
  removeOldOutput() {
    if (fs.existsSync(this.outputDir)) {
      try {
        console.log(`Removing old output directory: ${this.outputDir}`);
        fs.rmSync(this.outputDir, { recursive: true, force: true });
        console.log("Old output directory removed successfully\n");
      } catch (error) {
        console.warn(`Warning: Could not remove old output directory: ${error.message}\n`);
      }
    }
  }

  // Show available profiles
  showProfiles() {
    console.log("📋 Available Compression Profiles:");
    console.log("===================================\n");

    Object.entries(this.config.profiles).forEach(([name, profile]) => {
      console.log(`🎚️  ${name.toUpperCase()}`);
      console.log(`   Description: ${profile.description}`);
      console.log(`   Methods: ${profile.methods.join(", ")}`);

      if (profile.extensions?.include) {
        console.log(`   File types: ${profile.extensions.include.join(", ")}`);
      }

      if (profile.settings) {
        console.log(`   Settings:`);
        Object.entries(profile.settings).forEach(([method, settings]) => {
          console.log(`     ${method}: ${JSON.stringify(settings)}`);
        });
      }
      console.log("");
    });
  }

  // Show current configuration
  showConfiguration() {
    console.log("⚙️  Current Configuration:");
    console.log("==========================\n");

    console.log(`📁 Directories:`);
    console.log(`   Input:  ${this.config.inputDir}`);
    console.log(`   Output: ${this.config.outputDir}\n`);

    console.log(`📋 File Extensions (${this.supportedExtensions.length}):`);
    console.log(`   ${this.supportedExtensions.join(", ")}\n`);

    console.log(
      `🗜️  Enabled Methods: ${this.config.methods.enabled.join(", ")}`
    );
    console.log(
      `❌ Disabled Methods: ${this.config.methods.disabled.join(", ")}\n`
    );

    console.log(
      `🖼️  Image Optimization: ${
        this.config.imageOptimization.enabled ? "Enabled" : "Disabled"
      }`
    );
    console.log(
      `📊 Verbose Reporting: ${
        this.config.reporting.verbose ? "Enabled" : "Disabled"
      }\n`
    );
  }

  // Check if external tools are available
  async checkExternalTools() {
    const tools = ["xz", "lz4", "zstd", "7z"];

    for (const tool of tools) {
      try {
        await execPromise(`${tool} --version`);
        console.log(`✓ ${tool.toUpperCase()} is available`);
      } catch (error) {
        console.log(`✗ ${tool.toUpperCase()} is not available`);

        // Disable corresponding methods if tools are not available
        const methodMap = {
          xz: "lzma",
          lz4: "lz4",
          zstd: "zstd",
          "7z": "sevenzip",
        };
        const method = methodMap[tool];
        if (this.compressionMethods[method]) {
          this.compressionMethods[method].enabled = false;
        }
      }
    }
    console.log("");
  }

  ensureDir(dirPath) {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  getAllFiles(dir, files = []) {
    const entries = fs.readdirSync(dir);

    for (const entry of entries) {
      const fullPath = path.join(dir, entry);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        this.getAllFiles(fullPath, files);
      } else if (this.shouldCompress(fullPath)) {
        files.push(fullPath);
      }
    }

    return files;
  }

  shouldCompress(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    return this.supportedExtensions.includes(ext);
  }

  formatSize(bytes) {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  // GZip compression with maximum settings
  async compressGzip(data) {
    return await gzip(data, this.compressionMethods.gzip.options);
  }

  // Brotli compression with maximum settings
  async compressBrotli(data) {
    return await brotliCompress(data, this.compressionMethods.brotli.options);
  }

  // Deflate compression
  async compressDeflate(data) {
    return await deflate(data, this.compressionMethods.deflate.options);
  }

  // External compression using command line tools
  async compressExternal(inputPath, outputPath, method) {
    return new Promise((resolve, reject) => {
      let command;

      switch (method) {
        case "lzma":
          command = `xz -9 -e -c "${inputPath}" > "${outputPath}"`;
          break;
        case "lz4":
          command = `lz4 -9 "${inputPath}" "${outputPath}"`;
          break;
        case "zstd":
          command = `zstd -19 --ultra "${inputPath}" -o "${outputPath}"`;
          break;
        case "sevenzip":
          command = `7z a -mx=9 -mfb=64 -md=32m -ms=on "${outputPath}" "${inputPath}"`;
          break;
        default:
          reject(new Error(`Unknown compression method: ${method}`));
          return;
      }

      exec(command, (error, stdout, stderr) => {
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      });
    });
  }

  // Advanced image compression
  async compressImage(inputPath, outputPath) {
    if (!this.config.imageOptimization.enabled) {
      fs.copyFileSync(inputPath, outputPath);
      return { original: fs.statSync(inputPath).size };
    }

    const ext = path.extname(inputPath).toLowerCase();
    const results = {};

    // Copy original
    fs.copyFileSync(inputPath, outputPath);
    results.original = fs.statSync(inputPath).size;

    try {
      if (
        ext === ".png" &&
        this.config.imageOptimization.png.tools.includes("optipng")
      ) {
        try {
          const args =
            this.config.imageOptimization.png.settings.optipng.join(" ");
          await execPromise(`optipng ${args} "${outputPath}"`);
          results.optipng = fs.statSync(outputPath).size;
        } catch (e) {
          if (this.config.reporting.verbose) {
            console.log("  OptiPNG not available");
          }
        }

        if (this.config.imageOptimization.png.tools.includes("pngcrush")) {
          try {
            const tempPath = outputPath + ".temp";
            const args =
              this.config.imageOptimization.png.settings.pngcrush.join(" ");
            await execPromise(`pngcrush ${args} "${outputPath}" "${tempPath}"`);
            fs.renameSync(tempPath, outputPath);
            results.pngcrush = fs.statSync(outputPath).size;
          } catch (e) {
            if (this.config.reporting.verbose) {
              console.log("  PNGCrush not available");
            }
          }
        }
      }

      if (
        (ext === ".jpg" || ext === ".jpeg") &&
        this.config.imageOptimization.jpeg.tools.includes("jpegoptim")
      ) {
        try {
          const args =
            this.config.imageOptimization.jpeg.settings.jpegoptim.join(" ");
          await execPromise(`jpegoptim ${args} "${outputPath}"`);
          results.jpegoptim = fs.statSync(outputPath).size;
        } catch (e) {
          if (this.config.reporting.verbose) {
            console.log("  JPEGOptim not available");
          }
        }
      }
    } catch (error) {
      if (this.config.reporting.verbose) {
        console.log(`  Image optimization failed: ${error.message}`);
      }
    }

    return results;
  }

  // Compress single file with all methods
  async compressFile(inputPath) {
    try {
      const data = fs.readFileSync(inputPath);
      const relativePath = path.relative(this.inputDir, inputPath);
      const outputPath = path.join(this.outputDir, relativePath);
      const outputDir = path.dirname(outputPath);
      const ext = path.extname(inputPath).toLowerCase();

      this.ensureDir(outputDir);

      if (this.config.reporting.verbose) {
        console.log(`📁 Processing: ${relativePath}`);
        console.log(`   Original: ${this.formatSize(data.length)}`);
      }

      const results = { original: data.length };

      // Handle images with specialized compression
      if ([".jpg", ".jpeg", ".png"].includes(ext)) {
        const imageResults = await this.compressImage(inputPath, outputPath);
        Object.assign(results, imageResults);

        const optimizedData = fs.readFileSync(outputPath);
        if (
          optimizedData.length < data.length &&
          this.config.reporting.verbose
        ) {
          console.log(
            `   Optimized: ${this.formatSize(optimizedData.length)} (${(
              (1 - optimizedData.length / data.length) *
              100
            ).toFixed(1)}% reduction)`
          );
        }
      } else {
        fs.writeFileSync(outputPath, data);
      }

      // Apply all enabled compression methods
      for (const [methodName, method] of Object.entries(
        this.compressionMethods
      )) {
        if (!method.enabled) continue;

        try {
          let compressedData;
          const compressedPath = outputPath + method.extension;

          switch (methodName) {
            case "gzip":
              compressedData = await this.compressGzip(data);
              fs.writeFileSync(compressedPath, compressedData);
              results[methodName] = compressedData.length;
              break;

            case "brotli":
              compressedData = await this.compressBrotli(data);
              fs.writeFileSync(compressedPath, compressedData);
              results[methodName] = compressedData.length;
              break;

            case "deflate":
              compressedData = await this.compressDeflate(data);
              fs.writeFileSync(compressedPath, compressedData);
              results[methodName] = compressedData.length;
              break;

            default:
              await this.compressExternal(
                inputPath,
                compressedPath,
                methodName
              );
              if (fs.existsSync(compressedPath)) {
                results[methodName] = fs.statSync(compressedPath).size;
              }
              break;
          }

          if (results[methodName] && this.config.reporting.verbose) {
            const ratio = (
              (1 - results[methodName] / data.length) *
              100
            ).toFixed(1);
            console.log(
              `   ${methodName.toUpperCase()}: ${this.formatSize(
                results[methodName]
              )} (${ratio}% reduction)`
            );
          }

          if (results[methodName]) {
            this.stats.compressedSizes[methodName] += results[methodName];
          }
        } catch (error) {
          if (this.config.reporting.verbose) {
            console.log(
              `   ${methodName.toUpperCase()}: Failed - ${error.message}`
            );
          }
          this.stats.errors.push({
            file: relativePath,
            method: methodName,
            error: error.message,
          });
        }
      }

      // Find best compression
      const bestMethod = Object.entries(results)
        .filter(([key]) => key !== "original")
        .reduce(
          (best, [method, size]) =>
            !best || size < best.size ? { method, size } : best,
          null
        );

      if (bestMethod && this.config.reporting.verbose) {
        const ratio = ((1 - bestMethod.size / results.original) * 100).toFixed(
          1
        );
        console.log(
          `   🏆 Best: ${bestMethod.method.toUpperCase()} (${ratio}% reduction)`
        );
        console.log("");
      }

      this.stats.processed++;
      this.stats.originalSize += data.length;
    } catch (error) {
      this.stats.errors.push({
        file: path.relative(this.inputDir, inputPath),
        error: error.message,
      });
      console.error(`❌ Error processing ${inputPath}: ${error.message}`);
    }
  }

  // Save compression report
  saveReport() {
    if (!this.config.reporting.saveReport) return;

    const report = {
      timestamp: new Date().toISOString(),
      configuration: {
        inputDir: this.inputDir,
        outputDir: this.outputDir,
        methods: this.config.methods.enabled,
        extensions: this.supportedExtensions.length,
      },
      results: {
        filesProcessed: this.stats.processed,
        totalOriginalSize: this.stats.originalSize,
        compressionResults: this.stats.compressedSizes,
        errors: this.stats.errors,
      },
      summary: {},
    };

    // Calculate summary statistics
    Object.entries(this.stats.compressedSizes).forEach(([method, size]) => {
      if (size > 0) {
        const ratio = (1 - size / this.stats.originalSize) * 100;
        const savings = this.stats.originalSize - size;
        report.summary[method] = {
          compressedSize: size,
          compressionRatio: ratio,
          spaceSaved: savings,
        };
      }
    });

    try {
      fs.writeFileSync(
        this.config.reporting.reportPath,
        JSON.stringify(report, null, 2)
      );
      console.log(
        `📊 Compression report saved to ${this.config.reporting.reportPath}`
      );
    } catch (error) {
      console.error(`❌ Failed to save report: ${error.message}`);
    }
  }

  // Main compression function
  async compress(profileName = null) {
    console.log("🗜️  Advanced Multi-Format File Compressor v2.0");
    console.log("================================================\n");

    // Apply profile if specified
    if (profileName) {
      this.applyProfile(profileName);
    }

    // Remove old compressed folder before starting
    this.removeOldOutput();

    // Check for external tools
    await this.checkExternalTools();

    console.log(`📁 Input Directory: ${path.resolve(this.inputDir)}`);
    console.log(`📁 Output Directory: ${path.resolve(this.outputDir)}`);

    if (this.config.reporting.verbose) {
      console.log(
        `📋 Supported Extensions (${
          this.supportedExtensions.length
        }): ${this.supportedExtensions.join(", ")}`
      );

      // Show configuration details
      console.log(
        `⚙️  Image Optimization: ${
          this.config.imageOptimization.enabled ? "Enabled" : "Disabled"
        }`
      );

      if (profileName) {
        console.log(`🎚️  Using Profile: ${profileName}`);
      }
    }
    console.log("");

    // Show enabled compression methods
    const enabledMethods = Object.entries(this.compressionMethods)
      .filter(([, method]) => method.enabled)
      .map(([name]) => name.toUpperCase());

    console.log(`🗜️  Enabled Methods: ${enabledMethods.join(", ")}\n`);

    if (!fs.existsSync(this.inputDir)) {
      throw new Error(`Input directory does not exist: ${this.inputDir}`);
    }

    this.ensureDir(this.outputDir);

    const files = this.getAllFiles(this.inputDir);

    if (files.length === 0) {
      console.log("No files found to compress.");
      return;
    }

    console.log(`Found ${files.length} files to compress...\n`);

    const startTime = Date.now();

    // Process files with progress indicator
    for (let i = 0; i < files.length; i++) {
      if (
        this.config.reporting.showProgress &&
        !this.config.reporting.verbose
      ) {
        const progress = (((i + 1) / files.length) * 100).toFixed(1);
        process.stdout.write(
          `\r🔄 Progress: ${progress}% (${i + 1}/${files.length})`
        );
      }

      await this.compressFile(files[i]);
    }

    if (this.config.reporting.showProgress && !this.config.reporting.verbose) {
      console.log(""); // New line after progress indicator
    }

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    // Print summary and save report
    this.printSummary(duration);
    this.saveReport();
  }

  printSummary(duration) {
    console.log("📊 Compression Summary");
    console.log("======================\n");

    console.log(`Files Processed: ${this.stats.processed}`);
    console.log(`Processing Time: ${duration} seconds`);
    console.log(
      `Total Original Size: ${this.formatSize(this.stats.originalSize)}\n`
    );

    // Show results for each compression method
    Object.entries(this.stats.compressedSizes).forEach(([method, size]) => {
      if (size > 0) {
        const ratio = ((1 - size / this.stats.originalSize) * 100).toFixed(1);
        const savings = this.formatSize(this.stats.originalSize - size);
        console.log(`${method.toUpperCase()}:`);
        console.log(`  Compressed Size: ${this.formatSize(size)}`);
        console.log(`  Reduction: ${ratio}%`);
        console.log(`  Space Saved: ${savings}\n`);
      }
    });

    // Find overall best method
    const bestOverall = Object.entries(this.stats.compressedSizes)
      .filter(([, size]) => size > 0)
      .reduce(
        (best, [method, size]) =>
          !best || size < best.size ? { method, size } : best,
        null
      );

    if (bestOverall) {
      const ratio = (
        (1 - bestOverall.size / this.stats.originalSize) *
        100
      ).toFixed(1);
      console.log(
        `🏆 Best Overall Method: ${bestOverall.method.toUpperCase()} (${ratio}% reduction)\n`
      );
    }

    if (this.stats.errors.length > 0) {
      console.log(`⚠️  Errors: ${this.stats.errors.length}`);
      if (this.config.reporting.verbose) {
        this.stats.errors.forEach((err) => {
          console.log(
            `  - ${err.file} [${err.method || "general"}]: ${err.error}`
          );
        });
      } else {
        console.log(`  Run with --verbose to see error details`);
      }
      console.log("");
    }

    // Installation suggestions for missing tools
    const missingTools = [];
    if (
      !this.compressionMethods.lzma.enabled &&
      this.config.methods.enabled.includes("lzma")
    )
      missingTools.push("xz-utils");
    if (
      !this.compressionMethods.lz4.enabled &&
      this.config.methods.enabled.includes("lz4")
    )
      missingTools.push("lz4");
    if (
      !this.compressionMethods.zstd.enabled &&
      this.config.methods.enabled.includes("zstd")
    )
      missingTools.push("zstd");
    if (
      !this.compressionMethods.sevenzip.enabled &&
      this.config.methods.enabled.includes("sevenzip")
    )
      missingTools.push("p7zip-full");

    if (missingTools.length > 0) {
      console.log("💡 To enable more compression methods, install:");
      console.log(`   sudo apt-get install ${missingTools.join(" ")}`);
      console.log(
        `   # or on macOS: brew install ${missingTools
          .join(" ")
          .replace("p7zip-full", "p7zip")}`
      );
    }

    if (this.config.imageOptimization.enabled) {
      console.log(
        "   # For image optimization: brew install optipng pngcrush jpegoptim"
      );
    }
  }

  // Create sample configuration file
  createSampleConfig() {
    const sampleConfig = this.getDefaultConfig();
    const samplePath = "./compression-config.sample.json";

    try {
      fs.writeFileSync(samplePath, JSON.stringify(sampleConfig, null, 2));
      console.log(`✅ Sample configuration created at ${samplePath}`);
      console.log(
        "Edit this file and rename it to compression-config.json to use it."
      );
    } catch (error) {
      console.error(`❌ Failed to create sample config: ${error.message}`);
    }
  }
}

// CLI Usage
if (require.main === module) {
  const args = process.argv.slice(2);

  const options = {
    configPath: "./compression-config.json",
  };

  let profileName = null;
  let showHelp = false;
  let setupMode = false;
  let showProfiles = false;
  let showConfig = false;
  let createSample = false;

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "-i":
      case "--input":
        options.inputDir = args[++i];
        break;
      case "-o":
      case "--output":
        options.outputDir = args[++i];
        break;
      case "-c":
      case "--config":
        options.configPath = args[++i];
        break;
      case "-p":
      case "--profile":
        profileName = args[++i];
        break;
      case "--setup":
        setupMode = true;
        break;
      case "--profiles":
        showProfiles = true;
        break;
      case "--show-config":
        showConfig = true;
        break;
      case "--create-sample":
        createSample = true;
        break;
      case "--verbose":
        // Will be handled by config
        break;
      case "-h":
      case "--help":
        showHelp = true;
        break;
    }
  }

  if (showHelp) {
    console.log(`
🗜️  Advanced Multi-Format File Compressor v2.0

Usage: node compress.js [options]

Options:
  -i, --input <dir>       Input directory (default: ./src)
  -o, --output <dir>      Output directory (default: ./compressed)
  -c, --config <file>     Configuration file path (default: ./compression-config.json)
  -p, --profile <name>    Use compression profile (fast|balanced|ultra|web)
      --setup             Run interactive setup wizard
      --profiles          Show available compression profiles
      --show-config       Display current configuration
      --create-sample     Create sample configuration file
      --verbose           Enable verbose output
  -h, --help              Show this help message

Configuration Management:
  • JSON configuration file with presets and profiles
  • Interactive CLI setup wizard
  • Customizable compression methods and settings
  • File type filtering and extension management

Compression Methods:
  • GZip (built-in) - Universal compatibility
  • Brotli (built-in) - Modern web standard
  • Deflate (built-in) - Legacy support
  • LZMA/XZ (external) - Ultra compression
  • LZ4 (external) - Fast compression
  • Zstandard (external) - Modern balanced algorithm
  • 7-Zip (external) - Maximum compression ratio

Image Optimization:
  • PNG: OptiPNG, PNGCrush
  • JPEG: JPEGOptim

Examples:
  node compress.js                              # Use default settings
  node compress.js --setup                      # Run setup wizard
  node compress.js -p ultra                     # Use ultra compression profile
  node compress.js -i ./public -o ./dist        # Custom directories
  node compress.js --profiles                   # Show available profiles
  node compress.js --show-config                # Display current config
  node compress.js --create-sample              # Create sample config file
  node compress.js -c ./my-config.json          # Use custom config file
        `);
    process.exit(0);
  }

  const compressor = new AdvancedCompressor(options);

  // Handle different modes
  if (setupMode) {
    compressor.setupWizard().catch((error) => {
      console.error("❌ Setup failed:", error.message);
      process.exit(1);
    });
  } else if (showProfiles) {
    compressor.showProfiles();
  } else if (showConfig) {
    compressor.showConfiguration();
  } else if (createSample) {
    compressor.createSampleConfig();
  } else {
    // Run compression
    compressor.compress(profileName).catch((error) => {
      console.error("❌ Compression failed:", error.message);
      process.exit(1);
    });
  }
}

module.exports = AdvancedCompressor;
