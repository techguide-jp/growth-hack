<script lang="ts">
  import "../app.css";
  import { afterNavigate, goto, invalidateAll } from "$app/navigation";
  import { page } from "$app/state";
  import { authClient } from "$lib/auth-client";
  import favicon from "$lib/assets/favicon.svg";
  import UserAvatar from "$lib/components/shared/UserAvatar.svelte";
  import type { LayoutProps } from "./$types";
  import { clearSessionState, setSessionState } from "$lib/stores/session";
  import {
    Calendar,
    Home,
    Box,
    List,
    LogIn,
    Menu,
    MessageSquare,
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
    { label: "タイムライン", href: "/timeline", icon: List },
    { label: "プロジェクト", href: "/projects", icon: Box },
    { label: "イベント", href: "/events", icon: Calendar },
  ];

  const shortcuts = $derived([
    { label: "ホーム", href: "/", icon: Home },
    { label: "作品", href: "/projects", icon: Box },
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
  <link rel="icon" type="image/svg+xml" href={favicon} />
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
    <div class="max-w-7xl mx-auto px-3 min-[360px]:px-4 sm:px-6 lg:px-8">
      <div class="flex justify-between h-16 whitespace-nowrap">
        <!-- Logo & Desktop Nav -->
        <div class="flex">
          <div class="flex-shrink-0 flex items-center">
            <a
              href="/"
              class="inline-flex items-center gap-2 text-xl sm:text-2xl font-extrabold tracking-tight text-[#1354c4]"
            >
              <img src={favicon} alt="" class="size-7 sm:size-8 {user && !activeUserId ? 'max-sm:hidden' : ''}" />
              Growth Hack
            </a>
          </div>
          <nav aria-label="メイン" class="hidden xl:ml-6 xl:flex xl:gap-4">
            {#each navItems as item}
              <a
                href={item.href}
                aria-current={current(item.href) ? "page" : undefined}
                class="inline-flex items-center px-1 pt-1 border-b-2 text-sm font-semibold {current(item.href)
                  ? 'border-blue-600 text-blue-700'
                  : 'border-transparent text-gray-700 hover:border-gray-300 hover:text-blue-700'}"
              >
                <item.icon size={19} class="mr-1.5" aria-hidden="true" />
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
              aria-current={current("/messages") ? "page" : undefined}
              class="nav-action {activeUserId ? 'hidden md:flex' : 'flex'}"
            >
              <span class="relative"><MessageSquare size={20} aria-hidden="true" />{@render badge(data.unreadMessages)}</span>
              メッセージ
            </a>
            <a
              href="/notifications"
              onclick={() => (isMenuOpen = false)}
              aria-label="通知 未読{data.unreadNotifications}件"
              aria-current={current("/notifications") ? "page" : undefined}
              class="nav-action flex"
            >
              <span class="relative"><Bell size={20} aria-hidden="true" />{@render badge(data.unreadNotifications)}</span>
              通知
            </a>
            <a href="/settings" aria-current={current("/settings") ? "page" : undefined} class="nav-action hidden xl:flex"
              ><Settings size={20} aria-hidden="true" />設定</a
            >
            {#if user.role === "admin"}<a href="/admin" class="link hidden xl:block text-sm">運営</a>{/if}
            <div class="ml-1 relative hidden xl:flex items-center gap-2">
              <a
                href="/dashboard"
                aria-label="ダッシュボード"
                class="flex items-center gap-2 hover:bg-gray-50 p-1 rounded-full pr-3 transition"
              >
                <UserAvatar userId={user.id} name={user.name} src={user.avatarUrl} size={32} />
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
            </div>
          {:else}
            <a href="/login" class="nav-action flex"
              ><LogIn size={19} aria-hidden="true" />ログイン</a
            >
          {/if}
          <button
            bind:this={menuButton}
            type="button"
            class="nav-action flex xl:hidden"
            aria-label="メニュー"
            aria-expanded={isMenuOpen}
            aria-controls={isMenuOpen ? "mobile-menu" : undefined}
            onclick={() => (isMenuOpen = !isMenuOpen)}
          >
            {#if isMenuOpen}<X size={21} aria-hidden="true" />{:else}<Menu size={21} aria-hidden="true" />{/if}
            メニュー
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
              aria-current={current(item.href) ? "page" : undefined}
              class="block pl-3 pr-4 py-2 border-l-4 text-base font-medium {current(item.href)
                ? 'bg-blue-50 border-blue-600 text-blue-700'
                : 'border-transparent text-gray-700 hover:bg-gray-50 hover:border-gray-300 hover:text-blue-700'}"
              onclick={() => (isMenuOpen = false)}
            >
              <div class="flex min-h-7 items-center">
                <item.icon class="w-5 h-5 mr-3" aria-hidden="true" />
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
          class="flex h-16 flex-col items-center justify-center gap-1 text-[10px] min-[360px]:text-xs font-semibold text-gray-600 aria-[current=page]:bg-blue-50 aria-[current=page]:text-blue-700"
          onclick={() => (isMenuOpen = false)}
        >
          <span class="relative">
            <item.icon size={22} aria-hidden="true" />
            {@render badge(item.count ?? 0)}
          </span>
          {item.label}
        </a>
      {/each}
    </nav>
  {/if}
</div>

<style>
  .nav-action {
    min-height: 2.75rem;
    min-width: 2.75rem;
    padding: 0.25rem;
    border-radius: 0.5rem;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.125rem;
    color: #344054;
    font-weight: 600;
    font-size: 0.6875rem;
  }

  .nav-action:hover,
  .nav-action[aria-current="page"],
  .nav-action[aria-expanded="true"] {
    background: #eff5ff;
    color: #163f99;
  }

  @media (min-width: 48rem) {
    .nav-action {
      flex-direction: row;
      gap: 0.5rem;
      padding-inline: 0.5rem;
      font-size: 0.875rem;
    }

    .nav-action > span:has(.absolute) {
      margin-right: 0.25rem;
    }
  }
</style>
