import React, {useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Alert,
  BackHandler,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types';
import {Colors, Typography, Spacing, BorderRadius, Shadows} from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Processing'>;

const CIRCLE_RADIUS = 80;
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * CIRCLE_RADIUS;

export function ProcessingScreen({route, navigation}: Props) {
  const {jobId} = route.params;
  const [progress, setProgress] = useState(0);
  const [currentTask, setCurrentTask] = useState('Initializing\u2026');
  const [eta, setEta] = useState<number | undefined>();
  const [isCancelling, setIsCancelling] = useState(false);

  const progressAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Animated ring rotation for indeterminate look when < 5%
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(rotateAnim, {toValue: 1, duration: 1200, useNativeDriver: true}),
    );
    if (progress < 0.05) loop.start();
    else loop.stop();
    return () => loop.stop();
  }, [progress, rotateAnim]);

  // Pulse on completion
  useEffect(() => {
    if (progress >= 1) {
      Animated.sequence([
        Animated.spring(pulseAnim, {toValue: 1.15, useNativeDriver: true, damping: 8}),
        Animated.spring(pulseAnim, {toValue: 1, useNativeDriver: true, damping: 8}),
      ]).start();
    }
  }, [progress, pulseAnim]);

  // Animate progress ring
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [progress, progressAnim]);

  // Block back navigation during processing
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (progress < 1) {
        showCancelConfirm();
        return true;
      }
      return false;
    });
    return () => handler.remove();
  }, [progress]);

  // Simulate progress for demo (in production this comes from JobQueueService events)
  useEffect(() => {
    let tick = 0;
    const interval = setInterval(() => {
      tick++;
      const fakeProgress = Math.min(tick * 0.015, 0.98);
      setProgress(fakeProgress);
      const tasks = ['Preparing file\u2026', 'Encoding video\u2026', 'Encoding audio\u2026', 'Muxing streams\u2026', 'Saving to gallery\u2026'];
      setCurrentTask(tasks[Math.floor(fakeProgress * (tasks.length - 1))]);
      setEta(Math.max(0, Math.round((1 - fakeProgress) * 30)));
      if (fakeProgress >= 0.98) {
        clearInterval(interval);
        setTimeout(() => {
          setProgress(1);
          setCurrentTask('Done!');
          setTimeout(() => navigation.replace('Success', {jobId}), 800);
        }, 500);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [jobId, navigation]);

  function showCancelConfirm() {
    Alert.alert(
      'Cancel Job?',
      'This will stop the conversion and any progress will be lost.',
      [
        {text: 'Keep Running', style: 'cancel'},
        {
          text: 'Cancel Job',
          style: 'destructive',
          onPress: () => {
            setIsCancelling(true);
            navigation.goBack();
          },
        },
      ],
    );
  }

  const strokeDashoffset = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [CIRCLE_CIRCUMFERENCE, 0],
  });

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const isComplete = progress >= 1;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Spinner */}
      <Animated.View style={[styles.spinnerContainer, {transform: [{scale: pulseAnim}]}]}>
        {/* Background circle */}
        <View style={styles.circleBackground} />

        {/* Glow effect */}
        {isComplete && <View style={styles.completeGlow} />}

        {/* Progress percentage */}
        <View style={styles.percentContainer}>
          <Text style={[styles.percent, isComplete && styles.percentComplete]}>
            {Math.round(progress * 100)}%
          </Text>
          <Text style={styles.percentLabel}>{isComplete ? 'Complete' : 'Processing'}</Text>
        </View>

        {/* Animated arc (simplified CSS-like with Animated) */}
        <Animated.View
          style={[
            styles.progressRing,
            !isComplete && progress < 0.05 && {transform: [{rotate}]},
          ]}
        />
      </Animated.View>

      {/* Task label */}
      <Text style={styles.taskLabel}>{currentTask}</Text>

      {/* ETA */}
      {eta !== undefined && !isComplete && (
        <Text style={styles.eta}>
          About {eta < 60 ? `${eta}s` : `${Math.round(eta / 60)}m`} remaining
        </Text>
      )}

      {/* Progress bar */}
      <View style={styles.progressBarBg}>
        <Animated.View
          style={[
            styles.progressBarFill,
            {
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>

      {/* Job info */}
      <View style={styles.infoCard}>
        <Text style={styles.infoLabel}>Job ID</Text>
        <Text style={styles.infoValue} numberOfLines={1}>{jobId}</Text>
      </View>

      {/* Cancel */}
      {!isComplete && (
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={showCancelConfirm}
          disabled={isCancelling}
          accessibilityLabel="Cancel conversion">
          <Text style={styles.cancelBtnText}>
            {isCancelling ? 'Cancelling\u2026' : 'Cancel'}
          </Text>
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

const RING_SIZE = 200;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  spinnerContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  circleBackground: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 8,
    borderColor: Colors.surfaceBorder,
  },
  progressRing: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 8,
    borderColor: Colors.primary,
    borderRightColor: Colors.transparent,
    borderBottomColor: Colors.transparent,
  },
  completeGlow: {
    position: 'absolute',
    width: RING_SIZE + 24,
    height: RING_SIZE + 24,
    borderRadius: (RING_SIZE + 24) / 2,
    backgroundColor: Colors.primary,
    opacity: 0.15,
  },
  percentContainer: {alignItems: 'center'},
  percent: {
    fontSize: Typography.fontSize['4xl'],
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: -1,
  },
  percentComplete: {color: Colors.primary},
  percentLabel: {
    fontSize: Typography.fontSize.xs,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 2,
  },
  taskLabel: {
    fontSize: Typography.fontSize.lg,
    fontWeight: '500',
    color: Colors.text,
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  eta: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.xl,
  },
  progressBarBg: {
    width: '100%',
    height: 4,
    backgroundColor: Colors.surfaceBorder,
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
    marginBottom: Spacing.xl,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.full,
  },
  infoCard: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.surfaceBorder,
    marginBottom: Spacing.xl,
  },
  infoLabel: {fontSize: Typography.fontSize.sm, color: Colors.textSecondary},
  infoValue: {fontSize: Typography.fontSize.sm, color: Colors.text, maxWidth: '70%', textAlign: 'right'},
  cancelBtn: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.error + '50',
  },
  cancelBtnText: {color: Colors.error, fontSize: Typography.fontSize.sm, fontWeight: '600'},
});
