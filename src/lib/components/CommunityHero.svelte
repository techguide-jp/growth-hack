<script lang="ts">
  import { Calendar, Heart, Pencil, Search, Users } from "lucide-svelte";
  import type { FocusMode } from "$lib/shared/settings";
  import workbench from "$lib/assets/community-workbench.webp";
  import smallWorkbench from "$lib/assets/community-workbench-small.webp";

  let { mode, href }: { mode: FocusMode; href: string } = $props();

  const actions = {
    post: { label: "進捗を投稿する", icon: Pencil },
    support: { label: "作品を応援する", icon: Heart },
    collab: { label: "仲間を探す", icon: Users },
    event: { label: "イベントに参加する", icon: Calendar },
  };
  let action = $derived(actions[mode]);
</script>

<section aria-labelledby="community-heading" class="community">
  <div class="hero">
    <div class="intro">
      <h1 id="community-heading">
        <span>ハッカソンのあとも、</span><span><em>一緒に</em>つくろう。</span>
      </h1>
      <p>
        <span>進捗をシェアして、仲間に相談。</span>
        <span>みんなで作品を育てるコミュニティです。</span>
      </p>
    </div>
    <img
      src={workbench}
      srcset="{smallWorkbench} 800w, {workbench} 1440w"
      sizes="(min-width: 1280px) 680px, (min-width: 768px) 53vw, 91vw"
      width="1440"
      height="686"
      fetchpriority="high"
      alt="小さなロボットを囲み、ノートPCやスケッチを見ながら一緒に開発する3人の仲間"
    />
    <div class="actions">
      <a {href} class="start">
        <action.icon size={20} aria-hidden="true" />{action.label}
      </a>
      {#if href !== "/projects"}
        <a href="/projects">
          <Search size={20} aria-hidden="true" />作品を探す
        </a>
      {/if}
    </div>
  </div>
</section>

<style>
  .community {
    container-type: inline-size;
    --ink: #202125;
    --blue: #193885;
    background: #fff6df;
    border-radius: 1rem;
    color: var(--ink);
  }

  .hero {
    display: grid;
    grid-template-areas: "intro" "art" "actions";
    justify-items: center;
    gap: 1rem;
    text-align: center;
    padding: 1.5rem 0.625rem 1.25rem;
  }

  .intro {
    grid-area: intro;
  }

  h1 {
    font-size: clamp(1.5rem, 8.65cqi, 2.5rem);
    font-weight: 850;
    letter-spacing: -0.035em;
    line-height: 1.28;
    line-break: strict;
  }

  span {
    display: block;
  }

  em {
    position: relative;
    isolation: isolate;
    font-style: normal;
  }

  em::before {
    content: "";
    position: absolute;
    z-index: -1;
    inset: auto -0.08em 0.03em -0.12em;
    height: 0.32em;
    background: #ffc23c;
    transform: rotate(-2deg);
    clip-path: polygon(2% 14%, 38% 2%, 96% 5%, 100% 27%, 98% 39%, 100% 70%, 96% 90%, 20% 85%, 0 100%, 1% 77%, 0 55%);
  }

  p {
    margin-top: 0.75rem;
    font-size: clamp(0.875rem, 4cqi, 1.0625rem);
    line-height: 1.7;
    font-weight: 500;
    line-break: strict;
    text-wrap: pretty;
  }

  img {
    grid-area: art;
    width: min(100%, 29rem);
    align-self: center;
  }

  .actions {
    grid-area: actions;
    display: flex;
    justify-content: center;
    flex-wrap: wrap;
    gap: clamp(0.5rem, 2.4cqi, 1rem);
  }

  a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: clamp(0.3rem, 1.6cqi, 0.625rem);
    padding: 0.5rem clamp(0.5rem, 3.4cqi, 1.5rem);
    min-height: 2.875rem;
    font-size: clamp(0.875rem, 4cqi, 1.0625rem);
    font-weight: 700;
    border: 1.5px solid #273754;
    border-radius: 0.625rem;
    background: white;
    transition: background-color 150ms;
  }

  a:hover {
    background: #eff4ff;
  }

  .start {
    color: white;
    background: var(--blue);
    border-color: var(--blue);
  }

  .start:hover {
    background: #10265f;
  }

  @container (width < 20rem) {
    a {
      padding-inline: 0.4375rem;
      gap: 0.25rem;
    }
  }

  @container (min-width: 46rem) {
    .hero {
      grid-template-areas: "intro art" "actions art";
      grid-template-columns: 44% 56%;
      justify-items: start;
      gap: clamp(1rem, 2.1cqi, 1.625rem) 0;
      text-align: left;
      padding: 1.5cqi 1.3cqi 1.5cqi 3.65cqi;
    }

    .intro {
      align-self: end;
      padding-top: 1.1cqi;
    }

    h1 {
      font-size: 4.06cqi;
    }

    p {
      font-size: clamp(0.875rem, 1.53cqi, 1.125rem);
      margin-top: 1.2cqi;
    }

    img {
      width: 100%;
    }

    .actions {
      align-self: start;
      justify-content: start;
      padding-bottom: 1.1cqi;
      gap: 1cqi;
    }

    a {
      min-height: clamp(2.875rem, 4.3cqi, 3.375rem);
      font-size: clamp(0.875rem, 1.5cqi, 1.125rem);
      padding-inline: 1.55cqi;
      gap: 0.7cqi;
    }
  }
</style>
