import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Platform, Alert, ScrollView, Modal, Animated, Dimensions, TouchableOpacity } from 'react-native';
import { Button, useTheme, Text, IconButton } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useNavigation } from '@react-navigation/native';
import * as Animatable from 'react-native-animatable';
import { GestureHandlerRootView, PanGestureHandler, State } from 'react-native-gesture-handler';
import { useDarkMode } from '../contexts/DarkModeContext';

import ProtectionStatusCard from '../components/ProtectionStatusCard';
import PanicButton from '../components/PanicButton';
import { sensorService } from '../services/sensorService';
import { locationService } from '../services/locationService';
import harModelService, { subscribeToActivity, getLatestActivity } from '../services/harModelService';
import { hapticPatterns } from '../services/hapticService';

export default function HomeScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const protectionButtonRef = useRef(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  const slideAnim = useRef(new Animated.Value(-Dimensions.get('window').width)).current;

  // Centralized state for HAR model
  const [activityState, setActivityState] = useState(getLatestActivity());
  const { name: currentActivity, confidence, isProtectionActive: isMonitoring } = activityState;

  useEffect(() => {
    // Subscribe to updates from the HAR model service
    const unsubscribe = subscribeToActivity(setActivityState);
    return () => unsubscribe(); // Cleanup on unmount
  }, []);

  const onSwipeGesture = (event) => {
    if (event.nativeEvent.state === State.END) {
      const { translationX, velocityX } = event.nativeEvent;
      // Check if swipe is from left edge (translationX > 50) and moving right (velocityX > 0)
      if (translationX > 50 && velocityX > 0) {
        openSettings();
      }
    }
  };

  const openSettings = () => {
    setIsSettingsOpen(true);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 65,
      friction: 11,
    }).start();
  };

  const closeSettings = () => {
    Animated.timing(slideAnim, {
      toValue: -Dimensions.get('window').width,
      duration: 300,
      useNativeDriver: true,
    }).start(() => {
      setIsSettingsOpen(false);
    });
  };

  const handlePanicPress = () => {
    console.log('Panic Button Pressed!');
    navigation.navigate('Alert');
  };



  const stopMonitoring = () => {
    harModelService.stop();
    sensorService.stopSensorUpdates();
    locationService.stopLocationUpdates();
    console.log('Protection stopped.');
    if (protectionButtonRef.current) {
      protectionButtonRef.current.pulse(800);
    }
  };

  const startMonitoring = async () => {
    try {
      console.log('Starting protection monitoring...');

      // Request location permissions
      const { status: foregroundStatus } = await Location.requestForegroundPermissionsAsync();
      if (foregroundStatus !== 'granted') {
        Alert.alert('Permission Denied', 'Foreground location access is required to enable protection features.');
        return;
      }

      const { status: backgroundStatus } = await Location.requestBackgroundPermissionsAsync();
      if (backgroundStatus !== 'granted') {
        Alert.alert(
          'Permission Warning',
          'Background location is not enabled. The app may not function correctly if it is not in the foreground.'
        );
      }

      // Start all monitoring services
      await locationService.startLocationUpdates();
      await sensorService.startSensorUpdates();
      await harModelService.start();

      // Haptic feedback for monitoring started
      await hapticPatterns.monitoringActive();

      console.log('✅ All monitoring services started');
      if (protectionButtonRef.current) {
        protectionButtonRef.current.bounceIn(800);
      }
    } catch (error) {
      console.error('Error starting monitoring:', error);
      Alert.alert('Error', 'Failed to start monitoring');
      stopMonitoring(); // Ensure everything is turned off if one part fails
    }
  };

  const handleToggleProtection = () => {
    if (isMonitoring) {
      stopMonitoring();
    } else {
      startMonitoring();
    }
  };

  // Effect to listen for anomalies from the single source of truth
  const lastAnomalyRef = useRef(null);

  useEffect(() => {
    const anomaly = activityState.anomaly;

    // Check if we have a new SUDDEN_STOP anomaly
    if (anomaly && anomaly.type === 'SUDDEN_STOP') {
      // Prevent duplicate triggers by checking if this is a new anomaly
      const anomalyKey = `${anomaly.type}_${Date.now()}`;

      if (lastAnomalyRef.current !== anomalyKey) {
        lastAnomalyRef.current = anomalyKey;

        console.log("🚨 SUDDEN STOP DETECTED, TRIGGERING ALERT!");
        console.log("🚨 Anomaly details:", JSON.stringify(anomaly));

        // Stop HAR and sensors but KEEP location running for emergency SMS
        harModelService.stop();
        sensorService.stopSensorUpdates();

        // DON'T stop location - we need it for the emergency SMS!
        console.log("⚠️ Keeping location service active for emergency alert");
        console.log("🔄 Navigating to Alert screen...");

        try {
          navigation.navigate('Alert');
          console.log("✅ Navigation to Alert screen triggered");
        } catch (error) {
          console.error("❌ Navigation error:", error);
        }
      } else {
        console.log("⚠️ Duplicate anomaly detected, ignoring");
      }
    }
  }, [activityState, navigation]);


  // Cleanup on component unmount
  useEffect(() => {
    return () => stopMonitoring();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaView
        style={[styles.container, { backgroundColor: isDarkMode ? '#121212' : theme.colors.background }]}
      >
        <View style={styles.content}>
          <View style={styles.header}>
            {/* Hamburger Menu Icon */}
            <View style={styles.headerRow}>
              <IconButton
                icon="menu"
                size={28}
                onPress={openSettings}
                iconColor={isDarkMode ? '#fff' : theme.colors.primary}
                style={styles.menuIcon}
              />
              <Text variant="headlineMedium" style={[styles.welcomeTitle, { color: isDarkMode ? '#fff' : '#000' }]}>Welcome to NYRA</Text>
            </View>
            <Text variant="bodyMedium" style={[styles.subtitle, { color: isDarkMode ? '#b0b0b0' : theme.colors.onSurfaceVariant }]}>Your personal safety companion.</Text>
          </View>

          <View style={styles.section}>
            <ProtectionStatusCard
              isProtected={isMonitoring}
              activity={currentActivity}
              confidence={confidence}
            />
          </View>

          <Animatable.View ref={protectionButtonRef} style={styles.section}>
            <Button
              mode="contained"
              icon=""
              onPress={handleToggleProtection}
              style={[styles.protectionButton, { backgroundColor: isMonitoring ? theme.colors.error : theme.colors.primary }]}
              labelStyle={styles.protectionButtonLabel}
            >
              {isMonitoring ? 'Stop Protection' : 'Start Protection'}
            </Button>
          </Animatable.View>

          <View style={styles.panicSection}>
            <PanicButton onPress={handlePanicPress} />
          </View>
        </View>

        {/* Swipe Area from Left Edge */}
        <PanGestureHandler
          onHandlerStateChange={onSwipeGesture}
          activeOffsetX={10}
        >
          <View style={styles.swipeArea} />
        </PanGestureHandler>

        {/* Menu Drawer Modal */}
        <Modal
          visible={isSettingsOpen}
          transparent
          animationType="none"
          onRequestClose={closeSettings}
        >
          <View style={styles.modalOverlay}>
            {/* Sliding Menu Panel */}
            <Animated.View
              style={[
                styles.drawerContainer,
                {
                  transform: [{ translateX: slideAnim }],
                  backgroundColor: isDarkMode ? '#1e1e1e' : '#fff',
                }
              ]}
            >
              <View style={[styles.drawerHeader, { borderBottomColor: isDarkMode ? '#333' : '#e0e0e0' }]}>
                <Text variant="headlineSmall" style={[styles.drawerTitle, { color: isDarkMode ? '#fff' : '#000' }]}>NYRA</Text>
                <IconButton
                  icon="close"
                  size={24}
                  onPress={closeSettings}
                  iconColor={isDarkMode ? '#fff' : '#000'}
                />
              </View>
              <ScrollView style={styles.drawerContent}>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    closeSettings();
                    navigation.navigate('WalkWithMe');
                  }}
                >
                  <IconButton icon="shield-check" size={24} iconColor={isDarkMode ? '#fff' : '#000'} />
                  <Text style={[styles.menuItemText, { color: isDarkMode ? '#fff' : '#000' }]}>Safety Mode</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    closeSettings();
                    navigation.navigate('Community');
                  }}
                >
                  <IconButton icon="account-group" size={24} iconColor={isDarkMode ? '#fff' : '#000'} />
                  <Text style={[styles.menuItemText, { color: isDarkMode ? '#fff' : '#000' }]}>NYRA Community</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    closeSettings();
                    navigation.navigate('Settings');
                  }}
                >
                  <IconButton icon="cog" size={24} iconColor={isDarkMode ? '#fff' : '#000'} />
                  <Text style={[styles.menuItemText, { color: isDarkMode ? '#fff' : '#000' }]}>Settings</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={toggleDarkMode}
                >
                  <IconButton icon={isDarkMode ? "white-balance-sunny" : "moon-waning-crescent"} size={24} iconColor={isDarkMode ? '#fff' : '#000'} />
                  <Text style={[styles.menuItemText, { color: isDarkMode ? '#fff' : '#000' }]}>{isDarkMode ? 'Light Mode' : 'Dark Mode'}</Text>
                </TouchableOpacity>
              </ScrollView>
            </Animated.View>

            {/* Overlay to close drawer when tapped */}
            <TouchableOpacity
              style={styles.overlayTouchable}
              activeOpacity={1}
              onPress={closeSettings}
            />
          </View>
        </Modal>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
  },
  content: {
    flex: 1,
    justifyContent: 'space-evenly',
    paddingVertical: 20,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  menuIcon: {
    margin: 0,
    marginRight: 8,
  },
  welcomeTitle: {
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    lineHeight: 20,
    opacity: 0.8,
    marginTop: 6,
  },
  section: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 8,
  },
  panicSection: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: 8,
  },
  protectionButton: {
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 24,
    elevation: 4,
    width: '100%',
    maxWidth: 280,
  },
  protectionButtonLabel: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 20,
  },
  safetyModeButton: {
    borderRadius: 14,
    paddingVertical: 12,
    width: '100%',
    maxWidth: 280,
  },
  swipeArea: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 30,
    zIndex: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    flexDirection: 'row',
  },
  overlayTouchable: {
    flex: 1,
  },
  drawerContainer: {
    width: Dimensions.get('window').width * 0.85,
    backgroundColor: '#fff',
    height: '100%',
    elevation: 16,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  drawerTitle: {
    fontWeight: '600',
  },
  drawerContent: {
    flex: 1,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  menuItemText: {
    fontSize: 16,
    marginLeft: 8,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#e0e0e0',
    marginVertical: 8,
    marginHorizontal: 16,
  },
});