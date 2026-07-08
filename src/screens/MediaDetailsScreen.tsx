import React, {useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList, SourceFile, ProbeMetadata} from '../types';
import {Colors, Typography, Spacing, BorderRadius, Shadows} from '../theme';
import {StorageBridge} from '../services/StorageBridge';
import {FFmpegBridge} from '../services/FFmpegBridge';

type Props = NativeStackScreenProps<RootStackParamList, 'MediaDetails'>;

export function MediaDetailsScreen({route, navigation}: Props) {
  const {sourceFile: initialFile} = route.params;
  const [file, setFile] = useState<SourceFile>(initialFile);
  const [isProbing, setIsProbing] = useState(!initialFile.metadata);

  useEffect(() => {
    if (initialFile.metadata) return;
    probeFile();
  }, []);

  async function probeFile() {
    setIsProbing(true);
    try {
      // Resolve SAF URI to local path first
      const localPath = await StorageBridge.resolveToLocalPath(initialFile.uri);
      const metadata = await FFmpegBridge.probeFile(localPath);
      setFile(prev => ({
        ...prev,
        localCachePath: localPath,
        metadata,
      }));
    } catch (err) {
      Alert.alert(
        'Cannot Read File',
        err instanceof Error ? err.message : 'Failed to read media metadata.',
        [
          {text: 'Go Back', onPress: () => navigation.goBack()},
        ],
      );
    } finally {
      setIsProbing(false);
    }
  }

  const meta = file.metadata;
  const mediaKind = meta?.mediaKind ?? 'video';

  const kindColors: Record<string, string> = {
    video: Colors.videoColor,
    audio: Colors.audioColor,
    image: Colors.imageColor,
  };
  const kindColor = kindColors[mediaKind] ?? Colors.primary;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Nav bar */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back">
          <Text style={styles.backArrow}>{'\u2190'}</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>Media Details</Text>
        <View style={styles.navRight} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* Thumbnail / media type indicator */}
        <View style={[styles.thumbnail, {borderColor: kindColor + '40'}]}>
          {isProbing ? (
            <ActivityIndicator size="large" color={kindColor} />
          ) : (
            <Text style={[styles.thumbnailIcon, {color: kindColor}]}>
              {mediaKind === 'video' ? '\uD83C\uDFA5' : mediaKind === 'audio' ? '\uD83C\uDFB5' : '\uD83D\uDDBC'}
            </Text>
          )}
          <View style={[styles.kindBadge, {backgroundColor: kindColor + '22', borderColor: kindColor + '50'}]}>
            <Text style={[styles.kindBadgeText, {color: kindColor}]}>
              {mediaKind.toUpperCase()}
            </Text>
          </View>
        </View>

        {/* File name */}
        <Text style={styles.fileName} numberOfLines={2}>{file.name}</Text>
        <Text style={styles.fileSize}>{formatBytes(file.size)}</Text>

        {/* Metadata grid */}
        {isProbing ? (
          <View style={styles.probingContainer}>
            <ActivityIndicator color={Colors.primary} />
            <Text style={styles.probingText}>Reading file metadata…</Text>
          </View>
        ) : meta ? (
          <>
            <MetadataGrid meta={meta} />

            {/* Audio tracks */}
            {meta.audioTracks.length > 0 && (
              <>
                <Text style={styles.subSection}>Audio Tracks</Text>
                {meta.audioTracks.map(track => (
                  <View key={track.index} style={styles.trackRow}>
                    <Text style={styles.trackIndex}>Track {track.index + 1}</Text>
                    <Text style={styles.trackInfo}>
                      {track.codec} • {track.channels}ch
                      {track.language ? ` • ${track.language}` : ''}
                      {track.bitrateKbps ? ` • ${track.bitrateKbps} kbps` : ''}
                    </Text>
                  </View>
                ))}
              </>
            )}
          </>
        ) : (
          <Text style={styles.noMeta}>Metadata unavailable</Text>
        )}

      </ScrollView>

      {/* Action buttons */}
      <SafeAreaView style={styles.actionBar} edges={['bottom']}>
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.splitBtn]}
            onPress={() => navigation.push('SplitConfig', {sourceFile: file})}
            disabled={isProbing || mediaKind !== 'video'}
            accessibilityLabel="Split video">
            <Text style={styles.actionBtnIcon}>{'\u2702'}</Text>
            <Text style={styles.actionBtnLabel}>Split</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.convertBtn]}
            onPress={() => navigation.push('ConvertConfig', {sourceFile: file})}
            disabled={isProbing}
            accessibilityLabel="Convert media">
            <Text style={styles.actionBtnIcon}>{'\u21d4'}</Text>
            <Text style={styles.actionBtnLabel}>Convert</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </SafeAreaView>
  );
}

function MetadataGrid({meta}: {meta: ProbeMetadata}) {
  const items: Array<{label: string; value: string | undefined}> = [
    {label: 'Duration', value: meta.duration},
    {label: 'Resolution', value: meta.resolution},
    {label: 'Video Codec', value: meta.videoCodec},
    {label: 'Audio Codec', value: meta.audioCodec},
    {label: 'Frame Rate', value: meta.frameRate ? `${meta.frameRate.toFixed(2)} fps` : undefined},
    {label: 'Bitrate', value: meta.bitrate},
    {label: 'Pixel Format', value: meta.pixelFormat},
    {label: 'HDR', value: meta.isHDR ? 'Yes' : undefined},
    {label: 'Color Space', value: meta.colorSpace},
  ].filter(item => item.value != null);

  return (
    <View style={styles.metaGrid}>
      {items.map(({label, value}) => (
        <View key={label} style={styles.metaItem}>
          <Text style={styles.metaLabel}>{label}</Text>
          <Text style={styles.metaValue}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceBorder,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backArrow: {fontSize: 22, color: Colors.primary},
  navTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: Typography.fontSize.md,
    fontWeight: '600',
    color: Colors.text,
  },
  navRight: {width: 44},
  scroll: {flex: 1},
  scrollContent: {paddingHorizontal: Spacing.base, paddingBottom: Spacing['4xl']},
  thumbnail: {
    height: 180,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    marginTop: Spacing.base,
    marginBottom: Spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  thumbnailIcon: {fontSize: 60},
  kindBadge: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  kindBadgeText: {fontSize: Typography.fontSize.xs, fontWeight: '700', letterSpacing: 1},
  fileName: {
    fontSize: Typography.fontSize.lg,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  fileSize: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.xl},
  probingContainer: {alignItems: 'center', paddingVertical: Spacing.xl},
  probingText: {color: Colors.textSecondary, marginTop: Spacing.md},
  noMeta: {color: Colors.textSecondary, textAlign: 'center', paddingVertical: Spacing.xl},
  metaGrid: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    overflow: 'hidden',
    marginBottom: Spacing.base,
  },
  metaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceBorder,
  },
  metaLabel: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  metaValue: {fontSize: Typography.fontSize.sm, color: Colors.text, fontWeight: '500', maxWidth: '60%', textAlign: 'right'},
  subSection: {
    fontSize: Typography.fontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  trackRow: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  trackIndex: {fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.text, marginBottom: 2},
  trackInfo: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  actionBar: {
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceBorder,
    backgroundColor: Colors.background,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.md,
    padding: Spacing.base,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.base,
    borderRadius: BorderRadius.lg,
  },
  splitBtn: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.primary + '50',
  },
  convertBtn: {
    backgroundColor: Colors.primary,
  },
  actionBtnIcon: {fontSize: 20, color: Colors.background},
  actionBtnLabel: {fontSize: Typography.fontSize.md, fontWeight: '600', color: Colors.background},
});
