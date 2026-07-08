import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  StatusBar,
  Alert,
  Linking,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList, AppSettings} from '../types';
import {DEFAULT_SETTINGS} from '../types';
import {Colors, Typography, Spacing, BorderRadius} from '../theme';
import {StorageBridge} from '../services/StorageBridge';
import {createMMKV} from 'react-native-mmkv';

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>;

const settingsStorage = createMMKV({id: 'framedroid-settings'});

function loadSettings(): AppSettings {
  try {
    const json = settingsStorage.getString('settings_v1');
    return json ? {...DEFAULT_SETTINGS, ...JSON.parse(json)} : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: AppSettings): void {
  settingsStorage.set('settings_v1', JSON.stringify(settings));
}

export function SettingsScreen({navigation}: Props) {
  const [settings, setSettings] = useState<AppSettings>(loadSettings);

  const update = (partial: Partial<AppSettings>) => {
    const next = {...settings, ...partial};
    setSettings(next);
    saveSettings(next);
  };

  const handleClearCache = async () => {
    Alert.alert(
      'Clear Cache',
      'Remove temporary conversion files from app storage?',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            const count = await StorageBridge.clearCache();
            Alert.alert('Done', `Cleared ${count} temporary file(s).`);
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      <View style={styles.navBar}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
          <Text style={styles.backArrow}>{'\u2190'}</Text>
        </TouchableOpacity>
        <Text style={styles.navTitle}>Settings</Text>
        <View style={{width: 44}} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        <SettingsGroup title="Output">
          <SettingsItem label="Output location">
            <TouchableOpacity
              style={styles.valueSelector}
              onPress={() => {
                Alert.alert('Output Location', 'Choose where converted files are saved', [
                  {text: 'Gallery', onPress: () => update({outputLocation: 'gallery'})},
                  {text: 'App Folder', onPress: () => update({outputLocation: 'app-files'})},
                  {text: 'Cancel', style: 'cancel'},
                ]);
              }}>
              <Text style={styles.valueSelectorText}>
                {settings.outputLocation === 'gallery' ? 'Gallery' : 'App Folder'}
              </Text>
              <Text style={styles.valueSelectorArrow}>{'>'}</Text>
            </TouchableOpacity>
          </SettingsItem>
        </SettingsGroup>

        <SettingsGroup title="Performance">
          <SettingsItem
            label="Concurrent jobs"
            description="Max parallel conversions (1 recommended on most phones)">
            <View style={styles.stepperMini}>
              <TouchableOpacity
                style={styles.stepMiniBtn}
                onPress={() => update({maxConcurrentJobs: Math.max(1, settings.maxConcurrentJobs - 1)})}>
                <Text style={styles.stepMiniBtnText}>-</Text>
              </TouchableOpacity>
              <Text style={styles.stepMiniValue}>{settings.maxConcurrentJobs}</Text>
              <TouchableOpacity
                style={styles.stepMiniBtn}
                onPress={() => update({maxConcurrentJobs: Math.min(3, settings.maxConcurrentJobs + 1)})}>
                <Text style={styles.stepMiniBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </SettingsItem>
          <SettingsItem
            label="Hardware acceleration by default"
            description="Use hardware encoding when available">
            <Switch
              value={settings.defaultHardwareAcceleration}
              onValueChange={v => update({defaultHardwareAcceleration: v})}
              trackColor={{false: Colors.surfaceBorder, true: Colors.primary + '60'}}
              thumbColor={settings.defaultHardwareAcceleration ? Colors.primary : Colors.textSecondary}
            />
          </SettingsItem>
        </SettingsGroup>

        <SettingsGroup title="Debug">
          <SettingsItem
            label="Show technical log"
            description="Display raw FFmpeg stderr (advanced users)">
            <Switch
              value={settings.showTechnicalLog}
              onValueChange={v => update({showTechnicalLog: v})}
              trackColor={{false: Colors.surfaceBorder, true: Colors.primary + '60'}}
              thumbColor={settings.showTechnicalLog ? Colors.primary : Colors.textSecondary}
            />
          </SettingsItem>
        </SettingsGroup>

        <SettingsGroup title="Storage">
          <TouchableOpacity style={styles.actionItem} onPress={handleClearCache}>
            <Text style={styles.actionItemLabel}>Clear cache</Text>
            <Text style={styles.actionItemArrow}>{'>'}</Text>
          </TouchableOpacity>
        </SettingsGroup>

        <SettingsGroup title="About">
          <SettingsItem label="Version">
            <Text style={styles.metaValue}>1.0.0</Text>
          </SettingsItem>
          <SettingsItem label="FFmpeg integration">
            <Text style={styles.metaValue}>Option A (NDK)</Text>
          </SettingsItem>
          <TouchableOpacity
            style={styles.actionItem}
            onPress={() => Linking.openURL('https://ffmpeg.org/legal.html')}>
            <Text style={styles.actionItemLabel}>FFmpeg License (GPLv3)</Text>
            <Text style={styles.actionItemArrow}>{'\u2197'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionItem}
            onPress={() => Linking.openURL('https://github.com/66HEX/frame')}>
            <Text style={styles.actionItemLabel}>Frame (inspiration)</Text>
            <Text style={styles.actionItemArrow}>{'\u2197'}</Text>
          </TouchableOpacity>
        </SettingsGroup>

        <View style={styles.disclaimer}>
          <Text style={styles.disclaimerText}>
            FrameDroid is fully offline. No data is collected, no accounts required, no network calls.
            FFmpeg is licensed under GPLv3.
          </Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

function SettingsGroup({title, children}: {title: string; children: React.ReactNode}) {
  return (
    <View style={styles.group}>
      <Text style={styles.groupTitle}>{title}</Text>
      <View style={styles.groupContent}>{children}</View>
    </View>
  );
}

function SettingsItem({label, description, children}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.settingsItem}>
      <View style={styles.settingsItemInfo}>
        <Text style={styles.settingsItemLabel}>{label}</Text>
        {description && <Text style={styles.settingsItemDesc}>{description}</Text>}
      </View>
      {children}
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
  scroll: {flex: 1},
  scrollContent: {paddingHorizontal: Spacing.base, paddingBottom: Spacing['5xl']},
  group: {marginTop: Spacing.xl},
  groupTitle: {
    fontSize: Typography.fontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.sm,
  },
  groupContent: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    overflow: 'hidden',
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceBorder,
    gap: Spacing.md,
  },
  settingsItemInfo: {flex: 1},
  settingsItemLabel: {fontSize: Typography.fontSize.sm, color: Colors.text},
  settingsItemDesc: {fontSize: Typography.fontSize.xs, color: Colors.textSecondary, marginTop: 2},
  valueSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  valueSelectorText: {fontSize: Typography.fontSize.sm, color: Colors.primary, fontWeight: '500'},
  valueSelectorArrow: {fontSize: Typography.fontSize.sm, color: Colors.textTertiary},
  stepperMini: {flexDirection: 'row', alignItems: 'center', gap: Spacing.sm},
  stepMiniBtn: {
    width: 32,
    height: 32,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  stepMiniBtnText: {fontSize: 20, color: Colors.primary, fontWeight: '300'},
  stepMiniValue: {fontSize: Typography.fontSize.md, fontWeight: '700', color: Colors.text, minWidth: 20, textAlign: 'center'},
  metaValue: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  actionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceBorder,
  },
  actionItemLabel: {fontSize: Typography.fontSize.sm, color: Colors.text},
  actionItemArrow: {fontSize: Typography.fontSize.sm, color: Colors.textTertiary},
  disclaimer: {
    marginTop: Spacing.xl,
    padding: Spacing.md,
  },
  disclaimerText: {
    fontSize: Typography.fontSize.xs,
    color: Colors.textTertiary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
