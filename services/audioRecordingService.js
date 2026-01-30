import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system';
import { Platform } from 'react-native';
import { saveEmergencyAudioPath, clearEmergencyAudioPath, loadEmergencyAudioPath } from './storageService';

/**
 * Audio Recording Service
 * Handles audio recording for emergency situations
 */

let recording = null;
let recordingUri = null;

// Load persisted audio path on service initialization
(async () => {
  try {
    const savedUri = await loadEmergencyAudioPath();
    if (savedUri) {
      recordingUri = savedUri;
      console.log('🎤 Audio Recording Service: Loaded saved audio path:', savedUri);
    }
  } catch (error) {
    console.warn('⚠️ Audio Recording Service: Could not load saved audio path:', error);
  }
})();

/**
 * Requests audio recording permissions
 * @returns {Promise<boolean>} True if permissions granted
 */
const requestPermissions = async () => {
  console.log('🎤 Audio Recording Service: Requesting permissions...');
  
  try {
    const { status } = await Audio.requestPermissionsAsync();
    const granted = status === 'granted';
    
    if (granted) {
      console.log('✅ Audio Recording Service: Permissions granted');
    } else {
      console.warn('⚠️ Audio Recording Service: Permissions denied');
    }
    
    return granted;
  } catch (error) {
    console.error('❌ Audio Recording Service: Error requesting permissions:', error);
    return false;
  }
};

/**
 * Checks if audio recording permissions are granted
 * @returns {Promise<boolean>} True if permissions granted
 */
const checkPermissions = async () => {
  console.log('🎤 Audio Recording Service: Checking permissions...');
  
  try {
    const { status } = await Audio.getPermissionsAsync();
    const granted = status === 'granted';
    
    console.log('🎤 Audio Recording Service: Permission status:', status);
    return granted;
  } catch (error) {
    console.error('❌ Audio Recording Service: Error checking permissions:', error);
    return false;
  }
};

/**
 * Ensures audio recording permissions are granted
 * @returns {Promise<boolean>} True if permissions granted
 */
const ensurePermissions = async () => {
  const hasPermission = await checkPermissions();
  
  if (hasPermission) {
    return true;
  }
  
  return await requestPermissions();
};

/**
 * Starts audio recording
 * @param {number} maxDuration - Maximum recording duration in milliseconds (default: 300000 = 5 minutes)
 * @returns {Promise<Object>} Recording object with status and uri
 */
