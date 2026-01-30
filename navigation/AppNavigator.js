import React, { useState } from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { BottomNavigation } from 'react-native-paper';
import { Text } from 'react-native';

// Import Screens
import HomeScreen from '../screens/HomeScreen';
import ContactsScreen from '../screens/ContactsScreen';
import SettingsScreen from '../screens/SettingsScreen';
import ActivityDetectionScreen from '../screens/ActivityDetectionScreen';
import AlertScreen from '../screens/AlertScreen';
import MedicalInfoScreen from '../screens/MedicalInfoScreen';
import WalkWithMeScreen from '../screens/WalkWithMeScreen';
import DangerZonesScreen from '../screens/DangerZonesScreen';
import SafetyModeScreen from '../screens/SafetyModeScreen';
import CommunityScreen from '../screens/CommunityScreen';

// --- Create the Bottom Tab Navigator Component ---
const Tab = BottomNavigation; // Using Paper's BottomNavigation as tabs

const routes = [
  { key: 'home', title: 'Home', focusedIcon: 'home', unfocusedIcon: 'home' },
  { key: 'activity', title: 'Activity', focusedIcon: 'pulse', unfocusedIcon: 'pulse' },
  { key: 'contacts', title: 'Contacts', focusedIcon: 'phone', unfocusedIcon: 'phone' },
];

const sceneMap = Tab.SceneMap({
  home: HomeScreen,
  activity: ActivityDetectionScreen,
  contacts: ContactsScreen,
});

function TabNavigator() {
  const [index, setIndex] = useState(0);

  return (
    <Tab
      navigationState={{ index, routes }}
      onIndexChange={setIndex}
      renderScene={sceneMap}
      renderIcon={({ route, focused, color }) => {
        let emoji;
        switch (route.key) {
          case 'home':
            emoji = '🏠';
            break;
          case 'activity':
            emoji = '📈';
            break;
          case 'contacts':
            emoji = '👥';
            break;
          default:
            emoji = '❓';
        }
        return <Text style={{ fontSize: 24 }}>{emoji}</Text>;
      }}
      // Apply theme colors - using theme.colors would require PaperProvider context
      activeColor="#1591EA"  // Using our theme primary color
      inactiveColor="#A0A0A0" // Using our theme disabled color
      barStyle={{ backgroundColor: "#FFFFFF" }}
    />
  );
}
// --- End Bottom Tab Navigator Component ---


// --- Create the Main Stack Navigator ---
const Stack = createStackNavigator();

export default function AppNavigator() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: "#1591EA" }, // Using theme primary color
        headerTintColor: "#FFFFFF", // White text for header
      }}
    >
      {/* The Tab Navigator is the main screen, hide its header */}
      <Stack.Screen
        name="MainTabs"
        component={TabNavigator}
        options={{ headerShown: false }}
      />
      {/* The Alert Screen is pushed on top */}
      <Stack.Screen
        name="Alert"
        component={AlertScreen}
        options={{
          title: 'Emergency Alert',
          headerStyle: { backgroundColor: "#EF5350" }, // Using theme error color for alert screen
          headerBackVisible: false, // Hide back button on alert screen
        }}
      />
      {/* Medical Info Screen */}
      <Stack.Screen
        name="MedicalInfo"
        component={MedicalInfoScreen}
        options={{
          title: 'Medical Information',
        }}
      />
      {/* Walk with Me Screen */}
      <Stack.Screen
        name="WalkWithMe"
        component={WalkWithMeScreen}
        options={{
          title: 'Walk with Me',
        }}
      />
      {/* Danger Zones Screen */}
      <Stack.Screen
        name="DangerZones"
        component={DangerZonesScreen}
        options={{
          title: 'Danger Zones',
        }}
      />
      {/* Safety Mode Screen - Combined Walk + Danger Zones */}
      <Stack.Screen
        name="SafetyMode"
        component={SafetyModeScreen}
        options={{
          title: 'Safety Mode',
        }}
      />
      {/* Settings Screen */}
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          title: 'Settings',
        }}
      />
      {/* Community Screen */}
      <Stack.Screen
        name="Community"
        component={CommunityScreen}
        options={{
          title: 'NYRA Community',
        }}
      />
    </Stack.Navigator>
  );
}