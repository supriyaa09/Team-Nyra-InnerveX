import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Text, Button, FAB, Portal, Dialog, TextInput, useTheme, List } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import * as Location from 'expo-location';
import { geofenceService } from '../services/geofenceService';

export default function DangerZonesScreen() {
    const theme = useTheme();
    const webViewRef = useRef(null);

    const [currentLocation, setCurrentLocation] = useState(null);
    const [dangerZones, setDangerZones] = useState([]);
    const [showDialog, setShowDialog] = useState(false);
    const [newZone, setNewZone] = useState({
        name: '',
        description: '',
        radius: '100',
    });
    const [selectedLocation, setSelectedLocation] = useState(null);

    useEffect(() => {
        loadCurrentLocation();
        loadDangerZones();
    }, []);

    const loadCurrentLocation = async () => {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Denied', 'Location permission is required');
                return;
            }

            const location = await Location.getCurrentPositionAsync({});
            const coords = {
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
            };
            setCurrentLocation(coords);

            // Send to map
            if (webViewRef.current) {
                webViewRef.current.postMessage(JSON.stringify({
                    type: 'setCenter',
                    data: coords,
                }));
            }
        } catch (error) {
            console.error('Error getting location:', error);
            // Default to a location if GPS fails
            setCurrentLocation({ latitude: 28.6139, longitude: 77.2090 }); // Delhi
        }
    };

    const loadDangerZones = async () => {
        const zones = await geofenceService.loadDangerZones();
        setDangerZones(zones);

        // Send zones to map
        if (webViewRef.current) {
            webViewRef.current.postMessage(JSON.stringify({
                type: 'setZones',
                data: zones,
            }));
        }
    };

    const handleMapMessage = (event) => {
        try {
            const message = JSON.parse(event.nativeEvent.data);

            if (message.type === 'longPress') {
                setSelectedLocation(message.data);
                setShowDialog(true);
            }
        } catch (error) {
            console.error('Error parsing map message:', error);
        }
    };

    const handleAddZone = async () => {
        if (!newZone.name.trim()) {
            Alert.alert('Error', 'Please enter a zone name');
            return;
        }

        if (!selectedLocation) {
            Alert.alert('Error', 'No location selected');
            return;
        }

        const zone = {
            latitude: selectedLocation.latitude,
            longitude: selectedLocation.longitude,
            radius: parseInt(newZone.radius) || 100,
            name: newZone.name,
            description: newZone.description,
        };

        await geofenceService.addDangerZone(zone);
        await loadDangerZones();

        setShowDialog(false);
        setNewZone({ name: '', description: '', radius: '100' });
        setSelectedLocation(null);

        Alert.alert('✅ Success', `Danger zone "${zone.name}" added`);
    };

    const handleDeleteZone = (zoneId, zoneName) => {
        Alert.alert(
            'Delete Danger Zone',
            `Are you sure you want to delete "${zoneName}"?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        await geofenceService.removeDangerZone(zoneId);
                        await loadDangerZones();
                        Alert.alert('Deleted', `"${zoneName}" has been removed`);
                    },
                },
            ]
        );
    };

    // HTML for OpenStreetMap with Leaflet
    const mapHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    body { margin: 0; padding: 0; }
    #map { height: 100vh; width: 100vw; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map').setView([${currentLocation?.latitude || 28.6139}, ${currentLocation?.longitude || 77.2090}], 13);
    
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    var zones = [];
    var tempMarker = null;
    var tempCircle = null;

    // Handle long press
    var longPressTimer;
    map.on('mousedown touchstart', function(e) {
      longPressTimer = setTimeout(function() {
        var latlng = e.latlng;
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'longPress',
          data: { latitude: latlng.lat, longitude: latlng.lng }
        }));
        
        // Show temporary marker
        if (tempMarker) map.removeLayer(tempMarker);
        if (tempCircle) map.removeLayer(tempCircle);
        tempMarker = L.marker([latlng.lat, latlng.lng]).addTo(map);
        tempCircle = L.circle([latlng.lat, latlng.lng], { radius: 100, color: 'orange', fillOpacity: 0.2 }).addTo(map);
      }, 500);
    });

    map.on('mouseup touchend', function() {
      clearTimeout(longPressTimer);
    });

    // Listen for messages from React Native
    window.addEventListener('message', function(event) {
      var message = JSON.parse(event.data);
      
      if (message.type === 'setCenter') {
        map.setView([message.data.latitude, message.data.longitude], 13);
      }
      
      if (message.type === 'setZones') {
        // Clear existing zones
        zones.forEach(function(z) {
          map.removeLayer(z.marker);
          map.removeLayer(z.circle);
        });
        zones = [];
        
        // Add new zones
        message.data.forEach(function(zone) {
          var marker = L.marker([zone.latitude, zone.longitude], {
            icon: L.icon({
              iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0icmVkIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGQ9Ik0xMiAyQzguMTMgMiA1IDUuMTMgNSA5YzAgNS4yNSA3IDEzIDcgMTNzNy03Ljc1IDctMTNjMC0zLjg3LTMuMTMtNy03LTd6bTAgOS41Yy0xLjM4IDAtMi41LTEuMTItMi41LTIuNXMxLjEyLTIuNSAyLjUtMi41IDIuNSAxLjEyIDIuNSAyLjUtMS4xMiAyLjUtMi41IDIuNXoiLz48L3N2Zz4=',
              iconSize: [32, 32],
              iconAnchor: [16, 32]
            })
          }).addTo(map);
          
          var circle = L.circle([zone.latitude, zone.longitude], {
            radius: zone.radius,
            color: 'red',
            fillColor: '#f03',
            fillOpacity: 0.2
          }).addTo(map);
          
          marker.bindPopup('<b>' + zone.name + '</b><br>' + zone.description);
          
          zones.push({ marker: marker, circle: circle });
        });
        
        // Clear temp markers
        if (tempMarker) map.removeLayer(tempMarker);
        if (tempCircle) map.removeLayer(tempCircle);
      }
    });

    // Add user location marker
    if (${currentLocation !== null}) {
      L.marker([${currentLocation?.latitude || 0}, ${currentLocation?.longitude || 0}], {
        icon: L.icon({
          iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjQiIGhlaWdodD0iMjQiIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iYmx1ZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIxMiIgY3k9IjEyIiByPSI4IiBmaWxsPSJibHVlIiBzdHJva2U9IndoaXRlIiBzdHJva2Utd2lkdGg9IjIiLz48L3N2Zz4=',
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        })
      }).addTo(map).bindPopup('You are here');
    }
  </script>
</body>
</html>
  `;

    return (
        <SafeAreaView style={styles.container}>
            <WebView
                ref={webViewRef}
                source={{ html: mapHTML }}
                style={styles.map}
                onMessage={handleMapMessage}
                javaScriptEnabled={true}
                domStorageEnabled={true}
            />

            {/* Info Card */}
            <View style={styles.infoCard}>
                <Text variant="titleMedium">⚠️ Danger Zones ({dangerZones.length})</Text>
                <Text variant="bodySmall" style={styles.infoText}>
                    Long press on map to add a danger zone
                </Text>
            </View>

            {/* Zone List */}
            {dangerZones.length > 0 && (
                <View style={styles.zoneList}>
                    {dangerZones.slice(0, 3).map((zone) => (
                        <List.Item
                            key={zone.id}
                            title={zone.name}
                            description={`${zone.radius}m radius`}
                            left={props => <List.Icon {...props} icon="map-marker-alert" color="red" />}
                            right={props => (
                                <Button onPress={() => handleDeleteZone(zone.id, zone.name)}>
                                    Delete
                                </Button>
                            )}
                            style={styles.zoneItem}
                        />
                    ))}
                </View>
            )}

            {/* FAB for current location */}
            <FAB
                icon="crosshairs-gps"
                style={styles.fab}
                onPress={loadCurrentLocation}
                small
            />

            {/* Add Zone Dialog */}
            <Portal>
                <Dialog visible={showDialog} onDismiss={() => setShowDialog(false)}>
                    <Dialog.Title>Add Danger Zone</Dialog.Title>
                    <Dialog.Content>
                        <TextInput
                            label="Zone Name *"
                            value={newZone.name}
                            onChangeText={(text) => setNewZone({ ...newZone, name: text })}
                            mode="outlined"
                            style={styles.input}
                            placeholder="e.g., Dark Alley, Unsafe Area"
                        />
                        <TextInput
                            label="Description"
                            value={newZone.description}
                            onChangeText={(text) => setNewZone({ ...newZone, description: text })}
                            mode="outlined"
                            style={styles.input}
                            placeholder="Why is this area dangerous?"
                            multiline
                            numberOfLines={2}
                        />
                        <TextInput
                            label="Radius (meters)"
                            value={newZone.radius}
                            onChangeText={(text) => setNewZone({ ...newZone, radius: text })}
                            mode="outlined"
                            style={styles.input}
                            keyboardType="numeric"
                            placeholder="100"
                        />
                    </Dialog.Content>
                    <Dialog.Actions>
                        <Button onPress={() => setShowDialog(false)}>Cancel</Button>
                        <Button onPress={handleAddZone}>Add Zone</Button>
                    </Dialog.Actions>
                </Dialog>
            </Portal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    map: {
        flex: 1,
    },
    infoCard: {
        position: 'absolute',
        top: 16,
        left: 16,
        right: 16,
        backgroundColor: 'white',
        padding: 16,
        borderRadius: 8,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
    infoText: {
        marginTop: 4,
        opacity: 0.7,
    },
    zoneList: {
        position: 'absolute',
        bottom: 80,
        left: 16,
        right: 16,
        backgroundColor: 'white',
        borderRadius: 8,
        elevation: 4,
        maxHeight: 200,
    },
    zoneItem: {
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    fab: {
        position: 'absolute',
        right: 16,
        bottom: 16,
    },
    input: {
        marginBottom: 12,
    },
});
