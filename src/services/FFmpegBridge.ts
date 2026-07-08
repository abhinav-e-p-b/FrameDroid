/**
 * FFmpegBridge — TypeScript interface to the Android native FFmpegModule.
 *
 * This is the ONLY place in the codebase where FFmpeg arguments are constructed.
 * UI layers and services produce a JobSpec; this bridge translates it into
 * the exact FFmpeg command that runs on-device.
 *
 * Architecture:
 *   UI screens → SplitService | ConvertService → JobQueueService
 *                                                     ↓
 *                                               FFmpegBridge (this file)
 *                                                     ↓
 *                                           FFmpegModule.kt (Kotlin native)
 *                                                     ↓
 *                                          FFmpeg .so / system binary
 */

import {NativeModules, NativeEventEmitter, Platform} from 'react-native';
import type {
  ConversionConfig,
  SplitConfig,
  SplitMarker,
  FFmpegProgress,
  FFmpegResult,
  MediaKind,
  ProbeMetadata,
} from '../types';

const {FFmpegModule, StorageModule} = NativeModules;

if (!FFmpegModule && Platform.OS === 'android') {
  console.warn(
    '[FFmpegBridge] FFmpegModule native module not found. Make sure the app is built with native modules (not Expo Go).',
  );
}

const emitter = FFmpegModule ? new NativeEventEmitter(FFmpegModule) : null;

// ── Event listeners ───────────────────────────────────────────────

type ProgressListener = (progress: FFmpegProgress) => void;
type CompletedListener = (result: {jobId: string; outputPath: string; durationMs: number}) => void;
type ErrorListener = (error: {jobId: string; error: string}) => void;
type CancelledListener = (event: {jobId: string}) => void;

const progressListeners = new Map<string, ProgressListener>();
const completedListeners = new Map<string, CompletedListener>();
const errorListeners = new Map<string, ErrorListener>();
const cancelledListeners = new Map<string, CancelledListener>();

let globalListenersRegistered = false;

function ensureGlobalListeners() {
  if (globalListenersRegistered || !emitter) return;
  globalListenersRegistered = true;

  emitter.addListener('ffmpeg-progress', (data: FFmpegProgress) => {
    progressListeners.get(data.jobId)?.(data);
  });

  emitter.addListener('ffmpeg-completed', (data: {jobId: string; outputPath: string; durationMs: number}) => {
    completedListeners.get(data.jobId)?.(data);
  });

  emitter.addListener('ffmpeg-error', (data: {jobId: string; error: string}) => {
    errorListeners.get(data.jobId)?.(data);
  });

  emitter.addListener('ffmpeg-cancelled', (data: {jobId: string}) => {
    cancelledListeners.get(data.jobId)?.(data);
  });
}

// ── Argument Builders ────────────────────────────────────────────

function buildScaleFilter(config: ConversionConfig): string | null {
  const {resolution, customWidth, customHeight, scalingAlgorithm} = config;
  const flags = scalingAlgorithm === 'bicubic' ? 'bicubic' : scalingAlgorithm;

  const presetMap: Record<string, {w: number; h: number}> = {
    '2160p': {w: 3840, h: 2160},
    '1080p': {w: 1920, h: 1080},
    '720p': {w: 1280, h: 720},
    '480p': {w: 854, h: 480},
    '360p': {w: 640, h: 360},
  };

  if (resolution === 'original') return null;
  if (resolution === 'custom' && customWidth && customHeight) {
    return `scale=${customWidth}:${customHeight}:flags=${flags}`;
  }
  const preset = presetMap[resolution];
  if (preset) {
    // Scale to fit within bounds, keep aspect ratio, ensure even dimensions
    return `scale='if(gt(iw,ih),min(${preset.w}\\,iw),-2)':'if(gt(iw,ih),-2,min(${preset.h}\\,ih))':flags=${flags},pad=ceil(iw/2)*2:ceil(ih/2)*2`;
  }
  return null;
}

