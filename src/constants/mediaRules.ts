/**
 * Media Rules & Constants — matches Frame's media-rules.json ported to TypeScript
 */

export const VIDEO_CONTAINERS = ['mp4', 'mkv', 'webm', 'mov', 'gif'] as const;
export const AUDIO_CONTAINERS = ['mp3', 'm4a', 'wav', 'flac'] as const;
export const IMAGE_CONTAINERS = ['png', 'jpg', 'webp', 'bmp', 'tiff'] as const;

export const ALL_CONTAINERS = [
  ...VIDEO_CONTAINERS,
  ...AUDIO_CONTAINERS,
  ...IMAGE_CONTAINERS,
] as const;

export const VIDEO_ENCODERS_BY_CONTAINER: Record<string, string[]> = {
  mp4: ['libx264', 'libx265', 'libvpx-vp9', 'libsvtav1', 'h264_mediacodec', 'hevc_mediacodec'],
  mkv: ['libx264', 'libx265', 'libvpx-vp9', 'libsvtav1', 'h264_mediacodec', 'hevc_mediacodec'],
  webm: ['libvpx-vp9'],
  mov: ['libx264', 'libx265', 'h264_mediacodec', 'hevc_mediacodec'],
  gif: ['gif'],
};

export const AUDIO_ENCODERS_BY_CONTAINER: Record<string, string[]> = {
  mp4: ['aac', 'libopus', 'libmp3lame'],
  mkv: ['aac', 'libopus', 'libmp3lame', 'flac', 'pcm_s16le'],
  webm: ['libopus'],
  mov: ['aac', 'alac'],
  mp3: ['libmp3lame'],
  m4a: ['aac', 'alac'],
  wav: ['pcm_s16le'],
  flac: ['flac'],
  gif: [],
};

export const DEFAULT_VIDEO_ENCODER: Record<string, string> = {
  mp4: 'libx264',
  mkv: 'libx264',
  webm: 'libvpx-vp9',
  mov: 'libx264',
  gif: 'gif',
};

export const DEFAULT_AUDIO_ENCODER: Record<string, string> = {
  mp3: 'libmp3lame',
  m4a: 'aac',
  wav: 'pcm_s16le',
  flac: 'flac',
  mp4: 'aac',
  mkv: 'aac',
  webm: 'libopus',
  mov: 'aac',
};

export const CONTAINER_MIME_TYPES: Record<string, string> = {
  mp4: 'video/mp4',
  mkv: 'video/x-matroska',
  webm: 'video/webm',
  mov: 'video/quicktime',
  gif: 'image/gif',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  flac: 'audio/flac',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
  bmp: 'image/bmp',
  tiff: 'image/tiff',
};

export const MIME_TYPE_MAP: Record<string, string> = CONTAINER_MIME_TYPES;

export const ENCODER_LABELS: Record<string, string> = {
  libx264: 'H.264 (x264)',
  libx265: 'H.265 / HEVC (x265)',
  'libvpx-vp9': 'VP9',
  libsvtav1: 'AV1 (SVT)',
  h264_mediacodec: 'H.264 Hardware',
  hevc_mediacodec: 'H.265 Hardware',
  aac: 'AAC',
  libopus: 'Opus',
  libmp3lame: 'MP3 (LAME)',
  flac: 'FLAC (Lossless)',
  alac: 'ALAC (Apple Lossless)',
  pcm_s16le: 'PCM 16-bit',
  gif: 'GIF',
  png: 'PNG',
  mjpeg: 'JPEG',
  libwebp: 'WebP',
  bmp: 'BMP',
  tiff: 'TIFF',
};

export const CONTAINER_LABELS: Record<string, string> = {
  mp4: 'MP4',
  mkv: 'MKV (Matroska)',
  webm: 'WebM',
  mov: 'MOV (QuickTime)',
  gif: 'GIF',
  mp3: 'MP3',
  m4a: 'M4A (AAC)',
  wav: 'WAV',
  flac: 'FLAC',
  png: 'PNG',
  jpg: 'JPEG',
  webp: 'WebP',
  bmp: 'BMP',
  tiff: 'TIFF',
};

export function isVideoContainer(container: string): boolean {
  return (VIDEO_CONTAINERS as readonly string[]).includes(container) && container !== 'gif';
}

export function isAudioContainer(container: string): boolean {
  return (AUDIO_CONTAINERS as readonly string[]).includes(container);
}

export function isImageContainer(container: string): boolean {
  return (IMAGE_CONTAINERS as readonly string[]).includes(container) || container === 'gif';
}

export function getDefaultEncoder(container: string, mediaKind: string): string {
  if (mediaKind === 'audio') return DEFAULT_AUDIO_ENCODER[container] ?? 'aac';
  return DEFAULT_VIDEO_ENCODER[container] ?? 'libx264';
}

export function getCompatibleVideoEncoders(container: string): string[] {
  return VIDEO_ENCODERS_BY_CONTAINER[container] ?? [];
}

export function getCompatibleAudioEncoders(container: string): string[] {
  return AUDIO_ENCODERS_BY_CONTAINER[container] ?? [];
}

// CRF ranges for different codecs
export const CRF_RANGES: Record<string, {min: number; max: number; default: number}> = {
  libx264: {min: 0, max: 51, default: 23},
  libx265: {min: 0, max: 51, default: 28},
  'libvpx-vp9': {min: 0, max: 63, default: 33},
  libsvtav1: {min: 1, max: 63, default: 35},
};

export const RESOLUTION_OPTIONS = [
  {label: 'Original', value: 'original'},
  {label: '4K (2160p)', value: '2160p'},
  {label: 'Full HD (1080p)', value: '1080p'},
  {label: 'HD (720p)', value: '720p'},
  {label: 'SD (480p)', value: '480p'},
  {label: '360p', value: '360p'},
  {label: 'Custom\u2026', value: 'custom'},
] as const;

export const FPS_OPTIONS = [
  {label: 'Original', value: 'original'},
  {label: '60 fps', value: '60'},
  {label: '50 fps', value: '50'},
  {label: '30 fps', value: '30'},
  {label: '25 fps', value: '25'},
  {label: '24 fps', value: '24'},
] as const;
