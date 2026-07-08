/**
 * SplitService — Orchestrates video splitting jobs.
 *
 * Computes segment cut points from the chosen SplitMode,
 * then runs one FFmpeg segment at a time (streaming-friendly).
 */

import {v4 as uuidv4} from 'uuid';
import {FFmpegBridge} from './FFmpegBridge';
import {StorageBridge} from './StorageBridge';
import type {
  SplitConfig,
  SplitMarker,
  SourceFile,
  FFmpegProgress,
  OutputFile,
} from '../types';

type SplitProgressCallback = (progress: number, task: string, etaSecs?: number) => void;
type SplitCompleteCallback = (outputFiles: OutputFile[]) => void;
type SplitErrorCallback = (error: Error) => void;

let _cancelTokens = new Set<string>();

export const SplitService = {
  async startSplit(
    sourceFile: SourceFile,
    config: SplitConfig,
    onProgress: SplitProgressCallback,
    onComplete: SplitCompleteCallback,
    onError: SplitErrorCallback,
  ): Promise<string> {
    const jobId = uuidv4();

    (async () => {
      try {
        onProgress(0, 'Preparing file…');
        const localPath = sourceFile.localCachePath ||
          await StorageBridge.resolveToLocalPath(sourceFile.uri);

        const durationSeconds = sourceFile.metadata?.durationSeconds ?? 0;
        const segments = computeSegments(config, durationSeconds);

        if (segments.length === 0) {
          throw new Error('No valid segments computed from split config');
        }

        // Pre-flight disk space check
        const freeSpace = await StorageBridge.getFreeDiskSpace();
        const estimatedTotal = sourceFile.size * (config.useStreamCopy ? 1.05 : 0.9);
        if (freeSpace < estimatedTotal) {
          throw new Error(
            `Insufficient storage for ${segments.length} segments. Need ~${Math.round(estimatedTotal / 1024 / 1024)} MB.`,
          );
        }

        const outputFiles: OutputFile[] = [];
        const ext = sourceFile.name.split('.').pop() ?? 'mp4';
        const baseName = sourceFile.name.includes('.')
          ? sourceFile.name.substring(0, sourceFile.name.lastIndexOf('.'))
          : sourceFile.name;

        for (let i = 0; i < segments.length; i++) {
          if (_cancelTokens.has(jobId)) throw new Error('Cancelled');

          const {start, end} = segments[i];
          const segJobId = `${jobId}-seg${i}`;
          const segName = `${baseName}_Part${i + 1}.${ext}`;
          const outputPath = `${localPath.substring(0, localPath.lastIndexOf('/') + 1)}output_${Date.now()}_${segName}`;

          onProgress(
            i / segments.length,
            `Splitting part ${i + 1} of ${segments.length}…`,
          );

          const result = await FFmpegBridge.runSplitSegment(
            segJobId,
            localPath,
            outputPath,
            config,
            durationSeconds,
            i,
            start,
            end,
            (progress: FFmpegProgress) => {
              const overall = (i + progress.progress) / segments.length;
              onProgress(overall, progress.currentTask, progress.estimatedSecondsRemaining);
            },
          );

          if (result.success && result.outputPath) {
            const galleryUri = await StorageBridge.saveToGallery(
              result.outputPath,
              segName,
              ext,
            );
            outputFiles.push({
              uri: galleryUri,
              name: segName,
              size: 0,
              mimeType: `video/${ext}`,
            });
          }
        }

        _cancelTokens.delete(jobId);
        onProgress(1.0, 'Done!');
        onComplete(outputFiles);
      } catch (err) {
        _cancelTokens.delete(jobId);
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    })();

    return jobId;
  },

  async cancelJob(jobId: string): Promise<void> {
    _cancelTokens.add(jobId);
    // Cancel any running segment jobs
    await FFmpegBridge.cancelJob(jobId);
  },
};

/** Compute [start, end] pairs in seconds from a SplitConfig */
function computeSegments(
  config: SplitConfig,
  durationSeconds: number,
): Array<{start: number; end: number}> {
  switch (config.mode) {
    case 'halves':
      return [
        {start: 0, end: durationSeconds / 2},
        {start: durationSeconds / 2, end: durationSeconds},
      ];

    case 'equal-parts': {
      const n = config.numberOfParts ?? 2;
      const segDur = durationSeconds / n;
      return Array.from({length: n}, (_, i) => ({
        start: i * segDur,
        end: Math.min((i + 1) * segDur, durationSeconds),
      }));
    }

    case 'duration': {
      const chunkDur = config.chunkDurationSeconds ?? 60;
      const segments: Array<{start: number; end: number}> = [];
      let t = 0;
      while (t < durationSeconds) {
        segments.push({start: t, end: Math.min(t + chunkDur, durationSeconds)});
        t += chunkDur;
      }
      return segments;
    }

    case 'markers': {
      const markers = config.markers ?? [];
      const sortedTimes = [...markers.map(m => m.timeSeconds), 0, durationSeconds]
        .filter((t, i, arr) => arr.indexOf(t) === i)
        .sort((a, b) => a - b);
      return sortedTimes.slice(0, -1).map((start, i) => ({
        start,
        end: sortedTimes[i + 1],
      }));
    }

    case 'size': {
      if (!config.maxSizeBytes) return [{start: 0, end: durationSeconds}];
      // Estimate duration per chunk based on average bitrate
      // We don't have bitrate here so estimate conservatively: 8 Mbps video
      const avgBitrateBps = 8 * 1024 * 1024;
      const chunkDur = (config.maxSizeBytes * 8) / avgBitrateBps;
      const segments: Array<{start: number; end: number}> = [];
      let t = 0;
      while (t < durationSeconds) {
        segments.push({start: t, end: Math.min(t + chunkDur, durationSeconds)});
        t += chunkDur;
      }
      return segments;
    }

    default:
      return [];
  }
}
