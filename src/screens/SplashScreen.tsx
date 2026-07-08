import React, {useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
  Dimensions,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../types';
import {Colors, Typography, Spacing} from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

const {width, height} = Dimensions.get('window');

export function SplashScreen({navigation}: Props) {
  const logoScale = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;
  const ring1Scale = useRef(new Animated.Value(0.6)).current;
  const ring1Opacity = useRef(new Animated.Value(0.6)).current;
  const ring2Scale = useRef(new Animated.Value(0.6)).current;
  const ring2Opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    StatusBar.setBackgroundColor(Colors.background);
    StatusBar.setBarStyle('light-content');

    Animated.sequence([
      // Logo entrance
      Animated.parallel([
        Animated.spring(logoScale, {
          toValue: 1,
          damping: 12,
          stiffness: 100,
          mass: 1,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(glowOpacity, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
      ]),
      // Rings pulse
      Animated.parallel([
        Animated.loop(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(ring1Scale, {toValue: 1.4, duration: 900, useNativeDriver: true}),
              Animated.timing(ring1Opacity, {toValue: 0, duration: 900, useNativeDriver: true}),
            ]),
            Animated.parallel([
              Animated.timing(ring1Scale, {toValue: 0.6, duration: 0, useNativeDriver: true}),
              Animated.timing(ring1Opacity, {toValue: 0.6, duration: 0, useNativeDriver: true}),
            ]),
          ]),
          {iterations: 2},
        ),
        Animated.sequence([
          Animated.delay(300),
          Animated.loop(
            Animated.sequence([
              Animated.parallel([
                Animated.timing(ring2Scale, {toValue: 1.6, duration: 900, useNativeDriver: true}),
                Animated.timing(ring2Opacity, {toValue: 0, duration: 900, useNativeDriver: true}),
              ]),
              Animated.parallel([
                Animated.timing(ring2Scale, {toValue: 0.6, duration: 0, useNativeDriver: true}),
                Animated.timing(ring2Opacity, {toValue: 0.4, duration: 0, useNativeDriver: true}),
              ]),
            ]),
            {iterations: 2},
          ),
        ]),
        // Text fade in
        Animated.sequence([
          Animated.delay(200),
          Animated.timing(textOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.delay(600),
    ]).start(() => {
      navigation.replace('Home');
    });
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      {/* Animated rings */}
      <Animated.View
        style={[
          styles.ring,
          {transform: [{scale: ring1Scale}], opacity: ring1Opacity},
        ]}
      />
      <Animated.View
        style={[
          styles.ring,
          styles.ring2,
          {transform: [{scale: ring2Scale}], opacity: ring2Opacity},
        ]}
      />

      {/* Logo */}
      <Animated.View
        style={[
          styles.logoContainer,
          {transform: [{scale: logoScale}], opacity: logoOpacity},
        ]}>
        {/* Glow background */}
        <Animated.View style={[styles.glow, {opacity: glowOpacity}]} />
        {/* Icon */}
        <View style={styles.iconBox}>
          <Text style={styles.iconText}>{'▶'}</Text>
        </View>
      </Animated.View>

      <Animated.View style={[styles.textContainer, {opacity: textOpacity}]}>
        <Text style={styles.appName}>FrameDroid</Text>
        <Text style={styles.tagline}>Professional media conversion</Text>
      </Animated.View>
    </View>
  );
}

const LOGO_SIZE = 100;
const RING_SIZE = 160;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  ring2: {
    width: RING_SIZE * 1.4,
    height: RING_SIZE * 1.4,
    borderRadius: (RING_SIZE * 1.4) / 2,
    borderColor: Colors.accent,
  },
  logoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
  },
  glow: {
    position: 'absolute',
    width: LOGO_SIZE * 1.8,
    height: LOGO_SIZE * 1.8,
    borderRadius: (LOGO_SIZE * 1.8) / 2,
    backgroundColor: Colors.primary,
    opacity: 0.15,
  },
  iconBox: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconText: {
    fontSize: 40,
    color: Colors.background,
    marginLeft: 4,
  },
  textContainer: {
    alignItems: 'center',
  },
  appName: {
    fontSize: Typography.fontSize['3xl'],
    fontWeight: '700',
    color: Colors.text,
    letterSpacing: -0.5,
    marginBottom: Spacing.xs,
  },
  tagline: {
    fontSize: Typography.fontSize.sm,
    color: Colors.textSecondary,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
});
