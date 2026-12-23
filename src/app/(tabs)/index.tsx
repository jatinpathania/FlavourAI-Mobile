import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { toast } from '@/components/ui/Toast';
import {
  clearChat,
  getChatMessages,
  restoreChat,
  sendChat,
  trySendLocal,
  useChatBusy,
  useChatMessages,
  type ChatMessage,
} from '@/features/chat/chat-store';
import { Composer } from '@/features/chat/Composer';
import { MessageBubble } from '@/features/chat/MessageBubble';
import { TypingIndicator } from '@/features/chat/TypingIndicator';
import { Welcome } from '@/features/chat/Welcome';
import { useNow } from '@/lib/use-now';
import { useActiveCook } from '@/lib/cooking';
import { guestQuota } from '@/lib/guest-quota';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme';

const greetingFor = (hour: number) =>
  hour < 5 ? 'Late night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

/** Kitchen AI chat — the home tab (web: app/kitchen/page.jsx). */
export default function ChatScreen() {
  const { colors, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const messages = useChatMessages();
  const busy = useChatBusy();
  const [input, setInput] = useState('');

  const now = new Date(useNow(60_000));
  const daySalt = now.getFullYear() * 10_000 + (now.getMonth() + 1) * 100 + now.getDate();
  const name = (user?.fullName || user?.username || '').split(/\s+/)[0] ?? '';
  const userInitial = (name || 'C')[0].toUpperCase();

  const send = (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    if (trySendLocal(content)) {
      setInput('');
      return;
    }
    if (!guestQuota.guard()) return; // out of free prompts: the sign-in sheet opens and the text stays
    setInput('');
    void sendChat(content);
  };

  const newChat = () => {
    const previous = getChatMessages();
    clearChat();
    toast('Started a new chat', { tone: 'info', action: { label: 'Undo', onPress: () => restoreChat(previous) } });
  };

  // Inverted list: newest first, so the conversation sits at the bottom and new replies don't jump.
  const newestFirst = [...messages].reverse();
  const empty = messages.length === 0 && !busy;

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: insets.top + spacing.sm,
          paddingBottom: spacing.md,
          paddingHorizontal: spacing.lg,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}>
        <View>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {greetingFor(now.getHours())}
            {name ? `, ${name}` : ''}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Text accessibilityRole="header" style={[type.title, { color: colors.textMain }]}>
              Kitchen
            </Text>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand }} />
          </View>
        </View>
        {messages.length > 0 ? (
          <IconButton ios="square.and.pencil" android="edit_square" label="New chat" variant="outline" onPress={newChat} disabled={busy} />
        ) : null}
      </View>

      <ResumeBanner />

      {empty ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ padding: spacing.lg }}>
          <Welcome name={name} daySalt={daySalt} onPrompt={send} />
        </ScrollView>
      ) : (
        <FlatList<ChatMessage>
          inverted
          data={newestFirst}
          keyExtractor={(m) => m.id}
          renderItem={({ item }) => <MessageBubble message={item} userInitial={userInitial} />}
          // In an inverted list the header sits at the bottom, just above the composer.
          ListHeaderComponent={busy ? <TypingIndicator /> : undefined}
          // Inverted: the header's bottom margin is the gap above it, between the dots and the newest message.
          ListHeaderComponentStyle={busy ? { marginBottom: spacing.lg } : undefined}
          ItemSeparatorComponent={Separator}
          contentContainerStyle={{ padding: spacing.lg }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          accessibilityLabel="Conversation"
        />
      )}

      {/* The bottom safe area clears the tab bar on iOS; it collapses once the keyboard lifts the composer. */}
      <SafeAreaView edges={['bottom']} style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm }}>
        <Composer value={input} onChange={setInput} onSend={() => send(input)} busy={busy} />
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function Separator() {
  return <View style={{ height: 16 }} />;
}

/** "Pick up where you left off" while a cook is in progress (web: ResumeBanner). */
function ResumeBanner() {
  const cook = useActiveCook();
  const { colors, radius, spacing, type } = useTheme();
  if (!cook) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Continue cooking ${cook.recipe.name}, step ${cook.step} of ${cook.total}`}
      onPress={() => router.push('/cook')}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        margin: spacing.lg,
        marginBottom: 0,
        padding: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: pressed ? colors.brand : colors.brandGlow,
        backgroundColor: colors.brandLight,
      })}>
      <Text style={{ fontSize: 26 }}>{cook.recipe.emoji}</Text>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[type.label, { color: colors.brandText }]}>Pick up where you left off</Text>
        <Text style={[type.bodyStrong, { color: colors.textMain }]} numberOfLines={1}>
          {cook.recipe.name} · step {cook.step}/{cook.total}
        </Text>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
          <View style={{ width: `${cook.pct * 100}%`, height: '100%', backgroundColor: colors.brand }} />
        </View>
      </View>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand }}>
        <Icon ios="play.fill" android="play_arrow" size={16} color={colors.onBrand} />
      </View>
    </Pressable>
  );
}
