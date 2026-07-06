import { Feather } from "@expo/vector-icons";
import {
  getListMessagesQueryKey,
  useListMessages,
  useMarkConversationRead,
  useSendMessage,
} from "@workspace/api-client-react";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function ChatThreadScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const conversationId = params.id;

  const messagesQuery = useListMessages(conversationId, {
    query: { refetchInterval: 3000, queryKey: getListMessagesQueryKey(conversationId) },
  });
  const sendMessage = useSendMessage();
  const markRead = useMarkConversationRead();

  const [text, setText] = useState("");
  const scrollRef = useRef<ScrollView>(null);
  const messages = messagesQuery.data ?? [];

  // Mark incoming messages read on open and as new ones arrive.
  useEffect(() => {
    markRead.mutate({ id: conversationId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, messages.length]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText("");
    try {
      await sendMessage.mutateAsync({ id: conversationId, data: { body } });
      messagesQuery.refetch();
    } catch {
      setText(body);
    }
  };

  const topPadding = Platform.OS === "web" ? 16 : insets.top + 8;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={insets.top}
    >
      <View style={[styles.header, { paddingTop: topPadding, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>{params.name || "Chat"}</Text>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((m) => {
          const mine = m.senderId === user?.id;
          return (
            <View
              key={m.id}
              style={[
                styles.bubble,
                mine
                  ? { alignSelf: "flex-end", backgroundColor: colors.primary }
                  : { alignSelf: "flex-start", backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 },
              ]}
            >
              <Text style={{ color: mine ? "#fff" : colors.foreground, fontFamily: "Inter_400Regular", fontSize: 15 }}>
                {m.body ?? (m.mediaUrl ? "[attachment]" : "")}
              </Text>
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.inputBar, { borderTopColor: colors.border, paddingBottom: insets.bottom + 8, backgroundColor: colors.background }]}>
        <TextInput
          style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
          value={text}
          onChangeText={setText}
          placeholder="Type a message…"
          placeholderTextColor={colors.mutedForeground}
          multiline
        />
        <TouchableOpacity style={[styles.sendBtn, { backgroundColor: colors.primary }]} onPress={send} disabled={sendMessage.isPending}>
          <Feather name="send" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  title: { fontSize: 18, fontFamily: "Inter_700Bold", flex: 1 },
  bubble: { maxWidth: "78%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  inputBar: { flexDirection: "row", alignItems: "flex-end", gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1 },
  input: { flex: 1, maxHeight: 120, minHeight: 44, borderRadius: 22, borderWidth: 1, paddingHorizontal: 16, paddingTop: 11, fontSize: 15, fontFamily: "Inter_400Regular" },
  sendBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