function buildConvertArgs(
  inputPath: string,
  outputPath: string,
  config: ConversionConfig,
  metadata: ProbeMetadata,
  mediaKind: MediaKind,
): string[] {
  const args: string[] = ['-hide_banner', '-y', '-i', inputPath];

  if (mediaKind === 'image') {
    return buildImageArgs(args, outputPath, config);
  }
  if (mediaKind === 'audio') {
    return buildAudioArgs(args, outputPath, config);
  }
  return buildVideoArgs(args, outputPath, config, metadata);
}

function buildVideoArgs(
  args: string[],
  outputPath: string,
  config: ConversionConfig,
  metadata: ProbeMetadata,
): string[] {
  const {videoCodec, audioBitrateKbps, videoBitrateMode, crf, videoBitrateKbps, fps, useHardwareAcceleration} = config;

  // Video codec
  const effectiveCodec =
    useHardwareAcceleration && videoCodec === 'libx264' ? 'h264_mediacodec'
    : useHardwareAcceleration && videoCodec === 'libx265' ? 'hevc_mediacodec'
    : videoCodec ?? 'libx264';

  args.push('-c:v', effectiveCodec);

  // Bitrate control
  if (effectiveCodec.endsWith('_mediacodec')) {
    // Hardware codec uses bitrate mode
    args.push('-b:v', `${videoBitrateKbps}k`);
  } else if (videoBitrateMode === 'crf') {
    args.push('-crf', String(crf));
    if (effectiveCodec === 'libx264' || effectiveCodec === 'libx265') {
      args.push('-preset', 'medium');
    }
  } else {
    args.push('-b:v', `${videoBitrateKbps}k`);
  }

  // Pixel format
  if (!effectiveCodec.endsWith('_mediacodec')) {
    args.push('-pix_fmt', 'yuv420p');
  }

  // Video filters
  const filters: string[] = [];
  const scaleFilter = buildScaleFilter(config);
  if (scaleFilter) filters.push(scaleFilter);

  if (filters.length > 0) {
    args.push('-vf', filters.join(','));
  }

  // FPS
  if (fps !== 'original') {
    args.push('-r', fps);
  }

  // Audio
  const audioCodec = config.audioCodec ?? 'aac';
  args.push('-c:a', audioCodec);
  args.push('-b:a', `${config.audioBitrateKbps}k`);

  // Progress pipe for real-time updates
  args.push('-progress', 'pipe:2');

  args.push(outputPath);
  return args;
}

function buildAudioArgs(
  args: string[],
  outputPath: string,
  config: ConversionConfig,
): string[] {
  const audioCodec = config.audioCodec ?? 'aac';
  args.push('-vn'); // no video
  args.push('-c:a', audioCodec);
  if (audioCodec !== 'flac' && audioCodec !== 'pcm_s16le' && audioCodec !== 'alac') {
    args.push('-b:a', `${config.audioBitrateKbps}k`);
  }
  args.push('-progress', 'pipe:2');
  args.push(outputPath);
  return args;
}

function buildImageArgs(
  args: string[],
  outputPath: string,
  config: ConversionConfig,
): string[] {
  const imageCodec = config.imageCodec ?? 'mjpeg';
  args.push('-vframes', '1');
  args.push('-c:v', imageCodec);

  if (imageCodec === 'mjpeg') {
    args.push('-q:v', String(Math.round(100 - (config.jpegQuality ?? 85))));
  } else if (imageCodec === 'libwebp') {
    if (config.webpLossless) args.push('-lossless', '1');
    else args.push('-quality', String(config.webpQuality ?? 75));
  } else if (imageCodec === 'png') {
    args.push('-compression_level', String(config.pngCompression ?? 9));
  }

  const scaleFilter = buildScaleFilter(config);
  if (scaleFilter) args.push('-vf', scaleFilter);

  args.push(outputPath);
  return args;
}

