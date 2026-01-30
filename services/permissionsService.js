import { Platform, PermissionsAndroid, Alert, Linking } from 'react-native';
import { Audio } from 'expo-av';

/**
 * Permissions Service
 * Handles runtime permissions for SMS, Phone Calls, and Audio Recording on Android
 */

/**
 * Checks if SMS permission is granted
 * @returns {Promise<boolean>} True if permission is granted
 */
const checkSMSPermission = async () => {
    console.log('🔐 Permissions Service: Checking SMS permission...');

    if (Platform.OS !== 'android') {
        console.log('🔐 Permissions Service: Not Android, skipping permission check');
        return true; // iOS doesn't need runtime SMS permission
    }

    try {
        const granted = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.SEND_SMS
        );
        console.log('🔐 Permissions Service: SMS permission status:', granted ? 'GRANTED' : 'DENIED');
        return granted;
    } catch (error) {
        console.error('❌ Permissions Service: Error checking SMS permission:', error);
        return false;
    }
};

/**
 * Requests SMS permission from the user
 * @returns {Promise<boolean>} True if permission is granted
 */
const requestSMSPermission = async () => {
    console.log('🔐 Permissions Service: Requesting SMS permission...');

    if (Platform.OS !== 'android') {
        console.log('🔐 Permissions Service: Not Android, skipping permission request');
        return true;
    }

    try {
        const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.SEND_SMS,
            {
                title: 'SMS Permission Required',
                message: 'NYRA needs permission to send emergency SMS alerts to your emergency contacts.',
                buttonNeutral: 'Ask Me Later',
                buttonNegative: 'Deny',
                buttonPositive: 'Allow',
            }
        );

        const isGranted = granted === PermissionsAndroid.RESULTS.GRANTED;
        console.log('🔐 Permissions Service: SMS permission result:', granted);

        if (!isGranted) {
            console.warn('⚠️ Permissions Service: SMS permission denied by user');
            Alert.alert(
                'Permission Denied',
                'SMS permission is required to send automatic emergency alerts. You can enable it in Settings.',
                [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Open Settings',
                        onPress: () => Linking.openSettings()
                    }
                ]
            );
        }

        return isGranted;
    } catch (error) {
        console.error('❌ Permissions Service: Error requesting SMS permission:', error);
        Alert.alert('Permission Error', 'Failed to request SMS permission. Please try again.');
        return false;
    }
};

/**
 * Ensures SMS permission is granted, requesting if necessary
 * @returns {Promise<boolean>} True if permission is granted
 */
const ensureSMSPermission = async () => {
    console.log('🔐 Permissions Service: Ensuring SMS permission...');

    const hasPermission = await checkSMSPermission();

    if (hasPermission) {
        console.log('✅ Permissions Service: SMS permission already granted');
        return true;
    }

    console.log('⚠️ Permissions Service: SMS permission not granted, requesting...');
    return await requestSMSPermission();
};

/**
 * Checks if phone call permission is granted
 * @returns {Promise<boolean>} True if permission is granted
 */
const checkPhonePermission = async () => {
    console.log('🔐 Permissions Service: Checking phone call permission...');

    if (Platform.OS !== 'android') {
        console.log('🔐 Permissions Service: Not Android, skipping permission check');
        return true;
    }

    try {
        const granted = await PermissionsAndroid.check(
            PermissionsAndroid.PERMISSIONS.CALL_PHONE
        );
        console.log('🔐 Permissions Service: Phone call permission status:', granted ? 'GRANTED' : 'DENIED');
        return granted;
    } catch (error) {
        console.error('❌ Permissions Service: Error checking phone call permission:', error);
        return false;
    }
};

/**
 * Requests phone call permission from the user
 * @returns {Promise<boolean>} True if permission is granted
 */
const requestPhonePermission = async () => {
    console.log('🔐 Permissions Service: Requesting phone call permission...');

    if (Platform.OS !== 'android') {
        console.log('🔐 Permissions Service: Not Android, skipping permission request');
        return true;
    }

    try {
        const granted = await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.CALL_PHONE,
            {
                title: 'Phone Call Permission Required',
                message: 'NYRA needs permission to make emergency calls to your emergency contacts.',
                buttonNeutral: 'Ask Me Later',
                buttonNegative: 'Deny',
                buttonPositive: 'Allow',
            }
        );

        const isGranted = granted === PermissionsAndroid.RESULTS.GRANTED;
        console.log('🔐 Permissions Service: Phone call permission result:', granted);

        if (!isGranted) {
            console.warn('⚠️ Permissions Service: Phone call permission denied by user');
            Alert.alert(
                'Permission Denied',
                'Phone call permission is required to make automatic emergency calls. You can enable it in Settings.',
                [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Open Settings',
                        onPress: () => Linking.openSettings()
                    }
                ]
            );
        }

        return isGranted;
    } catch (error) {
        console.error('❌ Permissions Service: Error requesting phone call permission:', error);
        Alert.alert('Permission Error', 'Failed to request phone call permission. Please try again.');
        return false;
    }
};

