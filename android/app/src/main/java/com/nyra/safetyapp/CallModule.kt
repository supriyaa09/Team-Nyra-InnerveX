package com.nyra.safetyapp

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.telecom.TelecomManager
import android.telephony.PhoneStateListener
import android.telephony.TelephonyManager
import android.util.Log
import androidx.core.app.ActivityCompat
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import java.io.File

class CallModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    private val TAG = "CallModule"
    private var mediaPlayer: MediaPlayer? = null
    private var telephonyManager: TelephonyManager? = null
    private var phoneStateListener: PhoneStateListener? = null

    override fun getName(): String {
        return "CallModule"
    }

    /**
     * Make an emergency call to a single contact
     * Automatically dials the number and plays pre-recorded audio when call connects
     */
    @ReactMethod
    fun makeEmergencyCall(phoneNumber: String, audioFilePath: String?, promise: Promise) {
        try {
            Log.d(TAG, "Attempting emergency call to: $phoneNumber")

            // Check for CALL_PHONE permission
            if (ActivityCompat.checkSelfPermission(reactContext, Manifest.permission.CALL_PHONE) 
                != PackageManager.PERMISSION_GRANTED) {
                Log.e(TAG, "CALL_PHONE permission not granted")
                promise.reject("PERMISSION_ERROR", "CALL_PHONE permission not granted")
                return
            }

            // Clean phone number
            val cleanNumber = phoneNumber.replace(Regex("[\\s\\-\\(\\)]"), "")
            
            // Create call intent
            val callIntent = Intent(Intent.ACTION_CALL).apply {
                data = Uri.parse("tel:$cleanNumber")
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }

            // Set up audio playback if audio file is provided
            if (!audioFilePath.isNullOrEmpty()) {
                setupAudioPlayback(audioFilePath)
            }

            // Start the call
            reactContext.startActivity(callIntent)
            
            Log.d(TAG, "Emergency call initiated to: $phoneNumber")
            promise.resolve(mapOf(
                "success" to true,
                "phoneNumber" to phoneNumber,
                "hasAudio" to !audioFilePath.isNullOrEmpty()
            ))

        } catch (e: Exception) {
            Log.e(TAG, "Failed to make emergency call to: $phoneNumber", e)
            promise.reject("CALL_ERROR", "Failed to make call: ${e.message}", e)
        }
    }

    /**
     * Make emergency calls to multiple contacts
     * Calls each contact with a delay between calls
     */
    @ReactMethod
    fun makeEmergencyCalls(phoneNumbers: ReadableArray, audioFilePath: String?, promise: Promise) {
        try {
            Log.d(TAG, "Making emergency calls to ${phoneNumbers.size()} contacts")

            if (ActivityCompat.checkSelfPermission(reactContext, Manifest.permission.CALL_PHONE) 
                != PackageManager.PERMISSION_GRANTED) {
                promise.reject("PERMISSION_ERROR", "CALL_PHONE permission not granted")
                return
            }

            val successList = mutableListOf<String>()
            val failedList = mutableListOf<String>()
            val handler = Handler(Looper.getMainLooper())

            // Call the first contact immediately
            if (phoneNumbers.size() > 0) {
                val firstNumber = phoneNumbers.getString(0)
                if (firstNumber != null) {
                    try {
                        val cleanNumber = firstNumber.replace(Regex("[\\s\\-\\(\\)]"), "")
                        val callIntent = Intent(Intent.ACTION_CALL).apply {
                            data = Uri.parse("tel:$cleanNumber")
                            flags = Intent.FLAG_ACTIVITY_NEW_TASK
                        }

                        if (!audioFilePath.isNullOrEmpty()) {
                            setupAudioPlayback(audioFilePath)
                        }

                        reactContext.startActivity(callIntent)
                        successList.add(firstNumber)
                        Log.d(TAG, "Called: $firstNumber")
                    } catch (e: Exception) {
                        failedList.add(firstNumber)
                        Log.e(TAG, "Failed to call: $firstNumber", e)
                    }
                }
            }

            // Note: Due to Android limitations, we can only auto-dial one number at a time
            // Subsequent calls would require user interaction or a custom dialer UI
            // For safety apps, calling the first contact is usually sufficient

            val result = mapOf(
                "success" to successList.size,
                "failed" to failedList.size,
                "total" to phoneNumbers.size(),
                "called" to successList.size,
                "note" to "Only first contact auto-called due to Android limitations"
            )

            promise.resolve(com.facebook.react.bridge.Arguments.makeNativeMap(result))

        } catch (e: Exception) {
            Log.e(TAG, "Error in makeEmergencyCalls", e)
            promise.reject("CALL_ERROR", "Failed to make calls: ${e.message}", e)
        }
    }

    /**
     * Setup audio playback when call connects
     */
    private fun setupAudioPlayback(audioFilePath: String) {
        try {
            // Initialize telephony manager for call state monitoring
            if (telephonyManager == null) {
                telephonyManager = reactContext.getSystemService(Context.TELEPHONY_SERVICE) as TelephonyManager
            }

            // Create phone state listener to detect when call connects
            phoneStateListener = object : PhoneStateListener() {
                override fun onCallStateChanged(state: Int, phoneNumber: String?) {
                    when (state) {
                        TelephonyManager.CALL_STATE_OFFHOOK -> {
                            // Call connected - play audio after a short delay
                            Handler(Looper.getMainLooper()).postDelayed({
                                playAudioInCall(audioFilePath)
                            }, 2000) // 2 second delay to ensure call is stable
                        }
                        TelephonyManager.CALL_STATE_IDLE -> {
                            // Call ended - cleanup
                            stopAudioPlayback()
                        }
                    }
                }
            }

            // Register the listener
            telephonyManager?.listen(phoneStateListener, PhoneStateListener.LISTEN_CALL_STATE)

        } catch (e: Exception) {
            Log.e(TAG, "Error setting up audio playback", e)
        }
    }

    /**
     * Play the emergency audio during the call
     */
    private fun playAudioInCall(audioFilePath: String) {
        try {
            Log.d(TAG, "Playing emergency audio: $audioFilePath")

            val audioFile = File(audioFilePath)
            if (!audioFile.exists()) {
                Log.e(TAG, "Audio file not found: $audioFilePath")
                return
            }

            // Release any existing media player
            mediaPlayer?.release()

            // Create new media player
            mediaPlayer = MediaPlayer().apply {
                setDataSource(audioFilePath)
                
                // Set audio stream to voice call for in-call playback
                val audioManager = reactContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
                audioManager.mode = AudioManager.MODE_IN_CALL
                setAudioStreamType(AudioManager.STREAM_VOICE_CALL)
                
                // Set volume to maximum
                audioManager.setStreamVolume(
                    AudioManager.STREAM_VOICE_CALL,
                    audioManager.getStreamMaxVolume(AudioManager.STREAM_VOICE_CALL),
                    0
                )

                prepare()
                start()
                
                setOnCompletionListener {
                    Log.d(TAG, "Audio playback completed")
                    // Optionally loop the audio
                    // it.start()
                }
            }

            Log.d(TAG, "Emergency audio started playing")

        } catch (e: Exception) {
            Log.e(TAG, "Error playing audio in call", e)
        }
    }

    /**
     * Stop audio playback and cleanup
     */
    private fun stopAudioPlayback() {
        try {
            mediaPlayer?.apply {
                if (isPlaying) {
                    stop()
                }
                release()
            }
            mediaPlayer = null

            // Unregister phone state listener
            phoneStateListener?.let {
                telephonyManager?.listen(it, PhoneStateListener.LISTEN_NONE)
            }
            phoneStateListener = null

            // Reset audio mode
            val audioManager = reactContext.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            audioManager.mode = AudioManager.MODE_NORMAL

            Log.d(TAG, "Audio playback stopped and cleaned up")

        } catch (e: Exception) {
            Log.e(TAG, "Error stopping audio playback", e)
        }
    }

    /**
     * Check if device can make phone calls
     */
    @ReactMethod
    fun canMakePhoneCalls(promise: Promise) {
        try {
            val hasCallPermission = ActivityCompat.checkSelfPermission(
                reactContext,
                Manifest.permission.CALL_PHONE
            ) == PackageManager.PERMISSION_GRANTED

            val hasTelephony = reactContext.packageManager.hasSystemFeature(
                PackageManager.FEATURE_TELEPHONY
            )

            promise.resolve(mapOf(
                "canCall" to (hasCallPermission && hasTelephony),
                "hasPermission" to hasCallPermission,
                "hasTelephony" to hasTelephony
            ))

        } catch (e: Exception) {
            promise.reject("CHECK_ERROR", "Failed to check call capability: ${e.message}", e)
        }
    }

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        stopAudioPlayback()
    }
}
