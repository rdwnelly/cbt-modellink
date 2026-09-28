import React, { useState } from 'react';
import { View, StyleSheet, SafeAreaView, Platform } from 'react-native';
import LoginScreen from './src/screens/LoginScreen';
import ExamScreen from './src/screens/ExamScreen';
import CompletedScreen from './src/screens/CompletedScreen';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('login'); // 'login' | 'exam' | 'completed'
  const [sessionData, setSessionData] = useState(null);

  const handleExamJoined = (data) => {
    setSessionData(data);
    setCurrentScreen('exam');
  };

  const handleExamCompleted = () => {
    setCurrentScreen('completed');
  };

  const handleExitToLogin = () => {
    setSessionData(null);
    setCurrentScreen('login');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {currentScreen === 'login' && (
          <LoginScreen onExamJoined={handleExamJoined} />
        )}
        {currentScreen === 'exam' && (
          <ExamScreen
            sessionData={sessionData}
            onExamCompleted={handleExamCompleted}
          />
        )}
        {currentScreen === 'completed' && (
          <CompletedScreen onExit={handleExitToLogin} />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0284c7',
  },
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
});
