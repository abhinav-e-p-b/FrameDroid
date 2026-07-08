/**
 * PresetsService — Manage saved conversion presets using MMKV.
 */

import {createMMKV} from 'react-native-mmkv';
import type {MMKV} from 'react-native-mmkv';
import {v4 as uuidv4} from 'uuid';
import type {ConversionPreset, ConversionConfig} from '../types';

const storage: MMKV = createMMKV({id: 'framedroid-presets'});
const PRESETS_KEY = 'user_presets_v1';

const BUILT_IN_PRESETS: ConversionPreset[] = [
  {
    id: 'builtin-instagram-reel',
    name: 'Instagram Reel',
    description: 'Vertical 1080p H.264, optimized for Instagram',
    isBuiltIn: true,
    createdAt: 0,
    config: {
      container: 'mp4',
      videoCodec: 'libx264',
      audioCodec: 'aac',
      videoBitrateMode: 'crf',
      crf: 23,
      videoBitrateKbps: 6000,
      audioBitrateKbps: 128,
      resolution: '1080p',
      scalingAlgorithm: 'bicubic',
      fps: '30',
      useHardwareAcceleration: false,
    },
  },
  {
    id: 'builtin-podcast-mp3',
    name: 'Podcast MP3',
    description: '192 kbps MP3 audio extract',
    isBuiltIn: true,
    createdAt: 0,
    config: {
      container: 'mp3',
      audioCodec: 'libmp3lame',
      videoBitrateMode: 'bitrate',
      crf: 23,
      videoBitrateKbps: 0,
      audioBitrateKbps: 192,
      resolution: 'original',
      scalingAlgorithm: 'bicubic',
      fps: 'original',
      useHardwareAcceleration: false,
    },
  },
  {
    id: 'builtin-discord-gif',
    name: 'Discord GIF',
    description: '480p GIF optimized for Discord',
    isBuiltIn: true,
    createdAt: 0,
    config: {
      container: 'gif',
      videoBitrateMode: 'crf',
      crf: 23,
      videoBitrateKbps: 0,
      audioBitrateKbps: 0,
      resolution: '480p',
      scalingAlgorithm: 'lanczos',
      fps: '15',
      useHardwareAcceleration: false,
      gifColors: 256,
      gifDither: 'sierra2_4a',
      gifLoop: 0,
    },
  },
  {
    id: 'builtin-hevc-efficient',
    name: 'HEVC Efficient',
    description: 'H.265 / 1080p for maximum compression',
    isBuiltIn: true,
    createdAt: 0,
    config: {
      container: 'mp4',
      videoCodec: 'libx265',
      audioCodec: 'aac',
      videoBitrateMode: 'crf',
      crf: 28,
      videoBitrateKbps: 3000,
      audioBitrateKbps: 128,
      resolution: '1080p',
      scalingAlgorithm: 'bicubic',
      fps: 'original',
      useHardwareAcceleration: false,
    },
  },
  {
    id: 'builtin-webm-web',
    name: 'WebM for Web',
    description: 'VP9/Opus WebM for browser playback',
    isBuiltIn: true,
    createdAt: 0,
    config: {
      container: 'webm',
      videoCodec: 'libvpx-vp9',
      audioCodec: 'libopus',
      videoBitrateMode: 'crf',
      crf: 33,
      videoBitrateKbps: 0,
      audioBitrateKbps: 128,
      resolution: 'original',
      scalingAlgorithm: 'bicubic',
      fps: 'original',
      useHardwareAcceleration: false,
    },
  },
];

export const PresetsService = {
  getAllPresets(): ConversionPreset[] {
    const userPresets = PresetsService.getUserPresets();
    return [...BUILT_IN_PRESETS, ...userPresets];
  },

  getUserPresets(): ConversionPreset[] {
    try {
      const json = storage.getString(PRESETS_KEY);
      return json ? JSON.parse(json) : [];
    } catch {
      return [];
    }
  },

  savePreset(name: string, config: ConversionConfig, description?: string): ConversionPreset {
    const preset: ConversionPreset = {
      id: uuidv4(),
      name,
      description,
      config,
      createdAt: Date.now(),
      isBuiltIn: false,
    };
    const presets = PresetsService.getUserPresets();
    presets.push(preset);
    storage.set(PRESETS_KEY, JSON.stringify(presets));
    return preset;
  },

  updatePreset(id: string, updates: Partial<Pick<ConversionPreset, 'name' | 'description' | 'config'>>): void {
    const presets = PresetsService.getUserPresets();
    const idx = presets.findIndex(p => p.id === id);
    if (idx >= 0) {
      presets[idx] = {...presets[idx], ...updates};
      storage.set(PRESETS_KEY, JSON.stringify(presets));
    }
  },

  deletePreset(id: string): void {
    const presets = PresetsService.getUserPresets().filter(p => p.id !== id);
    storage.set(PRESETS_KEY, JSON.stringify(presets));
  },

  getPresetById(id: string): ConversionPreset | undefined {
    return PresetsService.getAllPresets().find(p => p.id === id);
  },
};
