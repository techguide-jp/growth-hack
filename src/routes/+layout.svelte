<script lang="ts">
  import "../app.css";
  import { goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/state";
  import { authClient } from "$lib/auth-client";
  import type { LayoutProps } from "./$types";
  import { clearSessionState, setSessionState } from "$lib/stores/session";
  import {
    Calendar,
    Home,
    LayoutDashboard,
    Menu,
    MessageSquare,
    Rocket,
    Settings,
    User,
    Bell,
  } from "lucide-svelte";
  let { data, children }: LayoutProps = $props();

  let isMenuOpen = $state(false);
  let isSigningOut = $state(false);

  $effect(() => {
    if (data.me) {
      setSessionState({
        user: data.me,
        session: data.session,
        isOnboarded: data.isOnboarded,
      });
    } else {
      clearSessionState();
    }
  });
  let activePath = $derived(page.url.pathname);
  let user = $derived(data.me);
  let activeUserId = $derived(data.isOnboarded ? user?.id : undefined);
  $effect(() => {
    if (!activeUserId) return;
    const ping = () => {
      if (document.visibilityState === "visible")
        void fetch("/api/presence/ping", { method: "POST" }).catch(() => undefined);
    };
    ping();
    const timer = setInterval(ping, 240000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  });
  $effect(() => {
    if (activePath) isMenuOpen = false;
  });

  const navItems = [
    { label: "ホーム", href: "/", icon: Home },
    { label: "タイムライン", href: "/timeline", icon: Rocket },
    { label: "プロジェクト", href: "/projects", icon: LayoutDashboard },
    { label: "イベント", href: "/events", icon: Calendar },
  ];

  async function handleSignOut() {
    if (isSigningOut) {
      return;
    }

    isSigningOut = true;

    await authClient.signOut({
      fetchOptions: {
        onSuccess: async () => {
          clearSessionState();
          await invalidateAll();
          await goto("/login");
        },
        onError: async () => {
          isSigningOut = false;
        },
      },
    });

    isSigningOut = false;
  }
</script>

<svelte:head>
  <title>Growth Hack</title>
  <meta
    name="description"
    content="ハッカソンで生まれた作品の継続開発を後押しするコミュニティサービス。進捗の可視化、助け合い、応援でプロジェクトを育てます。"
  />
</svelte:head>

<div class="min-h-screen flex flex-col">
  <!-- Navbar -->
  <header class="bg-white border-b border-gray-200 sticky top-0 z-50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex justify-between h-16">
        <!-- Logo & Desktop Nav -->
        <div class="flex">
          <div class="flex-shrink-0 flex items-center">
            <a
              href="/"
              class="whitespace-nowrap text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600"
            >
              Growth Hack
            </a>
          </div>
          <div class="hidden lg:ml-8 lg:flex lg:space-x-8">
            {#each navItems as item}
              <a
                href={item.href}
                class="inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium {activePath ===
                item.href
                  ? 'border-indigo-500 text-gray-900'
                  : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'}"
              >
                <item.icon class="w-4 h-4 mr-2" />
                {item.label}
              </a>
            {/each}
          </div>
        </div>

        <!-- Right Side Icons -->
        <div class="hidden lg:ml-2 lg:flex lg:items-center space-x-1">
          {#if user}
            <a
              href="/messages"
              aria-label="メッセージ 未読{data.unreadMessages}件"
              class="p-2 text-gray-600 hover:text-indigo-700 relative"
            >
              <MessageSquare size={22} />
              {#if data.unreadMessages}<span
                  class="absolute -top-1 -right-1 rounded-full bg-rose-600 px-1.5 text-xs text-white"
                  >{data.unreadMessages}</span
                >{/if}
            </a>
            <a
              href="/notifications"
              aria-label="通知 未読{data.unreadNotifications}件"
              class="p-2 text-gray-600 hover:text-indigo-700 relative"
            >
              <Bell size={22} />
              {#if data.unreadNotifications}<span
                  class="absolute -top-1 -right-1 rounded-full bg-rose-600 px-1.5 text-xs text-white"
                  >{data.unreadNotifications}</span
                >{/if}
            </a>
            <a href="/settings" aria-label="設定" class="p-2 text-gray-600 hover:text-indigo-700"
              ><Settings size={22} /></a
            >
            {#if user.role === "admin"}<a href="/admin" class="link text-sm">運営</a>{/if}
          {/if}
          <div class="ml-1 relative flex items-center gap-2">
            {#if user}
              <a
                href="/dashboard"
                aria-label="ダッシュボード"
                class="flex items-center gap-2 hover:bg-gray-50 p-1 rounded-full pr-3 transition"
              >
                <img
                  class="h-8 w-8 rounded-full border border-gray-200"
                  src={user.avatarUrl || "/avatar.svg"}
                  alt=""
                />
                <span class="max-w-24 truncate text-sm font-medium text-gray-700">{user.name}</span>
              </a>
              <button
                class="ml-2 text-sm text-gray-600 hover:text-gray-800 disabled:opacity-60"
                type="button"
                disabled={isSigningOut}
                onclick={handleSignOut}
              >
                {isSigningOut ? "ログアウト中…" : "ログアウト"}
              </button>
            {:else}
              <a href="/login" class="text-sm font-medium text-indigo-600 hover:text-indigo-500"
                >ログイン</a
              >
            {/if}
          </div>
        </div>

        <!-- Mobile menu button -->
        <div class="flex items-center lg:hidden">
          <button
            type="button"
            class="inline-flex items-center justify-center p-2 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500"
            aria-label="メニュー"
            aria-expanded={isMenuOpen}
            onclick={() => (isMenuOpen = !isMenuOpen)}
          >
            <Menu class="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>

    <!-- Mobile Menu -->
    {#if isMenuOpen}
      <div class="lg:hidden bg-white max-h-[80vh] overflow-y-auto border-t border-gray-200">
        <div class="pt-2 pb-3 space-y-1">
          {#each navItems as item}
            <a
              href={item.href}
              class="block pl-3 pr-4 py-2 border-l-4 text-base font-medium {activePath === item.href
                ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                : 'border-transparent text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700'}"
              onclick={() => (isMenuOpen = false)}
            >
              <div class="flex items-center">
                <item.icon class="w-5 h-5 mr-3" />
                {item.label}
              </div>
            </a>
          {/each}
          {#if user}
            <a
              href="/messages"
              class="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700"
            >
              <div class="flex items-center">
                <MessageSquare class="w-5 h-5 mr-3" />
                メッセージ（未読{data.unreadMessages}件）
              </div>
            </a>
            <a
              href="/notifications"
              class="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700"
            >
              <div class="flex items-center">
                <Bell class="w-5 h-5 mr-3" />
                通知（未読{data.unreadNotifications}件）
              </div>
            </a>
            <a
              href="/dashboard"
              class="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700"
            >
              <div class="flex items-center">
                <User class="w-5 h-5 mr-3" />
                ダッシュボード
              </div>
            </a>
            <a
              href="/settings"
              class="block pl-3 pr-4 py-2 border-l-4 border-transparent text-base font-medium text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700"
            >
              <div class="flex items-center">
                <Settings class="w-5 h-5 mr-3" />
                設定
              </div>
            </a>
            <a class="block px-4 py-2" href="/users/{user.id}">プロフィール</a>
            {#if user.role === "admin"}<a class="block px-4 py-2" href="/admin">運営管理</a>{/if}
            <div class="px-3 pt-2">
              <button
                type="button"
                class="w-full text-left text-sm text-gray-500 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-700 p-2 border border-gray-200 rounded"
                disabled={isSigningOut}
                onclick={handleSignOut}
              >
                {isSigningOut ? "ログアウト中…" : "ログアウト"}
              </button>
            </div>
          {:else}
            <a
              href="/login"
              class="block px-3 py-2 border-l-4 border-transparent text-base font-medium text-indigo-600 hover:bg-gray-50 hover:border-gray-300 hover:text-indigo-700"
            >
              ログイン
            </a>
          {/if}
        </div>
      </div>
    {/if}
  </header>

  <!-- Main Content -->
  <main class="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-6 lg:px-8 py-8">
    {@render children()}
  </main>

  <!-- Simple Footer -->
  <footer class="bg-white border-t border-gray-200 mt-auto">
    <div class="max-w-7xl mx-auto py-6 px-4 lg:px-6 lg:px-8">
      <p class="text-center text-sm text-gray-500">
        &copy; Growth Hack　<a class="link" href="/terms">利用規約</a>　<a
          class="link"
          href="/privacy">プライバシーポリシー</a
        >
      </p>
    </div>
  </footer>
</div>
