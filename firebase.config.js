// Firebase Configuration
// Replace these values with your actual Firebase project config from Firebase Console

import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

// TODO: Replace with your Firebase project configuration
// Get this from: Firebase Console → Project Settings → Your apps → Web app
const firebaseConfig = {
    apiKey: "AIzaSyD78qvmLd3yQnxivT8AmYRv49_LXu7rDPM",
    authDomain: "nyra-cff77.firebaseapp.com",
    projectId: "nyra-cff77",
    storageBucket: "nyra-cff77.firebasestorage.app",
    messagingSenderId: "637029426586",
    appId: "1:637029426586:web:db0b65bb053ecbe9274623",
    measurementId: "G-292XSKQJGC"

};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Auth with AsyncStorage persistence
export const auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage)
});

export default app;
