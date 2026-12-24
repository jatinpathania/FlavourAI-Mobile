import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { TabScreen } from '@/components/ui/TabScreen';
import { toast } from '@/components/ui/Toast';
import { useRefreshControl } from '@/components/ui/useRefreshControl';
import { totalFor, useCalorieLog } from '@/lib/calories';
import { useStreak } from '@/lib/cooking';
import { dateKey } from '@/lib/date';
import { useGuestQuota } from '@/lib/guest-quota';
import { useRecipes } from '@/lib/recipes';
import { getSession, refreshUser, signOut, useSession, type SessionUser } from '@/lib/session';
import { useShopping } from '@/lib/shopping';
import { useTimers } from '@/lib/timers';
import { useNow } from '@/lib/use-now';
import { useTheme } from '@/theme';

/** Profile and stats, and the way into the shopping list, timers and settings (web: app/kitchen/profile). */
export default function MeScreen() {
  const { status, user } = useSession();
  const refreshControl = useRefreshControl(async () => {
    const ok = await refreshUser();
    // An expired session signs out by itself, with its own message.
    if (!ok && getSession().status === 'signedIn') toast('Couldn’t refresh your profile. Check your connection.', { tone: 'error' });
  });

  return (
    // Everything but the profile lives on this phone, so guests have nothing to refresh.
    <TabScreen title="Me" refreshControl={status === 'signedIn' ? refreshControl : undefined}>
      {status === 'signedIn' ? <AccountCard user={user} /> : <GuestCard />}
      <StatsRow />
      <LinksCard />
      <StreakCard />
    </TabScreen>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  const { colors, radius, spacing, shadows } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.bgCard,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.border,
        padding: spacing.lg,
        gap: spacing.lg,
        boxShadow: shadows.card,
      }}>
      {children}
    </View>
  );
}

const initials = (user: SessionUser | null) =>
  (user?.fullName || user?.username || '?')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

function AccountCard({ user }: { user: SessionUser | null }) {
  const { colors, spacing, type } = useTheme();
  const [signingOut, setSigningOut] = useState(false);

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your saved recipes and plans stay on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => {
          setSigningOut(true);
          void signOut();
        },
      },
    ]);

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: colors.brandLight,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Text style={[type.heading, { color: colors.brandText }]}>{initials(user)}</Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.heading, { color: colors.textMain }]} numberOfLines={1}>
            {user?.fullName || user?.username || 'Your account'}
          </Text>
          {user?.username ? (
            <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
              @{user.username}
            </Text>
          ) : null}
          {user?.email ? (
            <Text style={[type.caption, { color: colors.textMuted }]} numberOfLines={1}>
              {user.email}
            </Text>
          ) : null}
        </View>
        <IconButton ios="pencil" android="edit" label="Edit profile" variant="outline" size={18} onPress={() => router.push('/edit-profile')} />
      </View>
      {user?.bio ? <Text style={[type.body, { color: colors.textMain }]}>{user.bio}</Text> : null}
      <Button
        variant="secondary"
        onPress={confirmSignOut}
        loading={signingOut}
        loadingLabel="Signing out"
        icon={<Icon ios="rectangle.portrait.and.arrow.right" android="logout" color={colors.danger} size={18} />}>
        Sign out
      </Button>
    </Card>
  );
}

function GuestCard() {
  const { colors, spacing, type } = useTheme();
  const { remaining, limit } = useGuestQuota();

  return (
    <Card>
      <View style={{ gap: spacing.xs }}>
        <Text style={[type.label, { color: colors.brandText }]}>Browsing as a guest</Text>
        <Text style={[type.heading, { color: colors.textMain }]}>
          {remaining > 0
            ? `${remaining} of ${limit} free AI prompts left`
            : `You've used your ${limit} free AI prompts`}
        </Text>
        <Text style={[type.body, { color: colors.textMuted }]}>
          Create a free account for unlimited AI, and to keep your profile across devices.
        </Text>
      </View>
      <View style={{ gap: spacing.sm }}>
        <Button onPress={() => router.push('/signup')}>Create free account</Button>
        <Button variant="secondary" onPress={() => router.push('/login')}>
          Sign in
        </Button>
      </View>
    </Card>
  );
}

