/**
 * filePicker — Utility to pick media files using React Native Document Picker.
 * Resolves to a SourceFile with URI, name, size, and mime type.
 */

import {Platform, PermissionsAndroid} from 'react-native';
import type {SourceFile} from '../types';

// Use dynamic import to handle module availability
let DocumentPicker: any = null;
try {
  DocumentPicker = require('react-native-document-picker').default;
} catch {
  console.warn('[filePicker] react-native-document-picker not available');
}

const SUPPORTED_MIME_TYPES = [
  // Video
  'video/*',
  'video/mp4',
  'video/x-matroska',
  'video/webm',
  'video/quicktime',
  'video/x-msvideo',
  'video/3gpp',
  // Audio
  'audio/*',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'audio/flac',
  'audio/ogg',
  // Image
  'image/*',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/tiff',
];

export async function requestStoragePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  const androidVersion = Platform.Version as number;

  if (androidVersion >= 33) {
    // Android 13+: granular media permissions
    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO,
      PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO,
      PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES,
    ]);
    return Object.values(results).every(
      r => r === PermissionsAndroid.RESULTS.GRANTED,
    );
  } else if (androidVersion >= 29) {
    // Android 10-12: scoped storage via SAF, no READ_EXTERNAL_STORAGE needed for picker
    return true;
  } else {
    // Android 9 and below
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
    );
    return result === PermissionsAndroid.RESULTS.GRANTED;
  }
}

export async function pickMediaFile(): Promise<SourceFile | null> {
  if (!DocumentPicker) {
    throw new Error(
      'Document picker not available. Ensure the app is built with native modules.',
    );
  }

  // Request permissions first
  const hasPermission = await requestStoragePermissions();
  if (!hasPermission) {
    throw new Error(
      'Storage permission denied. Please grant storage access in Settings.',
    );
  }

  try {
    const result = await DocumentPicker.pick({
      type: [DocumentPicker.types.allFiles],
      copyTo: 'cachesDirectory', // Copy to cache for local path access
    });

    if (!result || result.length === 0) return null;

    const picked = result[0];

    // Determine if this is a media file by mime type
    const mime = picked.type ?? '';
    const isMedia =
      mime.startsWith('video/') ||
      mime.startsWith('audio/') ||
      mime.startsWith('image/') ||
      mime === 'application/octet-stream'; // fallback for unknown types

    if (!isMedia) {
      throw new Error(
        'Unsupported file type. Please select a video, audio, or image file.',
      );
    }

    const sourceFile: SourceFile = {
      uri: picked.uri,
      name: picked.name ?? 'Unknown',
      size: picked.size ?? 0,
      mimeType: mime,
      // fileCopyUri is the local cache path if copyTo was specified
      localCachePath: (picked as any).fileCopyUri ?? undefined,
    };

    return sourceFile;
  } catch (err: any) {
    if (err.code === 'DOCUMENT_PICKER_CANCELED' || err.code === 'user_canceled') {
      return null; // User cancelled, not an error
    }
    throw err;
  }
}
