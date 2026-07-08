import React, {useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  ScrollView,
  StatusBar,
  Share,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types';
import {Colors, Typography, Spacing, BorderRadius, Shadows} from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Success'>;

export function SuccessScreen({route, navigation}: Props) {
  const {jobId} = route.params;
  const checkScale = useRef(new Animated.Value(0)).current;
  const checkOpacity = useRef(new Animated.Value(0)).current;
  const containerOpacity = useRef(new Animated.Value(0)).current;
  const rippleScale = useRef(new Animated.Value(0.5)).current;
  const rippleOpacity = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    StatusBar.setBackgroundColor(Colors.background);
    Animated.sequence([
      // Ripple
      Animated.parallel([
        Animated.spring(rippleScale, {toValue: 1.8, damping: 6, stiffness: 60, useNativeDriver: true}),
        Animated.timing(rippleOpacity, {toValue: 0, duration: 800, useNativeDriver: true}),
      ]),
      // Checkmark
      Animated.parallel([
        Animated.spring(checkScale, {toValue: 1, damping: 10, stiffness: 120, useNativeDriver: true}),
        Animated.timing(checkOpacity, {toValue: 1, duration: 300, useNativeDriver: true}),
      ]),
      // Content fade
      Animated.timing(containerOpacity, {toValue: 1, duration: 400, useNativeDriver: true}),
    ]).start();
  }, []);

  // Mock output file (in production this comes from the job result)
  const mockOutput = {
    name: 'Video (converted).mp4',
    size: '45.2 MB',
    uri: 'content://media/external/video/media/1234',
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: 'Share converted file',
        message: `Check out this file: ${mockOutput.name}`,
      });
    } catch {}
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>

        {/* Success animation */}
        <View style={styles.animationContainer}>
          {/* Ripple */}
          <Animated.View
            style={[
              styles.ripple,
              {transform: [{scale: rippleScale}], opacity: rippleOpacity},
            ]}
          />

          {/* Check circle */}
          <Animated.View
            style={[
              styles.checkCircle,
              {transform: [{scale: checkScale}], opacity: checkOpacity},
            ]}>
            <Text style={styles.checkIcon}>{'\u2713'}</Text>
          </Animated.View>
        </View>

        <Animated.View style={{opacity: containerOpacity, alignItems: 'center'}}>
          <Text style={styles.successTitle}>All done!</Text>
          <Text style={styles.successSubtitle}>Your file has been processed successfully</Text>

          {/* Output files */}
          <View style={styles.filesSection}>
            <Text style={styles.filesSectionTitle}>Output Files</Text>
            <View style={styles.fileCard}>
              <View style={styles.fileIconContainer}>
                <Text style={styles.fileIcon}>{'\uD83C\uDFA5'}</Text>
              </View>
              <View style={styles.fileInfo}>
                <Text style={styles.fileName} numberOfLines={1}>{mockOutput.name}</Text>
                <Text style={styles.fileSize}>{mockOutput.size}</Text>
              </View>
              <View style={[styles.fileBadge, {backgroundColor: Colors.success + '22'}]}>
                <Text style={[styles.fileBadgeText, {color: Colors.success}]}>Ready</Text>
              </View>
            </View>
          </View>

          {/* Action buttons */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.shareBtn}
              onPress={handleShare}
              accessibilityLabel="Share file">
              <Text style={styles.shareBtnText}>Share</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.convertAnotherBtn}
              onPress={() => navigation.popToTop()}
              accessibilityLabel="Convert another file">
              <Text style={styles.convertAnotherBtnText}>Convert Another</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.doneBtn}
              onPress={() => navigation.popToTop()}
              accessibilityLabel="Done">
              <Text style={styles.doneBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </ScrollView>
    </SafeAreaView>
  );
}

const CHECK_SIZE = 100;
const RIPPLE_SIZE = 180;

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.background},
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing['4xl'],
  },
  animationContainer: {
    width: RIPPLE_SIZE,
    height: RIPPLE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  ripple: {
    position: 'absolute',
    width: RIPPLE_SIZE,
    height: RIPPLE_SIZE,
    borderRadius: RIPPLE_SIZE / 2,
    backgroundColor: Colors.primary,
    opacity: 0.2,
  },
  checkCircle: {
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    borderRadius: CHECK_SIZE / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.glow,
  },
  checkIcon: {fontSize: 48, color: Colors.background, fontWeight: '700'},
  successTitle: {
    fontSize: Typography.fontSize['3xl'],
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
    letterSpacing: -0.5,
  },
  successSubtitle: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing['3xl'],
  },
  filesSection: {width: '100%', marginBottom: Spacing['2xl']},
  filesSectionTitle: {
    fontSize: Typography.fontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: Spacing.md,
  },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    gap: Spacing.md,
  },
  fileIconContainer: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileIcon: {fontSize: 24},
  fileInfo: {flex: 1},
  fileName: {fontSize: Typography.fontSize.sm, color: Colors.text, fontWeight: '500'},
  fileSize: {fontSize: Typography.fontSize.xs, color: Colors.textSecondary, marginTop: 2},
  fileBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  fileBadgeText: {fontSize: Typography.fontSize.xs, fontWeight: '600'},
  actions: {width: '100%', gap: Spacing.sm},
  shareBtn: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  shareBtnText: {fontSize: Typography.fontSize.md, color: Colors.text, fontWeight: '600'},
  convertAnotherBtn: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
  },
  convertAnotherBtnText: {fontSize: Typography.fontSize.md, color: Colors.primary, fontWeight: '600'},
  doneBtn: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    ...Shadows.glow,
  },
  doneBtnText: {fontSize: Typography.fontSize.md, color: Colors.background, fontWeight: '700'},
});
