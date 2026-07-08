import React, {useState, useCallback} from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  StatusBar,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList, ConversionPreset} from '../types';
import {Colors, Typography, Spacing, BorderRadius, Shadows} from '../theme';
import {PresetsService} from '../services/PresetsService';
import {ENCODER_LABELS, CONTAINER_LABELS} from '../constants/mediaRules';

type Props = NativeStackScreenProps<RootStackParamList, 'Presets'>;

export function PresetsScreen({navigation}: Props) {
  const [presets, setPresets] = useState(() => PresetsService.getAllPresets());

  const refresh = useCallback(() => {
    setPresets(PresetsService.getAllPresets());
  }, []);

  const handleDelete = useCallback((preset: ConversionPreset) => {
    if (preset.isBuiltIn) {
      Alert.alert('Cannot Delete', 'Built-in presets cannot be deleted.');
      return;
    }
    Alert.alert(
      'Delete Preset',
      `Delete "${preset.name}"?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            PresetsService.deletePreset(preset.id);
            refresh();
          },
        },
      ],
    );
  }, [refresh]);

  const renderPreset = useCallback(({item}: {item: ConversionPreset}) => (
    <View style={styles.presetCard}>
      <View style={styles.presetHeader}>
        <View style={[styles.presetBadge, item.isBuiltIn && styles.builtInBadge]}>
          <Text style={[styles.presetBadgeText, item.isBuiltIn && styles.builtInBadgeText]}>
            {item.isBuiltIn ? 'Built-in' : 'Custom'}
          </Text>
        </View>
        {!item.isBuiltIn && (
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={() => handleDelete(item)}
            accessibilityLabel={`Delete preset ${item.name}`}>
            <Text style={styles.deleteBtnText}>{'\u00d7'}</Text>
          </TouchableOpacity>
        )}
      </View>
      <Text style={styles.presetName}>{item.name}</Text>
      {item.description && (
        <Text style={styles.presetDesc}>{item.description}</Text>
      )}
      <View style={styles.presetDetails}>
        <DetailChip label={CONTAINER_LABELS[item.config.container] ?? item.config.container.toUpperCase()} />
        {item.config.videoCodec && (
          <DetailChip label={ENCODER_LABELS[item.config.videoCodec] ?? item.config.videoCodec} />
        )}
        {item.config.audioCodec && (
          <DetailChip label={ENCODER_LABELS[item.config.audioCodec] ?? item.config.audioCodec} />
        )}
        <DetailChip label={item.config.resolution === 'original' ? 'Original res.' : item.config.resolution} />
      </View>
    </View>
  ), [handleDelete]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <View style={styles.navBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
          <Text style={styles.backArrow}>{'\u2190'}</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>Presets</Text>
        <View style={{width: 44}} />
      </View>

      <FlatList
        data={presets}
        keyExtractor={item => item.id}
        renderItem={renderPreset}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>{'\u2605'}</Text>
            <Text style={styles.emptyTitle}>No presets yet</Text>
            <Text style={styles.emptySubtitle}>Save a conversion profile from the Convert screen</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

function DetailChip({label}: {label: string}) {
  return (
    <View style={styles.detailChip}>
      <Text style={styles.detailChipText}>{label}</Text>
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
  listContent: {paddingHorizontal: Spacing.base, paddingTop: Spacing.base, paddingBottom: Spacing['4xl']},
  presetCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  presetHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm},
  presetBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  builtInBadge: {backgroundColor: Colors.primary + '15', borderColor: Colors.primary + '30'},
  presetBadgeText: {fontSize: Typography.fontSize.xs, color: Colors.textSecondary, fontWeight: '500'},
  builtInBadgeText: {color: Colors.primary},
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.errorSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {color: Colors.error, fontSize: 18, fontWeight: '700'},
  presetName: {fontSize: Typography.fontSize.lg, fontWeight: '600', color: Colors.text, marginBottom: 4},
  presetDesc: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.md},
  presetDetails: {flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs, marginTop: Spacing.xs},
  detailChip: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.xs,
  },
  detailChipText: {fontSize: Typography.fontSize.xs, color: Colors.textTertiary},
  emptyState: {alignItems: 'center', paddingTop: Spacing['5xl']},
  emptyIcon: {fontSize: 48, marginBottom: Spacing.md},
  emptyTitle: {fontSize: Typography.fontSize.xl, fontWeight: '600', color: Colors.text, marginBottom: Spacing.sm},
  emptySubtitle: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary, textAlign: 'center', paddingHorizontal: Spacing.xl},
});