function buildSplitArgs(
  inputPath: string,
  outputPathTemplate: string,
  config: SplitConfig,
  durationSeconds: number,
  segmentIndex: number,
  startTime: number,
  endTime: number,
): string[] {
  const args = ['-hide_banner', '-y', '-ss', String(startTime), '-i', inputPath];

  if (endTime < durationSeconds) {
    args.push('-to', String(endTime - startTime));
  }

  if (config.useStreamCopy) {
    args.push('-c', 'copy');
  } else {
    // Re-encode for frame-accurate cuts
    args.push('-c:v', 'libx264', '-preset', 'fast', '-crf', '18');
    args.push('-c:a', 'aac', '-b:a', '192k');
  }

  args.push('-avoid_negative_ts', 'make_zero');
  args.push('-progress', 'pipe:2');
  args.push(outputPathTemplate);
  return args;
}

// ── Public API ─────────────────────────────────────────────────────

export const FFmpegBridge = {
  /**
   * Run a conversion job. Resolves with the output path when complete.
   * Calls onProgress during execution.
   */
  async runConvert(
    jobId: string,
    inputPath: string,
    outputPath: string,
    config: ConversionConfig,
    metadata: ProbeMetadata,
    onProgress: ProgressListener,
  ): Promise<FFmpegResult> {
    ensureGlobalListeners();

    const ffmpegArgs = buildConvertArgs(
      inputPath,
      outputPath,
      config,
      metadata,
      metadata.mediaKind,
    );

    progressListeners.set(jobId, onProgress);

    return new Promise((resolve, reject) => {
      completedListeners.set(jobId, result => {
        cleanup(jobId);
        resolve({...result, success: true, durationMs: result.durationMs});
      });
      errorListeners.set(jobId, err => {
        cleanup(jobId);
        reject(new Error(err.error));
      });
      cancelledListeners.set(jobId, () => {
        cleanup(jobId);
        reject(new Error('Cancelled'));
      });

      FFmpegModule?.executeJob(
        {
          jobId,
          ffmpegArgs,
          outputPath,
          durationSeconds: metadata.durationSeconds ?? 0,
          progressPipeEnabled: true,
        },
        (err: Error) => reject(err),
        () => {/* handled via events */},
      ) ?? reject(new Error('FFmpegModule not available'));
    });
  },

  /**
   * Run a single split segment.
   */
  async runSplitSegment(
    jobId: string,
    inputPath: string,
    outputPath: string,
    config: SplitConfig,
    durationSeconds: number,
    segmentIndex: number,
    startTime: number,
    endTime: number,
    onProgress: ProgressListener,
  ): Promise<FFmpegResult> {
    ensureGlobalListeners();

    const ffmpegArgs = buildSplitArgs(
      inputPath,
      outputPath,
      config,
      durationSeconds,
      segmentIndex,
      startTime,
      endTime,
    );

    progressListeners.set(jobId, onProgress);

    return new Promise((resolve, reject) => {
      completedListeners.set(jobId, result => {
        cleanup(jobId);
        resolve({...result, success: true, durationMs: result.durationMs});
      });
      errorListeners.set(jobId, err => {
        cleanup(jobId);
        reject(new Error(err.error));
      });
      cancelledListeners.set(jobId, () => {
        cleanup(jobId);
        reject(new Error('Cancelled'));
      });

      FFmpegModule?.executeJob(
        {
          jobId,
          ffmpegArgs,
          outputPath,
          durationSeconds: endTime - startTime,
          progressPipeEnabled: true,
        },
        (err: Error) => reject(err),
        () => {},
      ) ?? reject(new Error('FFmpegModule not available'));
    });
  },

  /**
   * Cancel a running job by ID.
   */
  async cancelJob(jobId: string): Promise<boolean> {
    cleanup(jobId);
    return (await FFmpegModule?.cancelJob(jobId)) ?? false;
  },

  /**
   * Probe a file and return parsed metadata.
   */
  async probeFile(localPath: string): Promise<ProbeMetadata> {
    if (!FFmpegModule) throw new Error('FFmpegModule not available');
    const jsonStr: string = await FFmpegModule.probeFile(localPath);
    return parseProbeOutput(jsonStr);
  },

  /**
   * Get device hardware encoding capabilities.
   */
  async getDeviceCapabilities(): Promise<{
    hasH264HWEncode: boolean;
    hasH265HWEncode: boolean;
    hasVP9HWDecode: boolean;
    cpuAbi: string;
    totalRamMB: number;
    isLowRamDevice: boolean;
  }> {
    if (!FFmpegModule) {
      return {
        hasH264HWEncode: false,
        hasH265HWEncode: false,
        hasVP9HWDecode: false,
        cpuAbi: 'unknown',
        totalRamMB: 0,
        isLowRamDevice: false,
      };
    }
    return FFmpegModule.getDeviceCapabilities();
  },
};

