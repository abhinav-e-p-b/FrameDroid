# FrameDroid — Full FFmpeg GUI for Android

> Working name `FrameDroid` (rename freely — e.g. Framely, Kutty, ClipForge). This prompt merges your original **Splitix** split-app spec with the full conversion feature set of **[66HEX/frame](https://github.com/66HEX/frame)** (a Tauri/Rust/Svelte FFmpeg GUI for desktop), rebuilt as a **native offline Android app**. Everything Frame does with sidecar FFmpeg binaries on desktop, this app should do with an on-device FFmpeg build — video/audio/image conversion, encoder control, presets, AI upscaling — plus the original split-by-time/parts/size workflow.

Give this whole document to your coding agent (Antigravity) as the system/task prompt. Sections marked **⚠ CRITICAL — READ FIRST** contain constraints that change the architecture; don't let the agent skip them.

---

## ⚠ CRITICAL — READ FIRST: FFmpeg-on-Android reality check (2026)

The original prompt assumed **FFmpegKit React Native** (`ffmpeg-kit-react-native` / `react-native-ffmpeg`). Both are **officially retired and unmaintained** — the maintainer archived them in 2025 and removed prebuilt binaries from active distribution. Any prompt that just says "use FFmpegKit" will cause the agent to `npm install` a dead package and fail at build time. Pick **one** of these paths explicitly and tell the agent which one:

| Option | Description | Trade-off |
|---|---|---|
| **A. Self-built NDK `.so` (recommended)** | Cross-compile FFmpeg (and x264/x265/libvpx/opus/etc. as needed) to Android `.so` libraries yourself via NDK, bundle them in `android/app/src/main/jniLibs/`, and call them through a thin JNI/C bridge exposed as a Turbo/Native Module. Full control, no dead dependency. | You (or the agent) must maintain the build scripts (`android.sh`-style, same approach `ffmpeg-kit` used internally) and re-run them per architecture (`arm64-v8a`, `armeabi-v7a`, `x86_64`). |
| **B. Community fork of ffmpeg-kit** | Pin a maintained fork (e.g. a `.aar` republished on GitHub Releases/JitPack, or `ffmpeg-kit-react-native` pointed at a forked repo/tag) instead of the archived npm package. | Depends on a third party keeping the fork alive; verify it's still updated before committing. |
| **C. MediaCodec-first, FFmpeg-light** | Use Android's built-in `MediaCodec`/`MediaMuxer`/`MediaExtractor` (via a small native module) for hardware-accelerated encode/decode and container remux, and only shell out to a minimal FFmpeg build for filters FFmpeg does uniquely well (scaling algorithms, filter graphs, GIF palettegen, audio resampling). | Less "one engine to rule everything," more native Android code, but future-proof and avoids GPL binary bloat. |

**Default recommendation:** Option A for parity with Frame's feature list (it needs full libx264/libx265/libvpx/libsvtav1/opus/flac support, which MediaCodec alone can't guarantee across devices). Tell the agent to build FFmpeg with `--enable-gpl --enable-libx264 --enable-libx265 --enable-libvpx --enable-libopus --enable-libmp3lame --enable-libwebp` at minimum, matching Frame's encoder list below. Note this makes the FFmpeg `.so` **GPLv3-licensed** (same as Frame itself) — the app's own source must then be GPL-compatible or you keep FFmpeg as a separate dynamically-loaded component with clear attribution; this is a licensing decision to make consciously, not something to leave to the agent.

Also tell the agent explicitly: **NOT Expo Go** (native modules required) — use an **Expo Development Build** or bail out of Expo entirely to bare React Native / Kotlin+Compose if JNI integration gets painful. Give the agent permission to recommend bare RN if Expo's module system fights the JNI bridge.

---

## PROJECT OVERVIEW

FrameDroid is a **fully offline, on-device media conversion and splitting app for Android**, modeled on Frame's feature set but touch-first and mobile-native. Users pick any local video, audio, or image file and:

