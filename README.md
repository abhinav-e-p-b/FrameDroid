# FrameDroid

**FrameDroid** is a fully offline, on-device media conversion and splitting app for Android. It brings the full feature set of [Frame](https://github.com/66HEX/frame) (a desktop FFmpeg GUI) to Android — video/audio/image conversion with encoder control, presets, split workflows, and hardware acceleration — all without any cloud, accounts, or analytics.

> 🔒 **Privacy first**: The `INTERNET` permission is intentionally absent from the manifest. No data leaves your device.

---

## Features

### Media Conversion (from Frame)
- **Video → Video**: H.264, H.265/HEVC, VP9, AV1, MP4, MKV, WebM, MOV, GIF
- **Video/Audio → Audio**: MP3 (LAME), AAC, Opus, FLAC, WAV, ALAC
- **Video → Image**: PNG, JPEG, WebP, BMP, TIFF
- **Encoder control**: CRF (quality) or target bitrate mode
- **Resolution presets**: 4K, 1080p, 720p, 480p, 360p, or custom
- **Hardware acceleration toggle**: Uses Android MediaCodec (H.264/H.265) when available
- **Presets system**: Save conversion profiles (Instagram Reel, Podcast MP3, Discord GIF, etc.)
- **Real-time progress**: Parses FFmpeg stderr for live updates

### Video Splitting (from Splitix)
- **Split modes**: Two halves · N equal parts · By duration · Custom timeline markers · Max file size
- **Fast split (stream copy)**: Keyframe-accurate, near-instant
- **Accurate split (re-encode)**: Frame-accurate using libx264

### Platform
- Fully offline — no network calls
- Storage Access Framework (SAF) — no raw file path assumptions
- Foreground service + WakeLock — survives app backgrounding
- MediaStore API — outputs appear in gallery/file manager
- Pre-flight disk space check before starting any job

---

## Architecture

```
UI Screens
   ↓
MediaService (file picking, metadata)
   ↓
SplitService  |  ConvertService   ← builds job spec (never FFmpeg args)
   ↓
JobQueueService (foreground service backed, 1 concurrent job default)
   ↓
FFmpegBridge (TS) → FFmpegModule.kt (JNI) → FFmpeg .so / MediaCodec
                  → StorageBridge (TS) → StorageModule.kt (SAF/MediaStore)
```

**Key rule**: Only `FFmpegBridge.ts` constructs FFmpeg argument arrays. UI and services work with typed job specs.

---

## FFmpeg Integration — Option A (NDK Build)

As documented in the build prompt, this app uses **Option A**: self-built NDK `.so` libraries.

### Building FFmpeg for Android (ARM64)

```bash
# Prerequisites: Android NDK r26+ installed
# Set NDK path:
export ANDROID_NDK_HOME=/path/to/ndk

# Build script (run from project root):
./scripts/build-ffmpeg.sh arm64-v8a

# This produces:
# android/app/src/main/jniLibs/arm64-v8a/libffmpeg.so
# android/app/src/main/jniLibs/armeabi-v7a/libffmpeg.so
# android/app/src/main/jniLibs/x86_64/libffmpeg.so
```

### Minimum FFmpeg build flags

```bash
./configure \
  --enable-gpl \
  --enable-libx264 \
  --enable-libx265 \
  --enable-libvpx \
  --enable-libopus \
  --enable-libmp3lame \
  --enable-libwebp \
  --enable-libsvtav1 \
  --disable-doc \
  --disable-programs \
  --enable-small \
  --cross-prefix=$NDK_TOOLCHAIN/bin/aarch64-linux-android- \
  --arch=aarch64 \
  --cpu=armv8-a \
  --target-os=android \
  --enable-shared \
  --disable-static \
  --enable-jni \
  --enable-mediacodec
```

### 16 KB Page Size Compliance (Android 15+ / Google Play)

Google Play requires native `.so` files to support 16 KB memory page sizes for new/updated apps targeting Android 15+.

Requirements:
1. Compile FFmpeg with `-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON`
2. Link with `-Wl,-z,max-page-size=16384`
3. The `build.gradle` already sets `useLegacyPackaging false` (required)
4. Verify with: `readelf -l libffmpeg.so | grep -i "LOAD.*0x"` — all LOAD segments must be 16 KB aligned

The `android/app/build.gradle` already passes `-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON` to CMake.

### Temporary Development Setup

For development without a compiled FFmpeg, the `FFmpegModule.kt` falls back to a system `ffmpeg` binary if the bundled `.so` is absent. On a rooted device or emulator with FFmpeg installed:

```bash
adb push /path/to/ffmpeg /data/local/tmp/ffmpeg
adb shell chmod 755 /data/local/tmp/ffmpeg
```

Then copy to app private files:
```bash
adb shell "cp /data/local/tmp/ffmpeg /data/data/com.framedroid/files/ffmpeg"
```

---

## Project Structure

```
FrameDroid/
├── App.tsx                          # Entry point
├── src/
│   ├── types/index.ts               # All TypeScript types
│   ├── theme/index.ts               # Design system tokens
│   ├── constants/mediaRules.ts      # Format/codec/MIME rules
│   ├── navigation/AppNavigator.tsx  # React Navigation stack
│   ├── screens/
│   │   ├── SplashScreen.tsx         # Animated logo
│   │   ├── HomeScreen.tsx           # Main hub
│   │   ├── MediaDetailsScreen.tsx   # File metadata + action chooser
│   │   ├── SplitConfigScreen.tsx    # Split mode configuration
│   │   ├── ConvertConfigScreen.tsx  # Conversion configuration
│   │   ├── ProcessingScreen.tsx     # Live progress ring
│   │   ├── SuccessScreen.tsx        # Completion + share
│   │   ├── PresetsScreen.tsx        # Saved conversion profiles
│   │   └── SettingsScreen.tsx       # App settings
│   ├── services/
│   │   ├── FFmpegBridge.ts          # ONLY place FFmpeg args are built
│   │   ├── StorageBridge.ts         # SAF + MediaStore TS interface
│   │   ├── ConvertService.ts        # Conversion pipeline
│   │   ├── SplitService.ts          # Split pipeline + segment math
│   │   └── PresetsService.ts        # MMKV-backed preset CRUD
│   └── utils/
│       └── filePicker.ts            # SAF file picker + permissions
├── android/
│   └── app/src/main/java/com/framedroid/
│       ├── MainApplication.kt       # Registers native packages
│       ├── ffmpeg/
│       │   ├── FFmpegModule.kt      # Native module: executeJob, cancelJob, probeFile
│       │   ├── FFmpegPackage.kt     # ReactPackage registration
│       │   └── FFmpegForegroundService.kt  # Background processing service
│       └── storage/
│           ├── StorageModule.kt     # copyToCache, saveToMediaStore
│           └── StoragePackage.kt   # ReactPackage registration
```

---

## Setup & Development

### Prerequisites
- Node.js ≥ 22
- Android Studio + JDK 17
- Android NDK r26+ (for FFmpeg build)
- Android emulator or physical device (API 29+)

### Install
```bash
cd FrameDroid
npm install
```

### Run on Android
```bash
npx react-native run-android
```

### Add FFmpeg binaries
Place your compiled `.so` files in:
```
android/app/src/main/jniLibs/
  arm64-v8a/libffmpeg.so
  armeabi-v7a/libffmpeg.so
  x86_64/libffmpeg.so
```

---

## Design

- **Color palette**: Background `#0B0F14` · Surface `#161B22` · Primary `#00E676` · Accent `#64FFDA`
- **Dark-first** with Material Design 3 influence
- Large touch targets (min 44px, WCAG compliant)
- Animated splash screen, progress rings, success animations

---

## Licensing

- FrameDroid source code: MIT
- FFmpeg (bundled `.so`): **GPLv3** — you must provide FFmpeg source attribution (Settings → About → FFmpeg License)
- If you modify FFmpeg source, you must offer it under GPLv3

---

## Roadmap (Phase 2)

- [ ] AI upscaling via NCNN/Real-ESRGAN mobile model
- [ ] WorkManager-backed job queue (true background resilience)
- [ ] Interactive timeline with draggable split markers (Reanimated + Skia)
- [ ] Audio waveform visualization (Skia)
- [ ] Trim / crop / rotate filters
- [ ] Subtitle burn-in
- [ ] Metadata editor
- [ ] Preset import/export
- [ ] Hardware AV1 encode (MediaCodec AV1 on newer devices)

---

## Credits

- [Frame](https://github.com/66HEX/frame) by 66HEX — desktop FFmpeg GUI that inspired this app's feature set
- [FFmpeg](https://ffmpeg.org) — the engine powering all media processing
- React Native ecosystem
