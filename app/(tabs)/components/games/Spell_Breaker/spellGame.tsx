import React, { useEffect, useState, useRef } from "react";
import {
  Text,
  View,
  ImageBackground,
  Image,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Modal,
} from "react-native";
import * as Font from "expo-font";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Audio } from "expo-av";
import { API_BASE } from "@/app/(tabs)/utils/config";
import { authenticatedFetch } from "@/app/(tabs)/utils/authenticatedFetch";

export default function SpellGame() {
  const [fontsLoaded, setFontsLoaded] = useState(false);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [gameData, setGameData] = useState(null);
  const [sessionId, setSessionId] = useState("");
  const [childId, setChildId] = useState("");
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showFailedModal, setShowFailedModal] = useState(false);
  const [completionData, setCompletionData] = useState(null);
  const [failedData, setFailedData] = useState(null);
  const [completionSound, setCompletionSound] = useState(null);
  const [failureSound, setFailureSound] = useState(null);
  const [soundsLoaded, setSoundsLoaded] = useState(false); // NEW: Track sound loading
  const [showRewardMessage, setShowRewardMessage] = useState(false);
  const [levelAlreadyCompleted, setLevelAlreadyCompleted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60);
  const [timerActive, setTimerActive] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    loadFonts();
    initializeGame();
    loadSound();
    
    // Cleanup on unmount
    return () => {
      if (completionSound) {
        completionSound.unloadAsync();
      }
      if (failureSound) {
        failureSound.unloadAsync();
      }
    };
  }, []);

  useEffect(() => {
    if (gameData?.time_left !== undefined) {
      setTimeLeft(gameData.time_left);
      setTimerActive(true);
    }
  }, [gameData?.time_left]);

  useEffect(() => {
    if (timerActive && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prevTime => {
          if (prevTime <= 1) {
            setTimerActive(false);
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [timerActive, timeLeft]);

  useEffect(() => {
    if (gameData && gameData.question_number) {
      setTimerActive(true);
    }
  }, [gameData?.question_number]);

  useEffect(() => {
    if (showCompletionModal || showFailedModal) {
      setTimerActive(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }
  }, [showCompletionModal, showFailedModal]);

  // FIXED: Improved sound loading
  const loadSound = async () => {
    try {
      console.log("🔊 Loading sounds...");
      
      // Create sounds with proper configuration
      const { sound: completion } = await Audio.Sound.createAsync(
        require("@/assets/audio/winner-game.mp3"),
        { shouldPlay: false, isLooping: false },
        null,
        true // Load immediately
      );
      
      const { sound: failure } = await Audio.Sound.createAsync(
        require("@/assets/audio/game-over.mp3"),
        { shouldPlay: false, isLooping: false },
        null,
        true // Load immediately
      );
      
      setCompletionSound(completion);
      setFailureSound(failure);
      setSoundsLoaded(true);
      
      console.log("✅ Sounds loaded successfully");
    } catch (error) {
      console.error("❌ Error loading sounds:", error);
      setSoundsLoaded(false);
    }
  };

  // FIXED: Improved completion sound playback
  const playCompletionSound = async () => {
    try {
      console.log("🎵 Attempting to play completion sound...");
      
      if (!completionSound) {
        console.log("❌ Completion sound not available");
        // Try to load it on the fly
        try {
          const { sound } = await Audio.Sound.createAsync(
            require("@/assets/audio/winner-game.mp3")
          );
          setCompletionSound(sound);
          await sound.playAsync();
          console.log("🔄 Completion sound loaded and played");
          return;
        } catch (loadError) {
          console.error("❌ Failed to load completion sound:", loadError);
          return;
        }
      }
      
      // Check sound status
      const status = await completionSound.getStatusAsync();
      console.log("Completion sound status:", status);
      
      if (status.isLoaded) {
        // Stop and reset if already playing
        if (status.isPlaying) {
          await completionSound.stopAsync();
        }
        await completionSound.setPositionAsync(0);
        
        // Play the sound
        await completionSound.playAsync();
        console.log("✅ Completion sound played successfully");
      } else {
        console.log("❌ Completion sound not loaded, attempting to reload...");
        // Try to reload
        try {
          await completionSound.loadAsync(require("@/assets/audio/winner-game.mp3"));
          await completionSound.playAsync();
          console.log("🔄 Completion sound reloaded and played");
        } catch (reloadError) {
          console.error("❌ Failed to reload completion sound:", reloadError);
        }
      }
    } catch (error) {
      console.error("❌ Error playing completion sound:", error);
    }
  };

  // FIXED: Improved failure sound playback
  const playFailureSound = async () => {
    try {
      console.log("🎵 Attempting to play failure sound...");
      
      if (!failureSound) {
        console.log("❌ Failure sound not available");
        // Try to load it on the fly
        try {
          const { sound } = await Audio.Sound.createAsync(
            require("@/assets/audio/game-over.mp3")
          );
          setFailureSound(sound);
          await sound.playAsync();
          console.log("🔄 Failure sound loaded and played");
          return;
        } catch (loadError) {
          console.error("❌ Failed to load failure sound:", loadError);
          return;
        }
      }
      
      // Check sound status
      const status = await failureSound.getStatusAsync();
      console.log("Failure sound status:", status);
      
      if (status.isLoaded) {
        // Stop and reset if already playing
        if (status.isPlaying) {
          await failureSound.stopAsync();
        }
        await failureSound.setPositionAsync(0);
        
        // Play the sound
        await failureSound.playAsync();
        console.log("✅ Failure sound played successfully");
      } else {
        console.log("❌ Failure sound not loaded, attempting to reload...");
        // Try to reload
        try {
          await failureSound.loadAsync(require("@/assets/audio/game-over.mp3"));
          await failureSound.playAsync();
          console.log("🔄 Failure sound reloaded and played");
        } catch (reloadError) {
          console.error("❌ Failed to reload failure sound:", reloadError);
        }
      }
    } catch (error) {
      console.error("❌ Error playing failure sound:", error);
    }
  };

  const loadFonts = async () => {
    try {
      await Font.loadAsync({
        "ComicRelief-Bold": require("../../../../../assets/fonts/ComicRelief-Bold.ttf"),
        "ComicRelief-Regular": require("../../../../../assets/fonts/ComicRelief-Regular.ttf"),
      });
      setFontsLoaded(true);
    } catch (error) {
      console.error("Error loading fonts:", error);
    }
  };

  const loadExistingGameData = async () => {
    try {
      const storedSessionId = await AsyncStorage.getItem("gameSessionId");
      const storedGameData = await AsyncStorage.getItem("currentGameData");

      if (!storedSessionId || !storedGameData) {
        console.log("No session or game data available");
        Alert.alert("No Active Game", "Please select a level to start playing");
        router.push("/(tabs)/components/games/Spell_Breaker/gameLevel");
        return;
      }

      console.log("Loading existing game session:", storedSessionId);
      const gameData = JSON.parse(storedGameData);

      setSessionId(storedSessionId);
      setGameData(gameData);
      console.log("🎮 Game data loaded from storage:", gameData);
    } catch (error) {
      console.error("Error loading existing game data:", error);
      Alert.alert("Error", "Failed to load game data");
      router.push("/(tabs)/components/games/Spell_Breaker/gameLevel");
    }
  };

  const initializeGame = async () => {
    try {
      const userDataString = await AsyncStorage.getItem("userData");

      if (userDataString) {
        const userData = JSON.parse(userDataString);
        const currentChildId = userData.child_id;
        setChildId(currentChildId);

        await loadExistingGameData();
      } else {
        Alert.alert("Error", "User data not found");
        router.push("/(tabs)/components/games/Spell_Breaker/gameLevel");
      }
    } catch (error) {
      console.error("Error initializing game:", error);
      Alert.alert("Error", "Failed to initialize game");
    }
  };

  const submitAnswer = async () => {
    console.log("Current answer:", answer);
    if (!answer.trim()) {
      Alert.alert("Error", "Please enter an answer");
      return;
    }

    if (!sessionId || !childId) {
      Alert.alert("Error", "Game session not initialized");
      return;
    }

    if (loading) return;
    setLoading(true);

    try {
      const userAnswer = answer.trim().toLowerCase();

      const validOptions = ["a", "b", "c", "d"];
      if (!validOptions.includes(userAnswer)) {
        Alert.alert("Error", "Please enter a valid option (a,b,c,d)");
        setLoading(false);
        return;
      }

      console.log("Submitting answer:", userAnswer);

      // CAPTURE DATA BEFORE SUBMISSION
      const currentLevel = gameData?.level;
      const currentPoints = gameData?.points;
      const currentQuestion = gameData?.question_number;
      const totalQuestions = gameData?.total_questions_in_level;

      const response = await authenticatedFetch(
        `${API_BASE}/game/submit_answer/spell/${childId}`,
        {
          method: "POST",
          headers: {
            accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            session_id: sessionId,
            selected_option: userAnswer,
          }),
        }
      );

      if (response.ok) {
        const result = await response.json();
        console.log("Submit answer SUCCESS:", result);

        setTimeLeft(result.time_left);
        setTimerActive(true);

        setGameData(result);
        // Store the updated game data
        await AsyncStorage.setItem("currentGameData", JSON.stringify(result));
        setAnswer("");
        setShowRewardMessage(true);

        setTimeout(() => {
          setShowRewardMessage(false);
        }, 5000);

        const isTimeout = checkTimeout(result);
        const isGameOver = checkGameOver(result);
        const isLevelCompleted = checkLevelCompletion(result, gameData);

        console.log("FINAL DECISION:", {
          isTimeout,
          isGameOver,
          isLevelCompleted,
          levelAlreadyCompleted,
          currentLevel,
          currentPoints,
          currentQuestion,
          totalQuestions,
          newLevel: result.level,
          newPoints: result.points,
          newLives: result.lives,
        });

        if (isGameOver) {
          console.log("❌ GAME OVER - Showing failed modal");
          setFailedData({
            level: currentLevel,
            points: currentPoints,
            rewardMessage: result.reward_message,
            lives: result.lives,
          });
          setShowFailedModal(true);
          setLevelAlreadyCompleted(false);
          // Play sound when modal shows
          setTimeout(() => playFailureSound(), 300); // Small delay to ensure modal is ready
        } else if (isLevelCompleted && !levelAlreadyCompleted) {
          console.log("🎉 LEVEL COMPLETED! Showing completion modal");
          setCompletionData({
            level: currentLevel,
            points: result.points,
            rewardMessage: result.reward_message,
            totalQuestions: totalQuestions,
          });
          setShowCompletionModal(true);
          setLevelAlreadyCompleted(true);
          // Play sound when modal shows
          setTimeout(() => playCompletionSound(), 300); // Small delay to ensure modal is ready
        } else if (isTimeout) {
          console.log("TIMEOUT - Continue to next question");
          setLevelAlreadyCompleted(false);
        } else {
          console.log("Continue with next question in same level");
          if (result.level === currentLevel) {
            setLevelAlreadyCompleted(false);
          }
        }
      } else if (response.status === 404) {
        await AsyncStorage.removeItem("gameSessionId");
        await AsyncStorage.removeItem("currentGameData");
        setLevelAlreadyCompleted(false);
        Alert.alert("Session Expired", "Your game session has expired.");
        router.push("/(tabs)/components/games/Spell_Breaker/gameLevel");
      } else {
        const errorData = await response.json();
        Alert.alert("Error", errorData.detail || "Failed to submit answer");
      }
    } catch (error) {
      console.error("Error submitting answer:", error);
      Alert.alert("Error", "Failed to submit answer. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const checkTimeout = (result) => {
    const message = result.reward_message?.toLowerCase() || "";
    const hasTimeoutKeywords =
      message.includes("time out") ||
      message.includes("timeout") ||
      message.includes("time's up");

    console.log("TIMEOUT CHECK:", {
      hasTimeoutKeywords,
      message: result.reward_message,
    });

    return hasTimeoutKeywords;
  };

  // Check if game is over (lives lost, time out, etc.)
  const checkGameOver = (result) => {
    const message = result.reward_message?.toLowerCase() || "";

    const noLivesLeft = result.lives !== undefined && result.lives <= 0;

    const hasGameOverKeywords =
      message.includes("game over") ||
      message.includes("no more questions") ||
      message.includes("no more lives");

    const isGameOver = noLivesLeft || hasGameOverKeywords;

    console.log("💀 GAME OVER CHECK:", {
      noLivesLeft,
      hasGameOverKeywords,
      lives: result.lives,
      message: result.reward_message,
      shouldShowFailedModal: isGameOver,
    });

    return isGameOver;
  };

  // Check if level is completed
  const checkLevelCompletion = (newResult, oldGameData) => {
    if (!oldGameData || !newResult) return false;

    console.log("🔍 LEVEL COMPLETION CHECK:", {
      oldLevel: oldGameData.level,
      newLevel: newResult.level,
      oldQuestion: oldGameData.question_number,
      newQuestion: newResult.question_number,
      totalQuestions: oldGameData.total_questions_in_level,
      wasLastQuestion:
        oldGameData.question_number >= oldGameData.total_questions_in_level,
      levelIncreased: newResult.level > oldGameData.level,
      isNewLevelStarting:
        newResult.question_number === 1 && newResult.level > oldGameData.level,
      rewardMessage: newResult.reward_message,
    });

    const justCompletedLevel =
      oldGameData.question_number === oldGameData.total_questions_in_level &&
      newResult.question_number === 1 &&
      newResult.level > oldGameData.level;

    const levelIncreased = newResult.level > oldGameData.level;

    const isNewLevelStarting =
      newResult.question_number === 1 && newResult.level > oldGameData.level;

    const message = newResult.reward_message?.toLowerCase() || "";
    const hasCompletionKeywords =
      message.includes("level completed") ||
      message.includes("completed successfully") ||
      message.includes("congratulations") ||
      message.includes("please start the next level");

    console.log("🎯 LEVEL COMPLETION ANALYSIS:", {
      justCompletedLevel,
      levelIncreased,
      isNewLevelStarting,
      hasCompletionKeywords,
      finalResult:
        justCompletedLevel ||
        levelIncreased ||
        isNewLevelStarting ||
        hasCompletionKeywords,
    });

    return (
      justCompletedLevel ||
      levelIncreased ||
      isNewLevelStarting ||
      hasCompletionKeywords
    );
  };

  // Handle next level from completion modal
  const handleNextLevel = async () => {
    if (!childId) {
      Alert.alert("Error", "Child ID not found.");
      return;
    }

    if (loading) return;
    setLoading(true);

    try {
      console.log("🚀 Starting next level for child:", childId);

      const response = await authenticatedFetch(
        `${API_BASE}/game/next_level/spell/${childId}`,
        {
          method: "GET",
          headers: {
            accept: "application/json",
          },
        }
      );

      if (response.ok) {
        const newGameData = await response.json();
        console.log("✅ Next level started:", newGameData);

        // Clear the stored game data first
        await AsyncStorage.removeItem("currentGameData");

        // Store the new session and game data
        await AsyncStorage.setItem("gameSessionId", newGameData.session_id);
        await AsyncStorage.setItem(
          "currentGameData",
          JSON.stringify(newGameData)
        );

        // Update ALL state variables
        setGameData(newGameData);
        setSessionId(newGameData.session_id);
        setShowCompletionModal(false);
        setCompletionData(null);
        setAnswer("");
        setLevelAlreadyCompleted(false);
        console.log("🎮 Continuing with next level - State updated");
      } else {
        const errorData = await response.json();
        throw new Error(
          errorData.detail || `HTTP error! status: ${response.status}`
        );
      }
    } catch (error) {
      console.error("Error starting next level:", error);
      Alert.alert("Error", "Failed to start next level. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Handle replay level (for both completion and failure modals)
  const handleReplayLevel = async () => {
    if (!childId) {
      Alert.alert("Error", "Child ID not found.");
      return;
    }

    if (loading) return;
    setLoading(true);

    try {
      const response = await authenticatedFetch(
        `${API_BASE}/game/replay_level/spell/${childId}`,
        {
          method: "GET",
          headers: {
            accept: "application/json",
          },
        }
      );

      if (response.ok) {
        const newGameData = await response.json();
        console.log("✅ Replay successful:", newGameData);
        await AsyncStorage.setItem("gameSessionId", newGameData.session_id);
        await AsyncStorage.setItem(
          "currentGameData",
          JSON.stringify(newGameData)
        );
        setSessionId(newGameData.session_id);
        setGameData(newGameData);
        setAnswer("");
        setShowCompletionModal(false);
        setShowFailedModal(false);
        setCompletionData(null);
        setFailedData(null);
        setLevelAlreadyCompleted(false);
        console.log("🔄 Level replayed successfully");
      } else {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error("Error replaying level:", error);
      Alert.alert("Error", "Failed to replay level. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLevels = () => {
    setShowCompletionModal(false);
    setShowFailedModal(false);
    setCompletionData(null);
    setFailedData(null);
    router.push("/(tabs)/components/games/Spell_Breaker/gameLevel");
  };

  const handleBackToWelcome = () => {
    setShowCompletionModal(false);
    setShowFailedModal(false);
    setCompletionData(null);
    setFailedData(null);
    router.push("/(tabs)/components/games/Spell_Breaker/welcomePage");
  };

  if (!fontsLoaded) return null;

  return (
    <View style={styles.background}>
      {/* Main Game Container */}
      <View style={styles.mainContainer}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={handleBackToWelcome}
            disabled={loading}
          >
            <Image
              source={require("@/assets/images/games/spellGame/left-arrow.png")}
              style={styles.backIcon}
            />
          </TouchableOpacity>

          <View>
            <Text style={styles.levelText}>
              LEVEL {gameData?.level || "Loading..."}
            </Text>
          </View>

          {/* Timer Circle */}
          <View style={styles.circle}>
            <Text
              style={[
                styles.circleText,
                timeLeft <= 10 && { color: "#ff0000" },
              ]}
            >
              {timeLeft || "0"}
            </Text>
          </View>
        </View>

        <View style={styles.statsContainer}>
          <Text style={styles.statsText}>
            Lives: {gameData?.lives ?? "?"}❤️ | Points: {gameData?.points ?? 0}{" "}
            ⭐ | Q: {gameData?.question_number ?? 1}/
            {gameData?.total_questions_in_level ?? 1}
          </Text>
        </View>

        {/* Game title */}
        <Text style={styles.title}>Guess the Correct Spelling</Text>

        {/* Puzzle area */}
        <View style={styles.puzzleBox}>
          <Text style={styles.puzzleText}>
            Guess {gameData?.puzzle_expression || "Loading puzzle..."}
          </Text>
          <Text style={styles.puzzleSubText}>
            {gameData?.options
              ? Object.entries(gameData.options)
                  .map(([option, value]) => `${option} = ${value}`)
                  .join("\n")
              : "Loading values..."}
          </Text>
        </View>

        {/* Input field */}
        <TextInput
          style={styles.input}
          placeholder="Enter option (a, b, c or d)"
          placeholderTextColor="#d06cfaff"
          value={answer}
          onChangeText={(text) => setAnswer(text.toLowerCase())}
          editable={!loading && !showCompletionModal && !showFailedModal}
          maxLength={1}
          autoCapitalize="none"
        />

        <TouchableOpacity
          style={[
            styles.submitBtn,
            (loading || showCompletionModal || showFailedModal) &&
              styles.disabledButton,
          ]}
          onPress={submitAnswer}
          disabled={loading || showCompletionModal || showFailedModal}
        >
          <Text style={styles.submitText}>
            {loading ? "SUBMITTING..." : "SUBMIT"}
          </Text>
        </TouchableOpacity>

        {showRewardMessage && gameData?.reward_message && (
          <View style={{ marginTop: 15 }}>
            <Text style={styles.rewardMessage}>{gameData.reward_message}</Text>
          </View>
        )}
      </View>

      {/* Level Completion Modal */}
      <Modal
        visible={showCompletionModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCompletionModal(false)}
        onShow={() => {
          // Play sound when modal is fully shown
          playCompletionSound();
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.completionCard}>
              {/* Completed Banner */}
              <Image
                source={require("@/assets/images/games/completed.png")}
                style={styles.completedBanner}
              />

              {/* Level Title */}
              <Text style={styles.levelTitle}>
                LEVEL {completionData?.level}
              </Text>

              {/* Questions Completed */}
              <Text style={styles.questionsCompleted}>
                You completed all {completionData?.totalQuestions || "5"}{" "}
                questions!
              </Text>

              {/* Congratulations Message */}
              <Text style={styles.congratsText}>
                {completionData?.rewardMessage ||
                  "Congratulations! Level Completed!"}
              </Text>

              {/* Score Display */}
              <View style={styles.scoreContainer}>
                <Text style={styles.scoreLabel}>Total Score </Text>
                <Text style={styles.scoreValue}>
                  {completionData?.points ?? gameData?.points ?? 0} points
                </Text>
              </View>

              {/* Buttons Section */}
              <View style={styles.modalButtonsContainer}>
                <TouchableOpacity
                  style={[styles.modalButton, styles.replayButton]}
                  onPress={handleReplayLevel}
                  disabled={loading}
                >
                  <Text style={styles.modalButtonText}>Play Again</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalButton, styles.nextButton]}
                  onPress={handleNextLevel}
                  disabled={loading}
                >
                  <Text style={styles.modalButtonText}>
                    {loading ? "Loading..." : "Next Level"}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.backToLevelsButton}
                onPress={handleBackToLevels}
              >
                <Text style={styles.backToLevelsText}>Back to Levels</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Level Failed Modal */}
      <Modal
        visible={showFailedModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFailedModal(false)}
        onShow={() => {
          // Play sound when modal is fully shown
          playFailureSound();
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.failedCard}>
              {/* Failed Banner */}
              <Image
                source={require("@/assets/images/games/failed.png")}
                style={styles.failedBanner}
              />
              <Text style={styles.failedSubtitle}>
                LEVEL {failedData?.level}
              </Text>

              {/* Failure Message */}
              <Text style={styles.failedMessage}>
                {failedData?.rewardMessage || "Don't worry! Try again!"}
              </Text>

              {/* Score Display */}
              <View style={styles.scoreContainer}>
                <Text style={styles.scoreLabel}>Your Score </Text>
                <Text style={styles.scoreValue}>
                  {failedData?.points ?? gameData?.points ?? 0} points
                </Text>
              </View>

              {/* Buttons Section */}
              <View style={styles.modalButtonsContainer}>
                <TouchableOpacity
                  style={[
                    styles.modalButton,
                    styles.replayButton,
                    loading && styles.disabledButton,
                  ]}
                  onPress={handleReplayLevel}
                  disabled={loading}
                >
                  <Text style={styles.modalButtonText}>
                    {loading ? "LOADING..." : "REPLAY LEVEL"}
                  </Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.backToLevelsButton}
                onPress={handleBackToLevels}
              >
                <Text style={styles.backToLevelsText}>Back to Levels</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <View style={styles.bottomContainer}>
        <Image
          source={require("@/assets/images/games/spellGame/flower.png")}
          style={styles.flowerBottom}
          blurRadius={2}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  failedCard: {
    borderWidth: 16,
    borderColor: "#a30e99ff",
    backgroundColor: "#fbe1ffff",
    width: 320,
    borderRadius: 15,
    padding: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  failedBanner: {
    width: 340,
    height: 100,
    resizeMode: "contain",
    marginTop: -90,
    marginBottom: 10,
  },
  failedSubtitle: {
    fontSize: 28,
    fontFamily: "ComicRelief-Bold",
    color: "#59105D",
    textAlign: "center",
    marginBottom: 20,
  },
  failedMessage: {
    fontSize: 16,
    fontFamily: "ComicRelief-Regular",
    color: "#59105D",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 20,
    fontStyle: "italic",
  },
  background: {
    flex: 1,
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fadcfeff",
  },
  mainContainer: {
    alignItems: "center",
    backgroundColor: "#fff3a9ff",
    width: "90%",
    height: "85%",
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 15,
    position: "relative",
    marginTop: 5,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent:"space-between",
    width: "100%",
    gap: 45,
  },
  backBtn: {
    padding: 8,
  },
  backIcon: {
    width: 38,
    height: 38,
  },
  circle: {
    backgroundColor: "#f4f5f1ff",
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
  },
  circleText: {
    fontFamily: "ComicRelief-Bold",
    fontSize: 18,
    color: "#59105D",
  },
  levelText: {
    fontSize: 20,
    fontFamily: "ComicRelief-Bold",
    color: "#59105D",
  },
  title: {
    fontFamily: "ComicRelief-Bold",
    fontSize: 22,
    color: "#9f049fff",
    marginTop: 20,
  },
  puzzleBox: {
    backgroundColor: "#f9c8ffff",
    borderRadius: 12,
    width: "90%",
    paddingVertical: 15,
    paddingHorizontal: 10,
    marginTop: 20,
  },
  puzzleText: {
    fontFamily: "ComicRelief-Bold",
    fontSize: 18,
    textAlign: "center",
    color: "#0E4912",
  },
  puzzleSubText: {
    fontFamily: "ComicRelief-Regular",
    fontSize: 16,
    textAlign: "center",
    color: "#4C0B44",
    marginTop: 8,
    lineHeight: 24,
  },
  input: {
    backgroundColor: "#fff",
    borderRadius: 10,
    width: "85%",
    height: 45,
    textAlign: "center",
    fontSize: 16,
    marginTop: 20,
    borderWidth: 1,
    borderColor: "#ccc",
    fontFamily: "ComicRelief-Regular",
  },
  submitBtn: {
    backgroundColor: "#c728c7ff",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 40,
    marginTop: 20,
  },
  submitText: {
    color: "#fff",
    fontFamily: "ComicRelief-Bold",
    fontSize: 18,
  },
  statsContainer: {
    marginTop: 10,
    padding: 10,
    backgroundColor: "rgba(255,255,255,0.8)",
    borderRadius: 10,
  },
  statsText: {
    fontFamily: "ComicRelief-Regular",
    fontSize: 14,
    color: "#3C0B65",
    textAlign: "center",
  },
  rewardMessage: {
    color: "#38146eff",
    fontSize: 18,
    fontFamily: "ComicRelief-Regular",
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },
  modalContainer: {
    width: "90%",
    alignItems: "center",
  },
  completionCard: {
    borderWidth: 16,
    borderColor: "#9F34A1",
    backgroundColor: "#fdd6d6ff",
    width: 320,
    borderRadius: 15,
    padding: 20,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 10,
  },
  completedBanner: {
    width: 320,
    height: 100,
    resizeMode: "contain",
    marginTop: -80,
    marginBottom: 10,
  },
  levelTitle: {
    fontSize: 28,
    fontFamily: "ComicRelief-Bold",
    color: "#500e51ff",
    textAlign: "center",
    marginBottom: 20,
  },
  questionsCompleted: {
    fontSize: 16,
    fontFamily: "ComicRelief-Bold",
    color: "#036c69ff",
    textAlign: "center",
    marginBottom: 5,
  },
  congratsText: {
    fontSize: 16,
    fontFamily: "ComicRelief-Regular",
    color: "#036c69ff",
    textAlign: "center",
    marginBottom: 5,
    lineHeight: 20,
  },
  scoreContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "90%",
    marginVertical: 15,
    padding: 15,
    backgroundColor: "#fececeff",
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#9F34A1",
  },
  scoreLabel: {
    fontSize: 18,
    fontFamily: "ComicRelief-Bold",
    color: "#510A42",
  },
  scoreValue: {
    fontSize: 18,
    fontFamily: "ComicRelief-Bold",
    color: "#510A42",
  },
  modalButtonsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 10,
    marginBottom: 15,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginHorizontal: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 6,
  },
  replayButton: {
    backgroundColor: "#AB26E4",
  },
  nextButton: {
    backgroundColor: "#E51DBA",
  },
  modalButtonText: {
    fontSize: 14,
    fontFamily: "ComicRelief-Bold",
    color: "#fff",
    textAlign: "center",
  fontWeight:700,
  },
  backToLevelsButton: {
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  backToLevelsText: {
    fontSize: 14,
    fontFamily: "ComicRelief-Bold",
    color: "#036c69ff",
    textDecorationLine: "underline",
  },
  disabledButton: {
    backgroundColor: "#cccccc",
    opacity: 0.6,
  },
  bottomContainer: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    position: "absolute",
    bottom: 0,
  },
  flowerBottom: {
    width: "100%",
    height: 60,
  },
  bottomIcon: {
    width: 45,
    height: 45,
    left: 130,
  },
});
