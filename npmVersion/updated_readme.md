# Context Bootstrap Compressor v2.0

Advanced multi-format file compressor with Sharp image optimization and FFmpeg video compression.

## Quick Start

```bash
# Initialize npm project and install dependencies
npm init -y
npm install sharp inquirer

# Optional: Install LZMA support
npm install lzma-native

# Install FFmpeg for video compression
sudo apt-get install ffmpeg  # Ubuntu/Debian
brew install ffmpeg          # macOS

# Run interactive setup wizard with checkboxes
npm run setup

# Start compression with your saved settings
npm run compress
```

## Installation

1. **Initialize your project:**
   ```bash
   npm init -y
   ```

2. **Copy the files:**
   - `package.json` - NPM configuration with inquirer dependency
   - `compress.js` - Main compressor script with video support

3. **Install dependencies:**
   ```bash
   # Required dependencies
   npm install sharp inquirer

   # Optional for better LZMA compression
   npm install lzma-native
   ```

4. **Install external tools:**
   ```bash
   # Ubuntu/Debian
   sudo apt-get install ffmpeg xz-utils lz4 zstd p7zip-full optipng jpegoptim

   # macOS
   brew install ffmpeg xz lz4 zstd p7zip optipng jpegoptim
   ```

## New Features

### Interactive CLI with Checkboxes
- **Modern interface** using Inquirer.js with checkbox selections
- **Visual feedback** for all configuration options
- **Smart defaults** based on detected tools and libraries
- **Profile-based setup** with custom overrides

### Video Compression with FFmpeg
- **H.264 encoding** - Universal browser/device compatibility
- **H.265/HEVC encoding** - 50% better compression than H.264
- **VP9 encoding** - Web-optimized format for modern browsers
- **AV1 encoding** - Next-generation compression (experimental)
- **Quality control** with CRF settings (18-35 range)
- **Preset optimization** (fast/medium/slow encoding)
- **Resolution scaling** with aspect ratio preservation
- **Audio optimization** with configurable bitrates

### Enhanced Image Processing
- **WebP generation** - 60-80% smaller than JPEG
- **AVIF generation** - 50% smaller than WebP (next-gen format)
- **Progressive JPEG** with quality control
- **PNG palette optimization** with effort settings
- **Automatic format selection** based on file size
- **Metadata stripping** for privacy and size reduction

## NPM Scripts

```bash
# Basic usage
npm run start           # Run with saved configuration
npm run setup           # Interactive checkbox setup wizard

# Compression profiles
npm run compress:fast    # Fast profile (H.264, basic image opt)
npm run compress:balanced # Balanced profile (H.264+H.265, WebP)
npm run compress:ultra   # Ultra profile (all codecs, AVIF, AV1)
npm run compress:web     # Web-only profile (no video processing)

# Configuration management
npm run show-config      # Display current settings
npm run show-profiles    # List available profiles
npm run create-sample    # Generate sample config file
```

## Interactive Setup Wizard

The setup wizard uses modern checkbox interfaces:

```bash
npm run setup
```

### Setup Flow:
1. **Directory Configuration** - Input/output paths
2. **File Type Selection** - Checkboxes for text/images/videos/audio
3. **Compression Methods** - Select multiple algorithms
4. **Image Optimization** - Sharp options with quality settings
5. **Video Optimization** - Codec selection and quality presets
6. **Profile Selection** - Choose or customize profiles
7. **Reporting Options** - Verbose output and report generation

