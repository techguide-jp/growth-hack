<script lang="ts">
  import type { collaboration } from "$lib/server/community/collaboration";
  import ApiForm from "../shared/ApiForm.svelte";
  let {
    team,
    owner,
    userId,
    projectId,
  }: {
    team: Awaited<ReturnType<typeof collaboration>>;
    owner: boolean;
    userId?: string;
    projectId: string;
  } = $props();
</script>

<div class="grid gap-5 md:grid-cols-2 items-start">
  <section class="panel space-y-4">
    <h2 class="section-title">仲間募集</h2>
    {#each team.openings as job (job.id)}
      <article class="border-t border-gray-200 pt-4 space-y-3">
        <h3 class="font-bold">
          {job.title}　<span class="muted">{job.status === "open" ? "募集中" : "募集終了"}</span>
        </h3>
        <p class="whitespace-pre-wrap">{job.detail}</p>
        <div class="row">
          {#each job.skills as skill}<span class="chip">{skill}</span>{/each}
        </div>
        {#if owner}
          <ApiForm
            endpoint="/api/help-wanted/{job.id}"
            method="PATCH"
            secondary
            label={job.status === "open" ? "募集を終了" : "募集を再開"}
            payload={{ status: job.status === "open" ? "closed" : "open" }}
          />
        {/if}
      </article>
    {:else}<p class="muted">まだ募集はありません。</p>{/each}
    {#if owner}
      <ApiForm
        endpoint="/api/projects/{projectId}/help-wanted"
        label="募集を公開"
        reset
        transform={(f) => ({
          ...f,
          skills: f.skills
            .split(/[,、]/)
            .map((s) => s.trim())
            .filter(Boolean),
        })}
      >
        <label
          >募集タイトル<input name="title" class="field w-full" required maxlength="120" /></label
        >
        <label
          >募集内容<textarea name="detail" class="field w-full" rows="4" required maxlength="5000"
          ></textarea></label
        >
        <label>スキル（カンマ区切り）<input name="skills" class="field w-full" /></label>
      </ApiForm>
    {/if}
  </section>
  <section class="panel space-y-4">
    <h2 class="section-title">開発メンバー</h2>
    {#each team.members as member}
      <div class="row">
        <a class="link" href="/users/{member.id}">{member.name}</a><span class="muted"
          >{member.role === "owner" ? "オーナー" : "共同開発者"}</span
        >
      </div>
    {/each}
    <h3 class="font-bold">参加申請</h3>
    {#each team.requests as request (request.id)}
      <article class="space-y-2 border-t border-gray-100 py-3">
        <a class="link" href="/users/{request.applicantId}">{request.name}</a>
        <p class="whitespace-pre-wrap">{request.message}</p>
        <p class="muted">
          {{ pending: "申請中", approved: "承認済み", rejected: "見送り" }[request.status]}
        </p>
        {#if owner && request.status === "pending"}
          <div class="row">
            <ApiForm
              endpoint="/api/join-requests/{request.id}"
              method="PATCH"
              label="承認する"
              payload={{ status: "approved" }}
              confirmText="共同開発者に追加し、作品の会話への参加を許可しますか？"
            />
            <ApiForm
              endpoint="/api/join-requests/{request.id}"
              method="PATCH"
              label="見送る"
              payload={{ status: "rejected" }}
              secondary
            />
          </div>
        {/if}
      </article>
    {:else}{#if owner}<p class="muted">申請はありません。</p>{/if}{/each}
    {#if !userId}<a href="/login?next=%2Fprojects%2F{projectId}%3Ftab%3Dhelp" class="link"
        >ログインして申請</a
      >
    {:else if team.member}<a class="link" href="?tab=chat#project-tabs">メンバーの会話へ</a>
    {:else if team.openings.some((job) => job.status === "open") && !team.requests.some((r) => r.status === "pending")}
      <ApiForm endpoint="/api/projects/{projectId}/join-requests" label="参加を申請" reset>
        <label
          >オーナーへのメッセージ<textarea
            class="field w-full"
            rows="4"
            name="message"
            required
            maxlength="2000"></textarea></label
        >
      </ApiForm>
    {/if}
  </section>
</div>
