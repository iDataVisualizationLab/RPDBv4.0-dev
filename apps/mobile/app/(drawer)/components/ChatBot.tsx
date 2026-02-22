import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Animated,
  useWindowDimensions,
  Keyboard,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { callLLM, isLLMConfigured } from '../../../services/llmService';

interface Message {
  id: string;
  text: string;
  isBot: boolean;
  timestamp: Date;
  action?: {
    type: 'navigate' | 'zoom' | 'show_details' | 'filter';
    payload: any;
  };
}

interface ChatBotProps {
  visible: boolean;
  onClose: () => void;
  onAction: (action: { type: string; payload: any }) => void;
  currentYear: number;
}

// PMIS Knowledge Base
const PMIS_KNOWLEDGE = {
  whatIsPmis: `PMIS (Pavement Management Information System) is TxDOT's system for tracking road conditions across Texas. It measures:

• **Condition Score** (0-100): Overall pavement health
• **Distress Score**: Surface damage level
• **Ride Score**: Smoothness of the road

Scores are color-coded:
🟢 Very Good (90-100)
🟢 Good (70-89)
🟡 Fair (50-69)
🟠 Poor (35-49)
🔴 Very Poor (1-34)`,

  howToUse: `Here's how to use the RPDB Mobile app:

1. **Search**: Type a highway (e.g., "IH-27") in the search bar
2. **Filter by Year**: Tap the year selector to view historical data
3. **Toggle Layers**: Use the layer button to show/hide PMIS, highways, and markers
4. **View Details**: Tap a highway to see condition breakdown
5. **Weather**: Current weather is shown for your selected area`,

  conditionScores: `Road Condition Scores explained:

🟢 **Very Good (90-100)**: Excellent condition, minimal maintenance needed
🟢 **Good (70-89)**: Good condition, routine maintenance
🟡 **Fair (50-69)**: Moderate wear, preventive maintenance recommended
🟠 **Poor (35-49)**: Significant deterioration, rehabilitation needed
🔴 **Very Poor (1-34)**: Critical condition, major repairs required
⚪ **Invalid (<1)**: No data available`,

  about: `**RPDB Mobile** - Road Pavement Database

Built by TTU iDataVisualizationLab

This app provides access to TxDOT's PMIS data, allowing you to:
• View road conditions across Texas
• Analyze historical pavement data (1993-2022)
• Search highways and reference markers
• Get weather information for locations`,
};