/** Saved recipes, meals cooked, calories today, streak (web: the profile page's stats). */
function StatsRow() {
  const { colors, radius, spacing, type } = useTheme();
  const recipes = useRecipes().length;
  const streak = useStreak();
  const calories = totalFor(useCalorieLog(), dateKey(new Date(useNow(60_000))));
  const stats = [
    { label: 'Recipes', value: recipes.toLocaleString() },
    { label: 'Cooked', value: streak.total.toLocaleString() },
    { label: 'kcal today', value: calories.toLocaleString() },
    { label: 'Day streak', value: String(streak.count) },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      {stats.map((s) => (
        <View
          key={s.label}
          accessible
          accessibilityLabel={`${s.label}: ${s.value}`}
          style={{
            flex: 1,
            alignItems: 'center',
            paddingVertical: spacing.md,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.bgCard,
          }}>
          <Text maxFontSizeMultiplier={1.2} style={[type.heading, { color: colors.textMain, fontVariant: ['tabular-nums'] }]}>{s.value}</Text>
          <Text maxFontSizeMultiplier={1.2} style={[type.caption, { fontSize: 11, color: colors.textMuted }]} numberOfLines={1}>
            {s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

type RowProps = { ios: Parameters<typeof Icon>[0]['ios']; android: Parameters<typeof Icon>[0]['android']; label: string; badge?: string; onPress: () => void };

function LinkRow({ ios, android, label, badge, onPress }: RowProps) {
  const { colors, spacing, type } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44, opacity: pressed ? 0.6 : 1 })}>
      <Icon ios={ios} android={android} color={colors.textMuted} />
      <Text style={[type.bodyStrong, { flex: 1, color: colors.textMain }]}>{label}</Text>
      {badge ? <Text style={[type.caption, { color: colors.brandText, fontFamily: type.button.fontFamily }]}>{badge}</Text> : null}
      <Icon ios="chevron.right" android="chevron_right" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

function LinksCard() {
  const { spacing } = useTheme();
  const running = useTimers().filter((t) => t.state === 'running').length;
  const toBuy = useShopping().filter((i) => !i.checked).length;
  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <LinkRow ios="cart" android="shopping_cart" label="Shopping list" badge={toBuy ? `${toBuy} to buy` : undefined} onPress={() => router.push('/shopping')} />
        <LinkRow ios="timer" android="timer" label="Timers" badge={running ? `${running} running` : undefined} onPress={() => router.push('/timers')} />
        <LinkRow ios="gearshape" android="settings" label="Settings" onPress={() => router.push('/settings')} />
        <LinkRow ios="questionmark.circle" android="help" label="Help & support" onPress={() => router.push('/support')} />
      </View>
    </Card>
  );
}

/** Cooking streak over the last 7 days. */
function StreakCard() {
  const { colors, spacing, type } = useTheme();
  const streak = useStreak();

  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <Text style={[type.label, { color: colors.textMuted }]}>Cooking streak</Text>
        <Text style={[type.heading, { color: colors.textMain }]}>
          {streak.count ? `🔥 ${streak.count}-day streak` : 'Cook something to start a streak'}
        </Text>
        <View accessible style={{ flexDirection: 'row', gap: spacing.sm }} accessibilityLabel={`Cooked on ${streak.thisWeek} of the last 7 days`}>
          {streak.week.map((d) => (
            <View key={d.key} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ width: '100%', height: 8, borderRadius: 4, backgroundColor: d.cooked ? colors.brand : colors.border }} />
              <Text style={[type.caption, { color: colors.textMuted }]}>{d.label}</Text>
            </View>
          ))}
        </View>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {streak.total} {streak.total === 1 ? 'meal' : 'meals'} cooked in total
        </Text>
      </View>
    </Card>
  );
}
