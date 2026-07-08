import React, {useCallback, useEffect, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
  Alert,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList, SourceFile} from '../types';
import {Colors, Typography, Spacing, BorderRadius, Shadows} from '../theme';
import {pickMediaFile} from '../utils/filePicker';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({navigation}: Props) {
  const [isLoading, setIsLoading] = useState(false);

  const handlePickFile = useCallback(async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const file = await pickMediaFile();
      if (file) {
        navigation.push('MediaDetails', {sourceFile: file});
      }
    } catch (err) {
      Alert.alert(
        'Error',
        err instanceof Error ? err.message : 'Failed to open file',
        [{text: 'OK'}],
      );
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, navigation]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.appName}>FrameDroid</Text>
            <Text style={styles.subtitle}>Media conversion & splitting</Text>
          </View>
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={() => navigation.push('Settings')}
            accessibilityLabel="Open settings">
            <Text style={styles.settingsIcon}>{'\u2699'}</Text>
          </TouchableOpacity>
        </View>

        {/* Main CTA */}
        <TouchableOpacity
          style={[styles.mainCTA, isLoading && styles.ctaLoading]}
          onPress={handlePickFile}
          activeOpacity={0.85}
          accessibilityLabel="Select media file to convert or split"
          accessibilityRole="button">
          <View style={styles.ctaIconContainer}>
            <Text style={styles.ctaIcon}>{'+'}</Text>
          </View>
          <Text style={styles.ctaTitle}>
            {isLoading ? 'Opening…' : 'Select Media'}
          </Text>
          <Text style={styles.ctaSubtitle}>Video • Audio • Image</Text>
        </TouchableOpacity>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          <QuickActionCard
            icon="\u2702"
            label="Split"
            description="Cut video into parts"
            color={Colors.primary}
            onPress={handlePickFile}
          />
          <QuickActionCard
            icon="\u21d4"
            label="Convert"
            description="Change format & codec"
            color={Colors.accent}
            onPress={handlePickFile}
          />
          <QuickActionCard
            icon="\u2605"
            label="Presets"
            description="Saved profiles"
            color="#7C4DFF"
            onPress={() => navigation.push('Presets')}
          />
        </View>

        {/* Feature Pills */}
        <View style={styles.featurePills}>
          {[
            'Offline & Private',
            'No Cloud',
            'Hardware Accel',
            'H.264 • H.265 • AV1 • VP9',
          ].map(feat => (
            <View key={feat} style={styles.pill}>
              <Text style={styles.pillText}>{feat}</Text>
            </View>
          ))}
        </View>

        {/* Formats row */}
        <View style={styles.formatsContainer}>
          <Text style={styles.sectionTitle}>Supported Formats</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.formatRow}>
              {[
                {label: 'MP4', color: Colors.primary},
                {label: 'MKV', color: Colors.primary},
                {label: 'WebM', color: Colors.primary},
                {label: 'MOV', color: Colors.primary},
                {label: 'GIF', color: Colors.accent},
                {label: 'MP3', color: Colors.accent},
                {label: 'FLAC', color: Colors.accent},
                {label: 'WAV', color: Colors.accent},
                {label: 'PNG', color: '#7C4DFF'},
                {label: 'WebP', color: '#7C4DFF'},
                {label: 'JPEG', color: '#7C4DFF'},
              ].map(({label, color}) => (
                <View key={label} style={[styles.formatBadge, {borderColor: color}]}>
                  <Text style={[styles.formatLabel, {color}]}>{label}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

function QuickActionCard({
  icon,
  label,
  description,
  color,
  onPress,
}: {
  icon: string;
  label: string;
  description: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.qaCard}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityLabel={`${label}: ${description}`}>
      <View style={[styles.qaIcon, {backgroundColor: color + '22'}]}>
        <Text style={[styles.qaIconText, {color}]}>{icon}</Text>
      </View>
      <Text style={styles.qaLabel}>{label}</Text>
      <Text style={styles.qaDescription}>{description}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing['4xl'],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.base,
    marginBottom: Spacing.xl,
  },
  appName: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  settingsIcon: {
    fontSize: 20,
    color: Colors.textSecondary,
  },
  mainCTA: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    borderWidth: 1.5,
    borderColor: Colors.primary + '40',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing['3xl'],
    marginBottom: Spacing.xl,
    ...Shadows.md,
  },
  ctaLoading: {
    opacity: 0.7,
  },
  ctaIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    ...Shadows.glow,
  },
  ctaIcon: {
    fontSize: 36,
    color: Colors.background,
    fontWeight: '300',
    lineHeight: 40,
  },
  ctaTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  ctaSubtitle: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.md,
  },
  quickActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginBottom: Spacing.xl,
  },
  qaCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  qaIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  qaIconText: {
    fontSize: 20,
  },
  qaLabel: {
    fontSize: Typography.fontSize.md,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 2,
  },
  qaDescription: {
    fontSize: Typography.fontSize.xs,
    color: Colors.textSecondary,
    lineHeight: 14,
  },
  featurePills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  pill: {
    backgroundColor: Colors.primary + '15',
    borderRadius: BorderRadius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.primary + '30',
  },
  pillText: {
    fontSize: Typography.fontSize.xs,
    color: Colors.primary,
    fontWeight: '500',
  },
  formatsContainer: {
    marginBottom: Spacing.xl,
  },
  formatRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  formatBadge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.sm,
    borderWidth: 1,
    backgroundColor: Colors.surface,
  },
  formatLabel: {
    fontSize: Typography.fontSize.sm,
    fontWeight: '600',
  },
});