// Pattern matching for user queries
const processUserMessage = (message: string, currentYear: number): { response: string; action?: Message['action'] } => {
  const lowerMessage = message.toLowerCase().trim();
  
  // Greetings
  if (/^(hi|hello|hey|howdy|good morning|good afternoon|good evening)/.test(lowerMessage)) {
    return {
      response: `Hello! 👋 I'm your RPDB assistant. I can help you with:

• Finding highway conditions
• Explaining PMIS scores
• Navigating the map
• Answering questions about road data

What would you like to know?`
    };
  }

  // What is PMIS
  if (/what is pmis|what's pmis|explain pmis|pmis meaning/.test(lowerMessage)) {
    return { response: PMIS_KNOWLEDGE.whatIsPmis };
  }

  // How to use
  if (/how to use|how do i use|help me use|tutorial|guide/.test(lowerMessage)) {
    return { response: PMIS_KNOWLEDGE.howToUse };
  }

  // Condition scores
  if (/condition score|what do.*scores mean|score meaning|color.*mean/.test(lowerMessage)) {
    return { response: PMIS_KNOWLEDGE.conditionScores };
  }

  // About the app
  if (/about|who made|who built|what is this app|what is rpdb/.test(lowerMessage)) {
    return { response: PMIS_KNOWLEDGE.about };
  }

  // Highway search - "show IH-27", "find US-84", "go to IH0010", "condition of US-84"
  const highwayMatch = lowerMessage.match(/(?:show|find|go to|zoom to|navigate to|where is|condition of|how is|status of)\s*(?:highway\s*)?([iuslp][hspo]?\s*-?\s*\d{1,4})/i);
  if (highwayMatch) {
    let highway = highwayMatch[1].toUpperCase().replace(/[\s-]/g, '');
    // Normalize format
    if (/^I\d/.test(highway)) highway = 'IH' + highway.slice(1).padStart(4, '0');
    else if (/^U\d/.test(highway)) highway = 'US' + highway.slice(1).padStart(4, '0');
    else if (/^(IH|US|SH|LP)\d/.test(highway)) {
      const prefix = highway.slice(0, 2);
      const num = highway.slice(2).padStart(4, '0');
      highway = prefix + num;
    }
    
    const isConditionQuery = /condition|status|how is/.test(lowerMessage);
    
    return {
      response: isConditionQuery 
        ? `🔍 Checking condition of **${highway}**...\n\nI'll navigate to this highway and show its condition scores. Look for:\n• 🟢 Green = Good/Very Good\n• 🟡 Yellow = Fair\n• 🟠🔴 Orange/Red = Poor/Very Poor`
        : `🛣️ Navigating to **${highway}**...\n\nTap on the highlighted highway to see detailed condition breakdown.`,
      action: {
        type: 'navigate',
        payload: { highway, county: '' }
      }
    };
  }

  // Direct highway input - just "IH-27" or "US 84" without a verb
  const directHighwayMatch = lowerMessage.match(/^([iuslp][hspo]?\s*-?\s*\d{1,4})$/i);
  if (directHighwayMatch) {
    let highway = directHighwayMatch[1].toUpperCase().replace(/[\s-]/g, '');
    if (/^I\d/.test(highway)) highway = 'IH' + highway.slice(1).padStart(4, '0');
    else if (/^U\d/.test(highway)) highway = 'US' + highway.slice(1).padStart(4, '0');
    else if (/^(IH|US|SH|LP)\d/.test(highway)) {
      const prefix = highway.slice(0, 2);
      const num = highway.slice(2).padStart(4, '0');
      highway = prefix + num;
    }
    
    return {
      response: `🛣️ Navigating to **${highway}**...\n\nTap on the highway to see condition details.`,
      action: {
        type: 'navigate',
        payload: { highway, county: '' }
      }
    };
  }

  // Worst roads in specific county - "worst roads in Lubbock", "bad highways in Harris"
  const worstInCountyMatch = lowerMessage.match(/(?:worst|poorest|bad|terrible)\s+(?:roads?|highways?|conditions?)\s+(?:in|for|of)\s+(\w+)/i);
  if (worstInCountyMatch) {
    const county = worstInCountyMatch[1].charAt(0).toUpperCase() + worstInCountyMatch[1].slice(1).toLowerCase();
    return {
      response: `🔴 Searching for roads in poor condition in **${county} County**...\n\nI'll navigate to this county. Look for:\n• 🔴 Red lines = Very Poor (1-34)\n• 🟠 Orange lines = Poor (35-49)\n\nThese roads may need rehabilitation or major repairs.`,
      action: {
        type: 'navigate',
        payload: { county, highway: '' }
      }
    };
  }

  // Best roads in specific county
  const bestInCountyMatch = lowerMessage.match(/(?:best|good|excellent)\s+(?:roads?|highways?|conditions?)\s+(?:in|for|of)\s+(\w+)/i);
  if (bestInCountyMatch) {
    const county = bestInCountyMatch[1].charAt(0).toUpperCase() + bestInCountyMatch[1].slice(1).toLowerCase();
    return {
      response: `🟢 Searching for roads in good condition in **${county} County**...\n\nI'll navigate to this county. Look for:\n• 🟢 Dark green = Very Good (90-100)\n• 🟢 Light green = Good (70-89)\n\nThese roads are well-maintained!`,
      action: {
        type: 'navigate',
        payload: { county, highway: '' }
      }
    };
  }

  // County search - "roads in Lubbock", "highways in Harris county"
  const countyMatch = lowerMessage.match(/(?:roads?|highways?|conditions?)\s+(?:in|for|of)\s+(\w+)(?:\s+county)?/i);
  if (countyMatch) {
    const county = countyMatch[1].charAt(0).toUpperCase() + countyMatch[1].slice(1).toLowerCase();
    return {
      response: `📍 Navigating to **${county} County**...\n\nI'll show highways in this area. Tap on any highway to see detailed condition data.`,
      action: {
        type: 'navigate',
        payload: { county, highway: '' }
      }
    };
  }

  // Year change - "show 2020 data", "change year to 2015"
  const yearMatch = lowerMessage.match(/(?:show|change|set|use|view)\s*(?:year|data)?\s*(?:to|from)?\s*(19\d{2}|20[0-2]\d)/);
  if (yearMatch) {
    const year = parseInt(yearMatch[1]);
    if (year >= 1993 && year <= 2022) {
      return {
        response: `📅 Switching to **${year}** data...\n\nThe map will now show PMIS condition scores from ${year}.`,
        action: {
          type: 'filter',
          payload: { year }
        }
      };
    }
  }

  // Worst/best roads
  if (/worst|poorest|bad|terrible/.test(lowerMessage) && /road|highway|condition/.test(lowerMessage)) {
    return {
      response: `📊 To find roads in poor condition:

1. Look for **red** and **orange** lines on the map
2. These indicate Very Poor (1-34) and Poor (35-49) scores
3. Search for a specific highway to see its breakdown

The PMIS data shows condition scores for all state-maintained highways in Texas.`
    };
  }

  if (/best|good|excellent/.test(lowerMessage) && /road|highway|condition/.test(lowerMessage)) {
    return {
      response: `📊 To find roads in good condition:

1. Look for **dark green** lines on the map (Very Good: 90-100)
2. **Light green** lines show Good condition (70-89)
3. Interstate highways often have the best scores

Search for a specific highway to see detailed condition data!`
    };
  }

  // Weather
  if (/weather|temperature|forecast/.test(lowerMessage)) {
    return {
      response: `🌤️ Weather information is shown next to the search bar.

The weather updates based on your selected location:
• Default: Lubbock, TX
• When you select a highway, it shows that area's weather

Tap the weather icon for more details!`
    };
  }

  // Thanks
  if (/thank|thanks|thx|appreciate/.test(lowerMessage)) {
    return {
      response: `You're welcome! 😊 Let me know if you have any other questions about Texas roads or the PMIS data.`
    };
  }

  // Current year/data
  if (/current year|what year|which year/.test(lowerMessage)) {
    return {
      response: `📅 You're currently viewing **${currentYear}** PMIS data.\n\nYou can change the year using the year selector in the legend, or ask me to "show 2020 data".`
    };
  }

  // Default response
  return {
    response: `I'm not sure I understand. Here are some things you can ask me:

• "What is PMIS?"
• "Show IH-27"
• "Condition of US-84"
• "Roads in Lubbock county"
• "What do the colors mean?"
• "How do I use this app?"

Or just type a highway number like "IH-35" and I'll find it for you!`
  };
};

