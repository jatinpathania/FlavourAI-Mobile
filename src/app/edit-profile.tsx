import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Notice } from '@/components/ui/Notice';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TextField } from '@/components/ui/TextField';
import { toast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import { BIO_MAX, FULL_NAME_MAX } from '@/lib/auth-api';
import { updateProfile, useSession } from '@/lib/session';
import { useTheme } from '@/theme';

/** Edit full name and bio; the username is fixed (web: the profile page's settings dialog). */
export default function EditProfileScreen() {
  const { colors, radius, spacing, type } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = fullName.trim() !== (user?.fullName ?? '') || bio.trim() !== (user?.bio ?? '');

  const save = async () => {
    if (saving || !changed || !fullName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await updateProfile({ fullName: fullName.trim(), bio: bio.trim() });
      toast('Profile updated');
      router.back();
    } catch (err) {
      setError(errorMessage(err, 'Could not save your profile'));
      setSaving(false);
    }
  };

  const label = [type.label, { color: colors.textMuted }];

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'android' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <ScreenHeader modal title="Edit profile" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          <Text style={label}>Username</Text>
          <View
            accessible
            accessibilityLabel={`Username ${user?.username ?? ''}, can’t be changed`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              minHeight: 54,
              paddingHorizontal: spacing.lg,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
            }}>
            <Text style={[type.body, { flex: 1, color: colors.textMuted }]}>@{user?.username}</Text>
            <Icon ios="lock" android="lock" size={16} color={colors.textMuted} />
          </View>
        </View>
        <View style={{ gap: spacing.sm }}>
          <Text style={label}>Full name</Text>
          <TextField value={fullName} onChangeText={setFullName} maxLength={FULL_NAME_MAX} autoComplete="name" autoCapitalize="words" accessibilityLabel="Full name" />
        </View>
        <View style={{ gap: spacing.sm }}>
          <Text style={label}>Bio</Text>
          <TextInput
            value={bio}
            onChangeText={setBio}
            multiline
            maxLength={BIO_MAX}
            placeholder="What do you love to cook?"
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.brand}
            accessibilityLabel="Bio"
            style={[
              type.body,
              {
                minHeight: 110,
                textAlignVertical: 'top',
                color: colors.textMain,
                padding: spacing.lg,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.bgCard,
              },
            ]}
          />
          <Text style={[type.caption, { textAlign: 'right', color: colors.textMuted }]}>
            {bio.length}/{BIO_MAX}
          </Text>
        </View>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Button onPress={save} loading={saving} loadingLabel="Saving" disabled={!changed || !fullName.trim()}>
          Save
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
