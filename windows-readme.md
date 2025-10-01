# 🪟 Windows Installation Guide - Advanced Multi-Format File Compressor

Complete Windows-specific installation guide for external compression tools.

## 🎯 Quick Installation Options

### ⚡ **Option 1: Chocolatey (Recommended - 5 minutes)**

**Step 1:** Install Chocolatey package manager

```powershell
# Open PowerShell as Administrator
# Copy and paste this entire command:
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
```

**Step 2:** Install compression tools

```powershell
# Install all compression tools at once
choco install 7zip xz lz4 zstandard -y

# Optional: Install image optimization tools
choco install optipng jpegoptim -y
```

**Step 3:** Restart Command Prompt and verify

```cmd
node compress.js
# Should now show: ✓ XZ/LZ4/ZSTD/7Z are available
```

### 🔧 **Option 2: Scoop Package Manager**

```powershell
# Install Scoop
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
irm get.scoop.sh | iex

# Install tools
scoop install 7zip xz lz4 zstd
scoop install optipng jpegoptim
```

### 🐧 **Option 3: Windows Subsystem for Linux (WSL)**

If you have WSL installed:

```bash
# In WSL terminal:
sudo apt-get update
sudo apt-get install xz-utils lz4 zstd p7zip-full optipng jpegoptim

# Navigate to your Windows project:
cd /mnt/c/Users/YourName/YourProject
node compress.js
```

## 📦 Manual Installation (If package managers don't work)

