import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  TextInput,
  StatusBar,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList, SplitConfig, SplitMode, SplitMarker} from '../types';
import {Colors, Typography, Spacing, BorderRadius, Shadows} from '../theme';
import {SplitService} from '../services/SplitService';

type Props = NativeStackScreenProps<RootStackParamList, 'SplitConfig'>;

const MODES: Array<{mode: SplitMode; label: string; description: string; icon: string}> = [
  {mode: 'halves', label: 'Two Halves', description: 'Split into 2 equal parts', icon: '\u2194'},
  {mode: 'equal-parts', label: 'Equal Parts', description: 'N equal-length segments', icon: '\u258c'},
  {mode: 'duration', label: 'By Duration', description: 'Every X minutes/seconds', icon: '\u23f1'},
  {mode: 'markers', label: 'Custom Markers', description: 'Drag to set split points', icon: '\u25ce'},
  {mode: 'size', label: 'Max File Size', description: 'Target output size per part', icon: '\uD83D\uDCC1'},
];

export function SplitConfigScreen({route, navigation}: Props) {
  const {sourceFile} = route.params;
  const durationSeconds = sourceFile.metadata?.durationSeconds ?? 0;

  const [mode, setMode] = useState<SplitMode>('halves');
  const [numberOfParts, setNumberOfParts] = useState(3);
  const [chunkMinutes, setChunkMinutes] = useState(5);
  const [chunkSeconds, setChunkSeconds] = useState(0);
  const [maxSizeMB, setMaxSizeMB] = useState(50);
  const [markers, setMarkers] = useState<SplitMarker[]>([]);
  const [useStreamCopy, setUseStreamCopy] = useState(true);
  const [isStarting, setIsStarting] = useState(false);

  const estimatedParts = computeEstimatedParts(mode, {
    numberOfParts,
    chunkSeconds: chunkMinutes * 60 + chunkSeconds,
    maxSizeMB,
    durationSeconds,
    markers,
  });

  const handleAddMarker = useCallback(() => {
    if (markers.length >= 20) {
      Alert.alert('Limit Reached', 'Maximum 20 markers allowed.');
      return;
    }
    const newTime = durationSeconds * ((markers.length + 1) / (markers.length + 2));
    setMarkers(prev => [
      ...prev,
      {id: String(Date.now()), timeSeconds: newTime},
    ].sort((a, b) => a.timeSeconds - b.timeSeconds));
  }, [markers, durationSeconds]);

  const handleRemoveMarker = useCallback((id: string) => {
    setMarkers(prev => prev.filter(m => m.id !== id));
  }, []);

  const handleStart = useCallback(async () => {
    if (isStarting) return;
    if (!sourceFile.metadata) {
      Alert.alert('Error', 'Metadata not loaded. Go back and try again.');
      return;
    }
    if (durationSeconds === 0) {
      Alert.alert('Error', 'Cannot read video duration.');
      return;
    }
    setIsStarting(true);
    try {
      const config: SplitConfig = {
        mode,
        numberOfParts: mode === 'equal-parts' ? numberOfParts : undefined,
        chunkDurationSeconds: mode === 'duration' ? chunkMinutes * 60 + chunkSeconds : undefined,
        markers: mode === 'markers' ? markers : undefined,
        maxSizeBytes: mode === 'size' ? maxSizeMB * 1024 * 1024 : undefined,
        useStreamCopy,
        outputLocation: 'gallery',
      };
      const jobId = await SplitService.startSplit(
        sourceFile,
        config,
        () => {},
        () => {},
        err => Alert.alert('Split Failed', err.message),
      );
      navigation.replace('Processing', {jobId});
    } catch (err) {
      setIsStarting(false);
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to start');
    }
  }, [
    chunkMinutes, chunkSeconds, durationSeconds, isStarting,
    markers, maxSizeMB, mode, navigation, numberOfParts, sourceFile, useStreamCopy,
  ]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.round(secs % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Nav */}
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
          <Text style={styles.backArrow}>{'\u2190'}</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>Split Video</Text>
        <View style={{width: 44}} />
      </View>

      {/* Source info */}
      <View style={styles.sourceInfo}>
        <Text style={styles.sourceName} numberOfLines={1}>{sourceFile.name}</Text>
        <Text style={styles.sourceDuration}>{formatTime(durationSeconds)} total</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Mode selector */}
        <Text style={styles.sectionTitle}>Split Mode</Text>
        {MODES.map(({mode: m, label, description, icon}) => (
          <TouchableOpacity
            key={m}
            style={[styles.modeCard, mode === m && styles.modeCardActive]}
            onPress={() => setMode(m)}
            accessibilityLabel={`Split mode: ${label}`}>
            <View style={[styles.modeIcon, mode === m && styles.modeIconActive]}>
              <Text style={styles.modeIconText}>{icon}</Text>
            </View>
            <View style={styles.modeText}>
              <Text style={[styles.modeLabel, mode === m && styles.modeLabelActive]}>{label}</Text>
              <Text style={styles.modeDesc}>{description}</Text>
            </View>
            {mode === m && <View style={styles.modeCheck}><Text style={styles.modeCheckText}>{'\u2713'}</Text></View>}
          </TouchableOpacity>
        ))}

        {/* Mode-specific config */}
        {mode === 'equal-parts' && (
          <View style={styles.configBox}>
            <Text style={styles.configLabel}>Number of parts: <Text style={styles.configValue}>{numberOfParts}</Text></Text>
            <View style={styles.stepperRow}>
              <TouchableOpacity style={styles.stepBtn} onPress={() => setNumberOfParts(p => Math.max(2, p - 1))}>
                <Text style={styles.stepBtnText}>-</Text>
              </TouchableOpacity>
              <View style={styles.stepDisplay}>
                <Text style={styles.stepDisplayText}>{numberOfParts}</Text>
              </View>
              <TouchableOpacity style={styles.stepBtn} onPress={() => setNumberOfParts(p => Math.min(100, p + 1))}>
                <Text style={styles.stepBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {mode === 'duration' && (
          <View style={styles.configBox}>
            <Text style={styles.configLabel}>Chunk duration</Text>
            <View style={styles.durationRow}>
              <View style={styles.durationField}>
                <TextInput
                  style={styles.durationInput}
                  value={String(chunkMinutes)}
                  onChangeText={t => setChunkMinutes(Math.max(0, parseInt(t, 10) || 0))}
                  keyboardType="numeric"
                  placeholderTextColor={Colors.textTertiary}
                />
                <Text style={styles.durationUnit}>min</Text>
              </View>
              <Text style={styles.durationColon}>:</Text>
              <View style={styles.durationField}>
                <TextInput
                  style={styles.durationInput}
                  value={String(chunkSeconds)}
                  onChangeText={t => setChunkSeconds(Math.max(0, Math.min(59, parseInt(t, 10) || 0)))}
                  keyboardType="numeric"
                  placeholderTextColor={Colors.textTertiary}
                />
                <Text style={styles.durationUnit}>sec</Text>
              </View>
            </View>
          </View>
        )}

        {mode === 'markers' && (
          <View style={styles.configBox}>
            <Text style={styles.configLabel}>Markers ({markers.length})</Text>
            {markers.map((marker, i) => (
              <View key={marker.id} style={styles.markerRow}>
                <Text style={styles.markerIndex}>#{i + 1}</Text>
                <Text style={styles.markerTime}>{formatTime(marker.timeSeconds)}</Text>
                <TouchableOpacity onPress={() => handleRemoveMarker(marker.id)} style={styles.markerDelete}>
                  <Text style={styles.markerDeleteText}>{'\u00d7'}</Text>
                </TouchableOpacity>
              </View>
            ))}
            <TouchableOpacity style={styles.addMarkerBtn} onPress={handleAddMarker}>
              <Text style={styles.addMarkerText}>+ Add Marker</Text>
            </TouchableOpacity>
          </View>
        )}

        {mode === 'size' && (
          <View style={styles.configBox}>
            <Text style={styles.configLabel}>Max size per part (MB): <Text style={styles.configValue}>{maxSizeMB}</Text></Text>
            <TextInput
              style={styles.sizeInput}
              value={String(maxSizeMB)}
              onChangeText={t => setMaxSizeMB(Math.max(1, parseInt(t, 10) || 1))}
              keyboardType="numeric"
              placeholderTextColor={Colors.textTertiary}
            />
          </View>
        )}

        {/* Stream copy toggle */}
        <View style={styles.streamCopyRow}>
          <View style={styles.streamCopyInfo}>
            <Text style={styles.streamCopyLabel}>Fast split (stream copy)</Text>
            <Text style={styles.streamCopyDesc}>
              {useStreamCopy
                ? 'Keyframe-accurate, instant — recommended for most videos'
                : 'Frame-accurate re-encode — slower but precise'}
            </Text>
          </View>
          <Switch
            value={useStreamCopy}
            onValueChange={setUseStreamCopy}
            trackColor={{false: Colors.surfaceBorder, true: Colors.primary + '60'}}
            thumbColor={useStreamCopy ? Colors.primary : Colors.textSecondary}
          />
        </View>

        {/* Estimate */}
        <View style={styles.estimateCard}>
          <View style={styles.estimateItem}>
            <Text style={styles.estimateLabel}>Output parts</Text>
            <Text style={styles.estimateValue}>{estimatedParts}</Text>
          </View>
          <View style={styles.estimateDivider} />
          <View style={styles.estimateItem}>
            <Text style={styles.estimateLabel}>~Avg. size each</Text>
            <Text style={styles.estimateValue}>
              {estimatedParts > 0 ? formatBytes(sourceFile.size / estimatedParts) : '—'}
            </Text>
          </View>
          <View style={styles.estimateDivider} />
          <View style={styles.estimateItem}>
            <Text style={styles.estimateLabel}>Mode</Text>
            <Text style={[styles.estimateValue, {color: useStreamCopy ? Colors.primary : Colors.accent}]}>
              {useStreamCopy ? 'Fast' : 'Accurate'}
            </Text>
          </View>
        </View>

        <View style={{height: Spacing['5xl']}} />
      </ScrollView>

      {/* Start */}
      <SafeAreaView style={styles.actionBar} edges={['bottom']}>
        <TouchableOpacity
          style={[styles.startBtn, isStarting && styles.startBtnDisabled]}
          onPress={handleStart}
          disabled={isStarting}
          accessibilityLabel="Start splitting">
          <Text style={styles.startBtnText}>
            {isStarting ? 'Starting\u2026' : `Split into ${estimatedParts} Parts`}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    </SafeAreaView>
  );
}

function computeEstimatedParts(mode: SplitMode, opts: {
  numberOfParts: number;
  chunkSeconds: number;
  maxSizeMB: number;
  durationSeconds: number;
  markers: SplitMarker[];
}): number {
  const {numberOfParts, chunkSeconds, maxSizeMB, durationSeconds, markers} = opts;
  switch (mode) {
    case 'halves': return 2;
    case 'equal-parts': return numberOfParts;
    case 'duration': return chunkSeconds > 0 ? Math.ceil(durationSeconds / chunkSeconds) : 1;
    case 'markers': return markers.length + 1;
    case 'size': return maxSizeMB > 0 ? Math.ceil((durationSeconds * 8 * 1024 * 1024) / (maxSizeMB * 1024 * 1024 * 8)) : 1;
    default: return 1;
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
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
  backBtn: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  backArrow: {fontSize: 22, color: Colors.primary},
  navTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: Typography.fontSize.md,
    fontWeight: '600',
    color: Colors.text,
  },
  sourceInfo: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceBorder,
  },
  sourceName: {fontSize: Typography.fontSize.sm, color: Colors.text, fontWeight: '500'},
  sourceDuration: {fontSize: Typography.fontSize.xs, color: Colors.textSecondary, marginTop: 2},
  scroll: {flex: 1},
  scrollContent: {paddingHorizontal: Spacing.base, paddingTop: Spacing.xl},
  sectionTitle: {
    fontSize: Typography.fontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.md,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    gap: Spacing.md,
  },
  modeCardActive: {borderColor: Colors.primary, backgroundColor: Colors.primary + '10'},
  modeIcon: {
    width: 40,
    height: 40,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeIconActive: {backgroundColor: Colors.primary + '25'},
  modeIconText: {fontSize: 20},
  modeText: {flex: 1},
  modeLabel: {fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.text},
  modeLabelActive: {color: Colors.primary},
  modeDesc: {fontSize: Typography.fontSize.xs, color: Colors.textSecondary, marginTop: 2},
  modeCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeCheckText: {color: Colors.background, fontSize: 14, fontWeight: '700'},
  configBox: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.base,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  configLabel: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.md},
  configValue: {color: Colors.primary, fontWeight: '700'},
  stepperRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.md},
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  stepBtnText: {fontSize: 24, color: Colors.primary, fontWeight: '300'},
  stepDisplay: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.md,
  },
  stepDisplayText: {fontSize: Typography.fontSize.xl, fontWeight: '700', color: Colors.text},
  durationRow: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm},
  durationField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  durationInput: {flex: 1, color: Colors.text, fontSize: Typography.fontSize.xl, fontWeight: '700'},
  durationUnit: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  durationColon: {fontSize: Typography.fontSize.xl, color: Colors.textSecondary},
  markerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceBorder,
    gap: Spacing.md,
  },
  markerIndex: {fontSize: Typography.fontSize.xs, color: Colors.textTertiary, width: 24},
  markerTime: {flex: 1, fontSize: Typography.fontSize.sm, color: Colors.text, fontWeight: '500'},
  markerDelete: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.errorSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerDeleteText: {color: Colors.error, fontSize: 18, fontWeight: '700'},
  addMarkerBtn: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    borderStyle: 'dashed',
  },
  addMarkerText: {color: Colors.primary, fontSize: Typography.fontSize.sm, fontWeight: '600'},
  sizeInput: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    fontSize: Typography.fontSize.xl,
    fontWeight: '700',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  streamCopyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.xl,
    marginBottom: Spacing.xl,
    gap: Spacing.md,
  },
  streamCopyInfo: {flex: 1},
  streamCopyLabel: {fontSize: Typography.fontSize.sm, color: Colors.text, fontWeight: '500'},
  streamCopyDesc: {fontSize: Typography.fontSize.xs, color: Colors.textSecondary, marginTop: 2},
  estimateCard: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    overflow: 'hidden',
  },
  estimateItem: {flex: 1, alignItems: 'center', padding: Spacing.md},
  estimateLabel: {fontSize: Typography.fontSize.xs, color: Colors.textSecondary, marginBottom: Spacing.xs},
  estimateValue: {fontSize: Typography.fontSize.md, fontWeight: '700', color: Colors.text},
  estimateDivider: {width: 1, backgroundColor: Colors.surfaceBorder},
  actionBar: {
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceBorder,
    backgroundColor: Colors.background,
  },
  startBtn: {
    backgroundColor: Colors.primary,
    margin: Spacing.base,
    paddingVertical: Spacing.base,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    ...Shadows.glow,
  },
  startBtnDisabled: {opacity: 0.6},
  startBtnText: {fontSize: Typography.fontSize.md, fontWeight: '700', color: Colors.background},
});