- Convert it to a different container/codec with full control over encoder, bitrate/CRF, resolution, and framerate (Frame's core use case), **or**
- Split a video into two or more parts by count, duration, size, or custom markers (Splitix's original use case).

All FFmpeg/MediaCodec complexity — commands, flags, logs, filter graphs — must stay hidden behind a native-feeling UI. No terminal, no raw FFmpeg output shown to the user (advanced/debug users can optionally expand a collapsed "technical log," off by default). No cloud, no accounts, no analytics, no network calls of any kind — the manifest should not request `INTERNET` unless you add optional crash reporting the user can opt out of.

---

## CORE FEATURES

### Carried over from Splitix (splitting)
- Pick a video from device storage (Storage Access Framework, not raw file paths — see Android specifics below)
- Read metadata: filename, duration, resolution, codec, file size, frame rate, bitrate, audio channels
- Auto-generated thumbnail + scrubbable preview
- Split modes: two equal halves · N equal parts · every X minutes/seconds · custom timeline markers (drag to add/remove) · max output file size (computes cut points from target size)
- Save outputs, live progress, cancel mid-job, completion screen, open output folder, share sheet

### New, from Frame's feature set (conversion)
- **Media types:** Video, Audio, Image — same file picker flow, mode auto-detected from MIME type
- **Output containers:** `mp4`, `mkv`, `webm`, `mov`, `gif` (video) · `mp3`, `m4a`, `wav`, `flac` (audio) · `png`, `jpg`, `webp`, `bmp`, `tiff` (image)
- **Video encoders:** `libx264` (H.264), `libx265` (H.265/HEVC), `libvpx-vp9` (VP9), `libsvtav1` (AV1) — plus **hardware-accelerated encode via Android `MediaCodec`** where the device supports it (this replaces Frame's desktop-only `videotoolbox`/`nvenc` paths; expose it as an "Hardware acceleration (faster, may vary by device)" toggle rather than naming codecs)
- **Audio encoders:** `aac`, `libopus`, `libmp3lame`, `flac`, `alac`, `pcm_s16le`
- **Image encoders:** `png`, `mjpeg`, `libwebp`, `bmp`, `tiff`
- **Bitrate control:** CRF (quality-based) or target bitrate (kbps) — present as a simple "Quality vs. Size" slider with an "Advanced" expander for the raw number
- **Scaling/resolution:** presets (Original, 1080p, 720p, 480p) + custom, with algorithm choice hidden behind an "Quality" setting (bicubic default) unless the user opens advanced options
- **Metadata probing:** on-device `ffprobe` equivalent (or `MediaMetadataRetriever` for the common cases, falling back to ffprobe for anything it can't read) — codec, duration, bitrate, channel layout, HDR flag
- **Presets:** user-saved conversion profiles (name, format, encoder, bitrate, resolution) persisted locally (MMKV), so a user can tap "Instagram Reel" or "Podcast MP3" instead of reconfiguring every time
- **AI upscaling (optional/stretch):** Frame bundles Real-ESRGAN (x2/x4) via a sidecar binary. On Android this means a bundled NCNN/ONNX-runtime build of Real-ESRGAN (mobile-friendly) — flag this as **Phase 2**, since it adds a large binary (~tens of MB) and meaningful processing time on-device; don't block v1 on it.
- **Concurrent job queue:** Frame limits concurrent FFmpeg processes to 2 by default on desktop. On Android, **default to 1 concurrent job** given thermal/battery constraints on phones, with an advanced setting to raise it on high-end devices.
- **Real-time progress:** parse FFmpeg's `stderr`/progress-pipe output (same mechanism Frame uses) to drive the circular progress UI — never show raw stderr to the user by default.

---

## TECH STACK

- React Native (bare, or Expo **Development Build** — see FFmpeg integration note above; do not use Expo Go)
- TypeScript (strict mode)
- Expo Router (if staying on Expo) or React Navigation (if bare)
- React Native Reanimated + Gesture Handler (timeline scrubbing, marker dragging)
- React Native Skia (optional, for custom timeline/waveform rendering)
- React Native MMKV (presets, recent files, settings — synchronous, fast)
- Storage Access Framework via `expo-document-picker` / `expo-media-library` (see Android storage section)
- JNI/native module bridging to FFmpeg `.so` (Option A/B/C above) — this is the piece the original prompt was missing entirely
- `WorkManager`-backed foreground service for long-running/background jobs (native Android piece, not pure JS)

---

## ANDROID-SPECIFIC REQUIREMENTS (missing from the original prompt)

This is the section your original Splitix prompt didn't cover at all, and it's the difference between a spec an agent can actually ship and one that stalls at "how do I even read a video file."

### Storage & permissions
- Target **scoped storage** (Android 10+ default, mandatory on 11+): no raw file-path access outside app-private storage.
- Use `ACTION_OPEN_DOCUMENT` / Storage Access Framework (via `expo-document-picker`) to let the user pick source files — you get a **content URI**, not a path. FFmpeg/JNI calls typically need a file descriptor or a copied local path; document that the app must either (a) resolve the content URI to a `ParcelFileDescriptor` and pass `pipe:` / `/proc/self/fd/N`-style input to FFmpeg, or (b) copy the source into app cache first (simpler, costs disk + time for large files — pick this for v1, document (a) as an optimization).
- Runtime permissions on Android 13+ (`READ_MEDIA_VIDEO`, `READ_MEDIA_AUDIO`, `READ_MEDIA_IMAGES`) instead of the old blanket `READ_EXTERNAL_STORAGE`. Do **not** request `MANAGE_EXTERNAL_STORAGE` (Play Store restricts this to file-manager-class apps and will reject the app otherwise).
- Write outputs via `MediaStore` API (`MediaStore.Video.Media`, etc.) so files show up in the user's gallery/file manager without extra permissions, or into the app's own `getExternalFilesDir()` if you want them app-scoped — decide and be consistent; expose the choice as a Settings > Output Location option.

### Background processing
- FFmpeg jobs on multi-GB files can run well past what Android allows for a plain background JS thread. Wrap long-running conversions in a **Foreground Service** with a persistent notification showing progress and a cancel action — this is required for the app not to be killed mid-job, and it's what makes "processing" survive the user switching apps.
- Use `WorkManager` (or the foreground service directly) rather than a bare JS `setInterval`/promise chain for anything over a few seconds.

### Hardware & OS constraints
- **16 KB memory page size support**: Google Play requires new/updated apps to support 16 KB page sizes (Android 15+ devices) as of late 2025 — any native `.so` (your FFmpeg build included) must be compiled/aligned for this, or Play Store submission will fail. Flag this explicitly to the agent when it builds the NDK binaries.
- Declare `android:largeHeap="true"` cautiously (helps with 4K/HDR buffers but isn't a substitute for proper streaming I/O) and never load a full file into memory — read/write via streams/pipes only, matching the original prompt's "never load entire file into RAM" requirement.
- Respect Doze/App Standby: a foreground service with a notification is the correct way to keep a job alive; don't try to fight Doze with wake locks alone.

### Distribution
- GPL-licensed FFmpeg build (see the CRITICAL section) is fine to ship on Google Play, but you must include license/attribution (Settings > About > Licenses, which the original prompt already asked for — good) and, if you modify FFmpeg source, be prepared to offer it per GPLv3.
- No `INTERNET` permission unless you add optional, user-consented crash reporting — keep the "no cloud, no accounts, no analytics" promise enforceable at the manifest level, not just in copy.

---

## DESIGN LANGUAGE

Same as your original — Material Design 3 / Apple HIG-inspired, dark-first with light mode, generous touch targets, minimal chrome. Extend the screen list below to cover conversion alongside splitting; the two flows share the picker/metadata/processing/success screens and diverge only at the configuration step.

**Color palette** (unchanged): Background `#0B0F14` · Surface `#161B22` · Primary `#00E676` · Accent `#64FFDA` · Text `#FFFFFF` · Secondary text `#9AA4B2`

---

## SCREEN LIST

1. **Splash** — animated logo, branding
2. **Home** — app title, "Select Media" button, Recent Files, Quick Actions (Split / Convert / Presets), History
3. **Media Details** — thumbnail, filename, resolution, duration, size, codec, framerate, bitrate; buttons: **Split**, **Convert**, Back
4. **Split Configuration** (from Splitix) — segmented control for Half / Equal Parts / Duration / Timeline, slider, animated timeline, live timestamp, estimated output count, storage estimate, output location picker
5. **Convert Configuration** (new) — format picker (grouped by Video/Audio/Image), encoder auto-selected per format with an "Advanced" expander to override, quality/size slider (CRF vs bitrate hidden behind plain language), resolution presets, presets dropdown ("My Presets" + save-as-preset), estimated output size
6. **Processing** — circular progress, percentage, current task label ("Encoding video…", "Muxing audio…"), remaining time estimate, cancel button, persistent notification mirror (since this is now a foreground service)
7. **Success** — success animation, generated file(s) list, Open Folder, Share, Done
8. **Presets** (new) — list of saved conversion profiles, create/edit/delete
9. **Settings** — theme, language, default output location, concurrent job limit (advanced), delete cache, about, licenses

---

## VIDEO PLAYER & TIMELINE

Unchanged from the original prompt: embedded preview player (play/pause/seek/zoom, frame stepping where possible), interactive timeline with draggable split markers, snap-to-second, zoom/scroll, multiple markers. For the Convert flow this timeline isn't needed — reuse the player component for preview only.

---

## FFMPEG/CONVERSION SERVICE ARCHITECTURE

Keep the layered abstraction from the original prompt, extended to cover both flows and the native bridge:

```
UI (screens/components)
   ↓
MediaService          — orchestrates picking, metadata, output resolution
   ↓
SplitService  |  ConvertService   — build a job spec (mode, params) — NOT ffmpeg args
   ↓
JobQueueService        — foreground-service-backed queue, 1 concurrent job by default
   ↓
FFmpegBridge (native module) — translates a job spec into the actual FFmpeg command/filter graph, runs it via JNI, streams progress back
   ↓
FFmpeg .so (NDK build)  /  MediaCodec (hardware path)
```

UI and even `SplitService`/`ConvertService` should never construct raw FFmpeg command strings — that stays entirely inside `FFmpegBridge`, which is the one place that needs updating if you ever swap Option A/B/C from the CRITICAL section.

Required capabilities at the bridge layer: copy mode (stream copy, no re-encode, for splits that land on keyframes) vs. accurate mode (re-encode for frame-accurate cuts), background/foreground-service execution, structured error recovery, and cancellation that actually kills the native process (not just stops listening to it).

---

## PERFORMANCE

Same targets as the original: 4K, HDR, HEVC, H.264, files up to 20GB+, streaming I/O only, no full-file memory loads. Add: test on a mid-range device (not just a flagship emulator) since encode speed and thermal throttling are the realistic bottleneck on phones, not RAM.

---

## FILE STRUCTURE

```
src/
  components/
  screens/
  services/        # MediaService, SplitService, ConvertService, JobQueueService
  native/          # JNI bridge TS interface + Android/Kotlin/C++ side
  hooks/
  utils/
  theme/
  assets/
  types/
  constants/
  navigation/
android/
  app/src/main/jniLibs/     # prebuilt FFmpeg .so per ABI
  app/src/main/cpp/         # JNI bridge C/C++ if hand-rolled
```

---

## CODE QUALITY, ACCESSIBILITY, ERROR HANDLING, OUTPUT NAMING

Unchanged from the original prompt — strict TypeScript, SOLID, no duplication, proper loading/empty/error states, permission handling, large touch targets, screen reader labels, dynamic font sizes, haptics. Error cases to handle explicitly: permission denied, corrupted/unreadable source, unsupported codec, low storage (pre-flight check against estimated output size before starting the job), FFmpeg/native process failure, cancellation, **and** foreground-service killed by OS (recover or clearly fail the job on next app open). Output filenames auto-increment (`Movie_Part1.mp4`, `Movie (converted).mp4`, etc.) and never overwrite existing files.

---

## FUTURE-READY

Original list still applies (compression, format conversion — now mostly pulled forward into v1 via Frame's feature set —, audio extraction, merge, GIF, trim, crop, rotate, subtitles, metadata editing) plus, from Frame specifically: **AI upscaling (Phase 2)**, **preset sharing/export**, and **hardware-accelerated encode as a first-class toggle** rather than an afterthought.

---

## TESTING

Unit tests (services, job-spec builders), integration tests (native bridge round-trip on at least one real device per ABI), error-path tests (each error case above), and performance tests on a large (multi-GB, 4K) sample file specifically — desktop Frame doesn't have to worry about thermal throttling or OOM-killer behavior the way a phone does, so include a "long-run stability" test that runs a big conversion with the app backgrounded.

---

## DELIVERABLES

Same ten items as the original prompt, plus:

11. Documented decision + working implementation for **which FFmpeg-integration option (A/B/C)** was used, including the exact NDK build flags/encoder list if Option A
12. `android/` native module source (JNI bridge) alongside the RN/TS layer — not just JS-side stubs
13. README section on **16 KB page-size compliance** and how the `.so` files were built/verified for it

Do not generate placeholder implementations. Implement complete working code wherever possible. If native configuration is required (NDK toolchain, `.so` builds, Gradle/CMake wiring), document every setup step clearly enough that someone without prior NDK experience can follow it. Work feature by feature — get the Convert flow's simplest path (one format, one encoder, software-only) fully working end-to-end before adding hardware acceleration, presets, or AI upscaling.