export default function ChatBot({ visible, onClose, onAction, currentYear }: ChatBotProps) {
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      text: `👋 Hi! I'm your RPDB assistant.\n\nI can help you find highways, understand road conditions, and navigate the map.\n\nTry asking:\n• "Show IH-27"\n• "What is PMIS?"\n• "Roads in Harris county"`,
      isBot: true,
      timestamp: new Date(),
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Handle keyboard show/hide
  useEffect(() => {
    const keyboardWillShow = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 100);
      }
    );
    const keyboardWillHide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardHeight(0);
      }
    );

    return () => {
      keyboardWillShow.remove();
      keyboardWillHide.remove();
    };
  }, []);

  useEffect(() => {
    if (visible) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [visible]);

  const handleSend = useCallback(async () => {
    if (!inputText.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: inputText.trim(),
      isBot: false,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    const userInput = inputText.trim();
    setInputText('');
    setIsTyping(true);

    try {
      let response: string;
      let action: Message['action'] | undefined;

      // Try LLM first if configured, otherwise use pattern matching
      if (isLLMConfigured()) {
        // Build conversation history for context (last 6 messages)
        const recentMessages = messages.slice(-6);
        const conversationHistory = recentMessages.map(m => ({
          role: m.isBot ? 'assistant' as const : 'user' as const,
          content: m.text,
        }));

        // Create system context about RPDB app capabilities
        const systemContext = `You are a helpful assistant for the RPDB (Road and Pavement Database) mobile app used by TxDOT. 
You help users find highways, understand road conditions, and navigate the map.

The app shows PMIS (Pavement Management Information System) data for Texas roads.
- Condition scores range from 0-100 (higher is better)
- Colors: Green (90-100 Very Good), Yellow-Green (70-89 Good), Yellow (50-69 Fair), Orange (40-49 Poor), Red (<40 Very Poor)
- Users can search by highway name (IH-35, US-84, SH-121, FM-1960) or county name

Current year selected: ${currentYear}

If the user asks to find a highway, respond naturally and include [ACTION:NAVIGATE:HIGHWAY_NAME] at the end.
If the user asks to filter by county, include [ACTION:FILTER:COUNTY_NAME] at the end.
Keep responses concise and helpful.`;

        const llmResponse = await callLLM(userInput, conversationHistory, { currentYear });
        response = llmResponse.text || '';
        action = llmResponse.action;
      } else {
        // Fallback to pattern matching when LLM is not configured
        const processed = processUserMessage(userInput, currentYear);
        response = processed.response;
        action = processed.action;
      }

      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: response,
        isBot: true,
        timestamp: new Date(),
        action,
      };

      setMessages(prev => [...prev, botMessage]);
      setIsTyping(false);

      // Execute action if present
      if (action) {
        setTimeout(() => {
          onAction(action!);
        }, 500);
      }
    } catch (error) {
      // On any error, fall back to pattern matching
      console.error('LLM error, falling back to pattern matching:', error);
      
      const processed = processUserMessage(userInput, currentYear);
      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: processed.response,
        isBot: true,
        timestamp: new Date(),
        action: processed.action,
      };

      setMessages(prev => [...prev, botMessage]);
      setIsTyping(false);

      if (processed.action) {
        setTimeout(() => {
          onAction(processed.action!);
        }, 500);
      }
    }
  }, [inputText, messages, currentYear, onAction]);

  const handleActionButton = (action: Message['action']) => {
    if (action) {
      onAction(action);
      onClose();
    }
  };

  const renderMessage = (message: Message) => (
    <View
      key={message.id}
      style={[
        styles.messageBubble,
        message.isBot ? styles.botBubble : styles.userBubble,
      ]}
    >
      {message.isBot && (
        <View style={styles.botAvatar}>
          <Ionicons name="car-sport" size={16} color="#fff" />
        </View>
      )}
      <View style={[
        styles.messageContent,
        message.isBot ? styles.botContent : styles.userContent,
      ]}>
        <Text style={[
          styles.messageText,
          message.isBot ? styles.botText : styles.userText,
        ]}>
          {message.text}
        </Text>
        {message.action && (
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => handleActionButton(message.action)}
          >
            <Ionicons 
              name={message.action.type === 'navigate' ? 'navigate' : 'map'} 
              size={14} 
              color="#fff" 
            />
            <Text style={styles.actionButtonText}>
              {message.action.type === 'navigate' ? 'Go to Map' : 'Apply Filter'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
          <TouchableOpacity style={styles.overlayTouch} onPress={onClose} />
        </Animated.View>

        <View style={[
          styles.chatContainer, 
          { 
            paddingBottom: keyboardHeight > 0 ? 0 : insets.bottom,
            bottom: keyboardHeight, // Move chat container up when keyboard shows
            height: keyboardHeight > 0 
              ? SCREEN_HEIGHT * 0.75 - keyboardHeight  // Reduce height when keyboard shows
              : SCREEN_HEIGHT * 0.75,
          }
        ]}>
          <BlurView intensity={95} tint="dark" style={styles.blurContainer}>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <View style={styles.headerIcon}>
                  <Ionicons name="chatbubbles" size={20} color="#3b82f6" />
                </View>
                <View>
                  <Text style={styles.headerTitle}>RPDB Assistant</Text>
                  <Text style={styles.headerSubtitle}>Ask about Texas roads</Text>
                </View>
              </View>
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <Ionicons name="close" size={24} color="#9ca3af" />
              </TouchableOpacity>
            </View>

            {/* Messages */}
            <ScrollView
              ref={scrollViewRef}
              style={styles.messagesContainer}
              contentContainerStyle={styles.messagesContent}
              onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
              showsVerticalScrollIndicator={false}
            >
              {messages.map(renderMessage)}
              
              {isTyping && (
                <View style={[styles.messageBubble, styles.botBubble]}>
                  <View style={styles.botAvatar}>
                    <Ionicons name="car-sport" size={16} color="#fff" />
                  </View>
                  <View style={[styles.messageContent, styles.botContent]}>
                    <View style={styles.typingIndicator}>
                      <View style={[styles.typingDot, styles.typingDot1]} />
                      <View style={[styles.typingDot, styles.typingDot2]} />
                      <View style={[styles.typingDot, styles.typingDot3]} />
                    </View>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Input */}
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.textInput}
                placeholder="Ask about roads, conditions..."
                placeholderTextColor="#6b7280"
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSend}
                returnKeyType="send"
                multiline={false}
              />
              <TouchableOpacity
                style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
                onPress={handleSend}
                disabled={!inputText.trim()}
              >
                <Ionicons name="send" size={20} color={inputText.trim() ? '#fff' : '#6b7280'} />
              </TouchableOpacity>
            </View>
          </BlurView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  overlayTouch: {
    flex: 1,
  },
  chatContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  blurContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#9ca3af',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 16,
    paddingBottom: 8,
  },
  messageBubble: {
    flexDirection: 'row',
    marginBottom: 12,
    maxWidth: '85%',
  },
  botBubble: {
    alignSelf: 'flex-start',
  },
  userBubble: {
    alignSelf: 'flex-end',
  },
  botAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    marginTop: 4,
  },
  messageContent: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '100%',
  },
  botContent: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderBottomLeftRadius: 4,
  },
  userContent: {
    backgroundColor: '#3b82f6',
    borderBottomRightRadius: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  botText: {
    color: '#fff',
  },
  userText: {
    color: '#fff',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    marginTop: 10,
    alignSelf: 'flex-start',
    gap: 6,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  typingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#9ca3af',
  },
  typingDot1: {
    opacity: 0.4,
  },
  typingDot2: {
    opacity: 0.6,
  },
  typingDot3: {
    opacity: 0.8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    gap: 10,
  },
  textInput: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    color: '#fff',
    maxHeight: 100,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
});
