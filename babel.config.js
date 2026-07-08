module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    // react-native-reanimated MUST be the last plugin listed
    'react-native-reanimated/plugin',
  ],
};
