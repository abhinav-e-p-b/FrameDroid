/**
 * FrameDroid — Navigation setup (React Navigation v7)
 */

import React from 'react';
import {NavigationContainer, DefaultTheme} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {StatusBar} from 'react-native';

import type {RootStackParamList} from '../types';
import {Colors} from '../theme';

// Screens
import {SplashScreen} from '../screens/SplashScreen';
import {HomeScreen} from '../screens/HomeScreen';
import {MediaDetailsScreen} from '../screens/MediaDetailsScreen';
import {SplitConfigScreen} from '../screens/SplitConfigScreen';
import {ConvertConfigScreen} from '../screens/ConvertConfigScreen';
import {ProcessingScreen} from '../screens/ProcessingScreen';
import {SuccessScreen} from '../screens/SuccessScreen';
import {PresetsScreen} from '../screens/PresetsScreen';
import {SettingsScreen} from '../screens/SettingsScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const AppTheme = {
  ...DefaultTheme,
  dark: true,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.primary,
    background: Colors.background,
    card: Colors.surface,
    text: Colors.text,
    border: Colors.surfaceBorder,
    notification: Colors.primary,
  },
};

export function AppNavigator() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <NavigationContainer theme={AppTheme}>
        <Stack.Navigator
          initialRouteName="Splash"
          screenOptions={{
            headerShown: false,
            animation: 'fade_from_bottom',
            contentStyle: {backgroundColor: Colors.background},
          }}>
          <Stack.Screen name="Splash" component={SplashScreen} />
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen
            name="MediaDetails"
            component={MediaDetailsScreen}
            options={{animation: 'slide_from_right'}}
          />
          <Stack.Screen
            name="SplitConfig"
            component={SplitConfigScreen}
            options={{animation: 'slide_from_right'}}
          />
          <Stack.Screen
            name="ConvertConfig"
            component={ConvertConfigScreen}
            options={{animation: 'slide_from_right'}}
          />
          <Stack.Screen
            name="Processing"
            component={ProcessingScreen}
            options={{animation: 'fade', gestureEnabled: false}}
          />
          <Stack.Screen
            name="Success"
            component={SuccessScreen}
            options={{animation: 'fade', gestureEnabled: false}}
          />
          <Stack.Screen
            name="Presets"
            component={PresetsScreen}
            options={{animation: 'slide_from_right'}}
          />
          <Stack.Screen
            name="Settings"
            component={SettingsScreen}
            options={{animation: 'slide_from_right'}}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
