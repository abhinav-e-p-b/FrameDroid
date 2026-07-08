// ============================================================
// FrameDroid — Shared TypeScript Types
// ============================================================

// ─── Media Types ─────────────────────────────────────────────

export type MediaKind = 'video' | 'audio' | 'image';

export interface AudioTrack {
  index: number;
  codec: string;
  channels: string;
  language?: string;
  label?: string;
  bitrateKbps?: number;
  sampleRate?: string;
}

export interface SubtitleTrack {
  index: number;
  codec: string;
  language?: string;
  label?: string;
}

export interface ProbeMetadata {
  mediaKind: MediaKind;
  duration?: string;       // "HH:MM:SS.ms"
  durationSeconds?: number;
  bitrate?: string;        // e.g. "5000 kb/s"
  videoCodec?: string;
  audioCodec?: string;
  resolution?: string;     // "1920x1080"
  frameRate?: number;
  width?: number;
  height?: number;
  videoBitrateKbps?: number;
  audioTracks: AudioTrack[];
  subtitleTracks: SubtitleTrack[];
  pixelFormat?: string;
  colorSpace?: string;
  colorRange?: string;
  colorPrimaries?: string;
  profile?: string;
  isHDR?: boolean;
}

export interface SourceFile {
  uri: string;            // content URI from SAF
  name: string;
  size: number;           // bytes
  mimeType: string;
  localCachePath?: string; // path after copy to app cache
  metadata?: ProbeMetadata;
  thumbnailUri?: string;
}

// ─── Conversion Config ───────────────────────────────────────

export type VideoContainer = 'mp4' | 'mkv' | 'webm' | 'mov' | 'gif';
export type AudioContainer = 'mp3' | 'm4a' | 'wav' | 'flac';
export type ImageContainer = 'png' | 'jpg' | 'webp' | 'bmp' | 'tiff';
export type OutputContainer = VideoContainer | AudioContainer | ImageContainer;

export type VideoEncoder =
  | 'libx264'
  | 'libx265'
  | 'libvpx-vp9'
  | 'libsvtav1'
  | 'h264_mediacodec'
  | 'hevc_mediacodec';

export type AudioEncoder =
  | 'aac'
  | 'libopus'
  | 'libmp3lame'
  | 'flac'
  | 'alac'
  | 'pcm_s16le';

export type ImageEncoder = 'png' | 'mjpeg' | 'libwebp' | 'bmp' | 'tiff';

export type ResolutionPreset = 'original' | '2160p' | '1080p' | '720p' | '480p' | '360p' | 'custom';
export type ScalingAlgorithm = 'bicubic' | 'bilinear' | 'lanczos' | 'neighbor';

export interface ConversionConfig {
  container: OutputContainer;
  videoCodec?: VideoEncoder;
  audioCodec?: AudioEncoder;
  imageCodec?: ImageEncoder;
  videoBitrateMode: 'crf' | 'bitrate';
  crf: number;                   // 0–51 for x264/x265
  videoBitrateKbps: number;
  audioBitrateKbps: number;
  resolution: ResolutionPreset;
  customWidth?: number;
  customHeight?: number;
  scalingAlgorithm: ScalingAlgorithm;
  fps: 'original' | '15' | '24' | '25' | '30' | '50' | '60';
  useHardwareAcceleration: boolean;
  // image specific
  jpegQuality?: number;           // 1–100
  webpLossless?: boolean;
  webpQuality?: number;
  pngCompression?: number;        // 0–9
  // GIF specific
  gifColors?: number;
  gifDither?: string;
  gifLoop?: number;
}

// ─── Presets ─────────────────────────────────────────────────

export interface ConversionPreset {
  id: string;
  name: string;
  description?: string;
  config: ConversionConfig;
  createdAt: number;
  isBuiltIn?: boolean;
}

// ─── Split Config ────────────────────────────────────────────

export type SplitMode =
  | 'halves'
  | 'equal-parts'
  | 'duration'
  | 'markers'
  | 'size';

export interface SplitMarker {
  id: string;
  timeSeconds: number;
}

export interface SplitConfig {
  mode: SplitMode;
  // equal-parts
  numberOfParts?: number;
  // duration
  chunkDurationSeconds?: number;
  // markers
  markers?: SplitMarker[];
  // size
  maxSizeBytes?: number;
  // output
  useStreamCopy: boolean;       // fast, keyframe-accurate
  outputLocation: string;       // directory URI
}

// ─── Job System ──────────────────────────────────────────────

export type JobType = 'convert' | 'split';
export type JobStatus = 'queued' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface BaseJob {
  id: string;
  type: JobType;
  sourceFile: SourceFile;
  status: JobStatus;
  progress: number;           // 0–1
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  errorMessage?: string;
  outputFiles?: OutputFile[];
  currentTask?: string;       // e.g. "Encoding video…"
  estimatedTimeRemainingSeconds?: number;
}

export interface ConvertJob extends BaseJob {
  type: 'convert';
  config: ConversionConfig;
}

export interface SplitJob extends BaseJob {
  type: 'split';
  config: SplitConfig;
}

export type Job = ConvertJob | SplitJob;

export interface OutputFile {
  uri: string;
  name: string;
  size: number;
  mimeType: string;
}

// ─── FFmpeg Bridge ───────────────────────────────────────────

export interface FFmpegJobSpec {
  jobId: string;
  type: JobType;
  inputPath: string;             // resolved local path (after SAF copy)
  outputPath: string;
  ffmpegArgs: string[];          // built by bridge, never by UI
  progressPipeEnabled: boolean;
  durationSeconds?: number;
}

export interface FFmpegProgress {
  jobId: string;
  progress: number;             // 0–1
  currentTask: string;
  estimatedSecondsRemaining?: number;
}

export interface FFmpegResult {
  jobId: string;
  success: boolean;
  outputPath?: string;
  error?: string;
  durationMs: number;
}

// ─── Settings ────────────────────────────────────────────────

export type OutputLocation = 'gallery' | 'app-files' | 'custom';
export type AppTheme = 'dark' | 'light' | 'system';

export interface AppSettings {
  theme: AppTheme;
  outputLocation: OutputLocation;
  customOutputPath?: string;
  maxConcurrentJobs: number;   // 1–3
  defaultHardwareAcceleration: boolean;
  showTechnicalLog: boolean;
  analyticsEnabled: boolean;   // off by default, user-opt-in only
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  outputLocation: 'gallery',
  maxConcurrentJobs: 1,
  defaultHardwareAcceleration: true,
  showTechnicalLog: false,
  analyticsEnabled: false,
};

// ─── Navigation ──────────────────────────────────────────────

export type RootStackParamList = {
  Splash: undefined;
  Home: undefined;
  MediaDetails: {sourceFile: SourceFile};
  SplitConfig: {sourceFile: SourceFile};
  ConvertConfig: {sourceFile: SourceFile};
  Processing: {jobId: string};
  Success: {jobId: string};
  Presets: undefined;
  Settings: undefined;
};