### **1. 7-Zip** 
- **Download:** [7-zip.org](https://www.7-zip.org/download.html)
- **File:** `7z2301-x64.exe` (latest version, 64-bit)
- **Install:** Run installer → Default settings → Finish
- **Auto-added to PATH** ✅

### **2. XZ Utils**
- **Download:** [tukaani.org/xz](https://tukaani.org/xz/)
- **File:** `xz-5.4.4-windows.zip`
- **Extract to:** `C:\xz\`
- **Add to PATH:** `C:\xz\bin_x86-64\`

### **3. LZ4**
- **Download:** [GitHub LZ4 Releases](https://github.com/lz4/lz4/releases/latest)
- **File:** `lz4_win64_v1_9_4.zip`
- **Extract to:** `C:\lz4\`
- **Add to PATH:** `C:\lz4\`

### **4. Zstandard**
- **Download:** [GitHub Zstd Releases](https://github.com/facebook/zstd/releases/latest)
- **File:** `zstd-v1.5.5-win64.zip`
- **Extract to:** `C:\zstd\`
- **Add to PATH:** `C:\zstd\`

## 🛣️ Adding Tools to Windows PATH

### **Method 1: GUI (Recommended for beginners)**

1. **Open System Properties:**
   - Press `Win + R`
   - Type `sysdm.cpl`
   - Press Enter

2. **Access Environment Variables:**
   - Click "Environment Variables" button
   - Under "System variables", find and select "Path"
   - Click "Edit"

3. **Add Tool Paths:**
   - Click "New"
   - Add each tool path:
     - `C:\xz\bin_x86-64\`
     - `C:\lz4\`
     - `C:\zstd\`
   - Click OK on all dialogs

4. **Restart Command Prompt** (important!)

### **Method 2: PowerShell (Advanced users)**

```powershell
# Run as Administrator
$env:PATH += ";C:\xz\bin_x86-64;C:\lz4;C:\zstd"

# Make permanent
[Environment]::SetEnvironmentVariable("PATH", $env:PATH, [EnvironmentVariableTarget]::Machine)
```

### **Method 3: Command Prompt**

```cmd
# Temporary (current session only)
set PATH=%PATH%;C:\xz\bin_x86-64;C:\lz4;C:\zstd

# Permanent
setx PATH "%PATH%;C:\xz\bin_x86-64;C:\lz4;C:\zstd" /M
```

## ✅ Verification

### **Create Verification Script**

Save as `check-tools.bat`:

```batch
@echo off
echo 🗜️ Checking Compression Tools Installation
echo ==========================================
echo.

echo [1/4] Testing 7-Zip...
7z > nul 2>&1 && (
    echo ✅ 7-Zip: INSTALLED
    7z | findstr "7-Zip"
) || echo ❌ 7-Zip: NOT FOUND

echo.
echo [2/4] Testing XZ Utils...
xz --version > nul 2>&1 && (
    echo ✅ XZ Utils: INSTALLED
    xz --version 2>&1 | findstr "xz"
) || echo ❌ XZ Utils: NOT FOUND

echo.
echo [3/4] Testing LZ4...
lz4 --version > nul 2>&1 && (
    echo ✅ LZ4: INSTALLED
    lz4 --version 2>&1 | findstr "lz4"
) || echo ❌ LZ4: NOT FOUND

echo.
echo [4/4] Testing Zstandard...
zstd --version > nul 2>&1 && (
    echo ✅ Zstandard: INSTALLED
    zstd --version 2>&1 | findstr "zstd"
) || echo ❌ Zstandard: NOT FOUND

echo.
echo ==========================================
echo 🎯 Testing Node.js Compressor...
echo.
node compress.js --show-config
echo.
echo ✅ Installation check complete!
pause
```

### **Manual Verification**

Open Command Prompt and test each tool:

```cmd
7z
# Should show: 7-Zip version info

xz --version
# Should show: xz (XZ Utils) 5.4.4

lz4 --version
# Should show: LZ4 command line interface

zstd --version
# Should show: zstd command line interface
```

## 🚨 Troubleshooting

### **❌ "Command not found" errors**

**Cause:** Tool not in PATH or Command Prompt not restarted

**Solutions:**
1. **Restart Command Prompt** after PATH changes
2. **Check PATH:** `echo %PATH%` and verify tool directories are listed
3. **Test direct path:** `C:\xz\bin_x86-64\xz --version`
4. **Reinstall with Chocolatey** (easiest fix)

### **❌ "Access denied" during installation**

**Cause:** Insufficient permissions

**Solutions:**
1. **Run PowerShell/CMD as Administrator**
2. **Use Chocolatey** (handles permissions automatically)
3. **Install to user directory** instead of Program Files

### **❌ Tools install but compressor still shows "not available"**

**Cause:** Node.js can't find the tools

**Solutions:**
1. **Restart your terminal** after installation
2. **Check Node.js PATH:** In Node.js, run `console.log(process.env.PATH)`
3. **Use full paths in config** (advanced)

### **❌ Chocolatey installation fails**

**Solutions:**
1. **Run PowerShell as Administrator**
2. **Check execution policy:** `Get-ExecutionPolicy` (should allow scripts)
3. **Try Scoop instead**
4. **Use manual installation**

## 🎯 Expected Results

After successful installation, running `node compress.js` should show:

```
🗜️ Advanced Multi-Format File Compressor v2.0
================================================

✅ XZ is available
✅ LZ4 is available
✅ ZSTD is available
✅ 7Z is available

📁 Input Directory: C:\Users\YourName\project\public
📁 Output Directory: C:\Users\YourName\project\compressed
🗜️ Enabled Methods: GZIP, BROTLI, DEFLATE, LZMA, LZ4, ZSTD, SEVENZIP
```

Instead of:
```
✗ LZ4 is not available
✗ ZSTD is not available
✗ 7Z is not available
```

## 📝 Windows-Specific Tips

### **💡 Best Practices:**

1. **Use Chocolatey** - It's the easiest and most reliable method
2. **Install to Program Files** - Standard Windows practice
3. **Always restart Command Prompt** after PATH changes
4. **Run as Administrator** when installing
5. **Use PowerShell** instead of Command Prompt for modern features

### **🔧 Advanced Configuration:**

Create `compression-tools.bat` for easy management:

```batch
@echo off
echo Setting up compression tools environment...
set PATH=%PATH%;C:\xz\bin_x86-64;C:\lz4;C:\zstd;C:\7-Zip

echo ✅ Compression tools ready!
echo Available commands: xz, lz4, zstd, 7z
echo.
cmd /k
```

### **🚀 Integration with IDE:**

For **VS Code** users, add to workspace settings:

```json
{
  "terminal.integrated.env.windows": {
    "PATH": "${env:PATH};C:\\xz\\bin_x86-64;C:\\lz4;C:\\zstd"
  }
}
```

## 🎊 Success! What's Next?

Once all tools are installed:

1. **Run the compressor:** `node compress.js`
2. **Try different profiles:** `node compress.js -p ultra`
3. **Check compression ratios** with your actual files
4. **Set up automated compression** in your build process

**Happy Compressing on Windows!** 🪟🗜️✨