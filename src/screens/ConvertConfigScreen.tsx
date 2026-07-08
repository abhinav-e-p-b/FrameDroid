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
import type {RootStackParamList, ConversionConfig, OutputContainer} from '../types';
import {Colors, Typography, Spacing, BorderRadius, Shadows} from '../theme';
import {ConvertService} from '../services/ConvertService';
import {
  VIDEO_CONTAINERS,
  AUDIO_CONTAINERS,
  IMAGE_CONTAINERS,
  ENCODER_LABELS,
  CONTAINER_LABELS,
  CRF_RANGES,
  RESOLUTION_OPTIONS,
  FPS_OPTIONS,
  getCompatibleVideoEncoders,
  getCompatibleAudioEncoders,
  getDefaultEncoder,
  isVideoContainer,
  isAudioContainer,
} from '../constants/mediaRules';
import {PresetsService} from '../services/PresetsService';

type Props = NativeStackScreenProps<RootStackParamList, 'ConvertConfig'>;

const DEFAULT_CONFIG: ConversionConfig = {
  container: 'mp4',
  videoCodec: 'libx264',
  audioCodec: 'aac',
  videoBitrateMode: 'crf',
  crf: 23,
  videoBitrateKbps: 6000,
  audioBitrateKbps: 128,
  resolution: 'original',
  scalingAlgorithm: 'bicubic',
  fps: 'original',
  useHardwareAcceleration: false,
};

