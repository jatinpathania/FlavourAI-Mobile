import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { Notice } from '@/components/ui/Notice';
import { toast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import {
  addCalorieEntry,
  entriesFor,
  recentFoods,
  removeCalorieEntry,
  restoreCalorieEntry,
  updateCalorieEntry,
  useCalorieLog,
  type CalorieEntry,
} from '@/lib/calories';
import { chatApi } from '@/lib/chat-api';
import { dateKey, dayLabel } from '@/lib/date';
import { guestQuota, useGuestQuota } from '@/lib/guest-quota';
import { useTheme } from '@/theme';

/** Log (or edit) a food: name + portion → AI estimate, or type the kcal (web: the calories page's "Log food"). */
export default function LogFoodScreen() {
  const params = useLocalSearchParams<{ date?: string; id?: string }>();
  const day = params.date || dateKey();
  const { colors, radius, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const quota = useGuestQuota();
  const log = useCalorieLog();
  const existing = params.id ? entriesFor(log, day).find((e) => e.id === params.id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [portion, setPortion] = useState(existing?.portion && existing.portion !== '1 serving' ? existing.portion : '');
  const [kcal, setKcal] = useState(existing ? String(existing.calories) : '');
  const [estimating, setEstimating] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);

  const calories = parseInt(kcal, 10);
  const canSave = name.trim().length > 0 && calories > 0;
  // Foods from earlier days; typing narrows them down.
  const query = name.trim().toLowerCase();
  const recent = existing ? [] : recentFoods(log, 40).filter((f) => f.name.toLowerCase().includes(query)).slice(0, 6);

  const estimate = async () => {
    if (!name.trim() || estimating) return;
    if (!guestQuota.guard()) return;
    setEstimating(true);
    setNotice(null);
    try {
      const res = await chatApi.estimateCalories(name.trim(), portion.trim());
      guestQuota.record(res.quota);
      if (res.success !== false && res.calories && res.calories > 0) {
        setKcal(String(Math.round(res.calories)));
        setNotice({ tone: 'info', text: `About ${Math.round(res.calories)} kcal — adjust it if you know better.` });
      } else {
        setNotice({ tone: 'info', text: res.message || 'Could not estimate that one — enter it yourself.' });
      }
    } catch (err) {
      guestQuota.recordFailure(err);
      setNotice({ tone: 'error', text: errorMessage(err) });
    } finally {
      setEstimating(false);
    }
  };

  const save = () => {
    if (!canSave) return;
    if (existing) {
      updateCalorieEntry(day, existing.id, { name, calories, portion });
      toast('Entry updated');
    } else {
      addCalorieEntry({ name, calories, portion }, day);
      toast(`${name.trim()} · ${calories} kcal`);
    }
    router.back();
  };

  const logAgain = (food: CalorieEntry) => {
    const entry = addCalorieEntry({ name: food.name, calories: food.calories, portion: food.portion }, day);
    router.back();
    toast(`${food.name} · ${food.calories} kcal`, { action: { label: 'Undo', onPress: () => removeCalorieEntry(day, entry.id) } });
  };

  const remove = () => {
    if (!existing) return;
    const removed = removeCalorieEntry(day, existing.id);
    router.back();
    if (removed) {
      toast(`Removed ${existing.name}`, { tone: 'info', action: { label: 'Undo', onPress: () => restoreCalorieEntry(day, removed.entry, removed.index) } });
    }
  };

  const field = {
    color: colors.textMain,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bgCard,
  };

  return (
    // iOS: page sheet, so the scroll view handles the keyboard; Android: full-screen modal.
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingTop: Platform.OS === 'android' ? insets.top + spacing.sm : spacing.lg,
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.sm,
        }}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={[type.title, { color: colors.textMain }]}>
            {existing ? 'Edit entry' : 'Log food'}
          </Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>{dayLabel(day, dateKey())}</Text>
        </View>
        <IconButton ios="xmark" android="close" label="Close" onPress={() => router.back()} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.md }}>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="What did you eat?"
          placeholderTextColor={colors.textMuted}
          autoFocus={!existing}
          maxLength={80}
          returnKeyType="next"
          accessibilityLabel="Food"
          style={[type.body, field]}
        />
        <TextInput
          value={portion}
          onChangeText={setPortion}
          placeholder="Portion (e.g. 1 cup, 2 rotis)"
          placeholderTextColor={colors.textMuted}
          maxLength={60}
          accessibilityLabel="Portion"
          style={[type.body, field]}
        />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <TextInput
            value={kcal}
            onChangeText={(v) => setKcal(v.replace(/\D/g, '').slice(0, 5))}
            placeholder="kcal"
            placeholderTextColor={colors.textMuted}
            keyboardType="number-pad"
            accessibilityLabel="Calories"
            style={[type.body, field, { flex: 1, minWidth: 0 }]}
          />
          <Button
            variant="secondary"
            onPress={estimate}
            loading={estimating}
            loadingLabel="Estimating"
            disabled={!name.trim()}
            icon={<Icon ios="sparkles" android="auto_awesome" size={16} color={colors.brandText} />}>
            Estimate with AI
          </Button>
        </View>
        {quota.limited ? (
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {quota.remaining > 0 ? `AI estimates use a free prompt (${quota.remaining} left).` : 'Sign in for unlimited AI estimates.'}
          </Text>
        ) : null}

        {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

        <Button onPress={save} disabled={!canSave}>
          {existing ? 'Save changes' : 'Add'}
        </Button>
        {existing ? (
          <Button variant="ghost" onPress={remove}>
            Delete entry
          </Button>
        ) : null}

        {recent.length ? (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            <Text style={[type.label, { color: colors.textMuted }]}>Log again</Text>
            {recent.map((food) => (
              <Pressable
                key={food.id}
                accessibilityRole="button"
                accessibilityLabel={`Log ${food.name} again, ${food.portion}, ${food.calories} calories`}
                onPress={() => logAgain(food)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.md,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: pressed ? colors.brand : colors.border,
                  backgroundColor: pressed ? colors.bgHover : colors.bgCard,
                })}>
                <View style={{ flex: 1 }}>
                  <Text style={[type.bodyStrong, { color: colors.textMain }]} numberOfLines={1}>
                    {food.name}
                  </Text>
                  <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
                    {food.portion ? `${food.portion} · ` : ''}
                    {food.calories} kcal
                  </Text>
                </View>
                <Icon ios="plus" android="add" size={20} color={colors.brandText} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
