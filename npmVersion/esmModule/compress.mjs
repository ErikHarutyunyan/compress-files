#!/usr/bin/env node

import fs from "fs";
import path from "path";
import zlib from "zlib";
import { promisify } from "util";
import { spawn, exec } from "child_process";

import { createRequire } from "module";
// This allows us to use `require` in an ES Module (ESM)
const require = createRequire(import.meta.url);

import { fileURLToPath } from "url";
import { dirname } from "path";

// This gives you the current file's path and directory
// Normalize the current file path for compatibility across platforms
const currentFilePath = fileURLToPath(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

console.log(`Current __dirname: ${__dirname}`);

// Try to dynamically import inquirer for interactive CLI menus
let inquirer;
try {
  inquirer = await import("inquirer");
} catch (error) {
  console.warn(
    "⚠️ Inquirer not available. Run 'npm install inquirer' for interactive CLI menus."
  );
}

// Try to dynamically import Sharp, handle gracefully if not available
let sharp;
try {
  sharp = await import("sharp");
} catch (error) {
  console.warn(
    "⚠️ Sharp not available. Run 'npm install sharp' for advanced image optimization."
  );
}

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
      imageOptimizationSavings: 0,
      videoOptimizationSavings: 0,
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
      version: "2.0.0",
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
        images: [
          ".jpg",
          ".jpeg",
          ".png",
          ".gif",
          ".webp",
          ".bmp",
          ".tiff",
          ".avif",
        ],
        videos: [
          ".mp4",
          ".webm",
          ".avi",
          ".mov",
          ".mkv",
          ".flv",
          ".wmv",
          ".m4v",
          ".3gp",
        ],
        audio: [".mp3", ".wav", ".ogg", ".aac", ".flac", ".m4a"],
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
          imageOptimization: {
            quality: 85,
            progressive: false,
            webp: false,
          },
          videoOptimization: {
            h264: { crf: 26, preset: "fast" },
            enabled: false,
          },
        },
        balanced: {
          description: "Balanced speed and compression",
          methods: ["gzip", "brotli"],
          settings: {
            gzip: { level: 9 },
            brotli: { quality: 8 },
          },
          imageOptimization: {
            quality: 80,
            progressive: true,
            webp: true,
            avif: false,
          },
          videoOptimization: {
            h264: { crf: 23, preset: "medium" },
            h265: { crf: 28, preset: "medium" },
            enabled: true,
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
          imageOptimization: {
            quality: 75,
            progressive: true,
            webp: true,
            avif: true,
            mozjpeg: true,
          },
          videoOptimization: {
            h264: { crf: 20, preset: "slow" },
            h265: { crf: 25, preset: "slow" },
            vp9: { crf: 28 },
            enabled: true,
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
          imageOptimization: {
            quality: 80,
            progressive: true,
            webp: true,
            avif: false,
          },
          videoOptimization: {
            enabled: false,
          },
        },
      },
      videoOptimization: {
        enabled: true,
        ffmpeg: {
          enabled: false, // Will be set to true if FFmpeg is detected
          h264: {
            enabled: true,
            crf: 23, // Lower = better quality, higher file size (18-28 range)
            preset: "medium", // ultrafast, superfast, veryfast, faster, fast, medium, slow, slower, veryslow
            profile: "high",
            maxBitrate: "2M",
          },
          h265: {
            enabled: false,
            crf: 28, // H.265 can use higher CRF for same quality
            preset: "medium",
            maxBitrate: "1.5M",
          },
          vp9: {
            enabled: false,
            crf: 30,
            bitrate: "1M",
          },
          av1: {
            enabled: false,
            crf: 32,
            preset: 6, // 0-8, lower = better quality, slower
            bitrate: "800k",
          },
          audio: {
            codec: "aac",
            bitrate: "128k",
            channels: 2,
          },
          resize: {
            enabled: false,
            maxWidth: 1920,
            maxHeight: 1080,
            maintainAspect: true,
          },
        },
      },
      imageOptimization: {
        enabled: true,
        sharp: {
          enabled: sharp !== undefined,
          jpeg: {
            quality: 80,
            progressive: true,
            mozjpeg: true,
          },
          png: {
            compressionLevel: 9,
            palette: true,
            effort: 10,
          },
          webp: {
            enabled: true,
            quality: 80,
            effort: 6,
          },
          avif: {
            enabled: false,
            quality: 75,
            effort: 9,
          },
          resize: {
            enabled: false,
            maxWidth: 1920,
            maxHeight: 1080,
            withoutEnlargement: true,
          },
        },
        fallback: {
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
      console.log(`💾 Configuration saved to ${this.configPath}`);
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
      ".avif",
      ".mp4",
      ".webm",
      ".avi",
      ".mov",
      ".mkv",
      ".flv",
      ".wmv",
      ".m4v",
      ".3gp",
      ".mp3",
      ".wav",
      ".ogg",
      ".aac",
      ".flac",
      ".m4a",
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

  // Interactive CLI setup wizard with checkboxes
  async setupWizard() {
    if (!inquirer) {
      console.error(
        "Inquirer not available. Please install with: npm install inquirer"
      );
      return;
    }

    const prompt = inquirer.createPromptModule();

    console.log("🎛️ Advanced Compression Setup Wizard");
    console.log("=====================================\n");

    try {
      // Directory Configuration
      const dirConfig = await prompt([
        {
          type: "input",
          name: "inputDir",
          message: "Input directory:",
          default: this.config.inputDir,
        },
        {
          type: "input",
          name: "outputDir",
          message: "Output directory:",
          default: this.config.outputDir,
        },
      ]);

      this.config.inputDir = dirConfig.inputDir;
      this.config.outputDir = dirConfig.outputDir;

      // File Types Selection
      const fileTypeChoices = [
        {
          name: "Text files (.js, .css, .html, .json, etc.)",
          value: "text",
          checked: true,
        },
        {
          name: "Font files (.woff, .woff2, .ttf, etc.)",
          value: "fonts",
          checked: false,
        },
        {
          name: "Image files (.jpg, .png, .gif, .webp, etc.)",
          value: "images",
          checked: true,
        },
        {
          name: "Video files (.mp4, .webm, .avi, .mov, etc.)",
          value: "videos",
          checked: false,
        },
        {
          name: "Audio files (.mp3, .wav, .ogg, etc.)",
          value: "audio",
          checked: false,
        },
      ];

      const fileTypes = await prompt([
        {
          type: "checkbox",
          name: "selectedTypes",
          message: "Select file types to process:",
          choices: fileTypeChoices,
        },
      ]);

      // Update extensions based on selection
      this.config.extensions.all = [];
      fileTypes.selectedTypes.forEach((type) => {
        this.config.extensions.all.push(...this.config.extensions[type]);
      });

      // Compression Methods Selection
      const compressionChoices = [
        {
          name: "Brotli (best compression, modern browsers)",
          value: "brotli",
          checked: true,
        },
        {
          name: "GZip (good compression, universal support)",
          value: "gzip",
          checked: true,
        },
        {
          name: "Deflate (basic compression, legacy support)",
          value: "deflate",
          checked: false,
        },
        {
          name: "LZMA/XZ (ultra compression, requires xz-utils)",
          value: "lzma",
          checked: false,
        },
        {
          name: "LZ4 (fast compression, requires lz4)",
          value: "lz4",
          checked: false,
        },
        {
          name: "Zstandard (modern algorithm, requires zstd)",
          value: "zstd",
          checked: false,
        },
        {
          name: "7-Zip (maximum ratio, requires p7zip)",
          value: "sevenzip",
          checked: false,
        },
      ];

      const compressionMethods = await prompt([
        {
          type: "checkbox",
          name: "enabledMethods",
          message: "Select compression methods:",
          choices: compressionChoices,
        },
      ]);

      this.config.methods.enabled = compressionMethods.enabledMethods;

      // Image Optimization Setup
      if (fileTypes.selectedTypes.includes("images")) {
        const imageOptChoices = [
          {
            name: "Enable image optimization",
            value: "enabled",
            checked: true,
          },
        ];

        if (sharp) {
          imageOptChoices.push(
            {
              name: "Use Sharp for advanced processing",
              value: "sharp",
              checked: true,
            },
            { name: "Generate WebP versions", value: "webp", checked: true },
            {
              name: "Generate AVIF versions (next-gen)",
              value: "avif",
              checked: false,
            }
          );
        }

        const imageOpt = await prompt([
          {
            type: "checkbox",
            name: "options",
            message: "Image optimization options:",
            choices: imageOptChoices,
          },
        ]);

        this.config.imageOptimization.enabled =
          imageOpt.options.includes("enabled");
        if (sharp) {
          this.config.imageOptimization.sharp.enabled =
            imageOpt.options.includes("sharp");
          this.config.imageOptimization.sharp.webp.enabled =
            imageOpt.options.includes("webp");
          this.config.imageOptimization.sharp.avif.enabled =
            imageOpt.options.includes("avif");
        }

        if (
          imageOpt.options.includes("enabled") ||
          imageOpt.options.includes("sharp")
        ) {
          const quality = await prompt([
            {
              type: "number",
              name: "quality",
              message: "Image quality (1-100):",
              default: 80,
              validate: (value) =>
                (value >= 1 && value <= 100) ||
                "Please enter a number between 1 and 100",
            },
          ]);

          if (sharp) {
            this.config.imageOptimization.sharp.jpeg.quality = quality.quality;
            this.config.imageOptimization.sharp.webp.quality = quality.quality;
          }
        }
      }

      // Video Optimization Setup
      if (fileTypes.selectedTypes.includes("videos")) {
        const videoOptChoices = [
          {
            name: "Enable video optimization",
            value: "enabled",
            checked: true,
          },
          {
            name: "H.264 encoding (universal compatibility)",
            value: "h264",
            checked: true,
          },
          {
            name: "H.265/HEVC encoding (better compression)",
            value: "h265",
            checked: false,
          },
          {
            name: "VP9 encoding (web optimized)",
            value: "vp9",
            checked: false,
          },
          {
            name: "AV1 encoding (next-gen, slow)",
            value: "av1",
            checked: false,
          },
        ];

        const videoOpt = await prompt([
          {
            type: "checkbox",
            name: "options",
            message: "Video optimization options:",
            choices: videoOptChoices,
          },
        ]);

        this.config.videoOptimization.enabled =
          videoOpt.options.includes("enabled");
        if (this.config.videoOptimization.enabled) {
          this.config.videoOptimization.ffmpeg.h264.enabled =
            videoOpt.options.includes("h264");
          this.config.videoOptimization.ffmpeg.h265.enabled =
            videoOpt.options.includes("h265");
          this.config.videoOptimization.ffmpeg.vp9.enabled =
            videoOpt.options.includes("vp9");
          this.config.videoOptimization.ffmpeg.av1.enabled =
            videoOpt.options.includes("av1");

          const videoQuality = await prompt([
            {
              type: "list",
              name: "preset",
              message: "Video encoding preset:",
              choices: [
                {
                  name: "Fast (lower quality, faster encoding)",
                  value: "fast",
                },
                { name: "Medium (balanced)", value: "medium" },
                {
                  name: "Slow (better quality, slower encoding)",
                  value: "slow",
                },
              ],
              default: "medium",
            },
            {
              type: "number",
              name: "crf",
              message:
                "Video quality CRF (18=high quality, 28=standard, 35=lower quality):",
              default: 23,
              validate: (value) =>
                (value >= 15 && value <= 40) ||
                "Please enter a number between 15 and 40",
            },
          ]);

          this.config.videoOptimization.ffmpeg.h264.preset =
            videoQuality.preset;
          this.config.videoOptimization.ffmpeg.h264.crf = videoQuality.crf;
          this.config.videoOptimization.ffmpeg.h265.preset =
            videoQuality.preset;
          this.config.videoOptimization.ffmpeg.h265.crf = videoQuality.crf + 5; // H.265 can use higher CRF
        }
      }

      // Profile Selection
      const profileChoices = Object.keys(this.config.profiles).map(
        (profile) => ({
          name: `${profile} - ${this.config.profiles[profile].description}`,
          value: profile,
        })
      );

      profileChoices.push({
        name: "Custom (use above settings)",
        value: "custom",
      });

      const profileChoice = await prompt([
        {
          type: "list",
          name: "profile",
          message: "Choose a compression profile:",
          choices: profileChoices,
          default: "balanced",
        },
      ]);

      if (profileChoice.profile !== "custom") {
        console.log(`🎯 Selected profile: ${profileChoice.profile}`);
      }

      // Reporting Options
      const reportingOptions = await prompt([
        {
          type: "checkbox",
          name: "options",
          message: "Reporting options:",
          choices: [
            { name: "Verbose output", value: "verbose", checked: true },
            { name: "Show progress bar", value: "progress", checked: true },
            {
              name: "Save detailed report to file",
              value: "saveReport",
              checked: true,
            },
          ],
        },
      ]);

      this.config.reporting.verbose =
        reportingOptions.options.includes("verbose");
      this.config.reporting.showProgress =
        reportingOptions.options.includes("progress");
      this.config.reporting.saveReport =
        reportingOptions.options.includes("saveReport");

      // Save configuration
      console.log("\n💾 Saving configuration...");
      this.saveConfiguration();

      console.log(
        "\n✅ Setup complete! You can now run compression with your saved settings."
      );
      console.log(
        `📝 To modify settings later, edit ${this.configPath} or run with --setup again.\n`
      );
    } catch (error) {
      console.error(`❌ Setup wizard failed: ${error.message}`);
    }
  }

  // Check if external tools are available
  async checkExternalTools() {
    const tools = ["xz", "lz4", "zstd", "7z", "ffmpeg"];

    for (const tool of tools) {
      try {
        await execPromise(`${tool} --version`);
        console.log(`✓ ${tool.toUpperCase()} is available`);

        // Enable FFmpeg if available
        if (tool === "ffmpeg") {
          this.config.videoOptimization.ffmpeg.enabled = true;
        }
      } catch (error) {
        console.log(`✗ ${tool.toUpperCase()} is not available`);

        // Disable corresponding methods if tools are not available
        const methodMap = {
          xz: "lzma",
          lz4: "lz4",
          zstd: "zstd",
          "7z": "sevenzip",
          ffmpeg: null, // Handle separately
        };

        if (tool === "ffmpeg") {
          this.config.videoOptimization.ffmpeg.enabled = false;
        } else {
          const method = methodMap[tool];
          if (this.compressionMethods[method]) {
            this.compressionMethods[method].enabled = false;
          }
        }
      }
    }

    // Check Sharp availability
    console.log(
      `📷 Sharp Image Processing: ${
        sharp ? "✔️  Available" : "❌ Not Available"
      }`
    );
    console.log("");
  }

  // Video compression using FFmpeg
  async compressVideoWithFFmpeg(inputPath, outputPath) {
    if (
      !this.config.videoOptimization.enabled ||
      !this.config.videoOptimization.ffmpeg.enabled
    ) {
      fs.copyFileSync(inputPath, outputPath);
      return { original: fs.statSync(inputPath).size };
    }

    const ext = path.extname(inputPath).toLowerCase();
    const outputDir = path.dirname(outputPath);
    const baseName = path.basename(outputPath, ext);
    const results = { original: fs.statSync(inputPath).size };

    try {
      if (this.config.reporting.verbose) {
        console.log(`📹 Original: ${this.formatSize(results.original)}`);
      }

      // H.264 encoding
      if (this.config.videoOptimization.ffmpeg.h264.enabled) {
        const h264Path = path.join(outputDir, baseName + "_h264.mp4");
        const h264Config = this.config.videoOptimization.ffmpeg.h264;

        let command = `ffmpeg -i "${inputPath}" -c:v libx264 -preset ${h264Config.preset} -crf ${h264Config.crf}`;
        command += ` -c:a ${this.config.videoOptimization.ffmpeg.audio.codec}`;
        command += ` -b:a ${this.config.videoOptimization.ffmpeg.audio.bitrate}`;
        command += ` -maxrate ${h264Config.maxBitrate} -bufsize ${
          parseInt(h264Config.maxBitrate) * 2
        }M`;

        if (this.config.videoOptimization.ffmpeg.resize.enabled) {
          const { maxWidth, maxHeight } =
            this.config.videoOptimization.ffmpeg.resize;
          command += ` -vf "scale='min(${maxWidth},iw)':'min(${maxHeight},ih)':force_original_aspect_ratio=decrease"`;
        }

        command += ` -y "${h264Path}"`;

        await execPromise(command);
        results.h264 = fs.statSync(h264Path).size;

        if (this.config.reporting.verbose) {
          const reduction = (
            (1 - results.h264 / results.original) *
            100
          ).toFixed(1);
          console.log(
            `🎬 H.264: ${this.formatSize(
              results.h264
            )} (${reduction}% reduction)`
          );
        }
      }

      // H.265/HEVC encoding
      if (this.config.videoOptimization.ffmpeg.h265.enabled) {
        const h265Path = path.join(outputDir, baseName + "_h265.mp4");
        const h265Config = this.config.videoOptimization.ffmpeg.h265;

        let command = `ffmpeg -i "${inputPath}" -c:v libx265 -preset ${h265Config.preset} -crf ${h265Config.crf}`;
        command += ` -c:a ${this.config.videoOptimization.ffmpeg.audio.codec}`;
        command += ` -b:a ${this.config.videoOptimization.ffmpeg.audio.bitrate}`;
        command += ` -maxrate ${h265Config.maxBitrate} -bufsize ${
          parseInt(h265Config.maxBitrate) * 2
        }M`;

        if (this.config.videoOptimization.ffmpeg.resize.enabled) {
          const { maxWidth, maxHeight } =
            this.config.videoOptimization.ffmpeg.resize;
          command += ` -vf "scale='min(${maxWidth},iw)':'min(${maxHeight},ih)':force_original_aspect_ratio=decrease"`;
        }

        command += ` -y "${h265Path}"`;

        await execPromise(command);
        results.h265 = fs.statSync(h265Path).size;

        if (this.config.reporting.verbose) {
          const reduction = (
            (1 - results.h265 / results.original) *
            100
          ).toFixed(1);
          console.log(
            `🎬 H.265: ${this.formatSize(
              results.h265
            )} (${reduction}% reduction)`
          );
        }
      }

      // VP9 encoding
      if (this.config.videoOptimization.ffmpeg.vp9.enabled) {
        const vp9Path = path.join(outputDir, baseName + "_vp9.webm");
        const vp9Config = this.config.videoOptimization.ffmpeg.vp9;

        let command = `ffmpeg -i "${inputPath}" -c:v libvpx-vp9 -crf ${vp9Config.crf} -b:v ${vp9Config.bitrate}`;
        command += ` -c:a libopus -b:a ${this.config.videoOptimization.ffmpeg.audio.bitrate}`;

        if (this.config.videoOptimization.ffmpeg.resize.enabled) {
          const { maxWidth, maxHeight } =
            this.config.videoOptimization.ffmpeg.resize;
          command += ` -vf "scale='min(${maxWidth},iw)':'min(${maxHeight},ih)':force_original_aspect_ratio=decrease"`;
        }

        command += ` -y "${vp9Path}"`;

        await execPromise(command);
        results.vp9 = fs.statSync(vp9Path).size;

        if (this.config.reporting.verbose) {
          const reduction = (
            (1 - results.vp9 / results.original) *
            100
          ).toFixed(1);
          console.log(
            `🎬 VP9: ${this.formatSize(results.vp9)} (${reduction}% reduction)`
          );
        }
      }

      // AV1 encoding (experimental, very slow)
      if (this.config.videoOptimization.ffmpeg.av1.enabled) {
        const av1Path = path.join(outputDir, baseName + "_av1.mp4");
        const av1Config = this.config.videoOptimization.ffmpeg.av1;

        let command = `ffmpeg -i "${inputPath}" -c:v libaom-av1 -crf ${av1Config.crf} -cpu-used ${av1Config.preset}`;
        command += ` -b:v ${av1Config.bitrate} -c:a ${this.config.videoOptimization.ffmpeg.audio.codec}`;
        command += ` -b:a ${this.config.videoOptimization.ffmpeg.audio.bitrate}`;

        if (this.config.videoOptimization.ffmpeg.resize.enabled) {
          const { maxWidth, maxHeight } =
            this.config.videoOptimization.ffmpeg.resize;
          command += ` -vf "scale='min(${maxWidth},iw)':'min(${maxHeight},ih)':force_original_aspect_ratio=decrease"`;
        }

        command += ` -y "${av1Path}"`;

        await execPromise(command);
        results.av1 = fs.statSync(av1Path).size;

        if (this.config.reporting.verbose) {
          const reduction = (
            (1 - results.av1 / results.original) *
            100
          ).toFixed(1);
          console.log(
            `🎬 AV1: ${this.formatSize(results.av1)} (${reduction}% reduction)`
          );
        }
      }

      // Copy original with best compression as default
      const bestVideo = Object.entries(results)
        .filter(([key]) => key !== "original")
        .reduce(
          (best, [codec, size]) =>
            !best || size < best.size ? { codec, size } : best,
          null
        );

      if (bestVideo) {
        const bestPath = path.join(
          outputDir,
          baseName +
            `_${bestVideo.codec}${bestVideo.codec === "vp9" ? ".webm" : ".mp4"}`
        );
        fs.copyFileSync(bestPath, outputPath);

        const optimizedSize = bestVideo.size;
        this.stats.videoOptimizationSavings += Math.max(
          0,
          results.original - optimizedSize
        );
      } else {
        fs.copyFileSync(inputPath, outputPath);
      }
    } catch (error) {
      if (this.config.reporting.verbose) {
        console.log(
          `⚠️ Video optimization failed: ${error.message}, copying original`
        );
      }
      fs.copyFileSync(inputPath, outputPath);
      results.original = fs.statSync(inputPath).size;
    }

    return results;
  }

  // Advanced image compression using Sharp
  async compressImageWithSharp(inputPath, outputPath) {
    if (!sharp || !this.config.imageOptimization.sharp.enabled) {
      return this.compressImageFallback(inputPath, outputPath);
    }

    const ext = path.extname(inputPath).toLowerCase();
    const outputDir = path.dirname(outputPath);
    const baseName = path.basename(outputPath, ext);
    const results = {};

    try {
      let sharpInstance = sharp(inputPath);

      // Get image metadata
      const metadata = await sharpInstance.metadata();
      results.original = fs.statSync(inputPath).size;

      if (this.config.reporting.verbose) {
        console.log(
          `🖼️  Original: ${metadata.width}x${
            metadata.height
          }, ${this.formatSize(results.original)}`
        );
      }

      // Apply resize if configured
      if (this.config.imageOptimization.sharp.resize.enabled) {
        const { maxWidth, maxHeight, withoutEnlargement } =
          this.config.imageOptimization.sharp.resize;
        sharpInstance = sharpInstance.resize(maxWidth, maxHeight, {
          fit: "inside",
          withoutEnlargement: withoutEnlargement,
        });
      }

      // Process based on format
      if (ext === ".jpg" || ext === ".jpeg") {
        const jpegOptions = {
          quality: this.config.imageOptimization.sharp.jpeg.quality,
          progressive: this.config.imageOptimization.sharp.jpeg.progressive,
          mozjpeg: this.config.imageOptimization.sharp.jpeg.mozjpeg,
        };

        await sharpInstance.jpeg(jpegOptions).toFile(outputPath);
        results.jpeg = fs.statSync(outputPath).size;
      } else if (ext === ".png") {
        const pngOptions = {
          compressionLevel:
            this.config.imageOptimization.sharp.png.compressionLevel,
          palette: this.config.imageOptimization.sharp.png.palette,
          effort: this.config.imageOptimization.sharp.png.effort,
        };

        await sharpInstance.png(pngOptions).toFile(outputPath);
        results.png = fs.statSync(outputPath).size;
      } else {
        // For other formats, just copy with Sharp processing
        await sharpInstance.toFile(outputPath);
        results[ext.slice(1)] = fs.statSync(outputPath).size;
      }

      // Generate WebP version if enabled
      if (this.config.imageOptimization.sharp.webp.enabled) {
        const webpPath = path.join(outputDir, baseName + ".webp");
        const webpOptions = {
          quality: this.config.imageOptimization.sharp.webp.quality,
          effort: this.config.imageOptimization.sharp.webp.effort,
        };

        await sharp(inputPath).webp(webpOptions).toFile(webpPath);
        results.webp = fs.statSync(webpPath).size;

        if (this.config.reporting.verbose) {
          const webpReduction = (
            (1 - results.webp / results.original) *
            100
          ).toFixed(1);
          console.log(
            `🌐  WebP: ${this.formatSize(
              results.webp
            )} (${webpReduction}% reduction)`
          );
        }
      }

      // Generate AVIF version if enabled
      if (this.config.imageOptimization.sharp.avif.enabled) {
        const avifPath = path.join(outputDir, baseName + ".avif");
        const avifOptions = {
          quality: this.config.imageOptimization.sharp.avif.quality,
          effort: this.config.imageOptimization.sharp.avif.effort,
        };

        await sharp(inputPath).avif(avifOptions).toFile(avifPath);
        results.avif = fs.statSync(avifPath).size;

        if (this.config.reporting.verbose) {
          const avifReduction = (
            (1 - results.avif / results.original) *
            100
          ).toFixed(1);
          console.log(
            `🚀 AVIF: ${this.formatSize(
              results.avif
            )} (${avifReduction}% reduction)`
          );
        }
      }

      // Track image optimization savings
      const optimizedSize =
        results.jpeg ||
        results.png ||
        results[ext.slice(1)] ||
        results.original;
      this.stats.imageOptimizationSavings += Math.max(
        0,
        results.original - optimizedSize
      );
    } catch (error) {
      if (this.config.reporting.verbose) {
        console.log(
          `⚠️  Sharp optimization failed: ${error.message}, falling back to copy`
        );
      }
      fs.copyFileSync(inputPath, outputPath);
      results.original = fs.statSync(inputPath).size;
    }

    return results;
  }

  // Fallback image compression using system tools
  async compressImageFallback(inputPath, outputPath) {
    const ext = path.extname(inputPath).toLowerCase();
    const results = {};

    // Copy original
    fs.copyFileSync(inputPath, outputPath);
    results.original = fs.statSync(inputPath).size;

    if (!this.config.imageOptimization.enabled) {
      return results;
    }

    try {
      if (
        ext === ".png" &&
        this.config.imageOptimization.fallback.png.tools.includes("optipng")
      ) {
        try {
          const args =
            this.config.imageOptimization.fallback.png.settings.optipng.join(
              " "
            );
          await execPromise(`optipng ${args} "${outputPath}"`);
          results.optipng = fs.statSync(outputPath).size;
        } catch (e) {
          if (this.config.reporting.verbose) {
            console.log("⚠️ OptiPNG not available");
          }
        }
      }

      if (
        (ext === ".jpg" || ext === ".jpeg") &&
        this.config.imageOptimization.fallback.jpeg.tools.includes("jpegoptim")
      ) {
        try {
          const args =
            this.config.imageOptimization.fallback.jpeg.settings.jpegoptim.join(
              " "
            );
          await execPromise(`jpegoptim ${args} "${outputPath}"`);
          results.jpegoptim = fs.statSync(outputPath).size;
        } catch (e) {
          if (this.config.reporting.verbose) {
            console.log("⚠️ JPEGOptim not available");
          }
        }
      }

      const optimizedSize =
        results.optipng || results.jpegoptim || results.original;
      this.stats.imageOptimizationSavings += Math.max(
        0,
        results.original - optimizedSize
      );
    } catch (error) {
      if (this.config.reporting.verbose) {
        console.log(`⚠️ Image optimization failed: ${error.message}`);
      }
    }

    return results;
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

  // GZip compression
  async compressGzip(data) {
    return await gzip(data, this.compressionMethods.gzip.options);
  }

  // Brotli compression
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

  // Remove old compressed folder
  removeOldOutput() {
    if (fs.existsSync(this.outputDir)) {
      try {
        console.log(`🗑️ Removing old output directory: ${this.outputDir}`);
        fs.rmSync(this.outputDir, { recursive: true, force: true });
        console.log("✅ Old output directory removed successfully\n");
      } catch (error) {
        console.warn(
          `⚠️ Warning: Could not remove old output directory: ${error.message}\n`
        );
      }
    }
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
        console.log(`📄 Processing: ${relativePath}`);
        console.log(`📦 Original: ${this.formatSize(data.length)}`);
      }

      const results = { original: data.length };

      // Handle different file types
      if (
        [
          ".jpg",
          ".jpeg",
          ".png",
          ".gif",
          ".webp",
          ".bmp",
          ".tiff",
          ".avif",
        ].includes(ext)
      ) {
        // Image processing
        const imageResults = await this.compressImageWithSharp(
          inputPath,
          outputPath
        );
        Object.assign(results, imageResults);
      } else if (
        [
          ".mp4",
          ".webm",
          ".avi",
          ".mov",
          ".mkv",
          ".flv",
          ".wmv",
          ".m4v",
          ".3gp",
        ].includes(ext)
      ) {
        // Video processing
        const videoResults = await this.compressVideoWithFFmpeg(
          inputPath,
          outputPath
        );
        Object.assign(results, videoResults);
      } else {
        // Regular file processing
        fs.writeFileSync(outputPath, data);
      }

      // Apply compression methods to text/binary files (not videos/images)
      if (
        ![
          ".jpg",
          ".jpeg",
          ".png",
          ".gif",
          ".webp",
          ".bmp",
          ".tiff",
          ".avif",
          ".mp4",
          ".webm",
          ".avi",
          ".mov",
          ".mkv",
          ".flv",
          ".wmv",
          ".m4v",
          ".3gp",
        ].includes(ext)
      ) {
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
                `🗜️  ${methodName.toUpperCase()}: ${this.formatSize(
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
                `🚨  ${methodName.toUpperCase()}: Failed - ${error.message}`
              );
            }
            this.stats.errors.push({
              file: relativePath,
              method: methodName,
              error: error.message,
            });
          }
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
          `🏆 Best: ${bestMethod.method.toUpperCase()} (${ratio}% reduction)`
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
      console.error(`Error processing ${inputPath}: ${error.message}`);
    }
  }

  // Show available profiles
  showProfiles() {
    console.log("📋 Available Compression Profiles:");
    console.log("===================================\n");

    Object.entries(this.config.profiles).forEach(([name, profile]) => {
      console.log(`📌 ${name.toUpperCase()}`);
      console.log(`📝 Description: ${profile.description}`);
      console.log(`🔧 Methods: ${profile.methods.join(", ")}`);

      if (profile.extensions?.include) {
        console.log(`📂 File types: ${profile.extensions.include.join(", ")}`);
      }

      if (profile.settings) {
        console.log(`⚙️ Settings:`);
        Object.entries(profile.settings).forEach(([method, settings]) => {
          console.log(`   🔹 ${method}: ${JSON.stringify(settings)}`);
        });
      }
      console.log("");
    });
  }

  // Show current configuration
  showConfiguration() {
    console.log("⚙️ Current Configuration:");
    console.log("==========================\n");

    console.log(`📂 Directories:`);
    console.log(`📥 Input:  ${this.config.inputDir}`);
    console.log(`📤 Output: ${this.config.outputDir}\n`);

    console.log(`📎 File Extensions (${this.supportedExtensions.length}):`);
    console.log(`   ${this.supportedExtensions.join(", ")}\n`);

    console.log(
      `✅ Enabled Methods: ${this.config.methods.enabled.join(", ")}`
    );
    console.log(
      `❌ Disabled Methods: ${this.config.methods.disabled.join(", ")}\n`
    );

    console.log(
      `🖼️ Sharp Image Optimization: ${
        sharp && this.config.imageOptimization.sharp.enabled
          ? "Enabled"
          : "Disabled"
      }`
    );
    console.log(
      `🎬 Video Optimization: ${
        this.config.videoOptimization.enabled ? "Enabled" : "Disabled"
      }`
    );
    console.log(
      `🎥 FFmpeg Available: ${
        this.config.videoOptimization.ffmpeg?.enabled ? "Yes" : "No"
      }`
    );
    console.log(
      `📢 Verbose Reporting: ${
        this.config.reporting.verbose ? "Enabled" : "Disabled"
      }\n`
    );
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
        sharpEnabled: sharp && this.config.imageOptimization.sharp.enabled,
        ffmpegEnabled: this.config.videoOptimization.ffmpeg?.enabled,
      },
      results: {
        filesProcessed: this.stats.processed,
        totalOriginalSize: this.stats.originalSize,
        imageOptimizationSavings: this.stats.imageOptimizationSavings,
        videoOptimizationSavings: this.stats.videoOptimizationSavings,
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

  // Apply profile settings
  applyProfile(profileName) {
    const profile = this.config.profiles[profileName];
    if (!profile) {
      throw new Error(`Profile '${profileName}' not found`);
    }

    console.log(`Applying profile: ${profileName} - ${profile.description}`);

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

    // Apply profile image optimization settings
    if (profile.imageOptimization) {
      this.config.imageOptimization.sharp = {
        ...this.config.imageOptimization.sharp,
        ...profile.imageOptimization,
      };
    }

    // Apply profile video optimization settings
    if (profile.videoOptimization) {
      this.config.videoOptimization.enabled =
        profile.videoOptimization.enabled !== false;
      if (profile.videoOptimization.h264) {
        this.config.videoOptimization.ffmpeg.h264 = {
          ...this.config.videoOptimization.ffmpeg.h264,
          ...profile.videoOptimization.h264,
        };
      }
      if (profile.videoOptimization.h265) {
        this.config.videoOptimization.ffmpeg.h265 = {
          ...this.config.videoOptimization.ffmpeg.h265,
          ...profile.videoOptimization.h265,
        };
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

  // Create sample configuration file
  createSampleConfig() {
    const sampleConfig = this.getDefaultConfig();
    const samplePath = "./compression-config.sample.json";

    try {
      fs.writeFileSync(samplePath, JSON.stringify(sampleConfig, null, 2));
      console.log(`📝 Sample configuration created at ${samplePath}`);
      console.log(
        "✏️ Edit this file and rename it to compression-config.json to use it."
      );
    } catch (error) {
      console.error(`❌ Failed to create sample config: ${error.message}`);
    }
  }

  // Main compression function
  async compress(profileName = null) {
    console.log(
      "🗜️ Advanced Multi-Format File Compressor v2.0 (Sharp + FFmpeg)"
    );
    console.log(
      "============================================================\n"
    );

    // Apply profile if specified
    if (profileName) {
      this.applyProfile(profileName);
    }

    // Remove old compressed folder before starting
    this.removeOldOutput();

    // Check for external tools
    await this.checkExternalTools();

    console.log(`📂 Input Directory: ${path.resolve(this.inputDir)}`);
    console.log(`📂 Output Directory: ${path.resolve(this.outputDir)}`);

    if (this.config.reporting.verbose) {
      console.log(
        `📎 Supported Extensions (${
          this.supportedExtensions.length
        }): ${this.supportedExtensions.join(", ")}`
      );
      console.log(
        `🖼️ Image Optimization: ${
          this.config.imageOptimization.enabled ? "Enabled" : "Disabled"
        }`
      );
      console.log(
        `🎬 Video Optimization: ${
          this.config.videoOptimization.enabled ? "Enabled" : "Disabled"
        }`
      );
      if (sharp && this.config.imageOptimization.sharp.enabled) {
        console.log(`✨ Sharp Processing: Enabled`);
        if (this.config.imageOptimization.sharp.webp.enabled)
          console.log(`🌐 - WebP generation: Enabled`);
        if (this.config.imageOptimization.sharp.avif.enabled)
          console.log(`🚀 - AVIF generation: Enabled`);
      }
      if (this.config.videoOptimization.ffmpeg?.enabled) {
        console.log(`🎥 FFmpeg Processing: Enabled`);
        if (this.config.videoOptimization.ffmpeg.h264.enabled)
          console.log(`🎬 - H.264 encoding: Enabled`);
        if (this.config.videoOptimization.ffmpeg.h265.enabled)
          console.log(`🎬 - H.265 encoding: Enabled`);
        if (this.config.videoOptimization.ffmpeg.vp9.enabled)
          console.log(`🎬 - VP9 encoding: Enabled`);
        if (this.config.videoOptimization.ffmpeg.av1.enabled)
          console.log(`🎬 - AV1 encoding: Enabled`);
      }
      if (profileName) {
        console.log(`🎯 Using Profile: ${profileName}`);
      }
    }
    console.log("");

    // Show enabled compression methods
    const enabledMethods = Object.entries(this.compressionMethods)
      .filter(([, method]) => method.enabled)
      .map(([name]) => name.toUpperCase());

    console.log(`✅ Enabled Methods: ${enabledMethods.join(", ")}\n`);

    if (!fs.existsSync(this.inputDir)) {
      throw new Error(`Input directory does not exist: ${this.inputDir}`);
    }

    this.ensureDir(this.outputDir);

    const files = this.getAllFiles(this.inputDir);

    if (files.length === 0) {
      console.log("⚠️ No files found to compress.");
      return;
    }

    console.log(`📁 Found ${files.length} files to compress...\n`);

    const startTime = Date.now();

    // Process files with progress indicator
    for (let i = 0; i < files.length; i++) {
      if (
        this.config.reporting.showProgress &&
        !this.config.reporting.verbose
      ) {
        const progress = (((i + 1) / files.length) * 100).toFixed(1);
        process.stdout.write(
          `\rProgress: ${progress}% (${i + 1}/${files.length})`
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

    console.log(`📝 Files Processed: ${this.stats.processed}`);
    console.log(`⏱️ Processing Time: ${duration} seconds`);
    console.log(
      `📦 Total Original Size: ${this.formatSize(this.stats.originalSize)}`
    );

    if (this.stats.imageOptimizationSavings > 0) {
      console.log(
        `🖼️  Image Optimization Savings: ${this.formatSize(
          this.stats.imageOptimizationSavings
        )}`
      );
    }

    if (this.stats.videoOptimizationSavings > 0) {
      console.log(
        `🎬 Video Optimization Savings: ${this.formatSize(
          this.stats.videoOptimizationSavings
        )}`
      );
    }
    console.log("");

    // Show results for each compression method
    Object.entries(this.stats.compressedSizes).forEach(([method, size]) => {
      if (size > 0) {
        const ratio = ((1 - size / this.stats.originalSize) * 100).toFixed(1);
        const savings = this.formatSize(this.stats.originalSize - size);
        console.log(`${method.toUpperCase()}:`);
        console.log(`⚡   Compressed Size: ${this.formatSize(size)}`);
        console.log(`📉  Reduction: ${ratio}%`);
        console.log(`💾  Space Saved: ${savings}\n`);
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
      console.log(`❌ Errors: ${this.stats.errors.length}`);
      if (this.config.reporting.verbose) {
        this.stats.errors.forEach((err) => {
          console.log(
            `  - ${err.file} [${err.method || "general"}]: ${err.error}`
          );
        });
      } else {
        console.log(`💡 Run with --verbose to see error details`);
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

    if (
      missingTools.length > 0 ||
      !sharp ||
      !this.config.videoOptimization.ffmpeg?.enabled
    ) {
      console.log("💡 To enable more features, install:");
      if (!sharp) {
        console.log("📦 npm install sharp  # For advanced image optimization");
      }
      if (!this.config.videoOptimization.ffmpeg?.enabled) {
        console.log("   🎥 # For video compression:");
        console.log("      sudo apt-get install ffmpeg  # Ubuntu/Debian");
        console.log("      brew install ffmpeg          # macOS");
      }
      if (missingTools.length > 0) {
        console.log(`   sudo apt-get install ${missingTools.join(" ")}`);
        console.log(
          `   # or on macOS: brew install ${missingTools
            .join(" ")
            .replace("p7zip-full", "p7zip")}`
        );
      }
    }
  }
}

// CLI Usage
if (currentFilePath === path.resolve(process.argv[1])) {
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
🗜️ Advanced Multi-Format File Compressor v2.0 (Sharp + FFmpeg)

Usage: node compress.js [options]
   or: npm run compress [-- options]

Options:
  -i, --input <dir>       Input directory (default: ./src)
  -o, --output <dir>      Output directory (default: ./compressed)
  -c, --config <file>     Configuration file path
  -p, --profile <name>    Use compression profile (fast|balanced|ultra|web)
      --setup             Run interactive setup wizard with checkboxes
      --profiles          Show available compression profiles
      --show-config       Display current configuration
      --create-sample     Create sample configuration file
      --verbose           Enable verbose output
  -h, --help              Show this help message

NPM Scripts:
  npm run start           # Run with default settings
  npm run setup           # Interactive setup with checkboxes
  npm run compress:fast   # Use fast profile
  npm run compress:ultra  # Use ultra profile (includes video compression)
  npm run show-config     # Display current configuration

Features:
  • Sharp image processing with WebP/AVIF generation
  • FFmpeg video compression (H.264, H.265, VP9, AV1)
  • Multiple compression formats (Brotli, GZip, LZMA, etc.)
  • Interactive CLI with checkbox selection
  • JSON configuration with profiles
  • Detailed progress tracking and reporting

Video Compression:
  • H.264 - Universal compatibility
  • H.265/HEVC - Better compression (50% smaller)
  • VP9 - Web optimized format
  • AV1 - Next-gen compression (experimental)
  • Automatic quality/bitrate optimization
  • Resolution scaling with aspect ratio preservation

Installation:
  npm install inquirer sharp          # Core dependencies
  sudo apt-get install ffmpeg         # Video processing
  sudo apt-get install xz-utils lz4 zstd p7zip-full  # Additional compression

Examples:
  npm run setup                       # Interactive setup with checkboxes
  node compress.js -p ultra           # Ultra compression (images + videos)
  node compress.js -i ./videos -o ./optimized  # Process video folder
        `);
    process.exit(0);
  }

  const compressor = new AdvancedCompressor(options);

  // Handle different modes
  if (setupMode) {
    compressor.setupWizard().catch((error) => {
      console.error("Setup failed:", error.message);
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
      console.error("Compression failed:", error.message);
      process.exit(1);
    });
  }
}

export default AdvancedCompressor;
