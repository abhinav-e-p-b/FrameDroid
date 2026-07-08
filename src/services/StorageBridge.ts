/**
 * StorageBridge — TypeScript interface to the Android native StorageModule.
 *
 * Handles:
 * - Copying SAF content URIs to app cache
 * - Saving processed files to MediaStore
 * - Free disk space queries
 * - Cache clearing
 */

import {NativeModules, Platform} from 'react-native';
import {MIME_TYPE_MAP} from '../constants/mediaRules';

const {StorageModule} = NativeModules;

export const StorageBridge = {
  /**
   * Resolve a SAF content URI to a local file path by copying to app cache.
   * Required before passing to FFmpeg.
   */
  async resolveToLocalPath(contentUri: string): Promise<string> {
    if (!StorageModule) throw new Error('StorageModule not available');
    return StorageModule.copyToCache(contentUri);
  },

  /**
   * Save a locally processed file to MediaStore (visible in gallery).
   * Returns the content URI of the saved file.
   */
  async saveToGallery(
    localPath: string,
    displayName: string,
    extension: string,
  ): Promise<string> {
    if (!StorageModule) throw new Error('StorageModule not available');
    const mimeType = MIME_TYPE_MAP[extension.toLowerCase()] ?? 'application/octet-stream';
    return StorageModule.saveToMediaStore(localPath, mimeType, displayName);
  },

  /**
   * Get available disk space in bytes.
   */
  async getFreeDiskSpace(): Promise<number> {
    if (!StorageModule) return Infinity;
    return StorageModule.getFreeDiskSpace();
  },

  /**
   * Clear temp input/output files from app cache.
   */
  async clearCache(): Promise<number> {
    if (!StorageModule) return 0;
    return StorageModule.clearCache();
  },

  /**
   * Estimate required disk space for a conversion job.
   * Simple heuristic: source size * quality factor.
   */
  estimateOutputSize(
    sourceSize: number,
    sourceCodec: string | undefined,
    targetCodec: string,
    crf: number,
  ): number {
    // Very rough heuristic: efficient codecs at medium CRF produce ~50% of source
    const codecFactor: Record<string, number> = {
      libx264: 0.6,
      libx265: 0.4,
      'libvpx-vp9': 0.45,
      libsvtav1: 0.35,
      aac: 0.12,
      libopus: 0.1,
    };
    const factor = codecFactor[targetCodec] ?? 0.7;
    const crfAdjustment = 1 - (crf - 23) * 0.03; // CRF 23 is baseline
    return Math.round(sourceSize * factor * Math.max(0.1, crfAdjustment));
  },
};
