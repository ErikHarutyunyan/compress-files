# 🗜️ Advanced Multi-Format File Compressor

A powerful, enterprise-grade Node.js file compression tool that supports multiple compression algorithms, interactive configuration, and intelligent optimization for various file types.

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D14.0.0-brightgreen.svg)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## ✨ Features

### 🎛️ **Configuration Management**
- **Interactive Setup Wizard** - User-friendly configuration through CLI
- **JSON Configuration Files** - Persistent settings with smart defaults
- **Compression Profiles** - Predefined settings for different use cases
- **Extension Categorization** - Organize file types by category

### 🗜️ **Compression Methods**
- **Built-in Algorithms:**
  - **Brotli** - Modern web standard with excellent compression ratios
  - **GZip** - Universal compatibility and good performance
  - **Deflate** - Legacy support for older systems

- **External Tools** (auto-detected):
  - **LZMA/XZ** - Ultra compression with maximum ratios
  - **LZ4** - Lightning-fast compression for development
  - **Zstandard** - Modern balanced algorithm
  - **7-Zip** - Maximum compression ratio

### 🖼️ **Image Optimization**
- **PNG Optimization:** OptiPNG, PNGCrush
- **JPEG Optimization:** JPEGOptim
- **Automatic tool detection** and graceful fallbacks

### 📊 **Advanced Reporting**
- **Real-time progress indicators**
- **Detailed compression statistics**
- **JSON report generation**
- **Best method recommendations**
- **Error tracking and reporting**

## 🚀 Quick Start

### Prerequisites

- **Node.js** 14.0.0 or higher
- **npm** (comes with Node.js)

### Installation

1. **Clone or download** the compressor files
2. **Navigate** to the project directory
3. **Install dependencies** (if any - this tool uses only Node.js built-ins)

```bash
cd advanced-compressor
```

### First-Time Setup

Run the interactive setup wizard to configure your preferences:

```bash
node compress.js --setup
```

The wizard will guide you through:
- 📁 **Directory configuration** (input/output paths)
- 📋 **File type selection** (text, images, fonts, videos, audio)
- 🗜️ **Compression method selection** 
- 🎚️ **Profile selection** (fast/balanced/ultra/web)
- 🖼️ **Image optimization preferences**
- 📊 **Reporting options**

## 🎯 Usage

### Basic Compression

After setup, compress files using your saved configuration:

```bash
# Use your saved settings
node compress.js
```

### Using Compression Profiles

Choose from predefined optimization profiles:

```bash
# Fast compression (development)
node compress.js -p fast

# Balanced compression (recommended)
node compress.js -p balanced

# Maximum compression (production)
node compress.js -p ultra

# Web-optimized (JS, CSS, HTML only)
node compress.js -p web
```

### Custom Directories

Override input/output directories:

```bash
# Custom directories
node compress.js -i ./public -o ./dist

# Combine with profiles
node compress.js -p ultra -i ./assets -o ./compressed-assets

# Use custom configuration file
node compress.js -c ./my-config.json
```

### Configuration Management

```bash
# View current configuration
node compress.js --show-config

# View available profiles
node compress.js --profiles

# Create sample configuration file
node compress.js --create-sample

# Run setup wizard again
node compress.js --setup
```

## 📋 Command Reference

### Basic Options
| Option | Description | Example |
|--------|-------------|---------|
| `-i, --input <dir>` | Input directory | `-i ./public` |
| `-o, --output <dir>` | Output directory | `-o ./dist` |
| `-c, --config <file>` | Configuration file | `-c ./my-config.json` |
| `-p, --profile <name>` | Compression profile | `-p ultra` |
| `--verbose` | Enable detailed output | `--verbose` |
| `-h, --help` | Show help message | `--help` |

### Configuration Commands
| Command | Description |
|---------|-------------|
| `--setup` | Run interactive setup wizard |
| `--show-config` | Display current configuration |
| `--profiles` | Show available compression profiles |
| `--create-sample` | Generate sample configuration file |

## 🎚️ Compression Profiles

### 🏃 **Fast Profile**
- **Purpose:** Development and testing
- **Methods:** GZip, LZ4
- **Settings:** Lower compression levels, faster processing
- **Best for:** Frequent compression during development

### ⚖️ **Balanced Profile** (Recommended)
- **Purpose:** General use and production
- **Methods:** GZip, Brotli
- **Settings:** Optimal speed/ratio balance
- **Best for:** Most production deployments

### 🔥 **Ultra Profile**
- **Purpose:** Maximum compression
- **Methods:** Brotli, LZMA, Zstandard
- **Settings:** Highest compression levels
- **Best for:** Long-term storage, bandwidth optimization

### 🌐 **Web Profile**
- **Purpose:** Web asset optimization
- **Methods:** GZip, Brotli
- **Files:** Only JS, CSS, HTML, JSON, SVG
- **Settings:** Web-optimized compression
- **Best for:** Web applications and CDN deployment

## 📁 Configuration File Structure

The `compression-config.json` file structure:

```json
{
  "version": "1.0.0",
  "inputDir": "./public",
  "outputDir": "./compressed",
  "extensions": {
    "text": [".js", ".css", ".html", ".json"],
    "fonts": [".woff", ".woff2", ".ttf"],
    "images": [".jpg", ".png", ".gif"],
    "videos": [".mp4", ".webm"],
    "audio": [".mp3", ".wav"],
    "all": [...],
    "skip": [".zip", ".rar"]
  },
  "methods": {
    "enabled": ["gzip", "brotli", "deflate"],
    "disabled": ["lzma", "lz4", "zstd"]
  },
  "profiles": {
    "ultra": {
      "description": "Maximum compression",
      "methods": ["brotli", "lzma"],
      "settings": {
        "brotli": { "quality": 11 },
        "lzma": { "level": 9 }
      }
    }
  },
  "imageOptimization": {
    "enabled": true,
    "png": {
      "tools": ["optipng", "pngcrush"]
    }
  },
  "reporting": {
    "verbose": true,
    "saveReport": true,
    "reportPath": "./compression-report.json"
  }
}
```

