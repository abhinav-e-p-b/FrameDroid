/**
 * ConvertService — Orchestrates media conversion jobs.
 *
 * Responsibilities:
 * - Validate source file + config compatibility
 * - Resolve content URI to local path
 * - Build output file name (never overwrites)
 * - Invoke FFmpegBridge
 * - Emit progress events
 * - Save result to MediaStore
 */

import {v4 as uuidv4} from 'uuid';
import {FFmpegBridge} from './FFmpegBridge';
import {StorageBridge} from './StorageBridge';
import type {
  ConvertJob,
  ConversionConfig,
  SourceFile,
  FFmpegProgress,
  OutputFile,
} from '../types';
import {CONTAINER_MIME_TYPES, isVideoContainer, isAudioContainer} from '../constants/mediaRules';

type ConvertProgressCallback = (progress: number, task: string, etaSecs?: number) => void;
type ConvertCompleteCallback = (outputFiles: OutputFile[]) => void;
type ConvertErrorCallback = (error: Error) => void;

let _cancelTokens = new Set<string>();

export const ConvertService = {
  /**
   * Start a conversion job. Returns a jobId that can be used to cancel.
   */
  async startConversion(
    sourceFile: SourceFile,
    config: ConversionConfig,
    onProgress: ConvertProgressCallback,
    onComplete: ConvertCompleteCallback,
    onError: ConvertErrorCallback,
  ): Promise<string> {
    const jobId = uuidv4();

    (async () => {
      try {
        // 1. Resolve SAF URI to local path
        onProgress(0, 'Preparing file…');
        const localPath = sourceFile.localCachePath ||
          await StorageBridge.resolveToLocalPath(sourceFile.uri);

        if (_cancelTokens.has(jobId)) throw new Error('Cancelled');

        // 2. Pre-flight: check disk space
        const freeSpace = await StorageBridge.getFreeDiskSpace();
        const estimatedSize = StorageBridge.estimateOutputSize(
          sourceFile.size,
          sourceFile.metadata?.videoCodec,
          config.videoCodec ?? config.audioCodec ?? 'libx264',
          config.crf,
        );
        if (freeSpace < estimatedSize * 1.2) {
          throw new Error(
            `Insufficient storage: need ~${Math.round(estimatedSize / 1024 / 1024)} MB, ` +
            `but only ${Math.round(freeSpace / 1024 / 1024)} MB free.`,
          );
        }

        // 3. Build output path
        const outputName = buildOutputName(sourceFile.name, config.container);
        const outputPath = `${localPath.substring(0, localPath.lastIndexOf('/') + 1)}output_${Date.now()}_${outputName}`;

        if (_cancelTokens.has(jobId)) throw new Error('Cancelled');

        onProgress(0.02, 'Starting conversion…');

        // 4. Run FFmpeg
        const result = await FFmpegBridge.runConvert(
          jobId,
          localPath,
          outputPath,
          config,
          sourceFile.metadata!,
          (progress: FFmpegProgress) => {
            onProgress(
              progress.progress,
              progress.currentTask,
              progress.estimatedSecondsRemaining,
            );
          },
        );

        if (_cancelTokens.has(jobId)) {
          _cancelTokens.delete(jobId);
          throw new Error('Cancelled');
        }

        onProgress(0.95, 'Saving to gallery…');

        // 5. Save to MediaStore
        const galleryUri = await StorageBridge.saveToGallery(
          result.outputPath ?? outputPath,
          outputName,
          config.container,
        );

        onProgress(1.0, 'Done!');
        onComplete([{
          uri: galleryUri,
          name: outputName,
          size: 0, // could stat the file
          mimeType: CONTAINER_MIME_TYPES[config.container] ?? 'application/octet-stream',
        }]);
      } catch (err) {
        _cancelTokens.delete(jobId);
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    })();

    return jobId;
  },

  async cancelJob(jobId: string): Promise<void> {
    _cancelTokens.add(jobId);
    await FFmpegBridge.cancelJob(jobId);
  },
};

function buildOutputName(sourceName: string, container: string): string {
  const nameWithoutExt = sourceName.includes('.')
    ? sourceName.substring(0, sourceName.lastIndexOf('.'))
    : sourceName;
  return `${nameWithoutExt} (converted).${container}`;
}