### Example Setup Interface:
```
✓ Select file types to process:
  ◉ Text files (.js, .css, .html, .json, etc.)
  ◉ Image files (.jpg, .png, .gif, .webp, etc.)  
  ◉ Video files (.mp4, .webm, .avi, .mov, etc.)
  ◯ Font files (.woff, .woff2, .ttf, etc.)
  ◯ Audio files (.mp3, .wav, .ogg, etc.)

✓ Select compression methods:
  ◉ Brotli (best compression, modern browsers)
  ◉ GZip (good compression, universal support)
  ◯ Deflate (basic compression, legacy support)
  ◯ LZMA/XZ (ultra compression, requires xz-utils)

✓ Video optimization options:
  ◉ Enable video optimization
  ◉ H.264 encoding (universal compatibility)
  ◉ H.265/HEVC encoding (better compression)
  ◯ VP9 encoding (web optimized)
  ◯ AV1 encoding (next-gen, slow)
```

## Video Compression

### Supported Input Formats
- MP4, WebM, AVI, MOV, MKV, FLV, WMV, M4V, 3GP

### Output Codecs
- **H.264** - Best compatibility, works everywhere
- **H.265/HEVC** - 50% better compression, modern devices
- **VP9** - Google's codec for web, YouTube standard
- **AV1** - Next-gen codec, 30% better than H.265 (slow)

### Quality Settings
- **CRF 18-22** - High quality (large files)
- **CRF 23-26** - Standard quality (balanced)
- **CRF 27-35** - Lower quality (small files)

### Preset Options
- **Fast** - Quick encoding, larger files
- **Medium** - Balanced speed/quality (default)
- **Slow** - Better compression, takes longer

### Video Configuration Example
```json
{
  "videoOptimization": {
    "enabled": true,
    "ffmpeg": {
      "h264": {
        "enabled": true,
        "crf": 23,
        "preset": "medium",
        "maxBitrate": "2M"
      },
      "h265": {
        "enabled": true,
        "crf": 28,
        "preset": "medium", 
        "maxBitrate": "1.5M"
      },
      "resize": {
        "enabled": false,
        "maxWidth": 1920,
        "maxHeight": 1080
      }
    }
  }
}
```

## Usage Examples

### Complete Media Processing
```bash
# Setup for all media types
npm run setup
# Select: Text files, Images, Videos
# Enable: Brotli, GZip, Sharp, WebP, H.264, H.265

# Process with ultra compression
npm run compress:ultra
```

### Video-Only Optimization
```bash
# Configure for video processing only
node compress.js --setup
# Select only: Video files
# Enable: H.264, H.265, VP9
# Set quality: CRF 23, Medium preset

# Process video folder
node compress.js -i ./videos -o ./optimized
```

### Web Asset Optimization
```bash
# Use web profile (no video processing)
npm run compress:web

# Result includes:
# - Brotli/GZip compressed text files
# - WebP versions of images
# - Progressive JPEGs
# - Optimized PNGs
```

## Output Structure

```
compressed/
├── assets/
│   ├── style.css              # Optimized original
│   ├── style.css.br           # Brotli compressed
│   ├── style.css.gz           # GZip compressed
│   └── script.js.br           # Brotli compressed
├── images/
│   ├── photo.jpg              # Optimized JPEG
│   ├── photo.webp             # WebP version (60% smaller)
│   ├── photo.avif             # AVIF version (80% smaller)
│   └── icon.png               # Optimized PNG
├── videos/
│   ├── demo.mp4               # Original optimized
│   ├── demo_h264.mp4          # H.264 version
│   ├── demo_h265.mp4          # H.265 version (50% smaller)
│   └── demo_vp9.webm          # VP9 WebM version
└── compression-report.json    # Detailed report
```

## Performance Benchmarks

### Image Compression Results
- **JPEG → WebP**: 60-80% size reduction
- **PNG → WebP**: 40-60% size reduction  
- **Any → AVIF**: 50% smaller than WebP
- **Progressive JPEG**: 10-15% smaller than baseline

### Video Compression Results
- **H.265 vs H.264**: 50% smaller files, same quality
- **VP9 vs H.264**: 40% smaller files
- **AV1 vs H.265**: 30% smaller files (very slow encoding)

### Processing Speed
- **Fast preset**: 2-3x faster encoding
- **Medium preset**: Balanced (default)
- **Slow preset**: 2-3x better compression