/**
 * Ensures phone call permission is granted, requesting if necessary
 * @returns {Promise<boolean>} True if permission is granted
 */
const ensurePhonePermission = async () => {
    console.log('🔐 Permissions Service: Ensuring phone call permission...');

    const hasPermission = await checkPhonePermission();

    if (hasPermission) {
        console.log('✅ Permissions Service: Phone call permission already granted');
        return true;
    }

    console.log('⚠️ Permissions Service: Phone call permission not granted, requesting...');
    return await requestPhonePermission();
};

/**
 * Checks if audio recording permission is granted
 * @returns {Promise<boolean>} True if permission is granted
 */
const checkAudioPermission = async () => {
    console.log('🔐 Permissions Service: Checking audio recording permission...');

    try {
        const { status } = await Audio.getPermissionsAsync();
        const granted = status === 'granted';
        console.log('🔐 Permissions Service: Audio recording permission status:', status);
        return granted;
    } catch (error) {
        console.error('❌ Permissions Service: Error checking audio recording permission:', error);
        return false;
    }
};

/**
 * Requests audio recording permission from the user
 * @returns {Promise<boolean>} True if permission is granted
 */
const requestAudioPermission = async () => {
    console.log('🔐 Permissions Service: Requesting audio recording permission...');

    try {
        const { status } = await Audio.requestPermissionsAsync();
        const isGranted = status === 'granted';
        console.log('🔐 Permissions Service: Audio recording permission result:', status);

        if (!isGranted) {
            console.warn('⚠️ Permissions Service: Audio recording permission denied by user');
            Alert.alert(
                'Permission Denied',
                'Audio recording permission is required to record audio during emergencies. You can enable it in Settings.',
                [
                    { text: 'Cancel', style: 'cancel' },
                    {
                        text: 'Open Settings',
                        onPress: () => Linking.openSettings()
                    }
                ]
            );
        }

        return isGranted;
    } catch (error) {
        console.error('❌ Permissions Service: Error requesting audio recording permission:', error);
        Alert.alert('Permission Error', 'Failed to request audio recording permission. Please try again.');
        return false;
    }
};

/**
 * Ensures audio recording permission is granted, requesting if necessary
 * @returns {Promise<boolean>} True if permission is granted
 */
const ensureAudioPermission = async () => {
    console.log('🔐 Permissions Service: Ensuring audio recording permission...');

    const hasPermission = await checkAudioPermission();

    if (hasPermission) {
        console.log('✅ Permissions Service: Audio recording permission already granted');
        return true;
    }

    console.log('⚠️ Permissions Service: Audio recording permission not granted, requesting...');
    return await requestAudioPermission();
};

/**
 * Requests all critical permissions at once
 * @returns {Promise<Object>} Object with status of each permission
 */
const requestAllPermissions = async () => {
    console.log('🔐 Permissions Service: Requesting all critical permissions...');

    const results = {
        sms: await ensureSMSPermission(),
        phone: await ensurePhonePermission(),
        audio: await ensureAudioPermission(),
    };

    const allGranted = results.sms && results.phone && results.audio;

    console.log('🔐 Permissions Service: All permissions status:', results);

    if (!allGranted) {
        const missing = [];
        if (!results.sms) missing.push('SMS');
        if (!results.phone) missing.push('Phone Calls');
        if (!results.audio) missing.push('Audio Recording');

        Alert.alert(
            'Permissions Required',
            `The following permissions are needed for NYRA to function properly: ${missing.join(', ')}. Please enable them in Settings.`,
            [
                { text: 'OK', style: 'default' },
                {
                    text: 'Open Settings',
                    onPress: () => Linking.openSettings()
                }
            ]
        );
    }

    return results;
};

export const permissionsService = {
    checkSMSPermission,
    requestSMSPermission,
    ensureSMSPermission,
    checkPhonePermission,
    requestPhonePermission,
    ensurePhonePermission,
    checkAudioPermission,
    requestAudioPermission,
    ensureAudioPermission,
    requestAllPermissions,
};