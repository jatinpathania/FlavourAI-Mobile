import { router } from 'expo-router';

/** Go to a tab from anywhere, closing any screens on top of the tabs (a plain `navigate` would push a second set of tabs). */
export function goToTab(tab: '/' | '/recipes' | '/plan' | '/calories' | '/me') {
  if (router.canDismiss()) router.dismissTo(tab);
  else router.navigate(tab);
}