## Advanced Configuration

### Custom Profiles
```json
{
  "profiles": {
    "mobile": {
      "description": "Optimized for mobile delivery",
      "methods": ["brotli", "gzip"],
      "imageOptimization": {
        "quality": 75,
        "webp": true,
        "avif": true
      },
      "videoOptimization": {
        "h264": { "crf": 26, "preset": "fast" },
        "h265": { "crf": 30, "preset": "fast" }
      }
    }
  }
}
```

### Quality Optimization Guide
```json
{
  "imageOptimization": {
    "sharp": {
      "jpeg": {
        "quality": 85,    // High: 90-95, Standard: 80-85, Web: 75-80
        "progressive": true
      },
      "webp": {
        "quality": 80,    // Can be 5-10 points lower than JPEG
        "effort": 6       // 0=fast, 6=balanced, 9=slow
      }
    }
  },
  "videoOptimization": {
    "ffmpeg": {
      "h264": {
        "crf": 23,        // High: 18-20, Standard: 21-25, Web: 26-30
        "preset": "medium" // fast/medium/slow
      }
    }
  }
}
```

## Integration Examples

### Webpack Integration
```javascript
// webpack.config.js
const { spawn } = require('child_process');

module.exports = {
  // ... other config
  plugins: [
    {
      apply: (compiler) => {
        compiler.hooks.afterEmit.tap('CompressionPlugin', () => {
          spawn('node', ['compress.js', '-i', './dist', '-p', 'web'], {
            stdio: 'inherit'
          });
        });
      }
    }
  ]
};
```

### CI/CD Pipeline
```yaml
# .github/workflows/deploy.yml
- name: Install dependencies
  run: |
    npm install sharp inquirer
    sudo apt-get install ffmpeg

- name: Setup compression
  run: |
    echo '{"inputDir":"./dist","methods":{"enabled":["brotli","gzip"]}}' > compression-config.json

- name: Compress assets
  run: npm run compress:web
```

## CLI Options

```bash
Usage: node compress.js [options]

Options:
  -i, --input <dir>       Input directory (default: ./src)
  -o, --output <dir>      Output directory (default: ./compressed)
  -c, --config <file>     Configuration file path
  -p, --profile <name>    Use compression profile (fast|balanced|ultra|web)
      --setup             Run interactive setup wizard
      --profiles          Show available compression profiles
      --show-config       Display current configuration
      --create-sample     Create sample configuration file
      --verbose           Enable verbose output
  -h, --help              Show help message
```

## Troubleshooting

### FFmpeg Installation Issues
```bash
# Ubuntu/Debian
sudo apt-get update
sudo apt-get install ffmpeg

# macOS
brew install ffmpeg

# Windows (using Chocolatey)
choco install ffmpeg

# Verify installation
ffmpeg -version
```

### Sharp Installation Issues
```bash
# Clear cache and reinstall
npm cache clean --force
npm install sharp

# Platform-specific installation
npm install --platform=darwin --arch=arm64 sharp  # Apple Silicon
npm install --platform=linux --arch=x64 sharp    # Linux x64
```

### Video Encoding Errors
- **Codec not found**: Install FFmpeg with full codec support
- **Out of memory**: Reduce video resolution or use lower quality settings
- **Slow encoding**: Use faster presets or fewer output formats
- **Audio issues**: Check input file has audio track

### Performance Optimization
- **Use fast preset** for development builds
- **Enable only needed codecs** to reduce processing time
- **Process videos in separate step** for large batches
- **Use SSD storage** for faster I/O during processing

## System Requirements

- **Node.js** 14+ (for Sharp compatibility)
- **FFmpeg** 4.0+ (for video processing)
- **Memory**: 4GB+ recommended for video processing
- **Storage**: SSD recommended for large file sets
- **CPU**: Multi-core beneficial for parallel encoding

## License

MIT License - Feel free to use in personal and commercial projects.