export function ConvertConfigScreen({route, navigation}: Props) {
  const {sourceFile} = route.params;
  const mediaKind = sourceFile.metadata?.mediaKind ?? 'video';

  const [config, setConfig] = useState<ConversionConfig>(() => {
    const c = {...DEFAULT_CONFIG};
    // Auto-select best default container for media kind
    if (mediaKind === 'audio') {
      c.container = 'mp3';
      c.audioCodec = 'libmp3lame';
    } else if (mediaKind === 'image') {
      c.container = 'jpg';
      c.imageCodec = 'mjpeg';
    }
    return c;
  });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [showSavePreset, setShowSavePreset] = useState(false);
  const presets = PresetsService.getAllPresets();

  const updateConfig = useCallback((partial: Partial<ConversionConfig>) => {
    setConfig(prev => ({...prev, ...partial}));
  }, []);

  const handleContainerChange = useCallback((container: OutputContainer) => {
    const newVideoCodec = isVideoContainer(container)
      ? (getCompatibleVideoEncoders(container)[0] as any) ?? 'libx264'
      : undefined;
    const newAudioCodec = isAudioContainer(container)
      ? (getCompatibleAudioEncoders(container)[0] as any) ?? 'aac'
      : undefined;
    updateConfig({container, videoCodec: newVideoCodec, audioCodec: newAudioCodec});
  }, [updateConfig]);

  const handleStartConvert = useCallback(async () => {
    if (isStarting) return;
    if (!sourceFile.metadata) {
      Alert.alert('Error', 'Media metadata not loaded. Go back and try again.');
      return;
    }
    setIsStarting(true);
    try {
      const jobId = await ConvertService.startConversion(
        sourceFile,
        config,
        () => {},
        () => {},
        (err) => Alert.alert('Conversion Failed', err.message),
      );
      navigation.replace('Processing', {jobId});
    } catch (err) {
      setIsStarting(false);
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to start conversion');
    }
  }, [config, isStarting, navigation, sourceFile]);

  const handleSavePreset = useCallback(() => {
    if (!presetName.trim()) {
      Alert.alert('Name Required', 'Enter a name for this preset.');
      return;
    }
    PresetsService.savePreset(presetName.trim(), config);
    setShowSavePreset(false);
    setPresetName('');
    Alert.alert('Saved!', `Preset "${presetName.trim()}" has been saved.`);
  }, [config, presetName]);

  const crfRange = CRF_RANGES[config.videoCodec ?? 'libx264'] ?? CRF_RANGES.libx264;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Navbar */}
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
          <Text style={styles.backArrow}>{'\u2190'}</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>Convert</Text>
        <TouchableOpacity onPress={() => setShowSavePreset(true)} style={styles.savePresetBtn}>
          <Text style={styles.savePresetText}>Save</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Presets selector */}
        <Section title="Presets">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.presetRow}>
              {presets.map(preset => (
                <TouchableOpacity
                  key={preset.id}
                  style={styles.presetChip}
                  onPress={() => setConfig({...DEFAULT_CONFIG, ...preset.config})}>
                  <Text style={styles.presetChipText}>{preset.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </Section>

        {/* Format picker */}
        <Section title="Output Format">
          {mediaKind !== 'audio' && mediaKind !== 'image' && (
            <FormatGroup
              label="Video"
              containers={VIDEO_CONTAINERS as unknown as string[]}
              selected={config.container}
              onSelect={handleContainerChange as (c: string) => void}
            />
          )}
          <FormatGroup
            label="Audio"
            containers={AUDIO_CONTAINERS as unknown as string[]}
            selected={config.container}
            onSelect={handleContainerChange as (c: string) => void}
          />
          <FormatGroup
            label="Image"
            containers={IMAGE_CONTAINERS as unknown as string[]}
            selected={config.container}
            onSelect={handleContainerChange as (c: string) => void}
          />
        </Section>

        {/* Encoder */}
        {isVideoContainer(config.container) && (
          <Section title="Video Encoder">
            <EncoderPicker
              options={getCompatibleVideoEncoders(config.container)}
              selected={config.videoCodec ?? ''}
              onSelect={v => updateConfig({videoCodec: v as any})}
            />
          </Section>
        )}

        {/* Quality slider */}
        {isVideoContainer(config.container) && (
          <Section title="Quality vs. Size">
            <View style={styles.bitrateRow}>
              <TouchableOpacity
                style={[styles.modeBtn, config.videoBitrateMode === 'crf' && styles.modeBtnActive]}
                onPress={() => updateConfig({videoBitrateMode: 'crf'})}>
                <Text style={[styles.modeBtnText, config.videoBitrateMode === 'crf' && styles.modeBtnTextActive]}>
                  Quality (CRF)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeBtn, config.videoBitrateMode === 'bitrate' && styles.modeBtnActive]}
                onPress={() => updateConfig({videoBitrateMode: 'bitrate'})}>
                <Text style={[styles.modeBtnText, config.videoBitrateMode === 'bitrate' && styles.modeBtnTextActive]}>
                  Target Bitrate
                </Text>
              </TouchableOpacity>
            </View>

            {config.videoBitrateMode === 'crf' ? (
              <View style={styles.crfContainer}>
                <View style={styles.crfRow}>
                  <Text style={styles.crfLabel}>CRF: <Text style={styles.crfValue}>{config.crf}</Text></Text>
                  <Text style={styles.crfHint}>
                    {config.crf <= 18 ? 'Visually Lossless' : config.crf <= 23 ? 'High Quality' : config.crf <= 28 ? 'Good Quality' : 'Small File'}
                  </Text>
                </View>
                <View style={styles.crfTrack}>
                  {Array.from({length: 8}, (_, i) => {
                    const val = Math.round(crfRange.min + (i / 7) * (crfRange.max - crfRange.min));
                    const isActive = config.crf <= val;
                    return (
                      <TouchableOpacity
                        key={i}
                        style={[styles.crfSegment, isActive && styles.crfSegmentActive]}
                        onPress={() => updateConfig({crf: val})}
                      />
                    );
                  })}
                </View>
                <View style={styles.crfEndLabels}>
                  <Text style={styles.crfEndText}>Higher Quality</Text>
                  <Text style={styles.crfEndText}>Smaller File</Text>
                </View>
              </View>
            ) : (
              <NumberInput
                label="Video Bitrate (kbps)"
                value={config.videoBitrateKbps}
                onChange={v => updateConfig({videoBitrateKbps: v})}
                min={100}
                max={100000}
              />
            )}
          </Section>
        )}

        {/* Resolution */}
        <Section title="Resolution">
          <View style={styles.chipRow}>
            {RESOLUTION_OPTIONS.map(({label, value}) => (
              <TouchableOpacity
                key={value}
                style={[styles.chip, config.resolution === value && styles.chipActive]}
                onPress={() => updateConfig({resolution: value as any})}>
                <Text style={[styles.chipText, config.resolution === value && styles.chipTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Section>

        {/* HW Acceleration toggle */}
        <Section title="Hardware Acceleration">
          <View style={styles.toggleRow}>
            <View style={styles.toggleInfo}>
              <Text style={styles.toggleLabel}>Hardware acceleration</Text>
              <Text style={styles.toggleSubtitle}>Faster encoding (may vary by device)</Text>
            </View>
            <Switch
              value={config.useHardwareAcceleration}
              onValueChange={v => updateConfig({useHardwareAcceleration: v})}
              trackColor={{false: Colors.surfaceBorder, true: Colors.primary + '60'}}
              thumbColor={config.useHardwareAcceleration ? Colors.primary : Colors.textSecondary}
            />
          </View>
        </Section>

        {/* Advanced */}
        <TouchableOpacity
          style={styles.advancedToggle}
          onPress={() => setShowAdvanced(!showAdvanced)}>
          <Text style={styles.advancedToggleText}>
            {showAdvanced ? '\u25b2' : '\u25bc'} Advanced Options
          </Text>
        </TouchableOpacity>

        {showAdvanced && (
          <>
            {!isAudioContainer(config.container) && (
              <Section title="Frame Rate">
                <View style={styles.chipRow}>
                  {FPS_OPTIONS.map(({label, value}) => (
                    <TouchableOpacity
                      key={value}
                      style={[styles.chip, config.fps === value && styles.chipActive]}
                      onPress={() => updateConfig({fps: value as any})}>
                      <Text style={[styles.chipText, config.fps === value && styles.chipTextActive]}>{label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </Section>
            )}

            <Section title="Audio">
              <EncoderPicker
                options={getCompatibleAudioEncoders(config.container)}
                selected={config.audioCodec ?? ''}
                onSelect={v => updateConfig({audioCodec: v as any})}
              />
              <NumberInput
                label="Audio Bitrate (kbps)"
                value={config.audioBitrateKbps}
                onChange={v => updateConfig({audioBitrateKbps: v})}
                min={32}
                max={512}
              />
            </Section>
          </>
        )}

        {/* Save preset modal */}
        {showSavePreset && (
          <View style={styles.savePresetPanel}>
            <Text style={styles.savePresetTitle}>Save as Preset</Text>
            <TextInput
              style={styles.savePresetInput}
              placeholder="Preset name…"
              placeholderTextColor={Colors.textTertiary}
              value={presetName}
              onChangeText={setPresetName}
              autoFocus
            />
            <View style={styles.savePresetActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowSavePreset(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmBtn} onPress={handleSavePreset}>
                <Text style={styles.confirmBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={{height: Spacing['5xl']}} />
      </ScrollView>

      {/* Start button */}
      <SafeAreaView style={styles.actionBar} edges={['bottom']}>
        <TouchableOpacity
          style={[styles.startBtn, isStarting && styles.startBtnDisabled]}
          onPress={handleStartConvert}
          disabled={isStarting}
          accessibilityLabel="Start conversion">
          <Text style={styles.startBtnText}>
            {isStarting ? 'Starting…' : `Convert to ${config.container.toUpperCase()}`}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    </SafeAreaView>
  );
}

// ─── Sub-components ────────────────────────────────────────────────────────────

function Section({title, children}: {title: string; children: React.ReactNode}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function FormatGroup({label, containers, selected, onSelect}: {
  label: string;
  containers: string[];
  selected: string;
  onSelect: (c: string) => void;
}) {
  return (
    <View style={styles.formatGroup}>
      <Text style={styles.formatGroupLabel}>{label}</Text>
      <View style={styles.chipRow}>
        {containers.map(c => (
          <TouchableOpacity
            key={c}
            style={[styles.chip, selected === c && styles.chipActive]}
            onPress={() => onSelect(c)}>
            <Text style={[styles.chipText, selected === c && styles.chipTextActive]}>
              {CONTAINER_LABELS[c] ?? c.toUpperCase()}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

function EncoderPicker({options, selected, onSelect}: {
  options: string[];
  selected: string;
  onSelect: (v: string) => void;
}) {
  if (options.length === 0) return null;
  return (
    <View style={styles.chipRow}>
      {options.map(opt => (
        <TouchableOpacity
          key={opt}
          style={[styles.chip, selected === opt && styles.chipActive]}
          onPress={() => onSelect(opt)}>
          <Text style={[styles.chipText, selected === opt && styles.chipTextActive]}>
            {ENCODER_LABELS[opt] ?? opt}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function NumberInput({label, value, onChange, min, max}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
}) {
  return (
    <View style={styles.numberInput}>
      <Text style={styles.numberInputLabel}>{label}</Text>
      <TextInput
        style={styles.numberInputField}
        value={String(value)}
        onChangeText={t => {
          const n = parseInt(t, 10);
          if (!isNaN(n)) onChange(Math.max(min, Math.min(max, n)));
        }}
        keyboardType="numeric"
        placeholderTextColor={Colors.textTertiary}
      />
    </View>
  );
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
  savePresetBtn: {paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm},
  savePresetText: {color: Colors.primary, fontSize: Typography.fontSize.sm, fontWeight: '600'},
  scroll: {flex: 1},
  scrollContent: {paddingHorizontal: Spacing.base},
  section: {marginTop: Spacing.xl},
  sectionTitle: {
    fontSize: Typography.fontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.md,
  },
  presetRow: {flexDirection: 'row', gap: Spacing.sm, paddingBottom: Spacing.xs},
  presetChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  presetChipText: {fontSize: Typography.fontSize.sm, color: Colors.text},
  formatGroup: {marginBottom: Spacing.md},
  formatGroupLabel: {
    fontSize: Typography.fontSize.xs,
    color: Colors.textTertiary,
    marginBottom: Spacing.sm,
    fontWeight: '500',
  },
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm},
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  chipActive: {backgroundColor: Colors.primary + '20', borderColor: Colors.primary},
  chipText: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  chipTextActive: {color: Colors.primary, fontWeight: '600'},
  bitrateRow: {flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.md},
  modeBtn: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  modeBtnActive: {borderColor: Colors.primary, backgroundColor: Colors.primary + '15'},
  modeBtnText: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  modeBtnTextActive: {color: Colors.primary, fontWeight: '600'},
  crfContainer: {marginTop: Spacing.sm},
  crfRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md},
  crfLabel: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  crfValue: {color: Colors.primary, fontWeight: '700', fontSize: Typography.fontSize.md},
  crfHint: {fontSize: Typography.fontSize.xs, color: Colors.textTertiary},
  crfTrack: {flexDirection: 'row', height: 8, borderRadius: BorderRadius.full, overflow: 'hidden', gap: 2},
  crfSegment: {flex: 1, backgroundColor: Colors.surfaceBorder, borderRadius: 2},
  crfSegmentActive: {backgroundColor: Colors.primary},
  crfEndLabels: {flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.xs},
  crfEndText: {fontSize: Typography.fontSize.xs, color: Colors.textTertiary},
  toggleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  toggleInfo: {flex: 1},
  toggleLabel: {fontSize: Typography.fontSize.sm, color: Colors.text, fontWeight: '500'},
  toggleSubtitle: {fontSize: Typography.fontSize.xs, color: Colors.textSecondary, marginTop: 2},
  advancedToggle: {marginTop: Spacing.xl, alignItems: 'center', paddingVertical: Spacing.md},
  advancedToggleText: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  numberInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  numberInputLabel: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  numberInputField: {
    color: Colors.text,
    fontSize: Typography.fontSize.md,
    fontWeight: '600',
    textAlign: 'right',
    minWidth: 80,
  },
  savePresetPanel: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  savePresetTitle: {fontSize: Typography.fontSize.lg, fontWeight: '600', color: Colors.text, marginBottom: Spacing.md},
  savePresetInput: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    color: Colors.text,
    fontSize: Typography.fontSize.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    marginBottom: Spacing.md,
  },
  savePresetActions: {flexDirection: 'row', gap: Spacing.md},
  cancelBtn: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  cancelBtnText: {color: Colors.textSecondary, fontWeight: '600'},
  confirmBtn: {
    flex: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
  },
  confirmBtnText: {color: Colors.background, fontWeight: '700'},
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