## 📊 Understanding Output

### Console Output Example

```
🗜️ Advanced Multi-Format File Compressor v2.0
================================================

✓ XZ is available
✗ LZ4 is not available
✗ ZSTD is not available

📁 Input Directory: /path/to/public
📁 Output Directory: /path/to/compressed
🗜️ Enabled Methods: GZIP, BROTLI, DEFLATE, LZMA

Found 25 files to compress...

📁 Processing: styles/main.css
   Original: 45.2 KB
   GZIP: 8.7 KB (80.8% reduction)
   BROTLI: 7.9 KB (82.5% reduction)
   🏆 Best: BROTLI (82.5% reduction)

📊 Compression Summary
======================
Files Processed: 25
Processing Time: 3.42 seconds
Total Original Size: 2.1 MB

GZIP:
  Compressed Size: 456 KB
  Reduction: 78.3%
  Space Saved: 1.64 MB

BROTLI:
  Compressed Size: 398 KB
  Reduction: 81.1%
  Space Saved: 1.70 MB

🏆 Best Overall Method: BROTLI (81.1% reduction)
```

### JSON Report Structure

When `saveReport` is enabled, a detailed JSON report is generated:

```json
{
  "timestamp": "2024-01-15T10:30:00.000Z",
  "configuration": {
    "inputDir": "./public",
    "methods": ["gzip", "brotli"],
    "extensions": 15
  },
  "results": {
    "filesProcessed": 25,
    "totalOriginalSize": 2097152,
    "compressionResults": {
      "gzip": 466944,
      "brotli": 407552
    },
    "errors": []
  },
  "summary": {
    "brotli": {
      "compressedSize": 407552,
      "compressionRatio": 80.56,
      "spaceSaved": 1689600
    }
  }
}
```

## 🔧 External Tools Installation

To unlock all compression methods, install these optional tools:

### Ubuntu/Debian
```bash
sudo apt-get update
sudo apt-get install xz-utils lz4 zstd p7zip-full

# For image optimization
sudo apt-get install optipng pngcrush jpegoptim
```

### macOS (Homebrew)
```bash
brew install xz lz4 zstd p7zip

# For image optimization
brew install optipng pngcrush jpegoptim
```

### Windows
- **XZ Utils:** Download from [tukaani.org](https://tukaani.org/xz/)
- **LZ4:** Download from [GitHub releases](https://github.com/lz4/lz4/releases)
- **Zstandard:** Download from [GitHub releases](https://github.com/facebook/zstd/releases)
- **7-Zip:** Download from [7-zip.org](https://www.7-zip.org/)

## 📝 Examples

### Example 1: Web Project Optimization
```bash
# Setup for web assets
node compress.js --setup
# Choose: text files, web profile, enable image optimization

# Run compression
node compress.js -p web

# Result: Optimized JS, CSS, HTML with Brotli + GZip
```

### Example 2: Asset Pipeline Integration
```bash
# Compress build output
node compress.js -i ./dist -o ./dist-compressed -p balanced

# Generate report for CI/CD
node compress.js -p ultra --verbose > compression.log
```

### Example 3: Development Workflow
```bash
# Fast compression during development
node compress.js -p fast -i ./src -o ./temp-compressed

# Production build
node compress.js -p ultra -i ./build -o ./production
```

## 🚨 Troubleshooting

### Common Issues

#### "Input directory does not exist"
**Cause:** Directory path mismatch or incorrect working directory
**Solution:**
```bash
# Check current directory
pwd

# Use explicit paths
node compress.js -i ./your-actual-folder -o ./output

# Or run setup again
node compress.js --setup
```

#### "External tool not available"
**Cause:** Optional compression tools not installed
**Solution:**
- Tools are optional - built-in methods (Brotli, GZip) work without external tools
- Install tools using package manager (see installation section)
- Check installation: `xz --version`, `lz4 --version`, etc.

#### Configuration not loading
**Cause:** Invalid JSON or file permissions
**Solution:**
```bash
# Recreate configuration
node compress.js --create-sample
# Edit the sample file and rename to compression-config.json

# Or run setup again
node compress.js --setup
```

#### Poor compression ratios
**Cause:** Files already compressed or binary files
**Solution:**
- Use `--verbose` to see per-file results
- Exclude already compressed files (.zip, .jpg, .mp4) in config
- Try different profiles: `-p ultra` for maximum compression

### Performance Tips

1. **Use appropriate profiles:**
   - `fast` for development
   - `balanced` for production
   - `ultra` for archival

2. **Filter file types:**
   - Exclude already compressed formats
   - Focus on text-based files for best ratios

3. **Optimize for your use case:**
   - Web assets: Use `web` profile
   - Archive storage: Use `ultra` profile
   - CI/CD pipelines: Use `balanced` profile

## 🤝 Contributing

Contributions are welcome! Please feel free to submit issues, feature requests, or pull requests.

### Development Setup
```bash
git clone <repository>
cd advanced-compressor
# Make your changes
node compress.js --help  # Test basic functionality
```

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- Built with Node.js built-in compression modules
- Supports integration with popular compression tools
- Inspired by modern web optimization practices

---

## 📞 Support

If you encounter issues or have questions:

1. Check the troubleshooting section above
2. Run with `--verbose` flag for detailed output
3. Use `--show-config` to verify settings
4. Create an issue with your configuration and error details

**Happy Compressing!** 🗜️✨