// ── Helpers ────────────────────────────────────────────────────────

function cleanup(jobId: string) {
  progressListeners.delete(jobId);
  completedListeners.delete(jobId);
  errorListeners.delete(jobId);
  cancelledListeners.delete(jobId);
}

function parseProbeOutput(jsonStr: string): ProbeMetadata {
  const data = JSON.parse(jsonStr);
  const streams = data.streams ?? [];
  const format = data.format ?? {};

  const videoStream = streams.find((s: any) => s.codec_type === 'video');
  const audioStreams = streams.filter((s: any) => s.codec_type === 'audio');
  const subtitleStreams = streams.filter((s: any) => s.codec_type === 'subtitle');

  const durationSeconds = parseFloat(format.duration ?? '0');

  let frameRate: number | undefined;
  if (videoStream?.avg_frame_rate) {
    const [num, den] = videoStream.avg_frame_rate.split('/').map(Number);
    if (den > 0) frameRate = num / den;
  }

  const bitrateKbps = format.bit_rate ? Math.round(parseInt(format.bit_rate) / 1000) : undefined;

  const videoCodec = videoStream?.codec_name;
  const isHDR = ['bt2020nc', 'bt2020c', 'smpte2084', 'arib-std-b67'].includes(
    videoStream?.color_primaries ?? videoStream?.color_space ?? '',
  );

  const mediaKind = !videoStream
    ? audioStreams.length > 0
      ? 'audio'
      : 'image'
    : streams.length === 1 && videoStream
    ? 'image' // single video stream with 1 frame = image (approximate)
    : 'video';

  return {
    mediaKind,
    duration: format.duration ? formatDuration(durationSeconds) : undefined,
    durationSeconds,
    bitrate: bitrateKbps ? `${bitrateKbps} kb/s` : undefined,
    videoCodec,
    audioCodec: audioStreams[0]?.codec_name,
    resolution:
      videoStream?.width && videoStream?.height
        ? `${videoStream.width}x${videoStream.height}`
        : undefined,
    frameRate,
    width: videoStream?.width ?? undefined,
    height: videoStream?.height ?? undefined,
    videoBitrateKbps:
      videoStream?.bit_rate
        ? Math.round(parseInt(videoStream.bit_rate) / 1000)
        : undefined,
    audioTracks: audioStreams.map((s: any, i: number) => ({
      index: s.index,
      codec: s.codec_name ?? 'unknown',
      channels: s.channels?.toString() ?? '2',
      language: s.tags?.language,
      label: s.tags?.title,
      bitrateKbps: s.bit_rate ? Math.round(parseInt(s.bit_rate) / 1000) : undefined,
      sampleRate: s.sample_rate,
    })),
    subtitleTracks: subtitleStreams.map((s: any) => ({
      index: s.index,
      codec: s.codec_name ?? 'unknown',
      language: s.tags?.language,
      label: s.tags?.title,
    })),
    pixelFormat: videoStream?.pix_fmt,
    colorSpace: videoStream?.color_space,
    colorRange: videoStream?.color_range,
    colorPrimaries: videoStream?.color_primaries,
    profile: videoStream?.profile,
    isHDR,
  };
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