const startRecording = async (maxDuration = 300000) => {
  console.log('🎤 Audio Recording Service: Starting recording...');
  
  try {
    // Ensure permissions
    const hasPermission = await ensurePermissions();
    if (!hasPermission) {
      console.error('❌ Audio Recording Service: No recording permission');
      return { success: false, error: 'Recording permission denied' };
    }

    // Stop any existing recording
    if (recording) {
      console.log('⚠️ Audio Recording Service: Stopping existing recording before starting new one');
      await stopRecording();
    }

    // Set audio mode for recording
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: true,
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });

    // Create recording with high quality settings
    const { recording: newRecording } = await Audio.Recording.createAsync(
      {
        android: {
          extension: '.m4a',
          outputFormat: Audio.AndroidOutputFormat.MPEG_4,
          audioEncoder: Audio.AndroidAudioEncoder.AAC,
          sampleRate: 44100,
          numberOfChannels: 2,
          bitRate: 128000,
        },
        ios: {
          extension: '.m4a',
          outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
          audioQuality: Audio.IOSAudioQuality.HIGH,
          sampleRate: 44100,
          numberOfChannels: 2,
          bitRate: 128000,
          linearPCMBitDepth: 16,
          linearPCMIsBigEndian: false,
          linearPCMIsFloat: false,
        },
        web: {
          mimeType: 'audio/webm',
          bitsPerSecond: 128000,
        },
      },
      undefined,
      100 // Update interval in milliseconds
    );

    recording = newRecording;
    
    // Set max duration timer
    if (maxDuration > 0) {
      setTimeout(async () => {
        if (recording) {
          console.log('⏱️ Audio Recording Service: Max duration reached, stopping recording');
          await stopRecording();
        }
      }, maxDuration);
    }

    console.log('✅ Audio Recording Service: Recording started successfully');
    
    return {
      success: true,
      recording: recording,
      message: 'Recording started'
    };
  } catch (error) {
    console.error('❌ Audio Recording Service: Error starting recording:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Stops audio recording
 * @returns {Promise<Object>} Result with uri of the recorded file
 */
const stopRecording = async () => {
  console.log('🎤 Audio Recording Service: Stopping recording...');
  
  if (!recording) {
    console.warn('⚠️ Audio Recording Service: No active recording to stop');
    return { success: false, error: 'No active recording' };
  }

  try {
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    recordingUri = uri;
    
    console.log('✅ Audio Recording Service: Recording stopped. File saved at:', uri);
    
    // Get file info
    let fileSize = 0;
    let duration = 0;
    
    try {
      const fileInfo = await FileSystem.getInfoAsync(uri);
      fileSize = fileInfo.size || 0;
      
      const status = await recording.getStatusAsync();
      duration = status.durationMillis || 0;
    } catch (infoError) {
      console.warn('⚠️ Audio Recording Service: Could not get file info:', infoError);
    }

    // Reset audio mode
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
    });

    const result = {
      success: true,
      uri: uri,
      fileSize: fileSize,
      duration: duration,
      message: 'Recording stopped successfully'
    };

    recording = null;

    // Persist the audio path to storage for later use
    try {
      await saveEmergencyAudioPath(uri);
      console.log('✅ Audio Recording Service: Audio path saved to storage');
    } catch (storageError) {
      console.warn('⚠️ Audio Recording Service: Could not save audio path to storage:', storageError);
    }

    return result;
  } catch (error) {
    console.error('❌ Audio Recording Service: Error stopping recording:', error);
    recording = null;
    return {
      success: false,
      error: error.message
    };
  }
};

/**
 * Gets the current recording status
 * @returns {Promise<Object>} Status of the current recording
 */
const getRecordingStatus = async () => {
  if (!recording) {
    return {
      isRecording: false,
      duration: 0
    };
  }

  try {
    const status = await recording.getStatusAsync();
    return {
      isRecording: status.isRecording,
      duration: status.durationMillis,
      canRecord: status.canRecord
    };
  } catch (error) {
    console.error('❌ Audio Recording Service: Error getting recording status:', error);
    return {
      isRecording: false,
      duration: 0,
      error: error.message
    };
  }
};

/**
 * Gets the last recorded file URI
 * @returns {string|null} URI of the last recording or null
 */
const getLastRecordingUri = () => {
  return recordingUri;
};

/**
 * Deletes a recording file
 * @param {string} uri - URI of the file to delete
 * @returns {Promise<boolean>} True if deleted successfully
 */
const deleteRecording = async (uri) => {
  console.log('🎤 Audio Recording Service: Deleting recording:', uri);
  
  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    
    if (fileInfo.exists) {
      await FileSystem.deleteAsync(uri);
      console.log('✅ Audio Recording Service: Recording deleted');
      
      if (recordingUri === uri) {
        recordingUri = null;
        // Clear from persistent storage
        await clearEmergencyAudioPath();
      }
      
      return true;
    } else {
      console.warn('⚠️ Audio Recording Service: File does not exist:', uri);
      return false;
    }
  } catch (error) {
    console.error('❌ Audio Recording Service: Error deleting recording:', error);
    return false;
  }
};

export const audioRecordingService = {
  requestPermissions,
  checkPermissions,
  ensurePermissions,
  startRecording,
  stopRecording,
  getRecordingStatus,
  getLastRecordingUri,
  deleteRecording,
};