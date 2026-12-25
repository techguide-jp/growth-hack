import { unreadNotifications } from "$lib/server/community/notifications";
import { unreadMessages } from "$lib/server/repositories/conversations";
import {
  getNotificationSettingsState,
  getUserPreferencesState,
} from "$lib/server/account-settings";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals }) => {
  if (!locals.user) {
    return {
      me: null,
      unreadNotifications: 0,
      unreadMessages: 0,
      session: null,
      isOnboarded: false,
      preferences: null,
      notificationSettings: null,
    };
  }

  const [preferences, notificationSettings, unread, unreadCount] =
    await Promise.all([
      getUserPreferencesState(locals.user.id),
      getNotificationSettingsState(locals.user.id),
      unreadNotifications(locals.user.id),
      unreadMessages(locals.user.id),
    ]);

  return {
    me: locals.user,
    unreadNotifications: unread,
    unreadMessages: unreadCount,
    session: locals.session,
    isOnboarded: locals.isOnboarded,
    preferences,
    notificationSettings,
  };
};
