<script lang="ts">
  import "../app.css";
  import { afterNavigate, goto, invalidateAll } from "$app/navigation";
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
    X,
    SquarePen,
  } from "lucide-svelte";
  let { data, children }: LayoutProps = $props();

  let isMenuOpen = $state(false);
  let menuButton: HTMLButtonElement;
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
  afterNavigate(() => {
    isMenuOpen = false;
  });

  const navItems = [
    { label: "ホーム", href: "/", icon: Home },
    { label: "タイムライン", href: "/timeline", icon: Rocket },
    { label: "プロジェクト", href: "/projects", icon: LayoutDashboard },
    { label: "イベント", href: "/events", icon: Calendar },
  ];

  const shortcuts = $derived([
    { label: "ホーム", href: "/", icon: Home },
    { label: "作品", href: "/projects", icon: LayoutDashboard },
    { label: "投稿", href: "/#post", icon: SquarePen },
    { label: "メッセージ", href: "/messages", icon: MessageSquare, count: data.unreadMessages },
    { label: "通知", href: "/notifications", icon: Bell, count: data.unreadNotifications },
  ]);

  function current(href: string) {
    if (href === "/#post") return activePath === "/" && page.url.hash === "#post";
    if (href === "/") return activePath === "/" && page.url.hash !== "#post";
    return activePath === href || activePath.startsWith(href + "/");
  }

  function closeMenu(event: KeyboardEvent) {
    if (isMenuOpen && event.key === "Escape") {
      isMenuOpen = false;
      menuButton.focus();
    }
  }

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

<svelte:window onkeydown={closeMenu} />

{#snippet badge(count: number)}
  {#if count > 0}
    <span aria-hidden="true" class="absolute -top-1 -right-2 min-w-4 rounded-full bg-rose-600 px-1 text-center text-xs font-semibold leading-4 text-white ring-2 ring-white">{count > 99 ? "99+" : count}</span>
  {/if}
{/snippet}

<div class="min-h-screen flex flex-col" class:has-shortcuts={!!activeUserId}>
  <!-- Navbar -->
  <header class="bg-white border-b border-gray-200 sticky top-0 z-50">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div class="flex justify-between h-16 whitespace-nowrap">
        <!-- Logo & Desktop Nav -->
        <div class="flex">
          <div class="flex-shrink-0 flex items-center">
            <a
              href="/"
              class="text-xl sm:text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-indigo-600"
            >
              Growth Hack
            </a>
          </div>
          <nav aria-label="メイン" class="hidden xl:ml-8 xl:flex xl:gap-6">
            {#each navItems as item}
              <a
                href={item.href}
                aria-current={current(item.href) ? "page" : undefined}
                class="inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium {current(item.href)
                  ? 'border-indigo-500 text-gray-900'
                  : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'}"
              >
                <item.icon class="w-4 h-4 mr-2" />
                {item.label}
              </a>
            {/each}
          </nav>
        </div>

        <!-- Right Side Icons -->
        <div class="ml-2 flex items-center gap-1">
          {#if user}
            <a
              href="/messages"
              aria-label="メッセージ 未読{data.unreadMessages}件"
              class="size-11 items-center justify-center rounded-lg text-gray-600 hover:bg-indigo-50 hover:text-indigo-700 {activeUserId ? 'hidden md:flex' : 'flex'}"
            >
              <span class="relative"><MessageSquare size={22} />{@render badge(data.unreadMessages)}</span>
            </a>
            <a
              href="/notifications"
              onclick={() => (isMenuOpen = false)}
              aria-label="通知 未読{data.unreadNotifications}件"
              class="flex size-11 items-center justify-center rounded-lg text-gray-600 hover:bg-indigo-50 hover:text-indigo-700"
            >
              <span class="relative"><Bell size={22} />{@render badge(data.unreadNotifications)}</span>
            </a>
            <a href="/settings" aria-label="設定" class="hidden xl:block p-2 text-gray-600 hover:text-indigo-700"
              ><Settings size={22} /></a
            >
            {#if user.role === "admin"}<a href="/admin" class="link hidden xl:block text-sm">運営</a>{/if}
          {/if}
          <div class="ml-1 relative hidden xl:flex items-center gap-2">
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
          <button
            bind:this={menuButton}
            type="button"
            class="inline-flex xl:hidden size-11 items-center justify-center rounded-md text-gray-700 hover:bg-gray-100"
            aria-label="メニュー"
            aria-expanded={isMenuOpen}
            aria-controls={isMenuOpen ? "mobile-menu" : undefined}
            onclick={() => (isMenuOpen = !isMenuOpen)}
          >
            {#if isMenuOpen}<X size={24} />{:else}<Menu size={24} />{/if}
          </button>
        </div>
      </div>
    </div>

    <!-- Mobile Menu -->
    {#if isMenuOpen}
      <nav aria-label="メニュー" id="mobile-menu" class="xl:hidden bg-white max-h-[calc(100dvh-8.5rem-env(safe-area-inset-bottom))] overflow-y-auto border-t border-gray-200">
        <div class="pt-2 pb-3 space-y-1">
          {#each navItems as item}
            <a
              href={item.href}
              class="block pl-3 pr-4 py-2 border-l-4 text-base font-medium {current(item.href)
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
      </nav>
    {/if}
  </header>

  <!-- Main Content -->
  <main class="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-8 py-5 sm:py-8">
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
  {#if activeUserId}
    <nav aria-label="ショートカット" class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {#each shortcuts as item}
        <a
          href={item.href}
          aria-current={current(item.href) ? "page" : undefined}
          aria-label={item.count === undefined ? item.label : item.label + " 未読" + item.count + "件"}
          class="flex h-16 flex-col items-center justify-center gap-1 text-[10px] min-[360px]:text-xs font-semibold text-gray-600 aria-[current=page]:bg-indigo-50 aria-[current=page]:text-indigo-700"
          onclick={() => (isMenuOpen = false)}
        >
          <span class="relative">
            <item.icon size={22} />
            {@render badge(item.count ?? 0)}
          </span>
          {item.label}
        </a>
      {/each}
    </nav>
  {/if}
</div>
