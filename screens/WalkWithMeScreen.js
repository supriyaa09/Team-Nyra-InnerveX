import React, { useState, useEffect } from 'react';
import { View, StyleSheet, Alert, Modal } from 'react-native';
import { Text, Button, SegmentedButtons, useTheme, Card } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { walkService } from '../services/walkService';
import { useContacts } from '../hooks/useContacts';

export default function WalkWithMeScreen() {
    const theme = useTheme();
    const { contacts } = useContacts();

    const [duration, setDuration] = useState('15');
    const [checkInInterval, setCheckInInterval] = useState('5');
    const [isWalking, setIsWalking] = useState(false);
    const [showCheckIn, setShowCheckIn] = useState(false);
    const [timeRemaining, setTimeRemaining] = useState(0);

    useEffect(() => {
        let timer;
        if (isWalking && timeRemaining > 0) {
            timer = setInterval(() => {
                setTimeRemaining(prev => prev - 1);
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [isWalking, timeRemaining]);

    const handleStartWalk = async () => {
        if (!contacts || contacts.length === 0) {
            Alert.alert(
                'No Emergency Contacts',
                'Please add emergency contacts before starting a walk.',
                [{ text: 'OK' }]
            );
            return;
        }

        const durationMins = parseInt(duration);
        const checkInMins = parseInt(checkInInterval);

        const started = await walkService.startWalk(
            durationMins,
            checkInMins,
            contacts,
            () => setShowCheckIn(true)
        );

        if (started) {
            setIsWalking(true);
            setTimeRemaining(durationMins * 60);
            Alert.alert(
                '🚶 Walk Started',
                `You'll be asked to check in every ${checkInMins} minutes. Stay safe!`,
                [{ text: 'OK' }]
            );
        }
    };

    const handleEndWalk = () => {
        Alert.alert(
            'End Walk?',
            'Are you sure you want to end this walk session?',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'End Walk',
                    onPress: () => {
                        walkService.endWalk(true);
                        setIsWalking(false);
                        setTimeRemaining(0);
                    },
                },
            ]
        );
    };

    const handleCheckIn = (isSafe) => {
        setShowCheckIn(false);
        if (isSafe) {
            walkService.confirmSafe();
            Alert.alert('✅ Check-in Recorded', 'Stay safe!', [{ text: 'OK' }]);
        } else {
            walkService.triggerEmergency();
            setIsWalking(false);
            setTimeRemaining(0);
        }
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
            <View style={styles.content}>
                <MaterialCommunityIcons
                    name="walk"
                    size={80}
                    color={theme.colors.primary}
                    style={styles.icon}
                />

                <Text variant="headlineMedium" style={styles.title}>
                    Walk with Me
                </Text>
                <Text variant="bodyMedium" style={styles.subtitle}>
                    Dead-man's switch for safe walking
                </Text>

                {!isWalking ? (
                    <>
                        <Card style={styles.card}>
                            <Card.Content>
                                <Text variant="titleMedium" style={styles.label}>
                                    Walk Duration
                                </Text>
                                <SegmentedButtons
                                    value={duration}
                                    onValueChange={setDuration}
                                    buttons={[
                                        { value: '5', label: '5 min' },
                                        { value: '10', label: '10 min' },
                                        { value: '15', label: '15 min' },
                                        { value: '30', label: '30 min' },
                                    ]}
                                    style={styles.segmented}
                                />

                                <Text variant="titleMedium" style={[styles.label, styles.labelSpacing]}>
                                    Check-in Every
                                </Text>
                                <SegmentedButtons
                                    value={checkInInterval}
                                    onValueChange={setCheckInInterval}
                                    buttons={[
                                        { value: '2', label: '2 min' },
                                        { value: '5', label: '5 min' },
                                        { value: '10', label: '10 min' },
                                    ]}
                                    style={styles.segmented}
                                />

                                <View style={styles.infoBox}>
                                    <MaterialCommunityIcons name="information" size={20} color={theme.colors.primary} />
                                    <Text variant="bodySmall" style={styles.infoText}>
                                        You'll receive periodic check-ins. If you don't respond twice, emergency contacts will be alerted.
                                    </Text>
                                </View>
                            </Card.Content>
                        </Card>

                        <Button
                            mode="contained"
                            onPress={handleStartWalk}
                            style={styles.button}
                            icon="walk"
                        >
                            Start Walk
                        </Button>
                    </>
                ) : (
                    <>
                        <Card style={[styles.card, styles.activeCard]}>
                            <Card.Content>
                                <View style={styles.timerContainer}>
                                    <Text variant="displaySmall" style={styles.timer}>
                                        {formatTime(timeRemaining)}
                                    </Text>
                                    <Text variant="bodyLarge">remaining</Text>
                                </View>

                                <View style={styles.statusContainer}>
                                    <MaterialCommunityIcons name="shield-check" size={24} color="#4CAF50" />
                                    <Text variant="titleMedium" style={styles.statusText}>
                                        Walk in Progress
                                    </Text>
                                </View>

                                <Text variant="bodyMedium" style={styles.checkInInfo}>
                                    Next check-in in ~{checkInInterval} minutes
                                </Text>
                            </Card.Content>
                        </Card>

                        <Button
                            mode="outlined"
                            onPress={handleEndWalk}
                            style={styles.button}
                            textColor={theme.colors.error}
                        >
                            End Walk
                        </Button>
                    </>
                )}
            </View>

            {/* Check-in Modal */}
            <Modal
                visible={showCheckIn}
                transparent
                animationType="slide"
                onRequestClose={() => handleCheckIn(true)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: theme.colors.surface }]}>
                        <MaterialCommunityIcons name="bell-ring" size={60} color={theme.colors.primary} />

                        <Text variant="headlineMedium" style={styles.modalTitle}>
                            Safety Check-in
                        </Text>
                        <Text variant="bodyLarge" style={styles.modalText}>
                            Are you safe?
                        </Text>

                        <View style={styles.modalButtons}>
                            <Button
                                mode="contained"
                                onPress={() => handleCheckIn(true)}
                                style={[styles.modalButton, { backgroundColor: '#4CAF50' }]}
                                icon="check"
                            >
                                I'm Safe
                            </Button>
                            <Button
                                mode="contained"
                                onPress={() => handleCheckIn(false)}
                                style={[styles.modalButton, { backgroundColor: theme.colors.error }]}
                                icon="alert"
                            >
                                Need Help!
                            </Button>
                        </View>

                        <Text variant="bodySmall" style={styles.modalWarning}>
                            No response in 30 seconds will trigger an alert
                        </Text>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        flex: 1,
        padding: 20,
    },
    icon: {
        alignSelf: 'center',
        marginVertical: 20,
    },
    title: {
        textAlign: 'center',
        marginBottom: 8,
    },
    subtitle: {
        textAlign: 'center',
        opacity: 0.7,
        marginBottom: 32,
    },
    card: {
        marginBottom: 24,
    },
    activeCard: {
        borderWidth: 2,
        borderColor: '#4CAF50',
    },
    label: {
        marginBottom: 12,
    },
    labelSpacing: {
        marginTop: 24,
    },
    segmented: {
        marginBottom: 8,
    },
    infoBox: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 16,
        padding: 12,
        backgroundColor: '#E3F2FD',
        borderRadius: 8,
    },
    infoText: {
        flex: 1,
        marginLeft: 8,
        color: '#1976D2',
    },
    button: {
        marginTop: 16,
    },
    timerContainer: {
        alignItems: 'center',
        marginBottom: 24,
    },
    timer: {
        fontWeight: 'bold',
        color: '#4CAF50',
    },
    statusContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    statusText: {
        marginLeft: 8,
        color: '#4CAF50',
    },
    checkInInfo: {
        textAlign: 'center',
        opacity: 0.7,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContent: {
        width: '85%',
        padding: 24,
        borderRadius: 16,
        alignItems: 'center',
    },
    modalTitle: {
        marginTop: 16,
        marginBottom: 8,
    },
    modalText: {
        marginBottom: 24,
        opacity: 0.7,
    },
    modalButtons: {
        width: '100%',
        gap: 12,
    },
    modalButton: {
        width: '100%',
    },
    modalWarning: {
        marginTop: 16,
        opacity: 0.6,
        textAlign: 'center',
    },
});
